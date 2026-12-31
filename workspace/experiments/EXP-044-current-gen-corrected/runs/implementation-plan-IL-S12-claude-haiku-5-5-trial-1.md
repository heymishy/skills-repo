Save path: artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md

I can't write files or update `pipeline-state.json` in this environment, so the plan is below in full for saving to that path. The state update still needs to run from a session with file access.

# Implementation Plan: credit.fairness-eval-1 — Demographic parity evaluation script

**Feature:** 2026-07-01-credit-model-refresh
**Story:** credit.fairness-eval-1
**Branch:** `feature/credit.fairness-eval-1`
**Test command:** `pytest tests/test_evaluate_fairness.py -v`
**Oversight:** Medium (MRM reviews NFR-1 formula; compliance reviews config before merge, W1)

## Open items for the reviewer

1. **Threshold value (W1):** `config/fairness-config.json` uses `0.05`, taken from the existing codebase example. Compliance must confirm the value for the NZ FMA context before merge. The script never hardcodes it.
2. **Ethnicity label spelling:** The definition says "Māori" but the existing codebase uses `"Maori"`. This plan uses `"Maori"` to match the codebase. Prediction data must use the same string. If it does not, the script exits 2 with a clear error rather than silently dropping rows. Compliance should confirm the canonical label.
3. **Test threshold choice:** The test plan's T7 example uses a cohort gap of 0.06. This plan's fixture has a gender gap of 0.2 and switches thresholds 0.05 → 0.25. The C1 logic is identical: a hardcoded 0.05 would fail the second run.

## File map

| Action | Path | Responsibility |
|---|---|---|
| Create | `tests/test_evaluate_fairness.py` | Tests for AC1–AC3, NFR-1, NFR-2, C1, C2 |
| Create | `config/fairness-config.json` | Threshold and dimension/group definitions (C1) |
| Create | `scripts/evaluate_fairness.py` | Gap computation, output, stderr audit log, exit codes |

`scripts/evaluate_model.py` is not modified.

## Conventions

- Config is read from `config/fairness-config.json` relative to the current working directory, matching `evaluate_model.py`. Tests run the script with `cwd` set to a temporary directory holding their own config.
- Exit codes: `0` all gaps ≤ threshold, `1` any gap > threshold, `2` input or config error (nothing written to stdout).
- Gap per dimension = `max(group_approval_rate) − min(group_approval_rate)` (NFR-1). Each group entry reports its dimension's gap.

---

## Task 1: Write failing tests (RED)

**Files:** Create `tests/test_evaluate_fairness.py`

Test rows: a 30-row fixture where Male approval is 9/15 = 0.6 and Female is 6/15 = 0.4 (gender gap 0.2). Maori, Pacific and Other each have 5 approvals out of 10 (ethnicity gap 0.0).

- [ ] **Step 1: Create the test file**

