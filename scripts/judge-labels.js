#!/usr/bin/env node
'use strict';

// gac-s9b: terminal command to draw a sample of judged outputs, label them without seeing the judge's verdict,
// and save how often the judge agreed.
//   node scripts/judge-labels.js sample --refresh <refreshId> --seed <n>
//   node scripts/judge-labels.js label --sample <sampleId> --labeller <name> [--item <n>]
//   node scripts/judge-labels.js agreement --sample <sampleId>
// cgm-s5, for model sweeps: sample --experiment <EXP-id>, then export --sample <id> and import --sample <id> --labeller <name>.
// All rules live in src/enforcement/judge-labels.js (ADR-013). No model call, no network, no key. The labelling
// output never shows the judge's verdict or any score; only `agreement` uses the verdicts, and prints counts.

const path = require('path');
const lib = require('../src/enforcement/judge-labels');

const USAGE = [
  'Usage:',
  '  node scripts/judge-labels.js sample --refresh <refreshId> --seed <n>',
  '  node scripts/judge-labels.js label --sample <sampleId> --labeller <name> [--item <n>]',
  '  node scripts/judge-labels.js agreement --sample <sampleId>',
  '  node scripts/judge-labels.js sample --experiment <EXP-id> --seed <n>',
  '  node scripts/judge-labels.js export --sample <sampleId>',
  '  node scripts/judge-labels.js import --sample <sampleId> --labeller <name>'
].join('\n');
const PROMPT = 'Type pass, fail or skip (or quit to stop): ';

function flags(args) {
  const out = {};
  for (let i = 0; i < args.length; i += 1) {
    if (String(args[i]).startsWith('--')) { out[args[i].slice(2)] = args[i + 1]; i += 1; }
  }
  return out;
}

async function labelSession(f, io) {
  const say = (t) => io.print(lib.sanitize(t));
  const who = lib.validateLabeller(f.labeller);
  if (!who.ok) { io.error(lib.sanitize(who.message)); return 1; }
  if (!f.sample) { io.error('a sample id is required (--sample <sampleId>)'); return 1; }
  const one = f.item === undefined ? null : Number(f.item);
  if (f.item !== undefined && !Number.isInteger(one)) { io.error('--item must be a whole number'); return 1; }
  const skipped = new Set();
  let saved = 0;
  for (;;) {
    let next;
    if (one === null) {
      next = lib.nextItem(io.root, f.sample, skipped);
      if (!next.ok) { io.error(lib.sanitize(next.message)); return 1; }
    } else {
      const data = lib.readLabels(io.root);
      const sample = data.samples.get(f.sample);
      if (!sample) { io.error('there is no sample ' + lib.sanitize(f.sample)); return 1; }
      const it = sample.items.find((x) => x.item === one);
      if (!it) { io.error('sample ' + lib.sanitize(f.sample) + ' has no item ' + one); return 1; }
      if (data.labels.some((l) => l.sampleId === f.sample && l.item === one)) { io.error('item ' + one + ' already has a label; labels are never changed'); return 1; }
      next = { ok: true, sample, item: saved || skipped.size ? null : it };
    }
    const item = next.item;
    if (!item) { say(saved ? 'Done for now: ' + saved + ' label(s) saved.' : 'No item left to label.'); return 0; }
    const run = lib.findRun(io.root, item.runRef);
    if (!run) { io.error('item ' + item.item + ' has no run line in the results store; no label was saved'); return 1; }
    const v = lib.verifyOutput(io.root, run);
    if (!v.ok) { io.error('item ' + item.item + ' refused: ' + lib.sanitize(v.message) + '; no label was saved'); return 1; }
    const total = next.sample.items.length;
    say('Item ' + item.item + ' of ' + total);
    say('Skill: ' + item.skill);
    say('Case: ' + item.caseId);
    say('----');
    say(v.text);
    say('----');
    let answer = null;
    for (let tries = 0; tries < 5; tries += 1) {
      const a = await io.ask(PROMPT);
      answer = a === null || a === undefined ? null : String(a).trim().toLowerCase();
      if (answer === null || ['pass', 'fail', 'skip', 'quit'].includes(answer)) break;
      say('Please type pass, fail, skip or quit.');
      answer = null;
    }
    if (answer === 'pass' || answer === 'fail') {
      const r = lib.addLabel({ root: io.root, sampleId: f.sample, item: item.item, label: answer, labeller: who.name, now: io.now });
      if (!r.ok) { io.error(lib.sanitize(r.message)); return 1; }
      saved += 1;
      say('Saved: item ' + item.item + ' labelled ' + answer + ' by ' + who.name + '.');
      if (one !== null) return 0;
    } else if (answer === 'skip') {
      skipped.add(item.item);
      if (one !== null) { say('Skipped; nothing was saved.'); return 0; }
    } else {
      say(saved ? 'Stopped: ' + saved + ' label(s) saved.' : 'Stopped: nothing was saved.');
      return 0;
    }
  }
}

