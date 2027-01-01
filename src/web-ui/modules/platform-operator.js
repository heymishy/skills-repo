'use strict';

// pas-s1 -- who runs the platform. This is NOT the tenant role: every new account is admin of its own tenant (tab-s1).
//
// PLATFORM_OPERATORS is a comma-separated list of provider-qualified entries, for example
//   github:some-login,email:owner@example.com
//   github:   matches a GitHub sign-in only
//   email:    matches a sign-in that proves the mailbox: magic link, or Google with a verified address
//   password: matches an email/password sign-in, on test and staging servers only (the address is never verified)
// An unset, empty or unreadable list means nobody is the operator.

const PREFIXES = ['github', 'email', 'password'];

function parseOperators(raw) {
  return String(raw || '').split(',').map(function(item) {
    const at = item.indexOf(':');
    if (at === -1) return null;
    const type = item.slice(0, at).trim().toLowerCase();
    const value = item.slice(at + 1).trim().toLowerCase();
    return PREFIXES.indexOf(type) !== -1 && value ? { type: type, value: value } : null;
  }).filter(Boolean);
}

// E2E_STAGING_AUTH_STUB_SECRET is set on test and staging only, never on production.
function passwordEntriesAllowed(env) {
  return env.NODE_ENV === 'test' || !!env.E2E_STAGING_AUTH_STUB_SECRET;
}

function entryMatches(entry, session, env) {
  const provider = session.authProvider;
  if (entry.value !== String(session.login).toLowerCase()) return false;
  if (entry.type === 'github') return provider === 'github';
  if (entry.type === 'email') return provider === 'magic-link' || (provider === 'google' && session.emailVerified === true);
  return provider === 'password' && passwordEntriesAllowed(env);
}

/**
 * True only for a signed-in session of a listed account. An impersonating session is never the operator.
 * @param {object} session
 * @param {object} [env]
 * @returns {boolean}
 */
function isOperator(session, env) {
  env = env || process.env;
  if (!session || !session.userId || !session.login) return false;
  if (session.impersonation && session.impersonation.active) return false;
  return parseOperators(env.PLATFORM_OPERATORS).some(function(entry) { return entryMatches(entry, session, env); });
}

module.exports = { isOperator, parseOperators };
