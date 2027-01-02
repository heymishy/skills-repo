'use strict';
// oiso-s1: one check, run by the router before any handler, for every path that carries a journey or session ID, so a
// new route under these prefixes is covered without remembering to guard it. Handlers keep their own stricter checks.
const { requireJourneyAccess, POLICY } = require('./journey-access');

const JOURNEY_PATHS = [/^\/(?:api\/)?journey\/([^/]+)/, /^\/api\/board\/journey\/([^/]+)/, /^\/gates\/work\/([^/]+)/];
const SESSION_PATH = /^\/(?:api\/)?skills\/[^/]+\/sessions\/([^/]+)\/([^/]+)/;
const SESSION_READS = ['commit-preview', 'complete', 'result', 'state']; // same tenant; every other action is owner only
const SESSION_EXEMPT = ['next', 'answer'];                              // redirect and retired page; no session data
const KEEPS_403 = ['turn', 'state', 'commit'];

// Some routes decode the ID and some do not, so look up both forms.
async function find(raw, lookup) {
  let decoded = raw;
  try { decoded = decodeURIComponent(raw); } catch (_) { /* keep the raw form */ }
  return (await lookup(raw)) || (decoded === raw ? null : lookup(decoded));
}

function firstSet(a, b) { return a != null ? a : (b != null ? b : null); }

/**
 * @returns {Promise<null|{status: number, resourceTenantId: string|null}>} null when the request may continue: the
 * caller is signed out (the route's own sign-in check answers), the path has no ID, or nothing has that ID.
 */
async function refusalFor(pathname, session, lookups) {
  if (!session || !session.accessToken) return null;
  let subject = null;
  let policy = POLICY.TENANT;
  let status = 404;

  const onSession = SESSION_PATH.exec(pathname);
  if (onSession) {
    const action = onSession[2];
    if (SESSION_EXEMPT.indexOf(action) !== -1) return null;
    const record = await find(onSession[1], lookups.getSession);
    if (!record) return null;
    const journey = record.journeyId ? lookups.getJourney(record.journeyId) : null;
    // A session opened by a tenant stays that tenant's, whatever its journey says.
    if (record.tenantId != null && record.tenantId !== session.tenantId) {
      subject = record;
    } else {
      subject = {
        ownerId: firstSet(journey && journey.ownerId, record.ownerId),
        tenantId: firstSet(journey && journey.tenantId, record.tenantId)
      };
    }
    if (SESSION_READS.indexOf(action) === -1) policy = POLICY.OWNER;
    if (KEEPS_403.indexOf(action) !== -1) status = 403;
  } else {
    let match = null;
    for (const re of JOURNEY_PATHS) { match = match || re.exec(pathname); }
    if (!match) return null;
    subject = await find(match[1], lookups.getJourney);
    if (!subject) return null;
  }

  try {
    requireJourneyAccess(subject, session, policy);
    return null;
  } catch (_) {
    return { status: status, resourceTenantId: subject.tenantId == null ? null : subject.tenantId };
  }
}

module.exports = { refusalFor };
