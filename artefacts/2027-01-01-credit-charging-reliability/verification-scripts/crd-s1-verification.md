# Verification script: crd-s1, reserve credits before each model call

Run by the owner after deployment, with an account that is not the operator.

1. Note the account's balance (the operator can see it on `/admin/credits`). Send one skill turn. Expected: the balance falls by one. (AC1)
2. Set the account's balance to 0 and send a turn. Expected: it is refused for insufficient credits. (AC1)
