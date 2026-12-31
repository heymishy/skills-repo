Save path: artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md

# Implementation Plan: credit.fairness-eval-1, demographic parity evaluation script

**Feature:** 2026-07-01-credit-model-refresh
**Story:** credit.fairness-eval-1
**Branch:** `feature/credit.fairness-eval-1`
**Test command:** `pytest tests/test_evaluate_fairness.py -v`
**Oversight:** Medium (MRM team reviews the NFR-1 formula)

> **Loaded:** Implement demographic parity evaluation script
> ACs: 3 | Planned tests from test plan: T1–T7 | Constraints: C1 (threshold from config), C2 (stderr audit log), NFR-1 (max−min), NFR-2 (deterministic)

No `context.yml` content was available, so canonical names and default verbosity are used.

## Decisions to check at review

The story does not settle these points. I took the option shown for each.

| # | Point | Choice in this plan |
|---|---|---|
| D1 | The output lists groups, but NFR-1 defines the gap per dimension | One entry per group, each carrying its dimension's gap |
| D2 | The DoR says `Māori`, the codebase comment says `Maori` | Config uses `Māori`. Matching ignores macrons |
| D3 | Unknown group values, empty groups or non-boolean `approved` could give a false pass or a misleading failure | Exit 2 ("not evaluated"), distinct from exit 1 (fairness failure) |
| D4 | Floating point makes `0.55 - 0.50` greater than `0.05` | Same max−min formula, computed with exact fractions. A gap equal to the threshold passes |

**MRM should confirm D1 and D3.** D3 adds behaviour beyond the three ACs.

**W1 (merge blocker):** compliance must review `config/fairness-config.json` before merge, including which jurisdiction's threshold `0.05` represents.

## File map

| File | Action | Responsibility |
|---|---|---|
| `config/fairness-config.json` | Create | Threshold, dimensions and groups |
| `scripts/evaluate_fairness.py` | Create | Compute gaps, report, set exit code |
| `tests/test_evaluate_fairness.py` | Create | Tests, run through the command line |
| `scripts/evaluate_model.py` | Reuse, unchanged | `load_predictions`, `load_fairness_config`, `write_json_output` |

File map confirmed with the recommended option: looks good.

`load_fairness_config` reads a path relative to the working directory, so run the script from the repository root. The tests use a temporary directory with its own config.

---

## Task 1: Fairness config (C1, NFR-1)
**Model class:** fast/cheap

**Step 1: Write the failing test.** Create `tests/test_evaluate_fairness.py`:

```python
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "evaluate_fairness.py"
CONFIG = ROOT / "config" / "fairness-config.json"


def test_committed_config_defines_threshold_and_groups():
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    assert 0 < config["fairness_threshold"] < 1
    assert config["dimensions"] == ["gender", "ethnicity"]
    assert config["groups"] == {
        "gender": ["Male", "Female"],
        "ethnicity": ["Māori", "Pacific", "Other"],
    }
```

**Step 2: Run it (RED).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `1 failed` with `FileNotFoundError` for `fairness-config.json`.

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

**Step 4: Run it (GREEN).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `1 passed`.

**Step 5: Commit.**
```bash
git add config/fairness-config.json tests/test_evaluate_fairness.py
git commit -m "Add fairness config for credit.fairness-eval-1"
```

---

## Task 2: Parity gaps and JSON output (AC1, NFR-1, NFR-2)
**Model class:** balanced

**Step 1: Write the failing tests.** Append to `tests/test_evaluate_fairness.py`:

