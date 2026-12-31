Save path: artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md

*I have no file or command tools here, so the plan below is not saved, nothing has been run (expected outputs are predictions) and `pipeline-state.json` is not updated.*

# Implementation plan: credit.fairness-eval-1 (demographic parity evaluation script)

**Loaded:** Implement demographic parity evaluation script
**ACs:** 3 | **Planned tests:** T1–T7 plus 6 additions | **Constraints:** C1 (threshold from config), C2 (stderr audit log), NFR-1 (max−min per dimension), NFR-2 (deterministic output)

**Goal:** A standalone script that reports demographic parity gaps and exits 1 when a gap exceeds the configured threshold.
**Branch:** `feature/credit.fairness-eval-1` | **Oversight:** Medium
**Assumed:** the AC verification script and worktree exist. `.github/context.yml` and `templates/implementation-plan.md` were not available, so names and layout are defaults.

## Decisions for reviewers

1. **Gap in per-group output.** AC1 wants one entry per group, but NFR-1 defines the gap per dimension. Each group entry carries its dimension's gap, so all groups in a failing dimension are marked failing. **MRM should confirm this.**
2. **Boundary.** A gap equal to the threshold passes. Plain float arithmetic gives `0.55 - 0.50 > 0.05`, so Task 4 uses exact fractions. The NFR-1 formula is unchanged.
3. **Māori spelling.** NFR-1 says "Māori" but the existing config comment says "Maori". Matching ignores macrons, and output uses the config label.
4. **Addition beyond the ACs (Task 5).** Bad input exits 2 with no stdout result. This covers unknown labels, empty groups and non-boolean `approved`. Without it, people can be silently left out of a passing result, or a crash can exit 1 and look like a fairness failure.

## File map

| File | Action | Responsibility |
|---|---|---|
| `scripts/evaluate_fairness.py` | Create | Load inputs, compute gaps, report, set exit code |
| `tests/test_evaluate_fairness.py` | Create | All tests |
| `config/fairness-config.json` | Create | Threshold, dimensions, groups |

`scripts/evaluate_model.py` is not modified. The new script is standalone, as the DoR requires, and reads files as UTF-8.

*Confirmation step: I took "looks good".*

---

## Task 1: Output parity results (AC1, NFR-1, NFR-2)
**Model class:** balanced

### Step 1: Write the failing tests (T1, T5, T6)
Create `tests/test_evaluate_fairness.py`. Each test runs a copy of the script in a temporary directory, so changing the threshold never touches the real config.

