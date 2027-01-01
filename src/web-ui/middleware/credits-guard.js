'use strict';

// credits-guard.js — middleware to enforce credit balance before each turn (lab-s3.3).
// crd-s1: reserves the turn's credits via credits.js; returns HTTP 402 when the balance does not cover them.
// Audit-logs every blocked request with `credits_balance_check` event (AC6).
// Must be mounted AFTER session auth so req.session.tenantId is available (AC5).
//
// d4 (NFR-security review, AC1/AC5): the admin bypass now reads the EFFECTIVE
// role via isEffectivelyAdmin() (modules/impersonation.js) instead of a raw,
// direct equality check against the cached session role field. Behaviourally
// identical today (D1's
// session swap already overwrites req.session.role to the target's role during
// an active impersonation, so the raw check happened to read the correct
// value) -- this closes the one remaining role-gate in the codebase that was
// not routed through the same canonical, audited helper as every other
// effective-role check (dashboard.js, journey.js, settings.js), removing the
// fragility flagged during this story's exhaustive AC1 enumeration: a future
// change to the swap mechanism that stops mutating session.role directly
// would otherwise silently reintroduce a privilege leak here with no test to
// catch it. See decisions.md (d4 AC1/AC5 finding).
//
// rapp-s1 (fix-forward, found via this story's own PR deploy): fjcv-s1's
// ideate-first E2E path needs 12 real /turn submissions (5 ideate lens turns
// + 7 pipeline stages) from a single fresh signup, but ftcg-s1's free-tier
// grant is only 10 credits (CREDITS_FREE_TIER_GRANT) at 1 credit/turn
// (TURN_CREDIT_COST) -- the 11th turn (test-plan) got a real 402 on real
// staging, failing the smoke-test job that gates promote-to-prod. The
// bypass below mirrors the exact double-gate pattern every other staging-
// only test bypass in this codebase already uses (dss-s1's
// _isTestEndpointAllowed, serlb-s1's rate-limit bypass, nis-s1's named-
// identity stub, bjs-s1's webhook stub): a caller-chosen tenantId alone
// grants nothing -- it must ALSO be unmistakably synthetic (e2e- prefixed)
// AND the request must carry the matching E2E_STAGING_AUTH_STUB_SECRET
// header, a staging CI secret never set on production and never known to a
// real signup. A real user signing up with an e2e--prefixed email gets no
// benefit from this alone.
const crypto = require('crypto');
const { getBalance, reserveCredits, refundCredits } = require('../modules/credits');
const { isOperator } = require('../modules/platform-operator');

const _BYPASS_SECRET_ENV_VAR = 'E2E_STAGING_AUTH_STUB_SECRET';
const _BYPASS_HEADER_NAME    = 'x-e2e-test-endpoint-bypass';

function _creditsGuardBypassRequested(req, tenantId) {
  if (!tenantId || !/^e2e-/i.test(tenantId)) return false;
  const secret = process.env[_BYPASS_SECRET_ENV_VAR] || '';
  if (!secret) return false;
  const supplied = (req.headers && req.headers[_BYPASS_HEADER_NAME]) || '';
  const suppliedBuf = Buffer.from(String(supplied));
  const secretBuf    = Buffer.from(secret);
  if (suppliedBuf.length !== secretBuf.length) return false;
  return crypto.timingSafeEqual(suppliedBuf, secretBuf);
}

/** The credits one turn costs. Read per request, not cached at module load. */
function turnCost() {
  const cost = parseInt(process.env.TURN_CREDIT_COST || '1', 10);
  return cost >= 0 ? cost : 1;
}

/**
 * creditsGuard — reserve the turn's credits before the turn handler runs (crd-s1).
 * Returns 402 with topUpUrl when the balance does not cover the turn; the 402 body is exactly
 * { "error": "Insufficient credits", "topUpUrl": "/settings/billing" }. On success the reservation is left on
 * req.creditReservation: the turn handler sets `used` when it keeps a model response, and the caller must call
 * settleCredits(req) when the handler has finished, which refunds a reservation that was not used.
 *
 * @param {object} req
 * @param {object} res
 * @param {Function} next
 */
async function creditsGuard(req, res, next) {
  // pas-s1: only the platform operator skips the credit check (arl-s2 let any admin, which is every new account).
  // An impersonating operator is not the operator here, so the target's credits apply (d4).
  if (isOperator(req.session)) {
    return next();
  }
  const tenantId = req.session && req.session.tenantId;
  if (_creditsGuardBypassRequested(req, tenantId)) {
    return next();
  }
  const cost = turnCost();
  let reserved;
  try {
    reserved = await reserveCredits(tenantId, cost);
  } catch (err) {
    console.error('credits_reserve_failed', { tenantId, amount: cost, error: err.message });
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Could not check your credits. Please try again.' }));
    return;
  }
  if (!reserved) {
    const balance = await getBalance(tenantId).catch(() => null); // for the log only, on refused turns only
    console.info('credits_balance_check', { tenantId, balance, cost, result: 'blocked' });
    res.writeHead(402, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Insufficient credits', topUpUrl: '/settings/billing' }));
    return;
  }
  req.creditReservation = { tenantId, cost, used: false, settled: false };
  next();
}

/** Refund the request's reservation unless the turn used it. Never throws. */
async function settleCredits(req) {
  const held = req.creditReservation;
  if (!held || held.used || held.settled) return;
  held.settled = true;
  try {
    await refundCredits(held.tenantId, held.cost);
    console.info('credits_refunded', { tenantId: held.tenantId, amount: held.cost });
  } catch (err) {
    console.error('credits_refund_failed', { tenantId: held.tenantId, amount: held.cost, error: err.message });
  }
}

module.exports = { creditsGuard, settleCredits };
