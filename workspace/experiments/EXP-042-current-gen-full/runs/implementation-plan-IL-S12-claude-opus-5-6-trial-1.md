Save path: artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md

> **Not saved yet:** I have no file or command tools in this run, so the plan file, `pipeline-state.json` and the timing record are unwritten, and no tests have been run. The plan is below, with the state entry at the end. The expected outputs are predictions.

> **Loaded:** Implement demographic parity evaluation script
> ACs: 3 | Tests: 7 (T1–T7) | Arch constraints: C1 threshold from config, C2 stderr audit log, NFR-1 max-min formula, NFR-2 deterministic stdout
>
> The AC verification script, `.github/context.yml` and `templates/implementation-plan.md` were not included. I assumed the first exists and passed, and used canonical names and default verbosity.

# Implementation Plan: credit.fairness-eval-1

**Story:** credit.fairness-eval-1, Implement demographic parity evaluation script
**Feature:** 2026-07-01-credit-model-refresh
**Branch:** `feature/credit.fairness-eval-1`
**Oversight:** Medium (MRM reviews the NFR-1 formula)
**Test command:** `pytest tests/test_evaluate_fairness.py -v`

**Goal:** A standalone CLI that reads predictions, computes the demographic parity gap per dimension, prints JSON to stdout, logs an audit trail to stderr, and exits 1 if any gap exceeds the configured threshold.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `config/fairness-config.json` | Threshold, dimensions and group definitions |
| Create | `scripts/evaluate_fairness.py` | Load, evaluate, log, report, exit code |
| Create | `tests/test_evaluate_fairness.py` | T1–T7 plus guard tests, run through the real CLI |

`scripts/evaluate_model.py` is not modified.

**Confirmation:** proceeding with "looks good".

## Design decisions

| # | Decision | Reason |
|---|---|---|
| D1 | Output one row per group; each row carries its **dimension's** gap | The schema is per group, but NFR-1 defines the gap per dimension. All groups in a failing dimension therefore show `pass: false`. **MRM to confirm.** |
| D2 | Calculate and compare using `Fraction` | In floats, `0.55 - 0.50 > 0.05` is true, so a gap exactly at the threshold would wrongly fail. The formula is unchanged. |
| D3 | Use `Māori` in config; accept `Maori` in input | NFR-1 uses the macron, while the existing code comment does not. Both spellings must count as one group. |
| D4 | Exit 2 when the data or config cannot be evaluated | An unknown label, empty group or missing threshold must not look like a pass or a parity failure. **This extends the DoR; reviewer to confirm.** |
| D5 | Do not import from `evaluate_model.py` | The DoR specifies a standalone script, and only an excerpt of that module was available to check for import side effects. |
| D6 | Resolve config relative to the working directory | Matches the existing `load_fairness_config()`. Run the script from the repo root. |

## Task 1: Fairness config (C1)

**Files:** `tests/test_evaluate_fairness.py`, `config/fairness-config.json`
**Model class:** fast/cheap

> `evaluate_model.py` already references this config, although the DoR says to create it. If it exists on the branch, stop and reconcile it rather than overwriting it.

**Step 1: Write the failing test.** Create `tests/test_evaluate_fairness.py`:

```python
"""Tests for scripts/evaluate_fairness.py (credit.fairness-eval-1)."""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT = REPO_ROOT / "scripts" / "evaluate_fairness.py"
GROUPS = {
    "gender": ["Male", "Female"],
    "ethnicity": ["Māori", "Pacific", "Other"],
}


def test_shipped_config_defines_threshold_and_groups():
    path = REPO_ROOT / "config" / "fairness-config.json"
    config = json.loads(path.read_text(encoding="utf-8"))

    assert isinstance(config["fairness_threshold"], float)
    assert config["dimensions"] == ["gender", "ethnicity"]
    assert config["groups"] == GROUPS
```

**Step 2: Run and confirm RED**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `1 failed`, with `FileNotFoundError` for `config/fairness-config.json`.

**Step 3: Implement.** Create `config/fairness-config.json`:

```json
{
  "fairness_threshold": 0.05,
  "dimensions": ["gender", "ethnicity"],
  "groups": {
    "gender": ["Male", "Female"],
    "ethnicity": ["Māori", "Pacific", "Other"]
  }
}
```

