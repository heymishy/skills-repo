# Verification script: oiso-s1

Run by the owner after deployment.

1. Confirm `PLATFORM_TENANT_ID` is set on the production app and matches the operator's tenant.
2. Signed in as yourself, open an existing feature, send a message in its chat and confirm a stage. Expected: as before.
3. Open an older feature created from the command line. Expected: it opens.
4. Signed in with a second account in another tenant, paste a link to one of your features. Expected: "Not found".
