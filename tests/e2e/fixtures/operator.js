'use strict';
// shot-s1: /signals is for the platform operator. Local test server only: playwright.config.js names this account in
// PLATFORM_OPERATORS.
const { _adminLogin, _adminSignupOnce } = require('./admin-credits-topup');

async function signInAsOperator(page) {
  await page.context().clearCookies(); // the sign-in form is only on the signed-out page
  if (!(await _adminLogin(page.request)) && !(await _adminSignupOnce(page.request)) && !(await _adminLogin(page.request))) {
    throw new Error('could not sign in as the platform operator');
  }
}

module.exports = { signInAsOperator };
