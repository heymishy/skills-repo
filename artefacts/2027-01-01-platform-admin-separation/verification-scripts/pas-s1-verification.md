# Verification script: pas-s1, separate the platform operator from a tenant admin

Run by the owner after deployment, with `PLATFORM_OPERATORS` already set.

1. Sign in with GitHub as the listed login and open `/admin/credits`. Expected: the page opens. (AC4)
2. In a private window, sign up with a new email address and password, then open `/admin/credits`, `/admin/impersonate` and `/admin/mock-gateway`. Expected: each is refused. (AC1)
3. In that window, open Settings. Expected: no other customer's address, balance or plan. (AC2)
4. Still in that window, invite a team member. Expected: it works. (AC6)
