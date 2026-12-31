'use strict';
// cgm-s6: token counts per story from session logs.
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { collect, toCsv } = require('../scripts/story-token-usage');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cgm-s6-'));
const line = (id, out, extra, tool) => JSON.stringify(Object.assign({ sessionId: 'a', timestamp: '2026-12-01T00:00:00Z', cwd: '/home/x/skills-repo', gitBranch: 'master',
  message: { id, model: 'claude-opus-5-6', usage: { input_tokens: 1, output_tokens: out }, content: [{ type: 'text', text: 'SECRET' }, ...(tool ? [{ type: 'tool_use', input: { file_path: tool } }] : [])] } }, extra || {}));
fs.writeFileSync(path.join(dir, 'a.jsonl'), [
  line('m0', 1),
  line('m1', 2, { gitBranch: 'feature/abc-s1' }), line('m1', 9, { gitBranch: 'feature/abc-s1' }),
  line('m2', 4, {}, '/home/x/skills-repo/artefacts/2026-11-01-thing/dor/thg-s2-dor.md'),
  line('m3', 5, { cwd: '/home/x/other-repo' }), 'not json',
].join('\n'));
fs.mkdirSync(path.join(dir, 'sub'));
fs.writeFileSync(path.join(dir, 'sub', 'b.jsonl'), line('m4', 7, { cwd: 'C:\\x\\skills-repo\\.worktrees\\xyz-s1' }));
const csv = toCsv(collect(dir, 'skills-repo'));
const rows = csv.trim().split('\n').slice(1).map((r) => r.split(','));
const of = (story) => rows.find((r) => r[1] === story);

assert.strictEqual(rows.length, 4, 'AC1 one row per story, including the subagent log');
assert.strictEqual(of('abc-s1')[8], '9', 'AC2 counted once');
assert.deepStrictEqual([of('abc-s1')[2], of('xyz-s1')[2], of('thg-s2')[2], of('')[2]], ['branch', 'worktree', 'artefact', 'none'], 'AC3');
assert.strictEqual(of('thg-s2')[0], '2026-11-01-thing');
assert.ok(!/SECRET|home|artefacts|\.md/.test(csv), 'AC4 no text or paths');
assert.strictEqual(rows.reduce((n, r) => n + Number(r[5]), 0), 4, 'AC5 other repository left out');
console.log('[cgm-s6] 5 passed, 0 failed');
