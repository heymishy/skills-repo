# Verification script: oiso-s2

Run by the owner after deployment.

1. Confirm `PLATFORM_TENANT_ID` is set on the production app and matches your tenant.
2. Signed in as yourself, open a feature from a product page, open one of its documents and add a comment. Expected: as before, and earlier comments are still shown.
3. Open the playback page. Expected: the same list as before.
4. Signed in with a second account in another tenant, open the same feature link. Expected: "Not found".
