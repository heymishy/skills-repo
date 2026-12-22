'use strict';

// gac-s8b: the real runner for the evaluation refresh engine (src/enforcement/eval-refresh.js). It builds the candidate and
// judge requests, reads the replies, and hands the engine the scores, the judge's pass and each call's token counts.
// The model is reached only through ONE injectable adapter, the transport (CLAUDE.md D37): the default stub THROWS, and the
// production wiring (httpsTransport) is done in scripts/refresh-evaluations.js, never here. The key comes only from the
// environment object handed to createModelRunner (the command passes the real one), is used only to build the x-api-key
// header, and is replaced by [redacted] in every error text. Nothing under src/web-ui/ may require this module (ADR-013).

const fs = require('fs');
const path = require('path');
const https = require('https');
const prompts = require('./eval-prompts');

const KEY_NAME = 'ANTHROPIC_API_KEY';
const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const MAX_TOKENS = 4096;
// One model reply is far smaller than this; a longer body is refused and the request destroyed.
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const NOT_WIRED = 'Adapter not wired: evalTransport. Call setTransport() with a real implementation before use.';
const notWired = () => { throw new Error(NOT_WIRED); };
let _transport = notWired;

// transport({ method, url, headers, body }) resolves to the parsed reply: { content: [{ type: 'text', text }], usage: { input_tokens, output_tokens } }
function setTransport(fn) { _transport = fn || notWired; }

function redact(text, key) {
  const s = String(text);
  return typeof key === 'string' && key.length > 0 ? s.split(key).join('[redacted]') : s;
}