async function main(argv, io) {
  const cmd = argv[0];
  const f = flags(argv.slice(1));
  try {
    if (cmd === 'sample') {
      const seed = f.seed === undefined || !/^\d+$/.test(String(f.seed)) ? NaN : Number(f.seed);
      const r = lib.appendSample({ root: io.root, refreshId: f.experiment || f.refresh, seed, now: io.now });
      if (!r.ok) { io.error(lib.sanitize(r.message)); return 1; }
      const skills = new Set(r.sample.items.map((i) => i.skill)).size;
      io.print('Saved ' + lib.sanitize(r.sample.sampleId) + ': ' + r.sample.items.length + ' items over ' + skills + ' skills. Label them with: label --sample ' + lib.sanitize(r.sample.sampleId) + ' --labeller <name>, or export --sample ' + lib.sanitize(r.sample.sampleId));
      return 0;
    }
    if (cmd === 'export') {
      const r = lib.exportSample(io.root, f.sample);
      if (!r.ok) { io.error(lib.sanitize(r.message)); return 1; }
      io.print('Wrote ' + r.count + ' item files and labels.md to ' + r.dir);
      return 0;
    }
    if (cmd === 'import') {
      const r = lib.importSheet({ root: io.root, sampleId: f.sample, labeller: f.labeller, now: io.now });
      if (!r.ok) { io.error(lib.sanitize(r.message)); return 1; }
      io.print('Recorded ' + r.saved + ' new label(s); ' + r.total + ' of ' + r.size + ' done.');
      return 0;
    }
    if (cmd === 'label') return await labelSession(f, io);
    if (cmd === 'agreement') {
      if (!f.sample) { io.error('a sample id is required (--sample <sampleId>)'); return 1; }
      const r = lib.appendAgreement({ root: io.root, sampleId: f.sample, now: io.now });
      if (!r.ok) { io.error(lib.sanitize(r.message)); return 1; }
      io.print('Saved agreement for ' + lib.sanitize(r.line.sampleId) + ': ' + r.line.agreed + ' of ' + r.line.sampleSize + ' labels matched the judge (' + r.line.agreement + '), over ' + r.line.skills.length + ' skills, labelled by ' + lib.sanitize(r.line.labellers.join(', ')) + '.');
      io.print('Of the ' + r.line.humanFail + ' outputs you failed, the judge failed ' + r.line.judgeFailedThose + '. Of the ' + r.line.humanPass + ' you passed, the judge passed ' + r.line.judgePassedThose + '.');
      return 0;
    }
  } catch (err) {
    io.error(lib.sanitize('failed: ' + err.message));
    return 1;
  }
  io.error(USAGE);
  return 1;
}

function terminalIo() {
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const lines = [];
  const waiting = [];
  let closed = false;
  rl.on('line', (l) => { if (waiting.length) waiting.shift()(l); else lines.push(l); });
  rl.on('close', () => { closed = true; while (waiting.length) waiting.shift()(null); });
  return {
    root: path.resolve(__dirname, '..'),
    now: () => new Date(),
    print: (t) => console.log(t),
    error: (t) => console.error(t),
    ask: (prompt) => new Promise((resolve) => {
      process.stdout.write(prompt);
      if (lines.length) resolve(lines.shift()); else if (closed) resolve(null); else waiting.push(resolve);
    }),
    close: () => rl.close()
  };
}

module.exports = { main };

if (require.main === module) {
  const io = terminalIo();
  main(process.argv.slice(2), io).then((code) => { io.close(); process.exitCode = code; });
}
