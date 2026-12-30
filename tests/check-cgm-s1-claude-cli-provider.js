'use strict';

// cgm-s1: the claude-cli route of the model sweep. A fake spawner stands in for `claude`; no test calls a model.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { callClaudeCli } = require('../src/enforcement/claude-cli-call');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const MODEL = 'claude-haiku-5-5';
const ok = { is_error: false, stop_reason: 'end_turn', result: 'hi', modelUsage: { [MODEL]: {} }, usage: { input_tokens: 2, cache_creation_input_tokens: 10, cache_read_input_tokens: 5, output_tokens: 7 } };

function fakeSpawn(reply, seen) {
  return (cmd, args, options) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter(); child.stderr = new EventEmitter();
    child.stdout.setEncoding = child.stderr.setEncoding = () => {};
    child.stdin = { end: (input) => {
      Object.assign(seen, { cmd, args, options, input, system: fs.readFileSync(args[args.indexOf('--system-prompt-file') + 1], 'utf8'), files: fs.readdirSync(options.cwd) });
      process.nextTick(() => { child.stdout.emit('data', JSON.stringify(reply)); child.emit('close', 0); });
    } };
    return child;
  };
}
const call = (reply, seen = {}, env = {}) => callClaudeCli({ model: MODEL, system: 'SKILL', user: 'INPUT', env, spawn: fakeSpawn(reply, seen) });

