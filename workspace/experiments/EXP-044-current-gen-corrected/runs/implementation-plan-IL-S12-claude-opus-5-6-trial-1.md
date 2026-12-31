Save path: artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md

> **Not saved or run:** I have no file or command tools here. The plan file, `pipeline-state.json` and the timing record are unwritten, and expected test results are derived from reading the code.

> **Loaded:** Implement demographic parity evaluation script
> ACs: 3 | Planned tests: 7 (T1-T7) | Arch constraints: C1 threshold from config only, C2 stderr audit log on every run

# Implementation Plan: credit.fairness-eval-1

**Feature:** 2026-07-01-credit-model-refresh
**Branch:** `feature/credit.fairness-eval-1`
**Oversight:** Medium (MRM reviews the NFR-1 formula)
**Test command:** `pytest tests/test_evaluate_fairness.py -v`, from the repo root

**Goal:** a script that reads predictions, computes the max-min approval-rate gap per dimension, prints JSON to stdout, logs an audit trail to stderr, and exits 1 if any gap exceeds the configured threshold.

## File map

| Action | File | Responsibility |
|---|---|---|
| Create | `config/fairness-config.json` | Threshold, dimensions and groups |
| Create | `scripts/evaluate_fairness.py` | Gap calculation, output, audit log, exit code |
| Create | `tests/test_evaluate_fairness.py` | Runs the script as a subprocess |
| Reuse, do not modify | `scripts/evaluate_model.py` | `load_predictions`, `load_fairness_config`, `write_json_output` |

**Confirmation:** took the recommended option, "looks good".

## Design decisions

1. **Paths:** `load_fairness_config()` uses a path relative to the working directory, so the script must run from the repo root. Tests use this to supply a temporary config.
2. **Gap per group:** the gap belongs to a dimension, but AC1 lists groups. Every group in a dimension therefore carries the same gap and pass value.
3. **Exact comparison:** in floating point, `0.55 - 0.5` is slightly more than `0.05`, which would wrongly fail a cohort exactly at the threshold. Task 5 uses exact fractions; the formula is unchanged.
4. **Māori spelling:** the story uses `Māori` and the existing config comment uses `Maori`. Task 6 matches both and outputs the config spelling.
5. **Exit code 2:** an uncaught Python error exits 1, which would look like a fairness failure. Task 7 uses 2 for invalid input or config.

## Task order

Run in order, because the tasks share files. Within each task, run the test and see it fail before implementing.

| Task | Covers | Tests | Model class |
|---|---|---|---|
| 1 | C1 config | Config check | fast/cheap |
| 2 | AC1, NFR-1, NFR-2 | T1, T5, T6 | balanced |
| 3 | C2 | T3 (audit) | fast/cheap |
| 4 | AC2, C1 | T2, T3 (failures), T7 | balanced |
| 5 | AC3 | T4, boundary | balanced |
| 6 | NFR-1 group matching | Māori spellings | balanced |
| 7 | AC2 exit code integrity | Invalid data | balanced |

---

## Task 1: Add the fairness config (C1)

**Step 1: Write the failing test.** Create `tests/test_evaluate_fairness.py`:

```python
"""Tests for scripts/evaluate_fairness.py (story credit.fairness-eval-1)."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT = REPO_ROOT / "scripts" / "evaluate_fairness.py"
SHIPPED_CONFIG = REPO_ROOT / "config" / "fairness-config.json"
GROUPS = {
    "gender": ["Male", "Female"],
    "ethnicity": ["Maori", "Pacific", "Other"],
}


def test_shipped_config_defines_threshold_and_groups():
    config = json.loads(SHIPPED_CONFIG.read_text(encoding="utf-8"))
    assert isinstance(config["fairness_threshold"], float)
    assert config["dimensions"] == ["gender", "ethnicity"]
    assert config["groups"] == GROUPS
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `1 failed`, with `FileNotFoundError` for `fairness-config.json`.

**Step 3: Implement.** Create `config/fairness-config.json`:

```json
{
  "fairness_threshold": 0.05,
  "dimensions": ["gender", "ethnicity"],
  "groups": {
    "gender": ["Male", "Female"],
    "ethnicity": ["Maori", "Pacific", "Other"]
  }
}
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `1 passed`.