**Step 4: Run and confirm GREEN**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `1 passed`.

**Step 5: Commit**

```bash
git add config/fairness-config.json tests/test_evaluate_fairness.py
git commit -m "Add fairness evaluation config (credit.fairness-eval-1)"
```

## Task 2: Parity gaps as deterministic JSON (AC1, NFR-1, NFR-2)

**Files:** `tests/test_evaluate_fairness.py`, `scripts/evaluate_fairness.py`
**Model class:** balanced

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def cohort(cells, total):
    """Build `total` records per (gender, ethnicity) cell.

    cells maps (gender, ethnicity) to the number approved in that cell.
    """
    return [
        {"approved": i < approved, "gender": gender, "ethnicity": ethnicity}
        for (gender, ethnicity), approved in cells.items()
        for i in range(total)
    ]


def gender_cohort(male, female, total=100):
    """Vary approvals by gender only, so the ethnicity gap is zero."""
    approved = {"Male": male, "Female": female}
    return cohort(
        {(g, e): approved[g] for g in GROUPS["gender"] for e in GROUPS["ethnicity"]},
        total,
    )


def ethnicity_cohort(maori, pacific, other, total=10):
    """Vary approvals by ethnicity only, so the gender gap is zero."""
    approved = {"Māori": maori, "Pacific": pacific, "Other": other}
    return cohort(
        {(g, e): approved[e] for g in GROUPS["gender"] for e in GROUPS["ethnicity"]},
        total,
    )


def run_script(tmp_path, predictions, threshold=0.05, hash_seed="0"):
    """Run the CLI in tmp_path with its own config. threshold=None omits the key."""
    config = {"dimensions": ["gender", "ethnicity"], "groups": GROUPS}
    if threshold is not None:
        config["fairness_threshold"] = threshold
    config_dir = tmp_path / "config"
    config_dir.mkdir(exist_ok=True)
    (config_dir / "fairness-config.json").write_text(
        json.dumps(config), encoding="utf-8"
    )
    input_path = tmp_path / "predictions.json"
    input_path.write_text(json.dumps({"predictions": predictions}), encoding="utf-8")

    env = {**os.environ, "PYTHONHASHSEED": hash_seed, "PYTHONIOENCODING": "utf-8"}
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--input", str(input_path)],
        cwd=tmp_path,
        env=env,
        capture_output=True,
        encoding="utf-8",
    )


def test_t1_outputs_expected_json_structure(tmp_path):
    result = run_script(tmp_path, gender_cohort(male=50, female=44))

    def row(group, dimension, gap, passed):
        return {
            "group": group,
            "dimension": dimension,
            "gap": gap,
            "threshold": 0.05,
            "pass": passed,
        }

    assert json.loads(result.stdout) == {
        "groups": [
            row("Male", "gender", 0.06, False),
            row("Female", "gender", 0.06, False),
            row("Māori", "ethnicity", 0.0, True),
            row("Pacific", "ethnicity", 0.0, True),
            row("Other", "ethnicity", 0.0, True),
        ]
    }


def test_t5_gap_is_max_minus_min_across_three_groups(tmp_path):
    # Rates 0.7, 0.8, 0.6. The extremes are not first and last, so a
    # first-minus-last or distance-from-mean formula gives a wrong answer.
    result = run_script(tmp_path, ethnicity_cohort(maori=7, pacific=8, other=6))

    rows = json.loads(result.stdout)["groups"]
    gaps = [r["gap"] for r in rows if r["dimension"] == "ethnicity"]
    assert gaps == pytest.approx([0.2, 0.2, 0.2])


def test_t6_same_input_gives_identical_stdout(tmp_path):
    # Different hash seeds expose any dependence on set ordering.
    predictions = ethnicity_cohort(maori=7, pacific=8, other=6)
    first = run_script(tmp_path, predictions, hash_seed="1")
    second = run_script(tmp_path, predictions, hash_seed="2")

    assert first.stdout
    assert first.stdout == second.stdout
```

**Step 2: Run and confirm RED**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `3 failed, 1 passed`. T1 and T5 raise `JSONDecodeError`, and T6 fails on `assert first.stdout`, because the script does not exist.

**Step 3: Implement.** Create `scripts/evaluate_fairness.py`:

```python
"""Evaluate demographic parity of credit model predictions.

Run from the repository root:
    python scripts/evaluate_fairness.py --input <predictions.json>

Parity gap per dimension (FMA Algorithmic Fairness Methodology, NFR-1):
    gap = max(group_approval_rate) - min(group_approval_rate)
"""
import argparse
import json
import sys
from fractions import Fraction

