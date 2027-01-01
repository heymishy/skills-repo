'use strict';

// pas-s1 -- gate for platform-wide routes (cross-tenant data). Tenant-scoped admin routes use require-admin.js.

const { isOperator } = require('../modules/platform-operator');

function requireOperator(req, res, next) {
  if (isOperator(req.session)) return next();
  console.warn('operator_access_denied', {
    personId: (req.session && req.session.userId) || null,
    tenantId: (req.session && req.session.tenantId) || null,
    timestamp: new Date().toISOString()
  });
  res.writeHead(403, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Forbidden' }));
}

module.exports = { requireOperator };