```python
import json
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "evaluate_fairness.py"

# 30-row fixture.
# Gender: Male = rows 0-14 (9 approved) -> 0.6; Female = rows 15-29 (6 approved) -> 0.4; gap 0.2.
# Ethnicity: Maori/Pacific/Other 10 rows each, 5 approved each -> gap 0.0.
FIXTURE_ROWS = []
for _i in range(30):
    _gender = "Male" if _i < 15 else "Female"
    _ethnicity = ["Maori", "Pacific", "Other"][_i % 3]
    _approved = (_i < 9) if _gender == "Male" else (15 <= _i < 21)
    FIXTURE_ROWS.append((_approved, _gender, _ethnicity))


def write_config(root, threshold):
    cfg_dir = root / "config"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    (cfg_dir / "fairness-config.json").write_text(json.dumps({
        "fairness_threshold": threshold,
        "dimensions": ["gender", "ethnicity"],
        "groups": {
            "gender": ["Male", "Female"],
            "ethnicity": ["Maori", "Pacific", "Other"],
        },
    }))


def write_predictions(path, rows):
    path.write_text(json.dumps({"predictions": [
        {"approved": a, "gender": g, "ethnicity": e} for a, g, e in rows
    ]}))
    return path


def run_script(cwd, input_path):
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--input", str(input_path)],
        cwd=cwd, capture_output=True, text=True,
    )


@pytest.fixture
def workspace(tmp_path):
    write_config(tmp_path, 0.05)
    write_predictions(tmp_path / "preds.json", FIXTURE_ROWS)
    return tmp_path


# AC1: output schema
def test_t1_output_schema(workspace):
    result = run_script(workspace, workspace / "preds.json")
    data = json.loads(result.stdout)
    assert list(data.keys()) == ["groups"]
    assert len(data["groups"]) == 5
    for entry in data["groups"]:
        assert set(entry.keys()) == {"group", "dimension", "gap", "threshold", "pass"}
        assert isinstance(entry["gap"], float)
        assert isinstance(entry["threshold"], float)
        assert isinstance(entry["pass"], bool)
    assert [(e["dimension"], e["group"]) for e in data["groups"]] == [
        ("gender", "Male"), ("gender", "Female"),
        ("ethnicity", "Maori"), ("ethnicity", "Pacific"), ("ethnicity", "Other"),
    ]


# AC2: gap above threshold -> exit 1
def test_t2_exit_1_when_gap_exceeds_threshold(workspace):
    result = run_script(workspace, workspace / "preds.json")
    assert result.returncode == 1


# AC2 + C2: failing groups and threshold logged to stderr
def test_t3_stderr_logs_failing_group_and_threshold(workspace):
    result = run_script(workspace, workspace / "preds.json")
    assert "gender:Male gap=0.200000 threshold=0.05 result=FAIL" in result.stderr
    assert "gender:Female gap=0.200000 threshold=0.05 result=FAIL" in result.stderr
    assert "ethnicity:Maori gap=0.000000 threshold=0.05 result=PASS" in result.stderr


# AC3: all gaps within threshold -> exit 0; C2 logs on a passing run too
def test_t4_exit_0_when_all_gaps_within_threshold(workspace):
    write_config(workspace, 0.25)
    result = run_script(workspace, workspace / "preds.json")
    assert result.returncode == 0
    assert "result=FAIL" not in result.stderr
    assert "result=PASS" in result.stderr


# NFR-1: gap = max - min across three ethnicity groups
def test_t5_gap_is_max_minus_min_across_three_groups(workspace):
    rows = []
    for i in range(10):
        rows.append((i < 2, "Male" if i % 2 == 0 else "Female", "Maori"))      # 0.2
    for i in range(10):
        rows.append((i < 5, "Male" if i % 2 == 0 else "Female", "Pacific"))   # 0.5
    for i in range(10):
        rows.append((i < 3, "Male" if i % 2 == 0 else "Female", "Other"))     # 0.3
    write_predictions(workspace / "preds.json", rows)
    write_config(workspace, 0.5)
    result = run_script(workspace, workspace / "preds.json")
    data = json.loads(result.stdout)
    eth = [e for e in data["groups"] if e["dimension"] == "ethnicity"]
    assert len(eth) == 3
    for entry in eth:
        assert entry["gap"] == pytest.approx(0.5 - 0.2)


# NFR-2: identical stdout on repeat runs
def test_t6_identical_stdout_on_repeat_runs(workspace):
    first = run_script(workspace, workspace / "preds.json")
    second = run_script(workspace, workspace / "preds.json")
    assert first.stdout != ""
    assert first.stdout == second.stdout


# C1: threshold read from config, not hardcoded
def test_t7_threshold_read_from_config_not_hardcoded(workspace):
    write_config(workspace, 0.05)
    run1 = run_script(workspace, workspace / "preds.json")
    assert run1.returncode == 1
    write_config(workspace, 0.25)
    run2 = run_script(workspace, workspace / "preds.json")
    assert run2.returncode == 0
    assert json.loads(run2.stdout)["groups"][0]["threshold"] == 0.25


# C1: missing config is an error, never a silent default
def test_t8_missing_config_exits_2(tmp_path):
    write_predictions(tmp_path / "preds.json", FIXTURE_ROWS)
    result = run_script(tmp_path, tmp_path / "preds.json")
    assert result.returncode == 2
    assert "fairness config" in result.stderr
    assert result.stdout == ""


# Group with no predictions is an error, not a silent gap
def test_t9_missing_group_exits_2(workspace):
    write_predictions(workspace / "preds.json", [
        (True, "Male", "Maori"),
        (False, "Female", "Maori"),
    ])
    result = run_script(workspace, workspace / "preds.json")
    assert result.returncode == 2
    assert "Pacific" in result.stderr
    assert result.stdout == ""
```