// The production transport: one POST over https. Not called by any test except through a fake at the https layer.
function httpsTransport(req) {
  const key = req.headers && req.headers['x-api-key'];
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(req.body);
    const url = new URL(req.url);
    const options = {
      hostname: url.hostname, path: url.pathname + url.search, method: req.method || 'POST',
      headers: Object.assign({}, req.headers, { 'content-length': Buffer.byteLength(payload) })
    };
    let settled = false;
    const fail = (message) => { if (!settled) { settled = true; reject(new Error(redact(message, key))); } };
    const call = https.request(options, (res) => {
      let data = '';
      let size = 0;
      if (typeof res.setEncoding === 'function') res.setEncoding('utf8');
      res.on('data', (chunk) => {
        if (settled) return;
        size += Buffer.byteLength(chunk);
        if (size > MAX_RESPONSE_BYTES) {
          fail('API reply too large: more than ' + MAX_RESPONSE_BYTES + ' bytes, reading stopped');
          if (typeof res.destroy === 'function') res.destroy();
          call.destroy();
          return;
        }
        data += chunk;
      });
      res.on('end', () => {
        if (settled) return;
        if (res.statusCode !== 200) return fail('API error ' + res.statusCode + ': ' + data.slice(0, 200));
        try { const parsed = JSON.parse(data); settled = true; resolve(parsed); } catch (err) { fail('reply is not JSON: ' + err.message); }
      });
    });
    call.on('error', (err) => fail(err && err.message));
    if (typeof call.setTimeout === 'function') call.setTimeout(300000, () => call.destroy(new Error('request timed out')));
    call.write(payload);
    call.end();
  });
}

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function createModelRunner(opts) {
  const root = path.resolve(opts.root);
  const env = opts.env || {};
  const key = () => (typeof env[KEY_NAME] === 'string' ? env[KEY_NAME] : '');
  const clean = (t) => redact(t, key());

  const inRoot = (rel) => {
    const abs = path.resolve(root, rel);
    return abs.startsWith(root + path.sep) ? abs : null;
  };
  const readIn = (rel) => {
    const abs = inRoot(rel);
    if (!abs) return null;
    try { return fs.readFileSync(abs, 'utf8').replace(/^﻿/, ''); } catch (_) { return null; }
  };

  async function call(model, system, user) {
    const k = key();
    if (!k) throw new Error(KEY_NAME + ' is not set');
    const body = { model, max_tokens: MAX_TOKENS, messages: [{ role: 'user', content: user }] };
    if (system) body.system = system;
    const reply = await _transport({ method: 'POST', url: API_URL, headers: { 'x-api-key': k, 'anthropic-version': API_VERSION, 'content-type': 'application/json' }, body });
    if (!reply || typeof reply !== 'object') throw new Error('the model reply was not an object');
    const text = (Array.isArray(reply.content) ? reply.content : []).map((b) => (b && b.text) || '').join('');
    const usage = reply.usage || {};
    return { text, inputTokens: usage.input_tokens || 0, outputTokens: usage.output_tokens || 0 };
  }

  function preflight() {
    if (!key()) throw new Error(KEY_NAME + ' is not set: put the model key in that environment variable from your secrets store, then run again');
  }

  // Whether a case can be run unattended, with the reason in words when it cannot.
  function classify(item) {
    const skill = item && item.skill;
    const caseFile = item && item.caseFile;
    if (typeof skill !== 'string' || !SAFE_NAME.test(skill)) return { runnable: false, reason: 'the skill name is not a safe name' };
    if (typeof caseFile !== 'string' || !/\.md$/i.test(caseFile)) return { runnable: false, reason: 'not a Markdown case (' + (path.extname(String(caseFile)) || 'no extension') + ')' };
    const caseText = readIn(caseFile);
    if (caseText === null) return { runnable: false, reason: 'the case file cannot be read' };
    if (!prompts.hasOperatorInputHeading(caseText)) return { runnable: false, reason: 'no Operator input section' };
    if (!prompts.extractOperatorInput(caseText)) return { runnable: false, reason: 'the Operator input section has no quoted input' };
    const evalText = readIn('skills/' + skill + '/EVAL.md');
    if (evalText === null) return { runnable: false, reason: 'the skill has no EVAL.md' };
    const template = prompts.extractJudgePrompt(evalText);
    if (!template) return { runnable: false, reason: 'no judge prompt in the skill EVAL.md' };
    const unknown = prompts.findPlaceholders(template).filter((p) => !prompts.KNOWN_PLACEHOLDERS.includes(p));
    if (unknown.length) return { runnable: false, reason: 'the judge prompt needs ' + unknown.join(' and ') + ', which no code fills' };
    if (readIn('skills/' + skill + '/SKILL.md') === null) return { runnable: false, reason: 'the skill has no SKILL.md' };
    return { runnable: true };
  }

  // One candidate call and one judge call for a (skill, case, trial). Any failure names the run and is redacted.
  async function run(a) {
    const who = 'run failed (skill ' + a.skill + ', case ' + a.caseId + ', trial ' + a.trial + '): ';
    try {
      if (!SAFE_NAME.test(String(a.skill))) throw new Error('the skill name is not a safe name');
      const caseText = readIn(a.caseFile);
      const skillText = readIn('skills/' + a.skill + '/SKILL.md');
      const evalText = readIn('skills/' + a.skill + '/EVAL.md');
      if (caseText === null || skillText === null || evalText === null) throw new Error('a file the run needs cannot be read');
      const input = prompts.extractOperatorInput(caseText);
      const template = prompts.extractJudgePrompt(evalText);
      if (!input || !template) throw new Error('the case is not runnable');

      const candidate = await call(a.model, skillText, input);
      const filled = prompts.fillJudgePrompt(template, { caseId: a.caseId, caseContext: prompts.extractJudgeContext(caseText), output: candidate.text, input });
      const judge = await call(a.judgeModel, prompts.extractJudgeRubric(evalText), filled);

      let parsed = null;
      const json = prompts.extractFirstJson(judge.text);
      if (json) { try { parsed = JSON.parse(json); } catch (_) { parsed = null; } }
      const raw = parsed && parsed.scores && typeof parsed.scores === 'object' ? parsed.scores : {};
      const byId = {};
      Object.keys(raw).forEach((k) => { const m = /^([A-Za-z]+\d+)(?:_|$)/.exec(k); byId[m ? m[1].toUpperCase() : k] = raw[k]; });
      const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
      const dims = prompts.judgeDimensions(template);
      const scores = {};
      if (dims.length) dims.forEach((d) => { scores[d] = isNum(byId[d]) ? byId[d] : null; });
      else Object.keys(byId).forEach((k) => { if (isNum(byId[k])) scores[k] = byId[k]; });
      return {
        output: candidate.text,
        scores,
        judgePass: parsed && typeof parsed.pass === 'boolean' ? parsed.pass : null,
        usage: [
          { model: a.model, inputTokens: candidate.inputTokens, outputTokens: candidate.outputTokens },
          { model: a.judgeModel, inputTokens: judge.inputTokens, outputTokens: judge.outputTokens }
        ]
      };
    } catch (err) {
      throw new Error(clean(who + (err && err.message)));
    }
  }

  return { preflight, classify, run };
}

module.exports = { createModelRunner, setTransport, httpsTransport, redact, KEY_NAME, NOT_WIRED, MAX_RESPONSE_BYTES };
