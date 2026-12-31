'use strict';
// cgm-s5: blind hand-labelling of model sweep outputs.
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const lib = require('../src/enforcement/judge-labels');
const { main } = require('../scripts/judge-labels');

const EXP = 'EXP-900-made-up';
const SKILLS = ['discovery', 'definition', 'definition-of-ready', 'review', 'test-plan'];

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cgm-s5-'));
  const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  SKILLS.forEach((s) => {
    for (let c = 1; c <= 4; c += 1) {
      put(`skills/${s}/corpus/T${c}-made-up.md`, `# Case\n\n## Operator input\n\nINPUT ${s} T${c}\n\n## Expected verdict\n\nKEY ${s} T${c}\n`);
      ['claude-haiku-5-5', 'claude-opus-5-6'].forEach((m) => {
        const name = `${s}-T${c}-${m}-trial-1`;
        put(`workspace/experiments/${EXP}/results/${name}.json`, JSON.stringify({ pass: c > 1, weighted_score: c > 1 ? 0.91234 : 0.11234, notes: 'JUDGENOTE' }));
        put(`workspace/experiments/${EXP}/runs/${name}.md`, `OUTPUT ${name}\n`);
      });
    }
  });
  return root;
}
const io = (root) => { const out = []; return { out, io: { root, now: () => new Date('2026-12-31T00:00:00Z'), print: (t) => out.push(t), error: (t) => out.push(t), ask: async () => null } }; };
const run = async (root, ...argv) => { const x = io(root); const code = await main(argv, x.io); return { code, text: x.out.join('\n') }; };
const ID = lib.sampleIdFor(EXP, 1);
const dir = (root) => path.join(root, 'workspace', 'labelling', ID);
const fill = (root, fn) => {
  const f = path.join(dir(root), 'labels.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^\| (\d+) \|([^|]*)\|[^|]*\|[^|]*\|$/gm, (m, n, file) => { const [l, note] = fn(Number(n)); return `| ${n} |${file}| ${l} | ${note || ''} |`; }));
};
const ready = async () => { const root = fixture(); await run(root, 'sample', '--experiment', EXP, '--seed', '1'); await run(root, 'export', '--sample', ID); return root; };

const tests = {
  async 'T1 samples 30 outputs, mixed verdicts, repeatable'() {
    const root = fixture();
    const r = await run(root, 'sample', '--experiment', EXP, '--seed', '1');
    assert.strictEqual(r.code, 0, r.text);
    const s = lib.readLabels(root).samples.get(ID);
    assert.strictEqual(s.items.length, 30);
    assert.strictEqual(new Set(s.items.map((i) => i.skill)).size, 5);
    const fails = s.items.filter((i) => i.caseId === 'T1').length;
    assert.strictEqual(fails, 10, 'every judge fail is drawn when fails are the smaller group');
    assert.deepStrictEqual(lib.buildSample({ root, refreshId: EXP, seed: 1 }).items, s.items);
  },
  async 'T2 export holds the case, the key and the output, and no verdict'() {
    const root = await ready();
    const files = fs.readdirSync(dir(root));
    assert.strictEqual(files.length, 31);
    const item = fs.readFileSync(path.join(dir(root), 'item-01.md'), 'utf8');
    ['INPUT ', 'KEY ', 'OUTPUT '].forEach((w) => assert.ok(item.includes(w), w));
    files.forEach((f) => assert.ok(!/JUDGENOTE|0\.91234|0\.11234|weighted/.test(fs.readFileSync(path.join(dir(root), f), 'utf8')), f));
  },
  async 'T3 import records filled rows once, all or nothing'() {
    const root = await ready();
    fill(root, (n) => [n === 1 ? 'pass' : n === 2 ? 'maybe' : '']);
    const bad = await run(root, 'import', '--sample', ID, '--labeller', 'A Person');
    assert.strictEqual(bad.code, 1);
    assert.strictEqual(lib.readLabels(root).labels.length, 0, 'nothing recorded');
    await run(root, 'export', '--sample', ID);
    fill(root, (n) => (n === 1 ? ['pass', 'good'] : n === 2 ? ['FAIL', 'missed the point'] : ['']));
    assert.strictEqual((await run(root, 'import', '--sample', ID, '--labeller', 'A Person')).code, 0);
    assert.deepStrictEqual(lib.readLabels(root).labels.map((l) => [l.item, l.label, l.note]), [[1, 'pass', 'good'], [2, 'fail', 'missed the point']]);
    fill(root, (n) => (n === 1 ? ['fail'] : ['']));
    await run(root, 'import', '--sample', ID, '--labeller', 'A Person');
    assert.strictEqual(lib.readLabels(root).labels.find((l) => l.item === 1).label, 'pass');
  },
  async 'T4 an output changed after sampling is refused'() {
    const root = await ready();
    const first = lib.readLabels(root).samples.get(ID).items[0].runRef;
    fs.appendFileSync(path.join(root, 'workspace/experiments', EXP, 'runs', `${first.skill}-${first.caseId}-${first.model}-trial-1.md`), 'changed');
    fill(root, (n) => [n === 1 ? 'pass' : '']);
    assert.strictEqual((await run(root, 'import', '--sample', ID, '--labeller', 'A Person')).code, 1);
    assert.strictEqual(lib.readLabels(root).labels.length, 0);
  },
  async 'T5 agreement splits fails and passes'() {
    const root = await ready();
    fill(root, () => ['pass']);
    await run(root, 'import', '--sample', ID, '--labeller', 'A Person');
    const r = await run(root, 'agreement', '--sample', ID);
    assert.strictEqual(r.code, 0, r.text);
    assert.ok(/20 of 30/.test(r.text) && /0 outputs you failed/.test(r.text) && /30 you passed, the judge passed 20/.test(r.text), r.text);
  },
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('  ok  ' + name); } catch (e) { failed += 1; console.log('  FAIL ' + name + ': ' + e.message.split('\n')[0]); }
  }
  console.log(`\n[cgm-s5] ${Object.keys(tests).length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
