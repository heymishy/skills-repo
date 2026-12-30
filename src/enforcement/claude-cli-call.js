'use strict';

// cgm-s1: one model call through the Claude Code command (`claude -p`), so it draws on the signed-in Claude subscription
// and not on API credits. The call runs in an empty temporary directory with no tools, settings or MCP servers, so that
// nothing from the repository or the operator's configuration reaches the model under evaluation.

const fs = require('fs');
const os = require('os');
const path = require('path');
const childProcess = require('child_process');

const NEUTRAL_SYSTEM = 'You are a helpful assistant.';
const LIMIT_PATTERN = /hit your ([\w-]+ )?limit|usage limit|session limit|weekly limit|limit reached|reached your .*limit|requires usage credits/i;
const TIMEOUT_MS = 15 * 60 * 1000;
// API credentials would move the spend to API billing; the rest would carry the calling session's settings across.
const STRIPPED_ENV = /^(ANTHROPIC_API_KEY|ANTHROPIC_AUTH_TOKEN|ANTHROPIC_MODEL|CLAUDECODE|CLAUDE_EFFORT|CLAUDE_CODE_(?!OAUTH_TOKEN).*)$/;

function childEnv(env) {
  const out = {};
  Object.keys(env).forEach((k) => { if (!STRIPPED_ENV.test(k)) out[k] = env[k]; });
  out.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';
  return out;
}

function failure(message) {
  const err = new Error(message);
  err.usageLimit = LIMIT_PATTERN.test(message);
  return err;
}

// Claude Code puts the account's email address into every session. Run outputs are committed, so an address the
// model was not given by the caller is removed from its reply.
const redactEmails = (text, given) => String(text).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  (address) => (given.includes(address) ? address : '[redacted-email]'));

function parseReply(stdout, model, given) {
  let d;
  try { d = JSON.parse(stdout); } catch (_) { throw failure('claude reply is not JSON: ' + String(stdout).slice(0, 200)); }
  if (d.is_error) throw failure('claude error: ' + String(d.result || d.subtype).slice(0, 300));
  if (d.stop_reason !== 'end_turn') throw failure('claude reply did not finish (stop_reason ' + d.stop_reason + ')');
  const served = Object.keys(d.modelUsage || {});
  if (!served.includes(model)) throw failure('requested ' + model + ' but the reply came from ' + (served.join(', ') || 'an unknown model'));
  const u = d.usage || {};
  return {
    content: redactEmails(d.result || '', given || ''),
    inputTokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0),
    outputTokens: u.output_tokens || 0,
    inferenceMs: d.duration_api_ms || null,
  };
}

// opts: { model, system, user, effort, spawn, env }
function callClaudeCli(opts) {
  const spawn = opts.spawn || childProcess.spawn;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-claude-'));
  const systemFile = path.join(dir, 'system.md');
  fs.writeFileSync(systemFile, opts.system || NEUTRAL_SYSTEM, 'utf8');
  const args = ['-p', '--model', opts.model, '--effort', opts.effort || 'medium', '--system-prompt-file', systemFile,
    '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
    '--output-format', 'json'];

  return new Promise((resolve, reject) => {
    let out = '';
    let errText = '';
    const child = spawn('claude', args, { cwd: dir, env: childEnv(opts.env || process.env), timeout: TIMEOUT_MS });
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (c) => { out += c; });
    child.stderr.on('data', (c) => { errText += c; });
    child.on('error', (e) => reject(failure('claude could not be started: ' + e.message)));
    child.on('close', (code) => {
      try {
        if (!out.trim()) throw failure('claude exited ' + code + ': ' + errText.slice(0, 300));
        resolve(parseReply(out, opts.model, (opts.system || '') + '\n' + opts.user));
      } catch (e) { reject(e); }
    });
    child.stdin.end(opts.user);
  }).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
}

module.exports = { callClaudeCli, parseReply, childEnv };
