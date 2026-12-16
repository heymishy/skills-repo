'use strict';
// dmg-s1: a described screen to an approved mock-up. Test plan:
// artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s1-described-screen-to-approved-mockup-test-plan.md
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SKILL = path.join(ROOT, 'skills', 'design', 'SKILL.md');
const TEMPLATE = path.join(ROOT, 'templates', 'design-mockup-shell.html');
const RUN = path.join(ROOT, 'tests', 'fixtures', 'design-mockup', 'recorded-run');
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (err) { failed++; console.log('  ✗ ' + name + '\n      ' + err.message); }
}
function assert(cond, message) { if (!cond) throw new Error(message); }
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

function mockupSection() {
  const text = read(SKILL);
  const start = text.indexOf('\n## Mock-up step');
  assert(start !== -1, 'skills/design/SKILL.md has no "## Mock-up step" section');
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return next === -1 ? rest : rest.slice(0, next + 3);
}
function mentions(words) {
  const section = mockupSection().toLowerCase();
  for (const w of words) assert(section.includes(w.toLowerCase()), 'mock-up section does not say "' + w + '"');
}

console.log('[dmg-s1] skill text');
test('AC1 reads the artefacts and states intent before drawing', () => mentions(['discovery', 'benefit metrics', 'decisions', 'earlier artefacts', 'before drawing anything', 'state the intent']));
test('AC2 records content and behaviour from the code, not its look', () => mentions(['content and behaviour', 'do not copy its current look']));
test('AC3 says when no code was available', () => mentions(['no code was available']));
test('AC4 bounded research with practice, problems and sources', () => mentions(['bounded side task', 'ux practice', 'problems with the current screen', 'sources']));
test('AC5 two or three options with trade-offs and one recommendation', () => mentions(['two or three options', 'best for', 'gives up', 'rests on', 'recommend one', 'design system']));
test('AC6 states, widths, reference folder and full path', () => mentions(['main, empty, error and mobile', 'reference/', 'full path', 'full-width, half-width and phone-width']));
test('AC7 a change saves a new copy', () => mentions(['plain words', 'new copy']));
test('AC8 approval records who, when, research and unchosen options', () => mentions(['approval.md', 'approved by', 'approved on', 'options not chosen', 'research.md']));
test('AC9 asks whether the options can be told apart', () => mentions(['tell the options apart', 'wrote the discovery']));
test('AC10 needs no web UI code', () => assert(!mockupSection().includes('src/web-ui'), 'mock-up section refers to src/web-ui'));
test('AC11 points at the one template and the file check', () => mentions(['templates/design-mockup-shell.html', 'scripts/check-mockup-file.js']));
test('AC12 stands aside where it cannot run', () => mentions(['read project files', 'start a side task', 'save files', 'not available here yet', 'draw no option', 'carry on']));

console.log('[dmg-s1] saved-file checker');
const checker = () => require(path.join(ROOT, 'scripts', 'check-mockup-file.js'));
const filled = (body) => read(TEMPLATE).replace('<!-- MOCKUP_BODY -->', () => body);
const rejects = (html, label) => {
  const r = checker().checkMockupFile(html);
  assert(r.ok === false && r.problems.length > 0, 'accepted: ' + label);
  return r.problems.map((p) => p.message).join(' | ');
};
const accepts = (html, label) => {
  const r = checker().checkMockupFile(html);
  assert(r.ok === true, label + ' rejected: ' + r.problems.map((p) => p.message).join(' | '));
};

