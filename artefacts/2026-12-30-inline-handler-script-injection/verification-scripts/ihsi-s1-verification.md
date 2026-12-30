# Verification script: names must not run as script (ihsi-s1)

**Before you start:** sign in, open a product that has at least one feature and one customer journey.

## Scenario 1: Rename and Assign pods (AC1, AC2)
1. Rename a feature to `Bob's feature` and save.
2. Click **Rename** on that row again. The box opens showing `Bob's feature`.
3. Close it, click **Assign pods**. The window title reads `Assign pods to Bob's feature`.
4. Rename it to `x');alert('boom');//`. Click both buttons again. No "boom" message appears.

## Scenario 2: Feature page (AC3)
1. Rename a feature to `</script><script>alert('boom')</script>`.
2. Open its feature page. No "boom" message appears and the page looks normal.
3. Click the delete button. The prompt shows the name exactly as typed. Cancel.

## Scenario 3: Journey canvas (AC4)
1. Name a journey stage `</script><script>alert('boom')</script>`.
2. Reload the journey. No "boom" message appears, and the stage shows that text.
3. Click the stage. The side panel shows the same text.

## Scenario 4: Ordinary names (AC5)
1. Rename a feature to `Checkout redesign`. The row, Rename box and Assign pods title all read `Checkout redesign`.

Reset: rename the feature and stage back afterwards.
