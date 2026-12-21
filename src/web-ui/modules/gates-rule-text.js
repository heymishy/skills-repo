'use strict';

// gac-s19: the organisation's own rule file text, shown as a closed disclosure at the bottom of the gates view's settings block.
// Display only: it interprets nothing (ADR-013) and makes no read (ADR-012); the text, the hash and the read time all come from the
// one resolved object of the page. Everything that came from a file is escaped (MC-SEC-01) and shown as plain text inside a pre
// element. It requires only escHtml from the shared shell, never the route module (a require cycle).

const { escHtml } = require('../utils/html-shell');

const FILE_NAME = 'governance/tenant-rules.json';
const SUMMARY = 'Rule file text (' + FILE_NAME + ')';
const OVER_LIMIT = 'The file text is not shown: the file is over the 10 KB limit.';

// Tokens only; no colour is added. The text wraps inside its own box and scrolls there if it must.
const RULE_TEXT_CSS = [
  '.gv .gv-rule-text{margin:12px 0}',
  '.gv .gv-rule-text summary{cursor:pointer;font-weight:600;color:var(--ink)}',
  '.gv .gv-rule-text p{margin:4px 0;overflow-wrap:anywhere}',
  '.gv .gv-rule-text pre{box-sizing:border-box;max-width:100%;margin:8px 0;padding:8px 12px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-all;background:var(--surface-2);border:1px solid var(--line);color:var(--ink);font-family:var(--mono);font-size:13px}',
].join('\n');

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function readTime(readAt) {
  const d = typeof readAt === 'number' && Number.isFinite(readAt) ? new Date(readAt) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
}

/**
 * The disclosure's HTML, or '' when this resolved object has no text to show.
 * Shown for state `file` with a text string, and for state `malformed` (with its text, or with the over limit sentence when text is null).
 */
function renderRuleText(resolved) {
  if (!isObject(resolved)) return '';
  const hasText = typeof resolved.text === 'string';
  const state = resolved.state;
  if (!(state === 'file' && hasText) && !(state === 'malformed' && (hasText || resolved.text === null))) return '';
  const line = (t) => '<p>' + escHtml(t) + '</p>';
  let out = '<details class="gv-rule-text" data-gv="rule-text"><summary>' + escHtml(SUMMARY) + '</summary>';
  if (state === 'file' && Number.isFinite(resolved.schemaVersion)) out += line('Schema version: ' + resolved.schemaVersion);
  if (typeof resolved.hash === 'string' && resolved.hash && resolved.hash !== 'none') out += line('Hash (SHA-256 of this text): ' + resolved.hash);
  const when = readTime(resolved.readAt);
  if (when) out += line('Read at: ' + when);
  if (hasText) out += '<pre tabindex="0" aria-label="' + escHtml('Text of ' + FILE_NAME) + '">' + escHtml(resolved.text) + '</pre>';
  else out += line(OVER_LIMIT);
  return out + '</details>';
}

module.exports = { renderRuleText, RULE_TEXT_CSS, SUMMARY, OVER_LIMIT };
