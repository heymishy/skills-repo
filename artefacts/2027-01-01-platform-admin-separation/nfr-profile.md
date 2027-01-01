# Non-functional requirements profile: platform admin separation (pas-s1)

**Status:** Verified at 2027-01-02

- **Security:** Platform pages and actions fail closed. Operator identity comes from the sign-in provider and account, never from tenant role. Denials are logged.
- **Performance:** None identified.
- **Accessibility:** No visual change beyond hiding controls from non-operators.
- **Audit:** Existing admin audit logging unchanged.
- **Data classification:** Confidential (customer email addresses, credit balances, plan state).
- **Compliance clauses:** None identified. Whether any customer data was actually exposed in production is not yet known.