```python
GENDERS = ["Male", "Female"]
ETHNICITIES = ["Māori", "Pacific", "Other"]


def cell(gender, ethnicity, approved, total=100):
    return [
        {"approved": i < approved, "gender": gender, "ethnicity": ethnicity}
        for i in range(total)
    ]


def by_gender(male, female):
    """Approvals per 100 by gender. Ethnicity gap is zero."""
    rates = {"Male": male, "Female": female}
    return [p for g in GENDERS for e in ETHNICITIES for p in cell(g, e, rates[g])]


def by_ethnicity(maori, pacific, other):
    """Approvals per 100 by ethnicity. Gender gap is zero."""
    rates = {"Māori": maori, "Pacific": pacific, "Other": other}
    return [p for g in GENDERS for e in ETHNICITIES for p in cell(g, e, rates[e])]


def run(tmp_path, predictions, threshold=0.05):
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    config["fairness_threshold"] = threshold
    (tmp_path / "config").mkdir(exist_ok=True)
    (tmp_path / "config" / "fairness-config.json").write_text(
        json.dumps(config), encoding="utf-8"
    )
    (tmp_path / "input.json").write_text(
        json.dumps({"predictions": predictions}), encoding="utf-8"
    )
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--input", "input.json"],
        cwd=tmp_path,
        capture_output=True,
        encoding="utf-8",
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
    )


def test_t1_stdout_schema(tmp_path):
    result = run(tmp_path, by_gender(50, 50))
    groups = json.loads(result.stdout)["groups"]
    assert [g["group"] for g in groups] == GENDERS + ETHNICITIES
    for g in groups:
        assert set(g) == {"group", "dimension", "gap", "threshold", "pass"}
        assert isinstance(g["gap"], float)
        assert isinstance(g["threshold"], float)
        assert isinstance(g["pass"], bool)


def test_t5_gap_is_max_minus_min(tmp_path):
    result = run(tmp_path, by_ethnicity(60, 50, 80))
    groups = json.loads(result.stdout)["groups"]
    gaps = {(g["dimension"], g["group"]): g["gap"] for g in groups}
    assert [gaps["ethnicity", e] for e in ETHNICITIES] == [0.3, 0.3, 0.3]
    assert [gaps["gender", g] for g in GENDERS] == [0.0, 0.0]


def test_gap_equal_to_threshold_passes(tmp_path):
    result = run(tmp_path, by_gender(55, 50))
    assert all(g["pass"] for g in json.loads(result.stdout)["groups"])


def test_t6_stdout_is_deterministic(tmp_path):
    predictions = by_ethnicity(60, 50, 80)
    first = run(tmp_path, predictions)
    second = run(tmp_path, predictions)
    assert json.loads(first.stdout)["groups"]
    assert first.stdout == second.stdout
```

**Step 2: Run them (RED).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `4 failed, 1 passed`. The script does not exist, so stdout is empty and raises `JSONDecodeError`.

**Step 3: Implement.** Create `scripts/evaluate_fairness.py`:

```python
"""Demographic parity evaluation (credit.fairness-eval-1)."""
import argparse
import sys
from fractions import Fraction

from evaluate_model import load_fairness_config, load_predictions, write_json_output


def evaluate(predictions, config):
    """Return one result per group. gap = max(rate) - min(rate) per dimension."""
    threshold = config["fairness_threshold"]
    limit = Fraction(str(threshold))
    results = []
    for dimension in config["dimensions"]:
        rates = {}
        for group in config["groups"][dimension]:
            members = [p for p in predictions if p[dimension] == group]
            rates[group] = Fraction(sum(p["approved"] for p in members), len(members))
        gap = max(rates.values()) - min(rates.values())
        for group in rates:
            results.append({
                "group": group,
                "dimension": dimension,
                "gap": float(gap),
                "threshold": float(threshold),
                "pass": gap <= limit,
            })
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, help="predictions JSON file")
    args = parser.parse_args()

    results = evaluate(load_predictions(args.input), load_fairness_config())
    write_json_output({"groups": results})
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

**Step 4: Run them (GREEN).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `5 passed`.

**Step 5: Commit.**
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Compute demographic parity gaps for credit.fairness-eval-1"
```

---

## Task 3: Exit codes from the configured threshold (AC2, AC3, C1)
**Model class:** fast/cheap