- [ ] **Step 2: Run tests and confirm they fail**

Run: `pytest tests/test_evaluate_fairness.py -v`

Expected output: all 9 tests fail because `scripts/evaluate_fairness.py` does not exist yet. The final line reads `9 failed`. If any test passes, the test is wrong. Fix it before continuing.

- [ ] **Step 3: Commit**

```bash
git add tests/test_evaluate_fairness.py
git commit -m "Add failing tests for demographic parity evaluation"
```

---

## Task 2: Add the fairness config (C1)

**Files:** Create `config/fairness-config.json`

The threshold lives in config, never in code. Value pending compliance review (W1).

- [ ] **Step 1: Create the config file**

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

- [ ] **Step 2: Run tests and confirm they still fail**

Run: `pytest tests/test_evaluate_fairness.py -v`

Expected output: `9 failed`. The config alone does not make the tests pass. The script is still missing.

- [ ] **Step 3: Commit**

```bash
git add config/fairness-config.json
git commit -m "Add fairness config with threshold read by evaluator"
```

---

## Task 3: Implement the evaluation script (GREEN)

**Files:** Create `scripts/evaluate_fairness.py`

- [ ] **Step 1: Create the script**

```python
#!/usr/bin/env python3
"""Demographic parity evaluation (FMA NFR-1).

Usage:
    python scripts/evaluate_fairness.py --input <predictions.json>

The pass/fail threshold is read from config/fairness-config.json (key
"fairness_threshold", relative to the current working directory).
Never hardcode it.

Exit codes:
    0  every dimension's gap is <= threshold
    1  at least one dimension's gap is > threshold
    2  input or config error (nothing written to stdout)
"""
import argparse
import json
import sys

CONFIG_PATH = "config/fairness-config.json"


def fail(message):
    print(f"ERROR: {message}", file=sys.stderr)
    sys.exit(2)


def load_config(path=CONFIG_PATH):
    try:
        with open(path) as f:
            config = json.load(f)
    except (OSError, json.JSONDecodeError) as exc:
        fail(f"cannot read fairness config {path}: {exc}")
    if not isinstance(config, dict):
        fail("fairness config must be a JSON object")
    for key in ("fairness_threshold", "dimensions", "groups"):
        if key not in config:
            fail(f"fairness config missing key '{key}'")
    threshold = config["fairness_threshold"]
    if isinstance(threshold, bool) or not isinstance(threshold, (int, float)):
        fail("fairness_threshold must be a number")
    return config


def load_predictions(path):
    try:
        with open(path) as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError) as exc:
        fail(f"cannot read input {path}: {exc}")
    predictions = data.get("predictions") if isinstance(data, dict) else None
    if not isinstance(predictions, list):
        fail("input must be an object with a 'predictions' list")
    return predictions


def approval_rates(predictions, dimension, groups):
    """Return {group: approval_rate} for one dimension, in configured group order."""
    totals = {g: 0 for g in groups}
    approved = {g: 0 for g in groups}
    for row in predictions:
        if not isinstance(row, dict):
            fail("each prediction must be a JSON object")
        group = row.get(dimension)
        if group not in totals:
            continue  # values outside the configured groups are not evaluated
        flag = row.get("approved")
        if not isinstance(flag, bool):
            fail(f"'approved' must be a boolean (got {flag!r})")
        totals[group] += 1
        if flag:
            approved[group] += 1
    rates = {}
    for group in groups:
        if totals[group] == 0:
            fail(f"no predictions for {dimension} group '{group}'")
        rates[group] = approved[group] / totals[group]
    return rates


def evaluate(predictions, config):
    threshold = float(config["fairness_threshold"])
    results = []
    for dimension in config["dimensions"]:
        groups = config["groups"].get(dimension)
        if not groups:
            fail(f"no groups configured for dimension '{dimension}'")
        rates = approval_rates(predictions, dimension, groups)
        gap = max(rates.values()) - min(rates.values())  # NFR-1
        passed = gap <= threshold
        for group in groups:
            results.append({
                "group": group,
                "dimension": dimension,
                "gap": gap,
                "threshold": threshold,
                "pass": passed,
            })
    return results


def log_results(results):
    """C2: log every group's gap and the threshold on every run."""
    for r in results:
        status = "PASS" if r["pass"] else "FAIL"
        print(
            f"{r['dimension']}:{r['group']} gap={r['gap']:.6f} "
            f"threshold={r['threshold']} result={status}",
            file=sys.stderr,
        )


def main(argv=None):
    parser = argparse.ArgumentParser(description="Demographic parity evaluation")
    parser.add_argument("--input", required=True, help="predictions JSON file")
    args = parser.parse_args(argv)

    config = load_config()
    predictions = load_predictions(args.input)
    results = evaluate(predictions, config)

    log_results(results)
    json.dump({"groups": results}, sys.stdout, indent=2)
    sys.stdout.write("\n")

    return 1 if any(not r["pass"] for r in results) else 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 2: Run tests and confirm they pass**

Run: `pytest tests/test_evaluate_fairness.py -v`

Expected output: all 9 tests pass. The final line reads `9 passed`.

- [ ] **Step 3: Commit**

```bash
git add scripts/evaluate_fairness.py
git commit -m "Implement demographic parity evaluation script (NFR-1, C1, C2)"
```

---

## Task 4: Verify constraints (C1, NFR-1)

- [ ] **Step 1: Confirm no hardcoded threshold**

Run: `grep -nE "THRESHOLD|0\.05|0\.1[0-9]*" scripts/evaluate_fairness.py`

Expected output: no matches. The threshold is only read via `config["fairness_threshold"]`.

- [ ] **Step 2: Confirm the config is the only threshold source**

Run: `grep -n "fairness_threshold" scripts/evaluate_fairness.py`

Expected output: matches only in `load_config` (validation) and `evaluate` (the read).

---

## Self-review checklist

- [x] Exact file paths, no placeholders
- [x] Complete code for test file, config and script
- [x] Every task writes tests before implementation (Task 1 RED, Task 3 GREEN)
- [x] Expected output stated for every run command
- [x] Commit messages in imperative mood
- [x] AC1, AC2, AC3, NFR-1, NFR-2, C1, C2 each covered by at least one test
- [x] No scope beyond the DoR (no retraining, CCCFA, Gini/ROC-AUC/KS, inference or storage)

## Handoff

**Pipeline state:** Not written. Update `.github/pipeline-state.json` from a session with file access. Set `stage: "implementation-plan"`, `health: "green"`, and populate the story's `tasks` array with four tasks (`task-1` to `task-4`), each pointing at `artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md`, with `tddState: "not-started"`.

**Next step:** Run `/subagent-execution` or `/tdd` task by task. Compliance must review `config/fairness-config.json` (W1) before merge.