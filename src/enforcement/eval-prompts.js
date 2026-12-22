'use strict';

// gac-s8b: pure helpers that cut the operator input, the case context, the judge prompt and the rubric out of the
// evaluation files, and fill the judge prompt. They are copied from scripts/run-model-sweep.js (which cannot be required:
// it runs its main on load) so this story cannot break the sweeps; tests/check-gac-s8b-model-runner.js (N2) reads the sweep
// as text and fails if the lines that fill the judge prompt move. Differences from the copies: line endings are turned
// into LF first, every occurrence of a placeholder is filled (not only the first), and the text put in place of a
// placeholder is never read as a pattern. No network, no environment, no files: text in, text out.

const toLf = (s) => String(s).replace(/\r\n/g, '\n');

// The text of the blockquote that follows the "Operator input" heading, up to the next heading. '' when there is none.
function extractOperatorInput(caseContent) {
  const lines = toLf(caseContent).split('\n');
  let inSection = false;
  let collecting = false;
  let inCodeFence = false;
  const inputLines = [];
  for (const line of lines) {
    if (/^##\s+Operator input/i.test(line)) { inSection = true; continue; }
    if (inSection) {
      if (/^```/.test(line)) inCodeFence = !inCodeFence;
      if (!inCodeFence && /^##[^#]/.test(line)) break;
      if (line.startsWith('>')) collecting = true;
      if (collecting) inputLines.push(line.replace(/^>\s?/, ''));
    }
  }
  return inputLines.join('\n').trim();
}

function hasOperatorInputHeading(caseContent) {
  return toLf(caseContent).split('\n').some((l) => /^##\s+Operator input/i.test(l));
}

// The "Expected" or "Scoring note" part of a case file, shown to the judge as context.
function extractJudgeContext(caseContent) {
  const lines = toLf(caseContent).split('\n');
  let collecting = false;
  const contextLines = [];
  for (const line of lines) {
    if (/^##\s+Expected/i.test(line) || /^##\s+Scoring note/i.test(line)) { collecting = true; }
    if (collecting && /^##\s+Known failure/i.test(line)) break;
    if (collecting) contextLines.push(line);
  }
  return contextLines.join('\n').trim();
}

// The judge prompt template: the fenced block after the "Judge prompt" heading. null when there is none.
function extractJudgePrompt(evalContent) {
  const text = toLf(evalContent);
  const fenceStart = text.indexOf('## Judge prompt');
  if (fenceStart === -1) return null;
  const after = text.slice(fenceStart);
  const match = after.match(/```[\s\S]*?\n([\s\S]*?)```/);
  return match ? match[1].trim() : null;
}

// Everything before the judge prompt, sent as the judge's system prompt. null when it is too short to be a rubric.
function extractJudgeRubric(evalContent) {
  const text = toLf(evalContent);
  const idx = text.indexOf('## Judge prompt');
  if (idx === -1) return null;
  const rubric = text.slice(0, idx).trim();
  return rubric.length >= 500 ? 'You are an expert evaluator. Use the following evaluation specification when scoring model responses:\n\n' + rubric : null;
}

// The first balanced JSON object in a text, or null. Braces inside string values do not count.
function extractFirstJson(text) {
  text = String(text);
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escaped) { escaped = false; continue; }
    if (ch === '\\' && inString) { escaped = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (!inString) {
      if (ch === '{') depth++;
      else if (ch === '}' && --depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

// The distinct upper-case placeholders of a template, for example ['{CASE_ID}', '{OUTPUT}'].
function findPlaceholders(template) {
  return Array.from(new Set(String(template).match(/\{[A-Z][A-Z_]*\}/g) || []));
}

const KNOWN = ['{CASE_ID}', '{CASE_CONTEXT}', '{OUTPUT}', '{INPUT}'];

// Fills the four known placeholders in one pass, so text put in is never read again as a placeholder.
function fillJudgePrompt(template, values) {
  const map = { '{CASE_ID}': values.caseId, '{CASE_CONTEXT}': values.caseContext, '{OUTPUT}': values.output, '{INPUT}': values.input };
  return String(template).replace(/\{(CASE_ID|CASE_CONTEXT|OUTPUT|INPUT)\}/g, (m) => String(map[m] === undefined ? '' : map[m]));
}

// The dimension ids a judge prompt asks for in its JSON schema, for example ['D1', 'D2'] from "d1_thing": <0.0-1.0>.
function judgeDimensions(template) {
  const found = [];
  const re = /"([A-Za-z]+\d+)(?:_[A-Za-z0-9_]*)?"\s*:\s*</g;
  let m;
  while ((m = re.exec(String(template))) !== null) {
    const id = m[1].toUpperCase();
    if (!found.includes(id)) found.push(id);
  }
  return found;
}

module.exports = { extractOperatorInput, hasOperatorInputHeading, extractJudgeContext, extractJudgePrompt, extractJudgeRubric, extractFirstJson, findPlaceholders, fillJudgePrompt, judgeDimensions, KNOWN_PLACEHOLDERS: KNOWN };
