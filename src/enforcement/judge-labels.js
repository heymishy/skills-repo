'use strict';

// gac-s9b: sampling, blind labelling and agreement for the model judge (governance/judge-labels.jsonl, append-only, LF).
// All rules live here (ADR-013); scripts/judge-labels.js is only the terminal around them. This module reads files and
// appends lines. It opens no network connection and reads no key, and nothing under src/web-ui/ requires it.
// The judge's verdict for an item is the judgePass on its run line in governance/eval-results.jsonl (gac-s8a); the
// labels file never copies it.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const evalStore = require('./eval-store');

const LABELS_PATH = 'governance/judge-labels.jsonl';
const SAMPLE_SIZE = 30;
const MIN_SKILLS = 5;
const NAME_MAX = 60;

const REQUIRED = {
  sample: ['sampleId', 'refreshId', 'seed', 'date', 'items'],
  label: ['sampleId', 'item', 'label', 'labeller', 'date', 'outputHash'],
  agreement: ['sampleId', 'refreshId', 'sampleSize', 'skills', 'agreed', 'agreement', 'labellers', 'date']
};

// Removes control characters (C0 except line feed and tab, delete, C1, and text direction overrides) so stored text cannot rewrite the terminal.
function sanitize(text) {
  return String(text === undefined || text === null ? '' : text)
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g, '');
}