**Step 1: Write the failing tests.** Append:

```python
def test_t2_gap_over_threshold_exits_1(tmp_path):
    assert run(tmp_path, by_gender(56, 50)).returncode == 1


def test_t4_all_gaps_within_threshold_exits_0(tmp_path):
    assert run(tmp_path, by_gender(52, 50)).returncode == 0


def test_t7_threshold_comes_from_config(tmp_path):
    predictions = by_gender(56, 50)
    assert run(tmp_path, predictions, threshold=0.05).returncode == 1
    assert run(tmp_path, predictions, threshold=0.10).returncode == 0
```

**Step 2: Run them (RED).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `2 failed, 6 passed`. T2 and T7 fail with `assert 0 == 1`. T4 already passes because the script always exits 0.

**Step 3: Implement.** In `scripts/evaluate_fairness.py`, replace `return 0` in `main` with:

```python
    return 0 if all(r["pass"] for r in results) else 1
```

**Step 4: Run them (GREEN).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `8 passed`.

**Step 5: Commit.**
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Set exit code from configured threshold for credit.fairness-eval-1"
```

---

## Task 4: Stderr audit trail (AC2, C2)
**Model class:** fast/cheap

**Step 1: Write the failing tests.** Append:

```python
def test_t3_failing_groups_logged_to_stderr(tmp_path):
    stderr = run(tmp_path, by_gender(56, 50)).stderr
    for group in GENDERS:
        assert f"FAIL dimension=gender group={group} gap=0.06 threshold=0.05" in stderr


def test_t3_every_group_logged_on_passing_run(tmp_path):
    stderr = run(tmp_path, by_gender(52, 50)).stderr
    assert stderr.count("PASS dimension=") == 5
    assert stderr.count("threshold=0.05") == 5
```

**Step 2: Run them (RED).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `2 failed, 8 passed` because stderr is empty.

**Step 3: Implement.** In `main`, insert this between the `evaluate(...)` line and `write_json_output(...)`:

```python
    for r in results:
        status = "PASS" if r["pass"] else "FAIL"
        print(
            f"[fairness] {status} dimension={r['dimension']} group={r['group']} "
            f"gap={r['gap']} threshold={r['threshold']}",
            file=sys.stderr,
        )
```

**Step 4: Run them (GREEN).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `10 passed`.

**Step 5: Commit.**
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Log parity audit trail for credit.fairness-eval-1"
```

---

## Task 5: Refuse to evaluate unreliable input (NFR-1, D2, D3)
**Model class:** balanced

**Step 1: Write the failing tests.** Append:

```python
def test_maori_without_macron_is_counted(tmp_path):
    predictions = by_ethnicity(60, 50, 80)
    for p in predictions:
        if p["ethnicity"] == "Māori":
            p["ethnicity"] = "Maori"
    result = run(tmp_path, predictions)
    assert result.returncode == 1
    assert "group=Māori gap=0.3" in result.stderr


@pytest.mark.parametrize("predictions", [
    by_gender(50, 50) + cell("Male", "Unknown", 1, 1),
    [p for p in by_gender(50, 50) if p["ethnicity"] != "Pacific"],
    by_gender(50, 50) + [{"approved": "false", "gender": "Male", "ethnicity": "Other"}],
], ids=["unknown-group", "empty-group", "non-boolean-approved"])
def test_unreliable_input_exits_2(tmp_path, predictions):
    result = run(tmp_path, predictions)
    assert result.returncode == 2
    assert "ERROR: not evaluated" in result.stderr
    assert result.stdout == ""
```

**Step 2: Run them (RED).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `4 failed, 10 passed`. The unknown group exits 0 (a false pass). The other three crash with exit 1.

**Step 3: Implement.** Replace the whole of `scripts/evaluate_fairness.py` with:

