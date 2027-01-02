# Implementation plan: shot-s1

1. Write the failing tests.
2. Require an email address at signup and sign-in.
3. Require a plain file name and the journey's tenant for reference uploads.
4. Put the signals routes behind `requireOperator`.
5. Update the tests that relied on open access; run the full suite.