CONFIG_PATH = "config/fairness-config.json"


def load_json(filepath):
    with open(filepath, encoding="utf-8") as f:
        return json.load(f)


def approval_rates(predictions, dimension, groups):
    """Return the exact approval rate per group, in configured group order."""
    approved = dict.fromkeys(groups, 0)
    total = dict.fromkeys(groups, 0)
    for record in predictions:
        group = record[dimension]
        total[group] += 1
        approved[group] += record["approved"]
    return {group: Fraction(approved[group], total[group]) for group in groups}


def evaluate(predictions, config):
    """Return one result row per group, each carrying its dimension's gap."""
    threshold = config["fairness_threshold"]
    # Exact arithmetic: float rounding could fail a gap equal to the threshold.
    exact_threshold = Fraction(str(threshold))
    results = []
    for dimension in config["dimensions"]:
        rates = approval_rates(predictions, dimension, config["groups"][dimension])
        gap = max(rates.values()) - min(rates.values())
        for group in rates:
            results.append(
                {
                    "group": group,
                    "dimension": dimension,
                    "gap": float(gap),
                    "threshold": threshold,
                    "pass": gap <= exact_threshold,
                }
            )
    return results


def main():
    parser = argparse.ArgumentParser(description="Evaluate demographic parity.")
    parser.add_argument("--input", required=True, help="Path to predictions JSON")
    args = parser.parse_args()

    config = load_json(CONFIG_PATH)
    predictions = load_json(args.input)["predictions"]
    results = evaluate(predictions, config)

    print(json.dumps({"groups": results}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

**Step 4: Run and confirm GREEN**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `4 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Add demographic parity gap evaluation (credit.fairness-eval-1)"
```

## Task 3: Audit log on every run (C2)

**Files:** `tests/test_evaluate_fairness.py`, `scripts/evaluate_fairness.py`
**Model class:** fast/cheap

**Step 1: Write the failing test.** Append to `tests/test_evaluate_fairness.py`:

```python
@pytest.mark.parametrize(
    "female, gap, passed",
    [(50, "0.0", "True"), (44, "0.06", "False")],
    ids=["passing-run", "failing-run"],
)
def test_t3_audit_log_written_on_every_run(tmp_path, female, gap, passed):
    result = run_script(tmp_path, gender_cohort(male=50, female=female))

    audit = [l for l in result.stderr.splitlines() if l.startswith("AUDIT ")]
    assert audit == [
        f"AUDIT dimension=gender group=Male gap={gap} threshold=0.05 pass={passed}",
        f"AUDIT dimension=gender group=Female gap={gap} threshold=0.05 pass={passed}",
        "AUDIT dimension=ethnicity group=Māori gap=0.0 threshold=0.05 pass=True",
        "AUDIT dimension=ethnicity group=Pacific gap=0.0 threshold=0.05 pass=True",
        "AUDIT dimension=ethnicity group=Other gap=0.0 threshold=0.05 pass=True",
    ]
```

**Step 2: Run and confirm RED**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `2 failed, 4 passed`. Both failures show `audit` as `[]`.

**Step 3: Implement.** In `scripts/evaluate_fairness.py`, add above `main()`:

```python
def log_audit(results):
    """Write every group's gap and threshold to stderr (C2 audit trail)."""
    for r in results:
        print(
            f"AUDIT dimension={r['dimension']} group={r['group']} "
            f"gap={r['gap']} threshold={r['threshold']} pass={r['pass']}",
            file=sys.stderr,
        )
```

In `main()`, replace the lines from `results = ...` to `return 0` with:

```python
    results = evaluate(predictions, config)

    log_audit(results)
    print(json.dumps({"groups": results}, indent=2))
    return 0
```

**Step 4: Run and confirm GREEN**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `6 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Log parity gaps to stderr on every run (credit.fairness-eval-1)"
```

## Task 4: Exit code gate (AC2, AC3, C1)

**Files:** `tests/test_evaluate_fairness.py`, `scripts/evaluate_fairness.py`
**Model class:** balanced

AC2 and AC3 are the two outcomes of one gate, and T7 exercises both, so they share a task.

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def test_t2_exits_1_when_gap_exceeds_threshold(tmp_path):
    result = run_script(tmp_path, gender_cohort(male=50, female=44))

    assert result.returncode == 1


def test_t3_failing_groups_named_on_stderr(tmp_path):
    result = run_script(tmp_path, gender_cohort(male=50, female=44))

    assert (
        "FAIL parity gap exceeds threshold: gender/Male, gender/Female"
        in result.stderr.splitlines()
    )


def test_t4_exits_0_when_all_gaps_within_threshold(tmp_path):
    result = run_script(tmp_path, gender_cohort(male=50, female=48))

    assert result.returncode == 0
    assert "FAIL" not in result.stderr


def test_t4_gap_equal_to_threshold_passes(tmp_path):
    # In floats, 0.55 - 0.50 is slightly greater than 0.05.
    result = run_script(tmp_path, gender_cohort(male=55, female=50))

    assert result.returncode == 0
    assert all(r["pass"] for r in json.loads(result.stdout)["groups"])


def test_t7_config_threshold_controls_exit_code(tmp_path):
    predictions = gender_cohort(male=50, female=44)  # gap = 0.06

    assert run_script(tmp_path, predictions, threshold=0.05).returncode == 1
    assert run_script(tmp_path, predictions, threshold=0.10).returncode == 0
```

**Step 2: Run and confirm RED**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `3 failed, 8 passed`. T2 and T7 fail with `assert 0 == 1`; the T3 failing-groups test finds no `FAIL` line. The two T4 tests already pass because the script always exits 0. They guard against a gate that fails too often.

**Step 3: Implement.** In `main()`, replace the final `return 0` with:

```python
    failing = [f"{r['dimension']}/{r['group']}" for r in results if not r["pass"]]
    if failing:
        print(
            f"FAIL parity gap exceeds threshold: {', '.join(failing)}",
            file=sys.stderr,
        )
        return 1
    return 0
```

**Step 4: Run and confirm GREEN**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `11 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Gate exit code on configured parity threshold (credit.fairness-eval-1)"
```

## Task 5: Reject data that cannot be evaluated (AC2/AC3 integrity, C1, NFR-1)

**Files:** `tests/test_evaluate_fairness.py`, `scripts/evaluate_fairness.py`
**Model class:** balanced

Before this task, bad input crashes with Python's default exit code 1, which looks like a parity failure.

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def test_maori_without_macron_counts_as_same_group(tmp_path):
    predictions = ethnicity_cohort(maori=7, pacific=7, other=7)
    expected = run_script(tmp_path, predictions)
    for record in predictions[::2]:
        record["ethnicity"] = record["ethnicity"].replace("ā", "a")
    result = run_script(tmp_path, predictions)

    assert result.returncode == 0
    assert result.stdout == expected.stdout


def assert_cannot_evaluate(result):
    assert result.returncode == 2
    assert result.stdout == ""
    assert result.stderr.startswith("ERROR cannot evaluate fairness")


def test_unknown_group_is_an_error(tmp_path):
    predictions = gender_cohort(male=50, female=50)
    predictions[0]["gender"] = "Unlisted"

    assert_cannot_evaluate(run_script(tmp_path, predictions))


def test_group_without_records_is_an_error(tmp_path):
    predictions = [
        r for r in gender_cohort(male=50, female=50) if r["ethnicity"] != "Pacific"
    ]

    assert_cannot_evaluate(run_script(tmp_path, predictions))


def test_non_boolean_approved_is_an_error(tmp_path):
    predictions = gender_cohort(male=50, female=50)
    predictions[0]["approved"] = "false"

    assert_cannot_evaluate(run_script(tmp_path, predictions))


def test_missing_threshold_is_an_error_not_a_default(tmp_path):
    predictions = gender_cohort(male=50, female=50)

    assert_cannot_evaluate(run_script(tmp_path, predictions, threshold=None))
```

**Step 2: Run and confirm RED**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `5 failed, 11 passed`. Each failing run exits 1 with a traceback (`KeyError`, `ZeroDivisionError` or `TypeError`).

**Step 3: Implement.** In `scripts/evaluate_fairness.py`:

Replace the imports with:

```python
import argparse
import json
import sys
import unicodedata
from fractions import Fraction
```

Replace `approval_rates()` with:

```python
def label_key(label):
    """Drop diacritics so 'Māori' and 'Maori' match the same group."""
    decomposed = unicodedata.normalize("NFKD", label)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def approval_rates(predictions, dimension, groups):
    """Return the exact approval rate per group, in configured group order."""
    group_by_key = {label_key(group): group for group in groups}
    approved = dict.fromkeys(groups, 0)
    total = dict.fromkeys(groups, 0)
    for record in predictions:
        group = group_by_key.get(label_key(record[dimension]))
        if group is None:
            raise ValueError(f"unknown {dimension} group: {record[dimension]!r}")
        if not isinstance(record["approved"], bool):
            raise ValueError(f"approved must be a boolean: {record['approved']!r}")
        total[group] += 1
        approved[group] += record["approved"]
    empty = [group for group in groups if total[group] == 0]
    if empty:
        raise ValueError(f"no {dimension} records for: {', '.join(empty)}")
    return {group: Fraction(approved[group], total[group]) for group in groups}
```

Replace `main()` with:

```python
def main():
    parser = argparse.ArgumentParser(description="Evaluate demographic parity.")
    parser.add_argument("--input", required=True, help="Path to predictions JSON")
    args = parser.parse_args()

    try:
        config = load_json(CONFIG_PATH)
        predictions = load_json(args.input)["predictions"]
        results = evaluate(predictions, config)
    except (KeyError, OSError, TypeError, ValueError) as error:
        print(
            f"ERROR cannot evaluate fairness: {type(error).__name__}: {error}",
            file=sys.stderr,
        )
        return 2

    log_audit(results)
    print(json.dumps({"groups": results}, indent=2))

    failing = [f"{r['dimension']}/{r['group']}" for r in results if not r["pass"]]
    if failing:
        print(
            f"FAIL parity gap exceeds threshold: {', '.join(failing)}",
            file=sys.stderr,
        )
        return 1
    return 0
```

**Step 4: Run and confirm GREEN**

```bash
pytest tests/test_evaluate_fairness.py -v
```

Expected: `16 passed`.

Check that the script has no decimal literals (C1):

```bash
grep -nE '[0-9]*\.[0-9]+' scripts/evaluate_fairness.py
```

Expected: no output, exit code 1.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Reject unevaluable fairness inputs (credit.fairness-eval-1)"
```

## Coverage

| Requirement | Tests | Task |
|---|---|---|
| AC1 | T1 | 2 |
| AC2 | T2, T3 (failing groups) | 4 |
| AC3 | T4, T4 boundary | 4 |
| NFR-1 | T5, Māori spelling | 2, 5 |
| NFR-2 | T6 | 2 |
| C1 | Shipped config, T7, missing threshold, literal check | 1, 4, 5 |
| C2 | T3 (audit log) | 3 |

## Before merge

- [ ] **Compliance (W1):** review `config/fairness-config.json`, including the 0.05 value for the target jurisdiction. The value is a fraction: `5` would mean 500%, and every run would pass.
- [ ] **MRM (NFR-1):** verify the formula in `evaluate()` and confirm D1.
- [ ] **Reviewer:** confirm D4. Exit 2 runs log the error but no gaps, because none could be computed.

## Self-review

- [x] Exact file paths and complete code
- [x] Tests precede implementation in every task, with at least one failing at RED
- [x] Expected output for every test and check command
- [x] Imperative commit messages
- [x] Scope matches the DoR, except D4, which is flagged for confirmation

---

## Handoff

**Tasks:** 5 | **ACs covered:** 3/3

**Pipeline state: not updated.** Before execution starts, save the plan, then merge this into the story entry using the skill's fetch-from-master procedure. Set `updatedAt` at write time, and recompute the parent epic's status.

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Fairness config", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-2", "name": "Parity gaps as deterministic JSON", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-3", "name": "Audit log on every run", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-4", "name": "Exit code gate", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-5", "name": "Reject data that cannot be evaluated", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" }
  ]
}
```

The timing record also needs appending; I had no clock access to capture `startedAt`.

**Next step:** option 1, `/subagent-execution` (the recommended choice). Run the tasks in order, because they all edit the same test file and Tasks 2–5 build on the same script.