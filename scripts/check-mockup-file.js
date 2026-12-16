#!/usr/bin/env node
'use strict';
// dmg-s1: checks one saved mock-up file. It must carry the content security policy from
// templates/design-mockup-shell.html (the one place it is written, ADR-028), declare its widths,
// and name no outside address anywhere a browser would load or follow it.
// This reads text. An address a script assembles while running is not seen here; the policy blocks it.
const fs = require('fs');
const path = require('path');

const TEMPLATE = path.join(__dirname, '..', 'templates', 'design-mockup-shell.html');
const TAG_RE = /<[a-zA-Z][^\s/>]*(?:"[^"]*"|'[^']*'|[^'">])*>/g;
const ADDRESS_ATTRS = ['src', 'href', 'action', 'formaction', 'poster', 'data', 'srcset', 'xlink:href', 'background', 'ping'];
const NAMESPACES = /^https?:\/\/www\.w3\.org\/(2000\/svg|1999\/xlink|1999\/xhtml|1998\/Math\/MathML)$/;

function attributes(tag) {
  const out = {};
  const body = tag.replace(/^<[^\s/>]+/, '').replace(/\/?>$/, '');
  const re = /([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const value = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] || '';
    out[m[1].toLowerCase()] = decode(value);
  }
  return out;
}

function decode(value) {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&colon;/gi, ':')
    .replace(/&sol;/gi, '/');
}

function isOutside(value) {
  const v = value.replace(/[\t\r\n]/g, '').trim();
  return /^(https?:|wss?:|ftp:)/i.test(v) || /^[\\/]{2}/.test(v);
}

function cssAddresses(css) {
  const found = [];
  const re = /url\(\s*(["']?)([^"')]*)\1\s*\)|@import\s+(["'])([^"']*)\3/gi;
  let m;
  while ((m = re.exec(css)) !== null) {
    const value = m[2] !== undefined ? m[2] : m[4];
    if (isOutside(value)) found.push({ index: m.index, value });
  }
  return found;
}

function templatePolicy() {
  const html = fs.readFileSync(TEMPLATE, 'utf8');
  const tags = html.match(TAG_RE) || [];
  const meta = tags.map(attributes).find((a) => (a['http-equiv'] || '').toLowerCase() === 'content-security-policy');
  if (!meta) throw new Error('The template has no content security policy: ' + TEMPLATE);
  return meta.content;
}

function checkMockupFile(html) {
  const problems = [];
  // Comments are blanked, newlines kept, so line numbers stay true.
  const text = String(html).replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
  const lineAt = (i) => text.slice(0, i).split('\n').length;
  const add = (index, message) => problems.push({ line: index === null ? null : lineAt(index), message });

  const blocks = [];
  const markup = text.replace(/(<(script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*>)([\s\S]*?)(<\/\2\s*>)/gi, (all, open, name, body, close, offset) => {
    blocks.push({ name: name.toLowerCase(), body, offset: offset + open.length });
    return open + body.replace(/[^\n]/g, ' ') + close;
  });

  const policies = [];
  let widths = null;
  let firstActive = null;
  let m;
  TAG_RE.lastIndex = 0;
  const tagRe = new RegExp(TAG_RE.source, 'g');
  while ((m = tagRe.exec(markup)) !== null) {
    const name = /^<([^\s/>]+)/.exec(m[0])[1].toLowerCase();
    const attrs = attributes(m[0]);
    const equiv = (attrs['http-equiv'] || '').toLowerCase();
    if (equiv === 'content-security-policy') policies.push({ index: m.index, value: attrs.content || '' });
    if (equiv === 'refresh') add(m.index, 'A refresh tag can send the page to another address');
    if (name === 'base') add(m.index, 'A base tag changes where addresses point');
    if (name === 'meta' && attrs.name === 'mockup-widths') widths = { index: m.index, value: attrs.content || '' };
    if (firstActive === null && ['script', 'style', 'link', 'img', 'iframe'].includes(name)) firstActive = m.index;
    for (const key of ADDRESS_ATTRS) {
      if (attrs[key] === undefined) continue;
      const values = key === 'srcset' ? attrs[key].split(',').map((s) => s.trim()) : [attrs[key]];
      if (values.some(isOutside)) add(m.index, 'Outside address in ' + key + ' on <' + name + '>');
    }
    if (attrs.style && cssAddresses(attrs.style).length) add(m.index, 'Outside address in a style attribute');
    for (const key of Object.keys(attrs)) {
      if (key.startsWith('on') && /(https?:|wss?:)\/\//i.test(attrs[key])) add(m.index, 'Outside address in ' + key);
    }
  }

  for (const block of blocks) {
    if (block.name === 'style') {
      for (const hit of cssAddresses(block.body)) add(block.offset + hit.index, 'Outside address in a style sheet');
    } else {
      const re = /(?:https?|wss?):\/\/[^\s"'`)]*|(?<=["'`])\/\/[A-Za-z0-9-]+\.[^\s"'`]*/gi;
      let hit;
      while ((hit = re.exec(block.body)) !== null) {
        if (!NAMESPACES.test(hit[0])) add(block.offset + hit.index, 'Outside address in a script');
      }
    }
  }

  const expected = templatePolicy();
  if (policies.length === 0) add(null, 'No content security policy');
  else if (policies.length > 1) add(policies[1].index, 'More than one content security policy');
  else if (policies[0].value !== expected) add(policies[0].index, 'The content security policy differs from the template');
  else if (firstActive !== null && firstActive < policies[0].index) add(firstActive, 'Content comes before the content security policy, so the policy does not cover it');

  if (!widths) add(null, 'No declared widths (meta name="mockup-widths")');
  else if (!/^\s*[1-9]\d*(\s*,\s*[1-9]\d*)*\s*$/.test(widths.value)) add(widths.index, 'Declared widths must be positive whole numbers');

  return { ok: problems.length === 0, problems };
}

module.exports = { checkMockupFile };

if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('Usage: node scripts/check-mockup-file.js <mock-up.html> [...]');
    process.exit(2);
  }
  let bad = 0;
  for (const file of files) {
    const result = checkMockupFile(fs.readFileSync(file, 'utf8'));
    console.log((result.ok ? 'OK   ' : 'FAIL ') + file);
    for (const p of result.problems) console.log('  ' + (p.line ? 'line ' + p.line + ': ' : '') + p.message);
    if (!result.ok) bad++;
  }
  process.exit(bad ? 1 : 0);
}
