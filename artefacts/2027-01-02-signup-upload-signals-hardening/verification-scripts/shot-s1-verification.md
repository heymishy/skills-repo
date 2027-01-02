# Verification script: shot-s1

Run by the owner after deployment.

1. Signed out, open `/api/signals`. Expected: refused.
2. Signed in as the operator, open `/signals`. Expected: the page loads as before.
3. Try to sign up with a value that is not an email address. Expected: refused.