**Step 5: Commit**

```bash
git add config/fairness-config.json tests/test_evaluate_fairness.py
git commit -m "Add fairness evaluation config"
```

---

## Task 2: Output parity gaps as JSON (AC1, NFR-1, NFR-2)

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def cohort(size, approved):
    """Build `size` rows per gender/ethnicity pair; approved(g, e) are approved."""
    return [
        {"approved": i < approved(gender, ethnicity),
         "gender": gender, "ethnicity": ethnicity}
        for ethnicity in GROUPS["ethnicity"]
        for gender in GROUPS["gender"]
        for i in range(size)
    ]


def gender_gap_cohort():
    """Male 0.56, Female 0.50: gender gap 0.06, ethnicity gap 0."""
    return cohort(50, lambda gender, _: 28 if gender == "Male" else 25)


def run(tmp_path, predictions, threshold=0.05):
    config_dir = tmp_path / "config"
    config_dir.mkdir(exist_ok=True)
    (config_dir / "fairness-config.json").write_text(json.dumps({
        "fairness_threshold": threshold,
        "dimensions": ["gender", "ethnicity"],
        "groups": GROUPS,
    }), encoding="utf-8")
    (tmp_path / "predictions.json").write_text(
        json.dumps({"predictions": predictions}), encoding="utf-8")
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--input", "predictions.json"],
        cwd=tmp_path, capture_output=True, text=True)


def test_t1_outputs_expected_json_structure(tmp_path):
    output = json.loads(run(tmp_path, gender_gap_cohort()).stdout)
    assert set(output) == {"groups"}
    entries = output["groups"]
    assert all(set(e) == {"group", "dimension", "gap", "threshold", "pass"}
               for e in entries)
    assert [(e["dimension"], e["group"]) for e in entries] == [
        ("gender", "Male"), ("gender", "Female"),
        ("ethnicity", "Maori"), ("ethnicity", "Pacific"), ("ethnicity", "Other"),
    ]
    assert [e["gap"] for e in entries] == pytest.approx([0.06, 0.06, 0, 0, 0])
    assert all(e["threshold"] == 0.05 for e in entries)
    assert [e["pass"] for e in entries] == [False, False, True, True, True]


def test_t5_gap_is_max_minus_min_across_three_groups(tmp_path):
    approvals = {"Maori": 5, "Pacific": 6, "Other": 8}
    result = run(tmp_path, cohort(10, lambda _, ethnicity: approvals[ethnicity]))
    gaps = [e["gap"] for e in json.loads(result.stdout)["groups"]
            if e["dimension"] == "ethnicity"]
    assert gaps == pytest.approx([0.3, 0.3, 0.3])


def test_t6_same_input_gives_identical_stdout(tmp_path):
    first = run(tmp_path, gender_gap_cohort())
    second = run(tmp_path, gender_gap_cohort())
    assert first.stdout
    assert first.stdout == second.stdout
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `3 failed, 1 passed`. The script does not exist, so stdout is empty.

**Step 3: Implement.** Create `scripts/evaluate_fairness.py`:

```python
"""Evaluate demographic parity of credit model predictions.

Run from the repo root: python scripts/evaluate_fairness.py --input <file>
"""
import argparse

from evaluate_model import (
    load_fairness_config,
    load_predictions,
    write_json_output,
)


def approval_rate(predictions, dimension, group):
    outcomes = [p["approved"] for p in predictions if p[dimension] == group]
    return sum(outcomes) / len(outcomes)


def evaluate(predictions, config):
    """Return one result per group, in config order."""
    threshold = config["fairness_threshold"]
    results = []
    for dimension in config["dimensions"]:
        groups = config["groups"][dimension]
        rates = [approval_rate(predictions, dimension, g) for g in groups]
        gap = max(rates) - min(rates)  # NFR-1: FMA formula, do not substitute
        results += [
            {"group": group, "dimension": dimension, "gap": gap,
             "threshold": threshold, "pass": gap <= threshold}
            for group in groups
        ]
    return results


def main():
    parser = argparse.ArgumentParser(description="Evaluate demographic parity.")
    parser.add_argument("--input", required=True, help="Predictions JSON file")
    args = parser.parse_args()

    results = evaluate(load_predictions(args.input), load_fairness_config())
    write_json_output({"groups": results})


if __name__ == "__main__":
    main()
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `4 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Add demographic parity evaluation output"
```

---

## Task 3: Log the audit trail on every run (C2)

**Step 1: Write the failing test.** Append to `tests/test_evaluate_fairness.py`:

```python
@pytest.mark.parametrize("threshold", [0.05, 0.10], ids=["failing", "passing"])
def test_t3_audit_log_written_on_every_run(tmp_path, threshold):
    result = run(tmp_path, gender_gap_cohort(), threshold)
    entries = json.loads(result.stdout)["groups"]
    assert len(entries) == 5
    for e in entries:
        assert (f"AUDIT dimension={e['dimension']} group={e['group']} "
                f"gap={e['gap']} threshold={e['threshold']}") in result.stderr
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `2 failed, 4 passed`. Stderr is empty.

**Step 3: Implement.** In `scripts/evaluate_fairness.py`, add `import sys` below `import argparse`, and add this function above `main`:

```python
def log_results(label, results):
    for r in results:
        print(f"{label} dimension={r['dimension']} group={r['group']} "
              f"gap={r['gap']} threshold={r['threshold']}", file=sys.stderr)
```

In `main`, add this line immediately before `write_json_output(...)`:

```python
    log_results("AUDIT", results)  # C2: every run, regardless of outcome
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `6 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Log fairness gaps and threshold to stderr"
```

---

## Task 4: Exit 1 when a gap exceeds the configured threshold (AC2, C1)

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def test_t2_gap_above_threshold_exits_1(tmp_path):
    assert run(tmp_path, gender_gap_cohort()).returncode == 1


def test_t3_failing_groups_logged_to_stderr(tmp_path):
    stderr = run(tmp_path, gender_gap_cohort()).stderr
    assert "FAILED dimension=gender group=Male" in stderr
    assert "FAILED dimension=gender group=Female" in stderr
    assert "FAILED dimension=ethnicity" not in stderr


def test_t7_changing_config_threshold_changes_exit_code(tmp_path):
    predictions = gender_gap_cohort()
    assert run(tmp_path, predictions, threshold=0.05).returncode == 1
    assert run(tmp_path, predictions, threshold=0.10).returncode == 0
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `3 failed, 6 passed`. The script always exits 0 and logs no `FAILED` lines.

**Step 3: Implement.** In `scripts/evaluate_fairness.py`, add to the end of `main`, after `write_json_output(...)`:

```python
    failures = [r for r in results if not r["pass"]]
    log_results("FAILED", failures)
    return 1 if failures else 0
```

Replace the entry point:

```python
if __name__ == "__main__":
    sys.exit(main())
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `9 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Exit 1 when parity gap exceeds threshold"
```

---

## Task 5: Exit 0 when all gaps are within the threshold (AC3)

**Step 1: Write the tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def test_t4_all_gaps_within_threshold_exits_0(tmp_path):
    result = run(tmp_path, gender_gap_cohort(), threshold=0.10)
    assert result.returncode == 0
    assert all(e["pass"] for e in json.loads(result.stdout)["groups"])


def test_t4_gap_exactly_at_threshold_exits_0(tmp_path):
    # Male 0.55, Female 0.50: the gap equals the threshold, not exceeds it.
    predictions = cohort(20, lambda gender, _: 11 if gender == "Male" else 10)
    assert run(tmp_path, predictions, threshold=0.05).returncode == 0
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `1 failed, 10 passed`. The boundary test exits 1 because of floating-point error. The first T4 test already passes after Task 4 and is a regression guard.

**Step 3: Implement.** In `scripts/evaluate_fairness.py`, add `from fractions import Fraction` below `import sys`, then replace `approval_rate` and `evaluate`:

