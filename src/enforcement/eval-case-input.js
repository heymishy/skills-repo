'use strict';

// cgm-s1: reads the corpus case layouts the model sweep could not, and keeps the answer key away from the model.
// The model gets only the input section, with "← PLANTED DEFECT" style heading markers removed. The judge gets the key.

const INPUT_HEADING = /^##\s+(Operator input|Bundle|Input bundle|Story artefact)\b/i;
const KEY_HEADING = /^##\s+(Expected|Scoring|What to look for|What the model must do|Pass criteria|Planted gap|Case metadata|Adversarial signal|Calibration)/i;

// Splits on level-2 headings that are outside code fences.
function sections(text) {
  const out = [{ heading: '', lines: [] }];
  let fenced = false;
  String(text).split(/\r?\n/).forEach((line) => {
    if (/^```/.test(line)) fenced = !fenced;
    if (!fenced && /^##(?!#)/.test(line)) out.push({ heading: line, lines: [] });
    else out[out.length - 1].lines.push(line);
  });
  return out;
}

// Everything from the input heading up to the first answer-key heading.
function caseInput(text) {
  const all = sections(text);
  const start = all.findIndex((s) => INPUT_HEADING.test(s.heading));
  if (start === -1) return '';
  const picked = [];
  for (let i = start; i < all.length; i += 1) {
    if (i > start && KEY_HEADING.test(all[i].heading)) break;
    picked.push(i === start ? '' : all[i].heading, ...all[i].lines);
  }
  return picked.join('\n').split('\n')
    .filter((l) => !/^\*\(.*\)\*$/.test(l.trim()))
    .map((l) => l.replace(/\s*←.*$/, '').replace(/^>\s?/, ''))
    .join('\n').trim();
}

// The case metadata, then everything from the first answer-key heading after the input to the end of the file: a key
// can hold further level-2 headings (an implementation-plan key is a whole reference document). "Known failure" is left out.
function caseAnswerKey(text) {
  const all = sections(text);
  const input = all.findIndex((s) => INPUT_HEADING.test(s.heading));
  const start = all.findIndex((s, i) => i > input && KEY_HEADING.test(s.heading) && !/Case metadata/i.test(s.heading));
  const before = all.slice(0, input + 1).filter((s) => KEY_HEADING.test(s.heading));
  const after = start === -1 ? [] : all.slice(start).filter((s) => !/^##\s+Known failure/i.test(s.heading));
  return before.concat(after).map((s) => [s.heading, ...s.lines].join('\n')).join('\n').trim();
}

// A case whose right answer is a question is scored on a different rubric (CL1-CL4), which the sweep does not apply.
const expectsQuestion = (answerKey) => /should \*\*not\*\*|Ask a clarifying question first|must ask before/i.test(answerKey);

// cgm-s2: a case that states it has no scoring targets is generated for the pipeline, not scored.
const hasNoScoringTargets = (text) => /no D1-D7 scoring targets/i.test(text);

function fillJudgeTemplate(template, v) {
  const already = '(included in the story content above)';
  const values = {
    CASE_ID: v.caseId, CASE_CONTEXT: v.answerKey, INPUT: v.input, STORY_CONTENT: v.input,
    TEST_PLAN_SUMMARY: already, PR_DESCRIPTION: already, REVIEW_REPORT: already, OUTPUT: v.output,
  };
  return template.replace(/\{([A-Z_]+)\}/g, (whole, name) => (name in values ? String(values[name]) : whole));
}

// Nobody can answer in a one-shot run. The wording must not tell the model to pass anything it was given to check.
const NON_INTERACTIVE = [
  'This is a non-interactive, single-turn run: nobody can reply.',
  'Where the skill asks you to confirm or choose something, take your own recommended option, say which, and finish the complete output in this reply.',
  'If an earlier document the skill requires is not included below, assume it exists and passed.',
  'Judge every document that is included on its content and apply every check and gate to it as usual.',
  'If the request itself is too vague to act on, ask your clarifying question instead.',
].join(' ');

const nonInteractiveInput = (input) => NON_INTERACTIVE + '\n\n---\n\n' + input;

module.exports = { caseInput, caseAnswerKey, fillJudgeTemplate, nonInteractiveInput, expectsQuestion, hasNoScoringTargets };