```python
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
SCRIPT = REPO / "scripts" / "evaluate_fairness.py"
GENDERS = ["Male", "Female"]
ETHNICITIES = ["Māori", "Pacific", "Other"]


def cohort(maori, pacific, other, total=100):
    """Approved counts per ethnicity, out of `total` each, alternating gender."""
    return [
        {"approved": i < approved, "gender": GENDERS[i % 2], "ethnicity": name}
        for name, approved in zip(ETHNICITIES, [maori, pacific, other])
        for i in range(total)
    ]


def run(tmp_path, records, threshold=0.05):
    (tmp_path / "scripts").mkdir(exist_ok=True)
    (tmp_path / "config").mkdir(exist_ok=True)
    script = tmp_path / "scripts" / SCRIPT.name
    shutil.copy(SCRIPT, script)
    config = {
        "fairness_threshold": threshold,
        "dimensions": ["gender", "ethnicity"],
        "groups": {"gender": GENDERS, "ethnicity": ETHNICITIES},
    }
    (tmp_path / "config" / "fairness-config.json").write_text(
        json.dumps(config), encoding="utf-8")
    data = tmp_path / "predictions.json"
    data.write_text(json.dumps({"predictions": records}), encoding="utf-8")
    return subprocess.run(
        [sys.executable, str(script), "--input", str(data)],
        capture_output=True, encoding="utf-8", cwd=tmp_path,
        env={**os.environ, "PYTHONIOENCODING": "utf-8"})


def test_t1_output_schema(tmp_path):
    result = run(tmp_path, cohort(60, 50, 80), threshold=0.07)
    groups = json.loads(result.stdout)["groups"]
    assert [(g["dimension"], g["group"]) for g in groups] == (
        [("gender", n) for n in GENDERS]
        + [("ethnicity", n) for n in ETHNICITIES])
    for g in groups:
        assert set(g) == {"group", "dimension", "gap", "threshold", "pass"}
        assert isinstance(g["gap"], float)
        assert g["threshold"] == 0.07
        assert isinstance(g["pass"], bool)


def test_t5_gap_is_max_minus_min(tmp_path):
    groups = json.loads(run(tmp_path, cohort(60, 50, 80)).stdout)["groups"]
    gaps = {g["group"]: g["gap"] for g in groups}
    for name in ETHNICITIES:
        assert gaps[name] == pytest.approx(0.30)
    for name in GENDERS:
        assert gaps[name] == pytest.approx(0.0)


def test_t6_output_is_deterministic(tmp_path):
    first = run(tmp_path, cohort(60, 50, 80))
    second = run(tmp_path, cohort(60, 50, 80))
    assert first.stdout
    assert first.stdout == second.stdout


def test_repo_config_has_required_keys():
    path = REPO / "config" / "fairness-config.json"
    config = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(config["fairness_threshold"], float)
    assert config["groups"] == {"gender": GENDERS, "ethnicity": ETHNICITIES}
```

### Step 2: Confirm RED
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `4 failed` (`FileNotFoundError` for the missing script and config)

### Step 3: Implement
Create `config/fairness-config.json`:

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

Create `scripts/evaluate_fairness.py`:

```python
#!/usr/bin/env python3
"""Demographic parity evaluation of model predictions."""
import argparse
import json
import sys
from pathlib import Path

CONFIG_PATH = Path(__file__).resolve().parents[1] / "config" / "fairness-config.json"


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def evaluate(predictions, config):
    threshold = config["fairness_threshold"]
    results = []
    for dimension in config["dimensions"]:
        names = config["groups"][dimension]
        rates = []
        for name in names:
            members = [p for p in predictions if p[dimension] == name]
            rates.append(sum(p["approved"] for p in members) / len(members))
        gap = max(rates) - min(rates)
        for name in names:
            results.append({"group": name, "dimension": dimension, "gap": gap,
                            "threshold": threshold, "pass": gap <= threshold})
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, help="predictions JSON file")
    args = parser.parse_args()
    results = evaluate(load_json(args.input)["predictions"], load_json(CONFIG_PATH))
    sys.stdout.write(json.dumps({"groups": results}, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

### Step 4: Confirm GREEN
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `4 passed`

### Step 5: Commit
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py config/fairness-config.json
git commit -m "Add demographic parity evaluation output (credit.fairness-eval-1)"
```

---

## Task 2: Pass cleanly and log the audit trail (AC3, C2)
**Model class:** fast/cheap

### Step 1: Write the failing test (T4)
Append to `tests/test_evaluate_fairness.py`:

```python
def audit_lines(result):
    return [l for l in result.stderr.splitlines() if l.startswith("fairness-audit")]


def test_t4_pass_exits_0_and_logs_every_group(tmp_path):
    result = run(tmp_path, cohort(52, 50, 50))
    assert result.returncode == 0
    lines = audit_lines(result)
    assert len(lines) == 5
    for line in lines:
        assert "gap=" in line
        assert "threshold=0.05" in line
        assert "result=PASS" in line
```

### Step 2: Confirm RED
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `1 failed, 4 passed` (`assert 0 == 5`)

### Step 3: Implement
In `scripts/evaluate_fairness.py`, add above `main`:

```python
def log_audit(results):
    for r in results:
        outcome = "PASS" if r["pass"] else "FAIL"
        print(f"fairness-audit dimension={r['dimension']} group={r['group']} "
              f"gap={r['gap']} threshold={r['threshold']} result={outcome}",
              file=sys.stderr)
```

In `main`, add this line directly after `results = evaluate(...)`:

```python
    log_audit(results)
```

### Step 4: Confirm GREEN
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `5 passed`

### Step 5: Commit
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Log fairness audit trail to stderr on every run"
```

---

## Task 3: Fail on a threshold breach (AC2, C1)
**Model class:** fast/cheap

### Step 1: Write the failing tests (T2, T3, T7)
Append:

```python
def test_t2_breach_exits_1(tmp_path):
    assert run(tmp_path, cohort(50, 50, 80)).returncode == 1


def test_t3_breach_logs_failing_groups(tmp_path):
    result = run(tmp_path, cohort(50, 50, 80))
    assert result.returncode == 1
    failing = [l for l in audit_lines(result) if "result=FAIL" in l]
    assert len(failing) == 3
    for name, line in zip(ETHNICITIES, failing):
        assert f"group={name} " in line
    assert len(audit_lines(result)) == 5


def test_t7_threshold_comes_from_config(tmp_path):
    records = cohort(56, 50, 50)  # ethnicity gap 0.06
    assert run(tmp_path, records, threshold=0.05).returncode == 1
    assert run(tmp_path, records, threshold=0.10).returncode == 0
```

### Step 2: Confirm RED
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `3 failed, 5 passed` (`assert 0 == 1`)

### Step 3: Implement
In `main`, replace `return 0` with:

```python
    return 0 if all(r["pass"] for r in results) else 1
```

### Step 4: Confirm GREEN
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `8 passed`

### Step 5: Commit
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Exit 1 when a parity gap exceeds the configured threshold"
```

---

## Task 4: Get the threshold boundary exact (AC3)
**Model class:** balanced

### Step 1: Write the failing test
Append:

```python
def test_gap_equal_to_threshold_passes(tmp_path):
    result = run(tmp_path, cohort(55, 50, 50), threshold=0.05)
    assert result.returncode == 0
```

### Step 2: Confirm RED
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `1 failed, 8 passed` (`assert 1 == 0`, because the float gap is `0.050000000000000044`)

### Step 3: Implement
Add to the imports:

```python
from fractions import Fraction
```

Replace `evaluate`:

```python
def evaluate(predictions, config):
    threshold = config["fairness_threshold"]
    limit = Fraction(str(threshold))
    results = []
    for dimension in config["dimensions"]:
        names = config["groups"][dimension]
        rates = []
        for name in names:
            members = [p for p in predictions if p[dimension] == name]
            rates.append(Fraction(sum(p["approved"] for p in members), len(members)))
        gap = max(rates) - min(rates)
        for name in names:
            results.append({"group": name, "dimension": dimension, "gap": float(gap),
                            "threshold": threshold, "pass": gap <= limit})
    return results
```

### Step 4: Confirm GREEN
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `9 passed`

### Step 5: Commit
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Compare parity gaps to the threshold using exact fractions"
```

---

## Task 5: Reject input that would corrupt the result (NFR-1 group definitions)
**Model class:** balanced

### Step 1: Write the failing tests
Append:

```python
def assert_rejected(result):
    assert result.returncode == 2
    assert result.stdout == ""
    assert "fairness-error" in result.stderr


def test_unknown_group_label_is_rejected(tmp_path):
    extra = {"approved": False, "gender": "Male", "ethnicity": "Asian"}
    assert_rejected(run(tmp_path, cohort(50, 50, 50) + [extra]))


def test_empty_group_is_rejected(tmp_path):
    records = [r for r in cohort(50, 50, 50) if r["ethnicity"] != "Pacific"]
    assert_rejected(run(tmp_path, records))


