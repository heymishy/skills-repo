'use strict';

// gac-s10b2b2: the gates view's short memory of an unreadable rule file, so a reload within 10 seconds makes no new request while
// the file cannot be read. It holds only the class name and the time it was written, keyed by tenant, product (lower-cased) and
// login; never the token, never file text. Only the gates view uses it (never the confirm path, which never caches a failure).
// It lives in the server process: with more than one server, a refresh clears only that server's entry. The clock defaults to the
// real clock (a real clock is the safe default, so the stub-throws rule for injectable adapters does not apply).

const wording = require('./rule-file-wording');

const MAX_ENTRIES = 500;
const MAX_AGE_MS = 10000;
const entries = new Map();
let clock = () => Date.now();

function setClock(fn) { clock = typeof fn === 'function' ? fn : () => Date.now(); }

// JSON of the three parts, so no value (a delimiter, a newline, a NUL) can make two different triples one key.
function keyOf(tenantId, productId, login) {
  return JSON.stringify([String(tenantId), String(productId).toLowerCase(), String(login)]);
}
const usableLogin = (login) => typeof login === 'string' && login.length > 0;

function get(tenantId, productId, login) {
  if (!usableLogin(login)) return null;
  const key = keyOf(tenantId, productId, login);
  const entry = entries.get(key);
  if (!entry) return null;
  if (clock() - entry.at >= MAX_AGE_MS) { entries.delete(key); return null; }
  return entry.cls;
}

function set(tenantId, productId, login, unreadableClass) {
  if (!usableLogin(login)) return;
  const cls = Object.prototype.hasOwnProperty.call(wording.UNREADABLE, unreadableClass) ? unreadableClass : 'fetch-failed';
  const key = keyOf(tenantId, productId, login);
  entries.delete(key);
  if (entries.size >= MAX_ENTRIES) {
    let oldestKey = null; let oldestAt = Infinity;
    entries.forEach((v, k) => { if (v.at < oldestAt) { oldestAt = v.at; oldestKey = k; } });
    if (oldestKey !== null) entries.delete(oldestKey);
  }
  entries.set(key, { cls, at: clock() });
}

function clear(tenantId, productId, login) {
  if (!usableLogin(login)) return;
  entries.delete(keyOf(tenantId, productId, login));
}

function reset() { entries.clear(); }
function size() { return entries.size; }

module.exports = { get, set, clear, setClock, reset, size };
