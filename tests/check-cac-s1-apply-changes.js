'use strict';
// cac-s1: "Apply changes" on the story map must change the saved definition artefact.
// Asserts the file on disk, not just the response shape.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { realApplyCanvasEdits, handlePostCanvasEditHtml, _setHtmlSession } = require('../src/web-ui/routes/skills');

const FORMATS = {
  'A (## Epic / ### story)': '# Definition\n\n## Epic 1 — Core\n\n### s.1 — First story\nComplexity: 1\nBody one.\n\n### s.2 — Second story\nComplexity: 2\nBody two.\n',
  'B (flat ## story)': '# Definition\n\n## Epic structure\n\n| Epic | Slug |\n|---|---|\n| Epic 1: Core | core |\n\n## s.1 — First story\n**Epic:** core\nComplexity: 1\nBody one.\n\n## s.2 — Second story\n**Epic:** core\nComplexity: 2\nBody two.\n',
  'C (# Epic / # Story)': '# Epic 1: Core\n\n## Stories in this epic\n- s.1\n- s.2\n\n# Story s.1 — First story\nComplexity: 1\nBody one.\n\n# Story s.2 — Second story\nComplexity: 2\nBody two.\n'
};

let passed = 0, failed = 0;
function check(ok, label) { if (ok) passed++; else failed++; console.log((ok ? '  ✓ ' : '  ✗ ') + label); }

async function run(content, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cac-s1-'));
  const file = path.join(dir, 'definition.md');
  fs.writeFileSync(file, content, 'utf8');
  const session = { artefactPath: file, artefactContent: content };
  let error = null, result = null;
  try { result = await realApplyCanvasEdits(session, body); } catch (e) { error = e; }
  const disk = fs.readFileSync(file, 'utf8');
  fs.rmSync(dir, { recursive: true, force: true });
  return { disk, result, error, session };
}

// Position of a story's heading (not its mention in an epic's story list).
const heading = (md, title) => md.search(new RegExp('^#{1,3} .*' + title, 'm'));
const reorder = { pendingReorder: [{ cardId: 'epic-1_s.2', epicId: 'epic-1', phaseId: 'phase-1', newIndex: 0 }], pendingAdds: [] };
const add = { pendingReorder: [], pendingAdds: [{ cardId: 'epic-1_op_1', epicId: 'epic-1', phaseId: 'phase-1', title: 'Added from the map' }] };
const unknown = { pendingReorder: [{ cardId: 'epic-1_s.9', epicId: 'epic-1', phaseId: 'phase-1', newIndex: 0 }], pendingAdds: [] };

(async () => {
  for (const [name, md] of Object.entries(FORMATS)) {
    console.log('\nFormat ' + name);
    const r = await run(md, reorder);
    const second = heading(r.disk, 'Second story'), first = heading(r.disk, 'First story');
    check(!r.error && second !== -1 && second < first, 'AC1 reorder is saved to disk');
    check(r.disk.includes('Body one.') && r.disk.includes('Body two.'), 'AC1 story bodies are kept');
    check(r.result && r.result.artefactContent === r.disk && r.session.artefactContent === r.disk, 'AC3 response and session match the disk');
    const a = await run(md, add);
    check(!a.error && heading(a.disk, 'Added from the map') > heading(a.disk, 'Second story'), 'AC2 added story is saved after existing ones');
    const u = await run(md, unknown);
    check(!!u.error && u.disk === md, 'AC4 an edit that cannot be applied fails and changes nothing');
  }
  console.log('\nOther cases');
  const md = FORMATS['A (## Epic / ### story)'];
  const wrongEpic = { pendingReorder: [], pendingAdds: [{ cardId: 'x', epicId: 'epic-7', phaseId: 'phase-1', title: 'T' }] };
  const w = await run(md, wrongEpic);
  check(!!w.error && w.disk === md, 'AC4 unknown epic fails and changes nothing');
  const prose = await run('# Notes\n\nNo epics here.\n', add);
  check(!!prose.error && prose.disk === '# Notes\n\nNo epics here.\n', 'AC4 unreadable format fails and changes nothing');
  let noPath = null;
  try { await realApplyCanvasEdits({ artefactPath: null, artefactContent: md }, add); } catch (e) { noPath = e; }
  check(!!noPath, 'AC4 no saved artefact fails');
  const evil = await run(md, { pendingReorder: [], pendingAdds: [{ cardId: 'x', epicId: 'epic-1', phaseId: 'phase-1', title: 'One\n## Epic 9 — injected' }] });
  check(!evil.error && !/^## Epic 9/m.test(evil.disk), 'NFR a title cannot create a heading');
  const both = await run(md, { pendingAdds: add.pendingAdds, pendingReorder: [{ cardId: 'epic-1_op_1', epicId: 'epic-1', phaseId: 'phase-1', newIndex: 0 }] });
  check(!both.error && heading(both.disk, 'Added from the map') < heading(both.disk, 'First story'), 'AC1+AC2 an added story can be moved in the same apply');
  const crlf = await run(md.replace(/\n/g, '\r\n'), reorder);
  check(!crlf.error && !/[^\r]\n/.test(crlf.disk), 'Windows line endings are kept');

  // AC4 through the route: a failed apply records no audit entry.
  const session = { skillName: 'definition', turns: [], artefactContent: md, artefactPath: null, phaseModel: [{ name: 'P1', isCurrent: true }] };
  _setHtmlSession('cac-s1-route', session);
  const req = new (require('stream').Readable)({ read() {} });
  req.session = { accessToken: 't' };
  req.params = { name: 'definition', id: 'cac-s1-route' };
  req.headers = { 'content-type': 'application/json' };
  req.body = unknown;
  req.push(JSON.stringify(unknown)); req.push(null);
  let status = null;
  await handlePostCanvasEditHtml(req, { writeHead(s) { status = s; }, setHeader() {}, end() {} });
  check(status === 500 && !(session.auditLog && session.auditLog.length), 'AC4 route returns an error and records no audit entry');

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
