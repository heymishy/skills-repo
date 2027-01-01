# Non-functional requirements profile: credit charging reliability (crd-s1)

- **Security:** A tenant can only change its own balance; the tenant comes from the session.
- **Performance:** No extra database round trip before a successful turn.
- **Accessibility:** None identified.
- **Audit:** Refunds and failures are logged.
- **Data classification:** Confidential (credit balances).
- **Compliance clauses:** None identified.