```python
def approval_rate(predictions, dimension, group):
    outcomes = [p["approved"] for p in predictions if p[dimension] == group]
    return Fraction(sum(outcomes), len(outcomes))


def evaluate(predictions, config):
    """Return one result per group, in config order."""
    threshold = config["fairness_threshold"]
    # Exact fractions stop rounding error failing a gap equal to the threshold.
    exact_threshold = Fraction(str(threshold))
    results = []
    for dimension in config["dimensions"]:
        groups = config["groups"][dimension]
        rates = [approval_rate(predictions, dimension, g) for g in groups]
        gap = max(rates) - min(rates)  # NFR-1: FMA formula, do not substitute
        results += [
            {"group": group, "dimension": dimension, "gap": float(gap),
             "threshold": threshold, "pass": gap <= exact_threshold}
            for group in groups
        ]
    return results
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `11 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Compare parity gaps exactly at threshold"
```

---

## Task 6: Match Māori with or without the macron (NFR-1)

**Step 1: Write the failing test.** Append to `tests/test_evaluate_fairness.py`:

```python
@pytest.mark.parametrize("spelling", ["M\u0101ori", "Ma\u0304ori"],
                         ids=["composed", "decomposed"])
def test_macron_spelling_matches_configured_group(tmp_path, spelling):
    approvals = {"Maori": 5, "Pacific": 6, "Other": 8}
    plain = cohort(10, lambda _, ethnicity: approvals[ethnicity])
    macron = [{**p, "ethnicity": spelling} if p["ethnicity"] == "Maori" else p
              for p in plain]
    expected = run(tmp_path, plain).stdout
    assert expected
    assert run(tmp_path, macron).stdout == expected
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `2 failed, 11 passed`. No rows match `Maori`, so the script crashes with `ZeroDivisionError` and stdout is empty.

**Step 3: Implement.** In `scripts/evaluate_fairness.py`, add `import unicodedata` below `import sys`, then replace `approval_rate` with:

```python
def label_key(label):
    """Drop diacritics so 'Māori' and 'Maori' are the same group."""
    decomposed = unicodedata.normalize("NFD", label)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def approval_rate(predictions, dimension, group):
    outcomes = [p["approved"] for p in predictions
                if label_key(p[dimension]) == label_key(group)]
    return Fraction(sum(outcomes), len(outcomes))
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `13 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Match group labels with or without macrons"
```

---

## Task 7: Keep exit 1 for fairness failures only (AC2)

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
def assert_invalid(result, message):
    assert result.returncode == 2
    assert result.stdout == ""
    assert "ERROR" in result.stderr
    assert message in result.stderr


def test_unrecognised_group_exits_2(tmp_path):
    extra = {"approved": False, "gender": "Male", "ethnicity": "Unlisted"}
    assert_invalid(run(tmp_path, gender_gap_cohort() + [extra]), "Unlisted")


def test_configured_group_without_predictions_exits_2(tmp_path):
    rows = [p for p in gender_gap_cohort() if p["ethnicity"] != "Pacific"]
    assert_invalid(run(tmp_path, rows), "Pacific")


def test_invalid_threshold_exits_2(tmp_path):
    assert_invalid(run(tmp_path, gender_gap_cohort(), threshold=None), "None")
```

**Step 2: Confirm RED.** Run `pytest tests/test_evaluate_fairness.py -v`
Expected: `3 failed, 13 passed`. All three runs exit 1: the unlisted row is silently ignored, and the other two crash.

**Step 3: Implement.** Replace `scripts/evaluate_fairness.py` with its final version:

```python
"""Evaluate demographic parity of credit model predictions.

Run from the repo root: python scripts/evaluate_fairness.py --input <file>
Exit codes: 0 all groups pass, 1 a gap exceeds the threshold, 2 invalid input.
"""
import argparse
import sys
import unicodedata
from fractions import Fraction

from evaluate_model import (
    load_fairness_config,
    load_predictions,
    write_json_output,
)


def label_key(label):
    """Drop diacritics so 'Māori' and 'Maori' are the same group."""
    decomposed = unicodedata.normalize("NFD", label)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def check_groups_recognised(predictions, dimension, groups):
    known = {label_key(g) for g in groups}
    unknown = sorted({p[dimension] for p in predictions
                      if label_key(p[dimension]) not in known})
    if unknown:
        raise ValueError(f"unrecognised {dimension} groups: {unknown}")


def approval_rate(predictions, dimension, group):
    outcomes = [p["approved"] for p in predictions
                if label_key(p[dimension]) == label_key(group)]
    if not outcomes:
        raise ValueError(f"no predictions for {dimension} group {group}")
    return Fraction(sum(outcomes), len(outcomes))


def evaluate(predictions, config):
    """Return one result per group, in config order."""
    threshold = config["fairness_threshold"]
    # Exact fractions stop rounding error failing a gap equal to the threshold.
    exact_threshold = Fraction(str(threshold))
    results = []
    for dimension in config["dimensions"]:
        groups = config["groups"][dimension]
        check_groups_recognised(predictions, dimension, groups)
        rates = [approval_rate(predictions, dimension, g) for g in groups]
        gap = max(rates) - min(rates)  # NFR-1: FMA formula, do not substitute
        results += [
            {"group": group, "dimension": dimension, "gap": float(gap),
             "threshold": threshold, "pass": gap <= exact_threshold}
            for group in groups
        ]
    return results


def log_results(label, results):
    for r in results:
        print(f"{label} dimension={r['dimension']} group={r['group']} "
              f"gap={r['gap']} threshold={r['threshold']}", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description="Evaluate demographic parity.")
    parser.add_argument("--input", required=True, help="Predictions JSON file")
    args = parser.parse_args()

    try:
        results = evaluate(load_predictions(args.input), load_fairness_config())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"ERROR {type(error).__name__}: {error}", file=sys.stderr)
        return 2

    log_results("AUDIT", results)  # C2: every run, regardless of outcome
    write_json_output({"groups": results})
    failures = [r for r in results if not r["pass"]]
    log_results("FAILED", failures)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
```

**Step 4: Confirm GREEN.** Run the same command. Expected: `16 passed`.

**Step 5: Commit**

```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Exit 2 on invalid fairness evaluation input"
```

---

## Review before merge

- **Compliance (W1):** approve `config/fairness-config.json`, including the `0.05` threshold.
- **MRM (NFR-1):** verify the `max(rates) - min(rates)` line in `evaluate`.
- **MRM (please confirm):**
  - Every group in a failing dimension is reported as failing, including the one with the highest approval rate.
  - Exit 2 is an addition to the DoR. A run stops if a configured group has no predictions or an unlisted group appears. No gaps are logged for that run, only the error.

## Self-review

- [x] Exact file paths and complete code
- [x] Tests precede implementation in every task
- [x] Expected output for every test run
- [x] Imperative commit messages
- [x] No numeric threshold in the script
- [x] All ACs, NFRs and constraints covered; only the exit 2 behaviour goes beyond the DoR, and it is flagged above

---

## Handoff

**Tasks:** 7 | **ACs covered:** 3/3

**Pipeline state: not updated.** After saving the plan, follow the skill's fetch-and-merge procedure to write these fields to the story entry. Set `updatedAt` at write time, recompute the epic status, and leave the feature-level `updatedAt` alone. The timing record also needs a real `startedAt`, which I could not capture.

```json
{
  "stage": "implementation-plan",
  "health": "green",
  "tasks": [
    { "id": "task-1", "name": "Add the fairness config", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-2", "name": "Output parity gaps as JSON", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-3", "name": "Log the audit trail on every run", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-4", "name": "Exit 1 when a gap exceeds the threshold", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-5", "name": "Exit 0 when all gaps are within the threshold", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-6", "name": "Match Māori with or without the macron", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" },
    { "id": "task-7", "name": "Keep exit 1 for fairness failures only", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md" }
  ]
}
```

**Next step:** option 1, `/subagent-execution` (recommended), running the tasks sequentially once the plan and state are saved.