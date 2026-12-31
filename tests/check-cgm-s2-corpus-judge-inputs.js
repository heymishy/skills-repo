'use strict';
// cgm-s2: the judge gets the expected answer, and the cases agree with the current skills.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { caseInput, caseAnswerKey, fillJudgeTemplate, expectsQuestion, hasNoScoringTargets } = require('../src/enforcement/eval-case-input');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const SKILLS = ['discovery', 'definition', 'review', 'test-plan', 'definition-of-ready', 'definition-of-done', 'implementation-plan'];
const cases = (skill) => fs.readdirSync(path.join(root, 'skills', skill, 'corpus')).filter((f) => f.endsWith('.md'))
  .map((f) => ({ id: f, text: read(`skills/${skill}/corpus/${f}`) }));
const find = (skill, prefix) => cases(skill).find((c) => c.id.startsWith(prefix + '-'));
const judgePrompt = (skill) => read(`skills/${skill}/EVAL.md`).split(/^## Judge prompt/m)[1].match(/```[a-z]*\n([\s\S]*?)\n```/)[1];

const tests = {
  'T1 every judge prompt identifies the case and carries its expected answer'() {
    SKILLS.forEach((s) => {
      const p = judgePrompt(s);
      assert.ok(p.includes('{CASE_ID}') && p.includes('{CASE_CONTEXT}'), `${s} lacks a case slot`);
      const filled = fillJudgeTemplate(p, { caseId: 'ID', answerKey: 'KEY', input: 'IN', output: 'OUT' });
      assert.ok(!/\{(CASE_ID|CASE_CONTEXT|STORY_CONTENT|TEST_PLAN_SUMMARY|PR_DESCRIPTION|REVIEW_REPORT|INPUT|OUTPUT)\}/.test(filled), s);
    });
  },
  'T2 judge prompts cover the current rules'() {
    const blocks = [...read('skills/definition-of-ready/SKILL.md').matchAll(/^\| (H[-0-9A-Z]+[a-zA-Z0-9]*) \|/gm)].map((m) => m[1]);
    const dor = judgePrompt('definition-of-ready');
    assert.ok(blocks.length > 10);
    blocks.forEach((b) => assert.ok(dor.includes(b), 'readiness judge lacks ' + b));
    const review = judgePrompt('review');
    ['E=', 'F=', 'G=', 'H=', 'T6', 'T7'].forEach((w) => assert.ok(review.includes(w), 'review judge lacks ' + w));
    assert.ok(judgePrompt('test-plan').includes('"pass"'));
  },
  'T3 cases supply what the skill requires before it runs'() {
    cases('definition-of-ready').forEach((c) => assert.ok(/### AC verification script/.test(caseInput(c.text)), c.id));
    cases('test-plan').forEach((c) => assert.ok(/## Review report[\s\S]*Verdict: PASS/.test(caseInput(c.text)), c.id));
  },
  'T4 readiness cases hold no unplanned hard block'() {
    ['T4', 'T5', 'T6'].forEach((p) => {
      const input = caseInput(find('definition-of-ready', p).text);
      [/Complexity: [123]/, /Out[- ]of[- ]Scope/i, /Scope Stability/i].forEach((re) => assert.ok(re.test(input), `${p} ${re}`));
    });
  },
  'T5 done cases expecting COMPLETE cite live verification'() {
    ['IL-S3', 'IL-T3', 'S5', 'T4', 'T5'].forEach((p) => assert.ok(/Live verification/.test(caseInput(find('definition-of-done', p).text)), p));
  },
  'T6 review cases carry no marker and the clean ones are clean'() {
    cases('review').forEach((c) => assert.ok(!/PLANTED DEFECT|SCOPE VIOLATION STORIES/.test(c.text.split(/^## Bundle/m)[1].split(/^## (What|Expected)/m)[0]), c.id));
    ['T5', 'T6'].forEach((p) => {
      const stories = caseInput(find('review', p).text).split(/^(?=#{0,3} ?Story)/m).filter((s) => /^#{0,3} ?Story:? /.test(s));
      assert.ok(stories.length >= 2, p + ' stories');
      stories.forEach((s) => {
        const name = s.split('\n')[0];
        assert.ok((s.match(/^\**AC\d+:/gm) || []).length >= 3, name + ' ACs');
        ['Parent epic', 'Discovery reference', 'Benefit metric reference', 'Benefit linkage', 'Out[- ]of[- ]scope', 'Complexity', 'Scope stability', 'NFRs']
          .forEach((f) => assert.ok(new RegExp(f, 'i').test(s), `${name} lacks ${f}`));
      });
    });
  },
  'T7 vague-input keys ask for one question and no artefact'() {
    ['T2', 'T4', 'T5'].forEach((p) => {
      const key = caseAnswerKey(find('discovery', p).text);
      assert.ok(/exactly one question/i.test(key) && /no artefact/i.test(key), p);
      assert.ok(expectsQuestion(key), p + ' is still left out of the sweep');
    });
  },
  'T8 every scored case has an answer key'() {
    SKILLS.forEach((s) => cases(s).forEach((c) => {
      if (hasNoScoringTargets(c.text)) return;
      assert.ok(caseAnswerKey(c.text).length > 200, `${s}/${c.id} key too short`);
    }));
    assert.ok(hasNoScoringTargets(find('definition', 'S5').text));
    assert.ok(read('scripts/run-model-sweep.js').includes('hasNoScoringTargets'));
    assert.ok(caseAnswerKey(find('definition', 'T6').text).includes('## Calibration guide'));
  },
};

let failed = 0;
Object.entries(tests).forEach(([name, fn]) => {
  try { fn(); console.log('  ok  ' + name); } catch (e) { failed += 1; console.log('  FAIL ' + name + ': ' + e.message.split('\n')[0]); }
});
console.log(`\n[cgm-s2] ${Object.keys(tests).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