```python
"""Demographic parity evaluation (credit.fairness-eval-1).

Exit codes: 0 = all gaps within threshold, 1 = a gap exceeds it,
2 = not evaluated (bad arguments, config or input).
"""
import argparse
import sys
import unicodedata
from fractions import Fraction

from evaluate_model import load_fairness_config, load_predictions, write_json_output


def fold(name):
    """Strip diacritics so that 'Maori' and 'Māori' match."""
    decomposed = unicodedata.normalize("NFKD", name)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def evaluate(predictions, config):
    """Return one result per group. gap = max(rate) - min(rate) per dimension."""
    threshold = config["fairness_threshold"]
    limit = Fraction(str(threshold))
    if not all(isinstance(p["approved"], bool) for p in predictions):
        raise ValueError("every 'approved' value must be a boolean")

    results = []
    for dimension in config["dimensions"]:
        outcomes = {group: [] for group in config["groups"][dimension]}
        names = {fold(group): group for group in outcomes}
        for p in predictions:
            key = fold(p[dimension])
            if key not in names:
                raise ValueError(f"unrecognised {dimension} value: {p[dimension]!r}")
            outcomes[names[key]].append(p["approved"])

        empty = [group for group, values in outcomes.items() if not values]
        if empty:
            raise ValueError(f"no predictions for {dimension} group(s): {empty}")

        rates = [Fraction(sum(v), len(v)) for v in outcomes.values()]
        gap = max(rates) - min(rates)
        for group in outcomes:
            results.append({
                "group": group,
                "dimension": dimension,
                "gap": float(gap),
                "threshold": float(threshold),
                "pass": gap <= limit,
            })
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, help="predictions JSON file")
    args = parser.parse_args()

    try:
        results = evaluate(load_predictions(args.input), load_fairness_config())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"[fairness] ERROR: not evaluated: {error!r}", file=sys.stderr)
        return 2

    for r in results:
        status = "PASS" if r["pass"] else "FAIL"
        print(
            f"[fairness] {status} dimension={r['dimension']} group={r['group']} "
            f"gap={r['gap']} threshold={r['threshold']}",
            file=sys.stderr,
        )
    write_json_output({"groups": results})
    return 0 if all(r["pass"] for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
```

**Step 4: Run them (GREEN).**
`pytest tests/test_evaluate_fairness.py -v`
Expected: `14 passed`.

**Step 5: Commit.**
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Reject unreliable fairness input for credit.fairness-eval-1"
```

---

## Coverage and self-review

| Requirement | Task | Tests |
|---|---|---|
| AC1 | 2 | T1 |
| AC2 | 3, 4 | T2, T3 |
| AC3 | 3 | T4 |
| NFR-1 | 1, 2, 5 | config test, T5, boundary, input tests |
| NFR-2 | 2 | T6 |
| C1 | 3 | T7 |
| C2 | 4 | T3 (both runs) |

- Every task has exact paths, code, a test before implementation, run commands with expected results and a commit message.
- No numeric threshold appears in the script.
- On exit 2 there are no gaps to log, so only the error is written to stderr.
- Task 5 is the only addition beyond the ACs (see D3).

---

## Save and hand-off status

I have no file or command tools in this session, so **nothing was written or run**:
- The plan above still needs saving to the path on the first line.
- The expected test results are predictions.
- `pipeline-state.json` was **not** updated, and no timing record was appended to `.github/pipeline-timings.jsonl`.

Whoever saves the plan should also set this story to `stage: "implementation-plan"`, `health: "green"` and `updatedAt` to the current time. Follow the skill's fetch-from-master procedure, leave the feature-level `updatedAt` alone, and recompute the epic status. The `tasks` array is:

```json
[
  {"id": "task-1", "name": "Fairness config", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-2", "name": "Parity gaps and JSON output", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-3", "name": "Exit codes from configured threshold", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-4", "name": "Stderr audit trail", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-5", "name": "Refuse unreliable input", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"}
]
```

**Next step:** option 1, `/subagent-execution` (recommended).