def test_non_boolean_approved_is_rejected(tmp_path):
    records = cohort(50, 50, 50)
    records[0]["approved"] = "false"
    assert_rejected(run(tmp_path, records))


def test_maori_without_macron_is_matched(tmp_path):
    records = cohort(50, 50, 50)
    for r in records:
        if r["ethnicity"] == "Māori":
            r["ethnicity"] = "Maori"
    result = run(tmp_path, records)
    assert result.returncode == 0
    assert "group=Māori " in result.stderr
```

### Step 2: Confirm RED
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `4 failed, 9 passed`

### Step 3: Implement
Add `import unicodedata` to the imports. Add above `evaluate`:

```python
def fold(label):
    """Strip macrons so that 'Maori' and 'Māori' match."""
    decomposed = unicodedata.normalize("NFKD", label)
    return "".join(c for c in decomposed if not unicodedata.combining(c))
```

Replace `evaluate` and `main`:

```python
def evaluate(predictions, config):
    threshold = config["fairness_threshold"]
    limit = Fraction(str(threshold))
    if not all(isinstance(p["approved"], bool) for p in predictions):
        raise ValueError("'approved' must be true or false")
    results = []
    for dimension in config["dimensions"]:
        names = config["groups"][dimension]
        outcomes = {fold(name): [] for name in names}
        for p in predictions:
            label = fold(p[dimension])
            if label not in outcomes:
                raise ValueError(f"unknown {dimension} label: {p[dimension]!r}")
            outcomes[label].append(p["approved"])
        empty = [name for name in names if not outcomes[fold(name)]]
        if empty:
            raise ValueError(f"no records for {dimension} group(s): {empty}")
        rates = [Fraction(sum(v), len(v)) for v in outcomes.values()]
        gap = max(rates) - min(rates)
        for name in names:
            results.append({"group": name, "dimension": dimension, "gap": float(gap),
                            "threshold": threshold, "pass": gap <= limit})
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, help="predictions JSON file")
    args = parser.parse_args()
    try:
        results = evaluate(load_json(args.input)["predictions"], load_json(CONFIG_PATH))
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"fairness-error {type(error).__name__}: {error}", file=sys.stderr)
        return 2
    log_audit(results)
    sys.stdout.write(json.dumps({"groups": results}, indent=2) + "\n")
    return 0 if all(r["pass"] for r in results) else 1
```

### Step 4: Confirm GREEN
Run: `pytest tests/test_evaluate_fairness.py -v`
Expected: `13 passed`

### Step 5: Commit
```bash
git add scripts/evaluate_fairness.py tests/test_evaluate_fairness.py
git commit -m "Reject prediction input that would distort parity results"
```

---

## Merge gates
- [ ] **W1:** Compliance reviews `config/fairness-config.json`, including whether `0.05` is right for the jurisdiction (NZ FMA and AU APRA differ).
- [ ] **MRM:** Reviews the NFR-1 formula and decisions 1–4.

## Self-review
All ACs are covered (3/3). Each task has its test before its implementation, exact paths, code, run commands with expected results and a commit message. The one item beyond the ACs is Task 5 (decision 4).

## Handoff
**Next step:** I recommend option 1, `/subagent-execution`.

**Pending pipeline-state write** (not done; apply it using the skill's fetch-from-master procedure). Set the story to `stage: "implementation-plan"`, `health: "green"`, `updatedAt: <time of write>`, leave the feature-level `updatedAt` alone, recompute the epic `status`, and add:

```json
"tasks": [
  {"id": "task-1", "name": "Output parity results", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-2", "name": "Pass cleanly and log audit trail", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-3", "name": "Fail on threshold breach", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-4", "name": "Exact threshold boundary", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"},
  {"id": "task-5", "name": "Reject distorting input", "tddState": "not-started", "file": "artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md"}
]
```

The timing record for `.github/pipeline-timings.jsonl` was also not written, as I had no way to capture a start time.