// Letters, digits, spaces, dots, hyphens and apostrophes, 1 to 60 characters after trimming.
function validateLabeller(name) {
  if (typeof name !== 'string') return { ok: false, message: 'a labeller name is required (--labeller <name>)' };
  const n = name.trim();
  if (n === '') return { ok: false, message: 'the labeller name is empty' };
  if (n.length > NAME_MAX) return { ok: false, message: 'the labeller name is longer than ' + NAME_MAX + ' characters' };
  if (!/^[\p{L}\p{N} .'\-]+$/u.test(n)) return { ok: false, message: 'the labeller name may hold only letters, digits, spaces, dots, hyphens and apostrophes' };
  return { ok: true, name: n };
}

const sampleIdFor = (refreshId, seed) => 'sample-' + refreshId + '-seed' + seed;
const runKeyOf = (r) => [r.refreshId, r.skill, r.caseId, r.model, r.trial].join('|');

// A small seeded generator (mulberry32).
function rng(seed) {
  let a = (Number(seed) >>> 0) || 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function insideRoot(root, rel) {
  const rootAbs = path.resolve(root);
  const abs = path.resolve(rootAbs, String(rel));
  return abs.startsWith(rootAbs + path.sep) ? abs : null;
}

function eligibleRuns(root, refreshId) {
  return evalStore.readStore(root).entries.filter((e) => {
    if (e.kind !== 'run' || e.refreshId !== refreshId) return false;
    if (typeof e.judgePass !== 'boolean') return false;
    if (typeof e.caseFile !== 'string' || !e.caseFile.startsWith('skills/')) return false;
    const abs = insideRoot(root, e.outputFile);
    return !!abs && fs.existsSync(abs);
  });
}

// Draws the sample without writing it: round-robin over the skills that have runs, random within a skill by the seed.
function buildSample(opts) {
  const { root, refreshId } = opts;
  const seed = opts.seed;
  if (typeof refreshId !== 'string' || refreshId === '') return { ok: false, message: 'a refresh id is required (--refresh <id>)' };
  if (!Number.isInteger(seed) || seed < 0) return { ok: false, message: 'the seed must be a whole number of 0 or more (--seed <n>)' };
  const runs = eligibleRuns(root, refreshId);
  const bySkill = new Map();
  runs.forEach((r) => { if (!bySkill.has(r.skill)) bySkill.set(r.skill, []); bySkill.get(r.skill).push(r); });
  const problems = [];
  if (runs.length < SAMPLE_SIZE) problems.push('only ' + runs.length + ' judged runs, ' + SAMPLE_SIZE + ' needed');
  if (bySkill.size < MIN_SKILLS) problems.push('only ' + bySkill.size + ' skills, ' + MIN_SKILLS + ' needed');
  if (problems.length) return { ok: false, message: 'cannot draw a sample of refresh ' + refreshId + ': ' + problems.join('; '), eligible: runs.length, skills: bySkill.size };

  const rand = rng(seed);
  const names = Array.from(bySkill.keys()).sort();
  const order = (a, b) => (a.caseId < b.caseId ? -1 : a.caseId > b.caseId ? 1 : a.trial - b.trial || (a.model < b.model ? -1 : a.model > b.model ? 1 : 0));
  names.forEach((n) => {
    const list = bySkill.get(n).sort(order);
    for (let i = list.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); const t = list[i]; list[i] = list[j]; list[j] = t; }
  });
  const chosen = [];
  for (let round = 0; chosen.length < SAMPLE_SIZE; round += 1) {
    for (const n of names) {
      const r = bySkill.get(n)[round];
      if (r && chosen.length < SAMPLE_SIZE) chosen.push(r);
    }
  }
  const items = chosen.map((r, i) => ({ item: i + 1, skill: r.skill, caseId: r.caseId, runRef: { refreshId: r.refreshId, skill: r.skill, caseId: r.caseId, model: r.model, trial: r.trial } }));
  return { ok: true, items, eligible: runs.length, skills: bySkill.size };
}

// ---- the labels file ----
function readText(root) {
  try { return fs.readFileSync(path.join(root, LABELS_PATH), 'utf8'); } catch (_) { return ''; }
}

function appendLine(root, obj) {
  const full = path.join(root, LABELS_PATH);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  let prior = '';
  try { prior = fs.readFileSync(full, 'utf8'); } catch (_) { /* new file */ }
  if (prior !== '' && !prior.endsWith('\n')) throw new Error(LABELS_PATH + ' does not end with a line feed; it is not appended to');
  fs.appendFileSync(full, JSON.stringify(obj) + '\n');
}

// Parses the file: lines of known kinds, links between them, and the rules of each kind. Returns problems as { line, message }.
function parseLabels(text) {
  const out = { samples: new Map(), labels: [], agreements: [], problems: [] };
  const raw = String(text || '').replace(/\r\n/g, '\n');
  if (raw === '') return out;
  const lines = raw.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  const labelled = new Map(); // sampleId -> Map(item -> label)
  const bad = (line, message) => out.problems.push({ line, message });
  lines.forEach((line, i) => {
    const n = i + 1;
    let o;
    try { o = JSON.parse(line); } catch (_) { bad(n, 'is not valid JSON'); return; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) { bad(n, 'is not a JSON object'); return; }
    const req = REQUIRED[o.kind];
    if (!req) { bad(n, 'has an unknown kind: ' + JSON.stringify(o.kind)); return; }
    const missing = req.filter((f) => !(f in o) || o[f] === undefined || o[f] === null);
    if (missing.length) { bad(n, o.kind + ' is missing ' + missing.join(', ')); return; }
    if (o.kind === 'sample') {
      if (out.samples.has(o.sampleId)) { bad(n, 'repeats sample ' + o.sampleId); return; }
      if (!Array.isArray(o.items) || o.items.length === 0) { bad(n, 'sample has no items'); return; }
      const itemsOk = o.items.every((it, idx) => it && it.item === idx + 1 && typeof it.skill === 'string' && typeof it.caseId === 'string' && it.runRef && typeof it.runRef === 'object');
      if (!itemsOk) { bad(n, 'sample items are not numbered 1 upwards with skill, case id and run reference'); return; }
      out.samples.set(o.sampleId, Object.assign({ _line: n }, o));
      labelled.set(o.sampleId, new Map());
    } else if (o.kind === 'label') {
      const s = out.samples.get(o.sampleId);
      if (!s) { bad(n, 'label has no earlier sample ' + o.sampleId); return; }
      if (!s.items.some((it) => it.item === o.item)) { bad(n, 'label names item ' + o.item + ' that the sample does not have'); return; }
      if (o.label !== 'pass' && o.label !== 'fail') { bad(n, 'label must be pass or fail'); return; }
      const who = validateLabeller(o.labeller);
      if (!who.ok || who.name !== o.labeller) { bad(n, 'label has a labeller name that is not allowed'); return; }
      if (!/^[0-9a-f]{64}$/.test(String(o.outputHash))) { bad(n, 'label has an outputHash that is not a SHA-256'); return; }
      if (Number.isNaN(Date.parse(o.date))) { bad(n, 'label has a date that is not a date'); return; }
      const m = labelled.get(o.sampleId);
      if (m.has(o.item)) { bad(n, 'item ' + o.item + ' of ' + o.sampleId + ' is labelled twice'); return; }
      m.set(o.item, o);
      out.labels.push(Object.assign({ _line: n }, o));
    } else {
      const s = out.samples.get(o.sampleId);
      if (!s) { bad(n, 'agreement has no earlier sample ' + o.sampleId); return; }
      if (out.agreements.some((a) => a.sampleId === o.sampleId)) { bad(n, 'agreement for ' + o.sampleId + ' is repeated'); return; }
      const m = labelled.get(o.sampleId);
      if (o.sampleSize !== SAMPLE_SIZE || s.items.length !== SAMPLE_SIZE) { bad(n, 'agreement needs a sample of ' + SAMPLE_SIZE + ' items'); return; }
      if (m.size < SAMPLE_SIZE) { bad(n, 'agreement has only ' + m.size + ' labelled items before it, ' + SAMPLE_SIZE + ' needed'); return; }
      const skills = new Set(s.items.map((it) => it.skill));
      if (skills.size < MIN_SKILLS) { bad(n, 'agreement covers only ' + skills.size + ' skills, ' + MIN_SKILLS + ' needed'); return; }
      if (!Number.isInteger(o.agreed) || o.agreed < 0 || o.agreed > o.sampleSize) { bad(n, 'agreement has an agreed count that is not between 0 and the sample size'); return; }
      if (Math.abs(o.agreement - o.agreed / o.sampleSize) > 1e-9) { bad(n, 'agreement is not agreed divided by the sample size'); return; }
      out.agreements.push(Object.assign({ _line: n }, o));
    }
  });
  return out;
}

function readLabels(root) { return parseLabels(readText(root)); }

function validateLabelsText(text) { return parseLabels(text).problems; }

// Messages (each names its line) for a labels file text, and for any earlier line that was changed against baseText (when given).
function checkLabelsFile(text, baseText) {
  const msgs = [];
  if (/\r/.test(String(text || ''))) msgs.push('the labels file must use LF line endings');
  validateLabelsText(text).forEach((p) => msgs.push('line ' + p.line + ' ' + p.message));
  if (typeof baseText === 'string') {
    const r = evalStore.isAppendOnly(baseText, text || '');
    if (!r.ok) msgs.push(r.message);
  }
  return msgs;
}

// ---- finding runs and their output ----
function findRun(root, runRef) {
  return evalStore.readStore(root).entries.find((e) => e.kind === 'run' && runKeyOf(e) === runKeyOf(runRef)) || null;
}

// Reads the output file of a run if its SHA-256 matches the run line. Returns { ok, text } or { ok: false, message }.
function verifyOutput(root, run) {
  const abs = run ? insideRoot(root, run.outputFile) : null;
  if (!abs) return { ok: false, message: 'the output file path is outside the repository' };
  let bytes;
  try { bytes = fs.readFileSync(abs); } catch (_) { return { ok: false, message: 'the output file cannot be read' }; }
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== run.outputHash) return { ok: false, message: 'the output file does not match the hash on its run line' };
  return { ok: true, text: bytes.toString('utf8'), hash: run.outputHash };
}

function appendSample(opts) {
  const { root, refreshId, seed } = opts;
  const now = opts.now ? opts.now() : new Date();
  const id = sampleIdFor(refreshId, seed);
  if (readLabels(root).samples.has(id)) return { ok: false, message: 'sample ' + id + ' already exists (the same seed on the same refresh gives the same sample); nothing was added' };
  const built = buildSample({ root, refreshId, seed });
  if (!built.ok) return built;
  const line = { kind: 'sample', sampleId: id, refreshId, seed, date: now.toISOString(), items: built.items };
  appendLine(root, line);
  return { ok: true, sample: line };
}

// The labelled items of a sample and the first not yet labelled item after `skipped`.
function nextItem(root, sampleId, skipped) {
  const data = readLabels(root);
  const sample = data.samples.get(sampleId);
  if (!sample) return { ok: false, message: 'there is no sample ' + sampleId };
  const done = new Set(data.labels.filter((l) => l.sampleId === sampleId).map((l) => l.item));
  const skip = skipped || new Set();
  const item = sample.items.find((it) => !done.has(it.item) && !skip.has(it.item)) || null;
  return { ok: true, sample, item, labelled: done.size };
}

function addLabel(opts) {
  const { root, sampleId, item, label, labeller } = opts;
  const now = opts.now ? opts.now() : new Date();
  const who = validateLabeller(labeller);
  if (!who.ok) return { ok: false, message: who.message };
  if (label !== 'pass' && label !== 'fail') return { ok: false, message: 'the label must be pass or fail' };
  const data = readLabels(root);
  const sample = data.samples.get(sampleId);
  if (!sample) return { ok: false, message: 'there is no sample ' + sampleId };
  const it = sample.items.find((x) => x.item === item);
  if (!it) return { ok: false, message: 'sample ' + sampleId + ' has no item ' + item };
  if (data.labels.some((l) => l.sampleId === sampleId && l.item === item)) return { ok: false, message: 'item ' + item + ' already has a label; labels are never changed' };
  const run = findRun(root, it.runRef);
  if (!run) return { ok: false, message: 'item ' + item + ' has no run line in the results store' };
  const v = verifyOutput(root, run);
  if (!v.ok) return { ok: false, message: 'item ' + item + ': ' + v.message };
  const line = { kind: 'label', sampleId, item, label, labeller: who.name, date: now.toISOString(), outputHash: v.hash };
  appendLine(root, line);
  return { ok: true, line };
}

// Agreement needs all items labelled over at least five skills; it is the only place the judge's verdicts are used.
function computeAgreement(root, sampleId) {
  const data = readLabels(root);
  const sample = data.samples.get(sampleId);
  if (!sample) return { ok: false, message: 'there is no sample ' + sampleId };
  if (data.agreements.some((a) => a.sampleId === sampleId)) return { ok: false, message: 'an agreement for ' + sampleId + ' is already saved' };
  const mine = new Map(data.labels.filter((l) => l.sampleId === sampleId).map((l) => [l.item, l]));
  const missing = [];
  if (sample.items.length !== SAMPLE_SIZE) missing.push('the sample has ' + sample.items.length + ' items, ' + SAMPLE_SIZE + ' needed');
  if (mine.size < SAMPLE_SIZE) missing.push('only ' + mine.size + ' of ' + SAMPLE_SIZE + ' items have a label');
  const skills = Array.from(new Set(sample.items.filter((it) => mine.has(it.item)).map((it) => it.skill))).sort();
  if (skills.length < MIN_SKILLS) missing.push('labelled items cover only ' + skills.length + ' skills, ' + MIN_SKILLS + ' needed');
  if (missing.length) return { ok: false, message: 'cannot compute agreement for ' + sampleId + ': ' + missing.join('; ') };
  let agreed = 0;
  for (const it of sample.items) {
    const run = findRun(root, it.runRef);
    if (!run) return { ok: false, message: 'item ' + it.item + ' has no run line in the results store' };
    if ((mine.get(it.item).label === 'pass') === run.judgePass) agreed += 1;
  }
  return {
    ok: true,
    line: {
      kind: 'agreement', sampleId, refreshId: sample.refreshId, sampleSize: sample.items.length, skills, agreed, agreement: agreed / sample.items.length,
      labellers: Array.from(new Set(Array.from(mine.values()).map((l) => l.labeller))).sort(), date: null
    }
  };
}

function appendAgreement(opts) {
  const r = computeAgreement(opts.root, opts.sampleId);
  if (!r.ok) return r;
  r.line.date = (opts.now ? opts.now() : new Date()).toISOString();
  appendLine(opts.root, r.line);
  return r;
}

module.exports = {
  LABELS_PATH, SAMPLE_SIZE, MIN_SKILLS, sanitize, validateLabeller, sampleIdFor, buildSample, appendSample, readLabels, validateLabelsText, checkLabelsFile,
  findRun, verifyOutput, nextItem, addLabel, computeAgreement, appendAgreement
};