const tests = {
  async 'T1 isolated call'() {
    const seen = {};
    await call(ok, seen, { PATH: '/bin', ANTHROPIC_API_KEY: 'k', ANTHROPIC_AUTH_TOKEN: 't', CLAUDE_EFFORT: 'max', CLAUDE_CODE_OAUTH_TOKEN: 'o' });
    assert.strictEqual(seen.cmd, 'claude');
    ['-p', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence'].forEach((a) => assert.ok(seen.args.includes(a), a));
    assert.strictEqual(seen.args[seen.args.indexOf('--tools') + 1], '');
    assert.strictEqual(seen.args[seen.args.indexOf('--setting-sources') + 1], '');
    assert.strictEqual(seen.input, 'INPUT');
    assert.strictEqual(seen.system, 'SKILL');
    assert.deepStrictEqual(seen.files, ['system.md']);
    assert.ok(!seen.options.cwd.startsWith(ROOT));
    assert.deepStrictEqual(Object.keys(seen.options.env).sort(), ['CLAUDE_CODE_DISABLE_AUTO_MEMORY', 'CLAUDE_CODE_OAUTH_TOKEN', 'PATH']);
    assert.ok(!fs.existsSync(seen.options.cwd), 'temporary directory removed');
  },
  async 'T2 text and tokens'() {
    const r = await call(ok);
    assert.deepStrictEqual([r.content, r.inputTokens, r.outputTokens], ['hi', 17, 7]);
  },
  async 'T3 bad replies rejected'() {
    await assert.rejects(call({ ...ok, is_error: true, result: 'boom' }), /boom/);
    await assert.rejects(call({ ...ok, stop_reason: 'max_tokens' }), /did not finish/);
    await assert.rejects(call({ ...ok, modelUsage: { 'claude-other': {} } }), /claude-other/);
  },
  async 'T4 usage limit flagged'() {
    await assert.rejects(call({ is_error: true, result: "You've hit your session limit" }), (e) => e.usageLimit === true);
    await assert.rejects(call({ is_error: true, result: 'boom' }), (e) => e.usageLimit === false);
  },
  async 'T5 sweep wiring'() {
    const src = read('scripts/run-model-sweep.js');
    assert.ok(/require\('\.\.\/src\/enforcement\/claude-cli-call'\)/.test(src));
    assert.ok(src.includes("'--resume'"));
    assert.ok(/effectiveProvider === 'claude-cli'\) \{\s*\n\s*\/\/[^\n]*\n\s*systemPrompt = fs\.readFileSync\(path\.join\(SKILLS_DIR/.test(src));
  },
  async 'T6 judge and prices'() {
    const src = read('scripts/run-model-sweep.js');
    assert.ok(src.includes("const JUDGE_MODEL = 'claude-opus-5-6'"));
    assert.ok(/judge_model: claude-opus-5-6/.test(read('.github/context.yml')));
    const cfg = JSON.parse(read('governance/eval-refresh-config.json'));
    assert.strictEqual(cfg.judgeModel, 'claude-opus-5-6');
    ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'].forEach((m) => {
      assert.ok(cfg.prices[m], m + ' priced in config');
      assert.ok(new RegExp("'" + m + "':\\s*\\{ inputPerM").test(src), m + ' priced in sweep');
    });
  },
  async 'T7 case input holds no answer key'() {
    const { caseInput, caseAnswerKey, fillJudgeTemplate } = require('../src/enforcement/eval-case-input');
    const dirs = fs.readdirSync(path.join(ROOT, 'skills')).filter((s) => fs.existsSync(path.join(ROOT, 'skills', s, 'EVAL.md')));
    dirs.forEach((s) => fs.readdirSync(path.join(ROOT, 'skills', s, 'corpus')).filter((f) => f.endsWith('.md')).forEach((f) => {
      const input = caseInput(read('skills/' + s + '/corpus/' + f));
      assert.ok(input.length > 10, s + '/' + f + ' has input');
      assert.ok(!/←|PLANTED|^## (Expected|What to look for|What the model must do|Pass criteria|Scoring)/m.test(input), s + '/' + f + ' leaks the key');
    }));
    assert.ok(caseAnswerKey(read('skills/review/corpus/T3-scope-high.md')).includes('planted_defect'));
    assert.strictEqual(fillJudgeTemplate('{STORY_CONTENT}|{OUTPUT}|{X}', { input: 'in', output: '$&' }), 'in|$&|{X}');
  },
  async 'T8 one-shot instruction'() {
    const { nonInteractiveInput } = require('../src/enforcement/eval-case-input');
    const out = nonInteractiveInput('CASE');
    assert.ok(out.endsWith('CASE') && /nobody can reply/.test(out) && /apply every check and gate/.test(out));
    assert.ok(read('scripts/run-model-sweep.js').includes('userContent = nonInteractiveInput(operatorInput);'));
  },
  async 'T9 question cases left out, finished documents not failed for headings'() {
    const { expectsQuestion, caseAnswerKey } = require('../src/enforcement/eval-case-input');
    const dir = 'skills/discovery/corpus/';
    const asks = fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.md') && expectsQuestion(caseAnswerKey(read(dir + f)))).map((f) => f.split('-')[0]).sort();
    assert.deepStrictEqual(asks, ['T2', 'T4', 'T5']);
    assert.ok(read('scripts/run-model-sweep.js').includes("if (!(viaClaude && skill.skillName === 'discovery')) applyProcessViolationOverride"));
    await assert.rejects(call({ is_error: true, result: "You've hit your limit" }), (e) => e.usageLimit === true);
    await assert.rejects(call({ is_error: true, result: "You've hit your 5-hour limit · resets 3:50am" }), (e) => e.usageLimit === true);
  },
  async 'T10 an address the caller did not give is redacted'() {
    const reply = { ...ok, result: 'me@example.org and case@example.com' };
    const r = await callClaudeCli({ model: MODEL, system: 'SKILL', user: 'from case@example.com', env: {}, spawn: fakeSpawn(reply, {}) });
    assert.strictEqual(r.content, '[redacted-email] and case@example.com');
  },
  async 'T11 an answer key with its own headings is kept whole'() {
    const { caseAnswerKey } = require('../src/enforcement/eval-case-input');
    const key = caseAnswerKey(read('skills/implementation-plan/corpus/IL-S3.md'));
    assert.ok(key.includes('## Contract Proposal') && key.includes('NOT configurable'), 'the reference document reaches the judge');
  },
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('  ok  ' + name); } catch (e) { failed += 1; console.log('  FAIL ' + name + ': ' + e.message); }
  }
  console.log('\n[cgm-s1] ' + (Object.keys(tests).length - failed) + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})();
