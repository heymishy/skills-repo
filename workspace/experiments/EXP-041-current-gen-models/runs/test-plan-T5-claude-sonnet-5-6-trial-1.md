## Entry condition check

> ❌ **Entry condition not yet met: no review report**
> I have the story (CHK-2.1, 4 ACs in Given/When/Then), but nothing showing it passed `/review`. I can't open the repo from here.
>
> Please paste the review report (PASS, no unresolved HIGH findings), or run `/review` first.

I haven't written the test plan or verification script, and pipeline state is unchanged.

## Check these in the review

1. **AC4 can't be met as written.** It records "the transaction reference" when the gateway hasn't responded, so there may be no gateway reference yet. Suggested wording: *"…and an application-generated payment reference, sent to the gateway with the request, is recorded for reconciliation."* This depends on the SDK accepting a merchant reference.
2. **Card data path is ambiguous.** The architecture notes allow "direct card data", and hosted fields are used only "where available". If the server can receive raw card data, the logging and persistence tests must cover much more. Which configuration applies?
3. **AC3 may sit inside the gateway's iframe.** With hosted fields, the SDK may control the Luhn check and error message. I'd expect to need a real-browser test against the sandbox, so is Playwright, Cypress or similar configured?
4. **Possibly missing behaviour.** No AC covers a declined card, a double submission, or a pending payment that later succeeds or fails. These may belong in other stories.

## To write the plan, send me

- **The review report.**
- **The `scripts` block from `package.json`**, so I use your actual test runner. Mention any E2E tool too.
- **Test data:** I suggest option 6 (mixed):

| Coverage | Data |
|---|---|
| AC1 | Gateway sandbox test cards |
| AC2, NFR-SEC-1 | Sandbox or synthetic values, with a distinctive CVV and expiry to avoid false matches when scanning the database and logs |
| AC3 | A synthetic number that fails the Luhn check |
| AC4 | A mocked gateway that delays past 10 seconds, with a controlled clock where possible |

Reply **"agreed"** to the test data or tell me what to change, and say whether any AC seems untestable to you.