#!/usr/bin/env node
'use strict';
// cgm-s6: token counts per story from local Claude Code session logs. Standalone: no dependencies, no network.
// Writes counts, story and feature ids, model names and dates only; never message text, tool input or paths.
//   node story-token-usage.js [--repo skills-repo] [--logs ~/.claude/projects] [--out story-token-usage.csv]
const fs = require('fs');
const os = require('os');
const path = require('path');

const FIELDS = ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'];
const SAFE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;
const ARTEFACT = /artefacts\/(\d{4}-\d{2}-\d{2}-[a-z0-9-]+)(?:\/(?:stories|test-plans|dor|dod|review|plans|verification-scripts)\/([A-Za-z0-9._-]+?)\.md)?/;
const SUFFIX = /-(test-plan|dor-contract|dor|dod|review-\d+|implementation-plan|plan|verification)$/;

const logFiles = (dir) => {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return []; }
  return entries.flatMap((e) => (e.isDirectory() ? logFiles(path.join(dir, e.name)) : e.name.endsWith('.jsonl') ? [path.join(dir, e.name)] : []));
};

function touched(message) {
  const blocks = Array.isArray(message && message.content) ? message.content : [];
  for (const b of blocks) {
    if (b.type !== 'tool_use') continue;
    const m = JSON.stringify(b.input || {}).replace(/\\\\/g, '/').match(ARTEFACT);
    if (m) return { feature: m[1], story: m[2] ? m[2].replace(SUFFIX, '') : '' };
  }
  return null;
}

function collect(logs, repo) {
  const replies = new Map();
  for (const file of logFiles(logs).sort()) {
    let last = null; // the artefact last touched in this session
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      let e;
      try { e = JSON.parse(line); } catch (_) { continue; }
      if (!e || !e.message || !e.message.usage) continue;
      const cwd = String(e.cwd || '').replace(/\\/g, '/');
      if (!cwd.split('/').includes(repo)) continue;
      last = touched(e.message) || last;
      const tree = cwd.match(/\/\.worktrees\/([^/]+)/);
      const branch = String(e.gitBranch || '').match(/^(?:feature|fix|chore)\/(.+)$/);
      const named = (tree && tree[1]) || (branch && branch[1]) || '';
      const by = tree ? 'worktree' : branch ? 'branch' : last ? 'artefact' : 'none';
      const story = named || (last && last.story) || '';
      const feature = last && (!named || last.story === named) ? last.feature : '';
      const key = e.message.id || e.requestId || e.uuid;
      const r = replies.get(key) || { usage: {} };
      // one reply spans several lines; keep the largest figure seen for each field
      FIELDS.forEach((f) => { r.usage[f] = Math.max(r.usage[f] || 0, Number(e.message.usage[f]) || 0); });
      Object.assign(r, { feature, story, by, model: e.message.model || '', date: String(e.timestamp || '').slice(0, 10), session: e.sessionId || file });
      replies.set(key, r);
    }
  }
  return replies;
}

function toCsv(replies) {
  const rows = new Map();
  for (const r of replies.values()) {
    if (!FIELDS.some((f) => r.usage[f])) continue; // failed requests log a reply with no usage
    const cells = [r.feature, r.story, r.by, r.model, r.date].map((v) => (SAFE.test(v) ? v : ''));
    const key = cells.join(',');
    const row = rows.get(key) || { replies: 0, sessions: new Set(), sums: FIELDS.map(() => 0) };
    row.replies += 1;
    row.sessions.add(r.session);
    FIELDS.forEach((f, i) => { row.sums[i] += r.usage[f]; });
    rows.set(key, row);
  }
  const head = 'feature,story,attributed_by,model,date,replies,sessions,input_tokens,output_tokens,cache_write_tokens,cache_read_tokens';
  return [head, ...[...rows.keys()].sort().map((k) => { const v = rows.get(k); return [k, v.replies, v.sessions.size, ...v.sums].join(','); })].join('\n') + '\n';
}

if (require.main === module) {
  const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt; };
  const replies = collect(arg('logs', path.join(os.homedir(), '.claude', 'projects')), arg('repo', 'skills-repo'));
  const out = arg('out', 'story-token-usage.csv');
  fs.writeFileSync(out, toCsv(replies));
  const dates = [...replies.values()].map((r) => r.date).filter(Boolean).sort();
  console.log(replies.size + ' replies' + (dates.length ? ' from ' + dates[0] + ' to ' + dates[dates.length - 1] : ' (check --repo names your repository folder)') + '; wrote ' + out);
}

module.exports = { collect, toCsv };