test('template policy is exactly the spike recipe', () => {
  assert(read(TEMPLATE).includes('content="' + POLICY + '"'), 'template policy differs');
});
test('a file built from the template passes', () => accepts(filled('<section data-state="main"><h1>Orders</h1></section>'), 'filled template'));
test('missing, weakened or doubled policy is rejected', () => {
  const good = filled('<p>x</p>');
  assert(/policy/i.test(rejects(good.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''), 'no policy')), 'policy not named');
  rejects(good.replace("connect-src 'none'", 'connect-src *'), 'connect-src *');
  rejects(good.replace("default-src 'none'; ", ''), 'no default-src');
  rejects(good.replace('<!-- MOCKUP', '<!-- MOCKUP').replace('<p>x</p>', '<meta http-equiv="Content-Security-Policy" content="default-src *"><p>x</p>'), 'second policy');
});
test('a script or style before the policy is rejected', () => {
  rejects(filled('<p>x</p>').replace('<meta charset="utf-8">', '<meta charset="utf-8"><script>var a=1</script>'), 'script before policy');
});
test('outside addresses are rejected wherever they can load', () => {
  const bad = {
    src: '<img src="https://example.com/a.png">',
    protocolRelative: '<img src="//example.com/a.png">',
    unquoted: '<img src=http://example.com/a.png>',
    entity: '<a href="&#104;ttps://example.com">go</a>',
    href: '<a href="http://example.com">go</a>',
    action: '<form action="https://example.com/post"></form>',
    cssUrl: '<style>div{background:url(https://example.com/a.png)}</style>',
    inlineStyle: '<div style="background:url(\'//example.com/a.png\')"></div>',
    cssImport: '<style>@import "https://example.com/a.css";</style>',
    fetchCall: '<script>fetch("https://example.com/x")</script>',
    refresh: '<meta http-equiv="refresh" content="0;url=https://example.com">',
    base: '<base href="/elsewhere/">'
  };
  for (const [label, body] of Object.entries(bad)) rejects(filled(body), label);
});
test('a problem names its line', () => {
  const r = checker().checkMockupFile(filled('<p>one</p>\n<img src="https://example.com/a.png">'));
  assert(r.problems.some((p) => Number.isInteger(p.line) && p.line > 1), 'no line number');
});
test('data images and a web address in visible text are accepted', () => {
  accepts(filled('<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><p>See https://example.com for help</p><svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'data and text');
});
test('widths must be declared as positive whole numbers', () => {
  const good = filled('<p>x</p>');
  const meta = /<meta name="mockup-widths"[^>]*>/;
  assert(meta.test(good), 'template declares no widths');
  rejects(good.replace(meta, ''), 'no widths');
  rejects(good.replace(meta, '<meta name="mockup-widths" content="">'), 'empty widths');
  rejects(good.replace(meta, '<meta name="mockup-widths" content="1280,wide">'), 'non-numeric width');
});

console.log('[dmg-s1] recorded run');
const runFile = (name) => {
  const p = path.join(RUN, name);
  assert(fs.existsSync(p), 'recorded run has no ' + name);
  return read(p);
};
const htmlFiles = () => {
  assert(fs.existsSync(RUN), 'no recorded run at tests/fixtures/design-mockup/recorded-run/');
  return fs.readdirSync(RUN).filter((f) => f.endsWith('.html'));
};

test('AC1 intent is stated before the first option', () => {
  const t = runFile('transcript.md');
  const intent = t.indexOf('Intent I will judge options against');
  const option = t.indexOf('Option A');
  assert(intent !== -1 && option !== -1 && intent < option, 'intent not stated before the first option');
  for (const w of ['discovery', 'benefit metrics', 'decisions', 'earlier artefacts']) assert(t.slice(0, option).toLowerCase().includes(w), 'transcript does not name ' + w + ' as read');
});
test('AC4 research is saved with practice, problems and a source', () => {
  const r = runFile('research.md');
  assert(/^## .*practice/im.test(r), 'no practice part');
  assert(/^## .*problems/im.test(r), 'no current-problems part');
  assert(/^## sources[\s\S]*https?:\/\//im.test(r), 'no source');
});
test('AC5 options carry trade-offs and exactly one recommendation', () => {
  const o = runFile('options.md');
  const blocks = o.split(/^## Option /m).slice(1);
  assert(blocks.length === 2 || blocks.length === 3, 'expected two or three options, found ' + blocks.length);
  for (const b of blocks) for (const w of ['Best for:', 'Gives up:', 'Rests on:']) assert(b.includes(w), 'an option lacks ' + w);
  assert(blocks.filter((b) => /\(recommended\)/i.test(b.split('\n')[0])).length === 1, 'not exactly one recommended');
  assert(htmlFiles().filter((f) => /^option-[a-c]\.html$/.test(f)).length === blocks.length, 'each option needs its own file');
});
test('AC6 and AC11 every saved mock-up passes the file check', () => {
  const files = htmlFiles();
  assert(files.length > 0, 'no html files');
  for (const f of files) accepts(read(path.join(RUN, f)), f);
});
test('AC6 the approved file holds four states and three widths, path printed', () => {
  const approved = /Approved file:\s*(\S+\.html)/.exec(runFile('approval.md'));
  assert(approved, 'approval names no file');
  const html = runFile(approved[1]);
  for (const s of ['main', 'empty', 'error', 'mobile']) assert(html.includes('data-state="' + s + '"'), 'no ' + s + ' state');
  assert(/name="mockup-widths" content="\d+,\d+,\d+"/.test(html), 'three widths not declared');
  assert(new RegExp('[A-Za-z]:[\\\\/].*' + approved[1].replace('.', '\\.') + '|(^|\\s)/[^\\s]*' + approved[1].replace('.', '\\.'), 'm').test(runFile('transcript.md')), 'full path not printed');
});
test('AC7 a change saved a new copy and kept the old one', () => {
  const revisions = htmlFiles().filter((f) => /^chosen-v\d+\.html$/.test(f)).sort();
  assert(revisions.length >= 2, 'expected two revision files, found ' + revisions.length);
  assert(read(path.join(RUN, revisions[0])) !== read(path.join(RUN, revisions[1])), 'revisions are identical');
});
test('AC8 and AC9 the approval record is complete', () => {
  const a = runFile('approval.md');
  for (const re of [/Approved file:\s*\S+/, /Approved by:\s*\S+/, /Approved on:\s*\d{4}-\d{2}-\d{2}/, /Research:\s*research\.md/, /Options not chosen:\s*option-/, /Approver wrote the discovery:\s*(yes|no)\b/i, /## Can you tell the options apart\?\n+\S/]) {
    assert(re.test(a), 'approval record lacks ' + re.source);
  }
});
test('run.json states who answered, the time and the token count', () => {
  const j = JSON.parse(runFile('run.json'));
  assert(j.date && j.model && j.skillHash, 'date, model and skillHash required');
  assert(j.answers === 'person' || j.answers === 'scripted test input', 'answers must be "person" or "scripted test input"');
  assert(j.agentMinutes !== undefined && j.tokens !== undefined, 'time and tokens required');
  const hash = crypto.createHash('sha256').update(read(SKILL)).digest('hex');
  if (j.skillHash !== hash) console.log('      warning: the design skill has changed since this run (recorded ' + j.skillHash.slice(0, 8) + ', now ' + hash.slice(0, 8) + ')');
});

console.log('\n[dmg-s1] ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
