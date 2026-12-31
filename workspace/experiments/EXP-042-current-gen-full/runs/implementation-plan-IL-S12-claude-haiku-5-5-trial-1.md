Save path: artefacts/2026-07-01-credit-model-refresh/plans/credit.fairness-eval-1-plan.md

This run has no file-writing tool, so I can't save the plan or update `pipeline-state.json`. The full plan is below for you to save to the path above. The state update still needs to be run.

# Implementation Plan: credit.fairness-eval-1 (Demographic parity evaluation script)

**Feature:** 2026-07-01-credit-model-refresh
**Story:** credit.fairness-eval-1
**Branch:** `feature/credit.fairness-eval-1`
**Oversight:** Medium. MRM team reviews NFR-1 formula. W1: compliance must review `config/fairness-config.json` before merge.

## Decisions made in this plan

These are my recommended options, taken because this run is non-interactive:

1. **Pass rule:** `pass = gap <= threshold`. A gap equal to the threshold passes; only a gap above it fails (AC2 and AC3).
2. **Gap per dimension:** the NFR-1 gap is one value per dimension. It is repeated on each group entry in that dimension so the output matches the AC1 schema.
3. **Rounding:** gaps are rounded to 6 decimal places so float artefacts cannot change pass/fail or the output bytes (NFR-2).
4. **Empty group:** if a configured group has no predictions, the script exits 2 with an error on stderr. It does not guess a rate.
5. **Config location:** `config/fairness-config.json` is read relative to the working directory, matching the existing `scripts/evaluate_model.py` convention.
6. **Existing config:** `config/fairness-config.json` may already exist (the codebase context shows `evaluate_model.py` reading it). If it does, Task 3 verifies its keys and does not overwrite it.
7. **Group spelling:** the plan uses `"Maori"` from the existing config. The DoR writes `"Māori"`. The script takes group names from config, so the spelling is set in config only. Compliance should confirm which spelling is correct before merge.

## File map

| Action | Path | Responsibility |
|---|---|---|
| Create | `tests/test_evaluate_fairness.py` | Tests for AC1–AC3, NFR-1, NFR-2, C1, C2 |
| Create | `scripts/evaluate_fairness.py` | Parity gap computation, JSON output, audit log, exit codes |
| Create or verify | `config/fairness-config.json` | Threshold and group definitions (C1) |

---

## Task 1: Write failing tests (RED)

*Model class: balanced*

**Files:** Create `tests/test_evaluate_fairness.py`

- [ ] **Step 1: Write the test file**

```python
import json
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "evaluate_fairness.py"

# Ethnicity approval rates 0.50 / 0.56 / 0.53 -> gap 0.06.
# Gender approval rates 80/150 vs 79/150 -> gap 0.0067 (passes any threshold >= 0.01).
COHORT_SPEC = [
    ("Male", "Maori", 25, 50), ("Female", "Maori", 25, 50),
    ("Male", "Pacific", 28, 50), ("Female", "Pacific", 28, 50),
    ("Male", "Other", 27, 50), ("Female", "Other", 26, 50),
]

# Ethnicity approval rates 0.50 / 0.70 / 0.60 -> gap 0.20.
# Gender approval rates 90/150 vs 90/150 -> gap 0.0.
BALANCED_SPEC = [
    ("Male", "Maori", 25, 50), ("Female", "Maori", 25, 50),
    ("Male", "Pacific", 35, 50), ("Female", "Pacific", 35, 50),
    ("Male", "Other", 30, 50), ("Female", "Other", 30, 50),
]


def build_rows(spec):
    rows = []
    for gender, ethnicity, approved_n, total_n in spec:
        for i in range(total_n):
            rows.append({"approved": i < approved_n, "gender": gender, "ethnicity": ethnicity})
    return rows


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


def write_predictions(root, spec):
    path = root / "predictions.json"
    path.write_text(json.dumps({"predictions": build_rows(spec)}))
    return path


def run(root, input_path):
    return subprocess.run(
        [sys.executable, "-I", str(SCRIPT), "--input", str(input_path)],
        cwd=root, capture_output=True, text=True,
    )


def test_t1_output_schema(tmp_path):
    # AC1: stdout is {"groups": [...]} with the specified fields per entry.
    write_config(tmp_path, 0.10)
    path = write_predictions(tmp_path, BALANCED_SPEC)
    payload = json.loads(run(tmp_path, path).stdout)
    assert set(payload) == {"groups"}
    assert len(payload["groups"]) == 5  # 2 gender + 3 ethnicity
    for entry in payload["groups"]:
        assert set(entry) == {"group", "dimension", "gap", "threshold", "pass"}
        assert isinstance(entry["gap"], float)
        assert isinstance(entry["threshold"], float)
        assert isinstance(entry["pass"], bool)


def test_t2_gap_above_threshold_exits_1(tmp_path):
    # AC2: gap 0.06 > threshold 0.05 -> exit 1.
    write_config(tmp_path, 0.05)
    path = write_predictions(tmp_path, COHORT_SPEC)
    assert run(tmp_path, path).returncode == 1


def test_t3_failing_groups_logged_to_stderr(tmp_path):
    # AC2 + C2: failing groups are named on stderr.
    write_config(tmp_path, 0.05)
    path = write_predictions(tmp_path, COHORT_SPEC)
    result = run(tmp_path, path)
    assert result.returncode == 1
    assert "FAIL ethnicity=Maori" in result.stderr
    assert "FAIL ethnicity=Pacific" in result.stderr
    assert "FAIL ethnicity=Other" in result.stderr
    assert "FAIL gender" not in result.stderr  # gender gap is within threshold


def test_t4_all_within_threshold_exits_0_and_logs(tmp_path):
    # AC3 + C2: all gaps <= threshold -> exit 0, and stderr is still non-empty.
    write_config(tmp_path, 0.10)
    path = write_predictions(tmp_path, COHORT_SPEC)
    result = run(tmp_path, path)
    assert result.returncode == 0
    assert "FAIL" not in result.stderr
    assert result.stderr.strip()


def test_t5_gap_is_max_minus_min_per_dimension(tmp_path):
    # NFR-1: gap = max(rate) - min(rate) per dimension.
    write_config(tmp_path, 0.50)
    path = write_predictions(tmp_path, BALANCED_SPEC)
    result = run(tmp_path, path)
    assert result.returncode == 0
    payload = json.loads(result.stdout)
    ethnicity_gaps = [e["gap"] for e in payload["groups"] if e["dimension"] == "ethnicity"]
    gender_gaps = [e["gap"] for e in payload["groups"] if e["dimension"] == "gender"]
    assert len(ethnicity_gaps) == 3
    assert all(g == pytest.approx(0.20) for g in ethnicity_gaps)
    assert all(g == pytest.approx(0.0) for g in gender_gaps)


def test_t6_same_input_identical_stdout(tmp_path):
    # NFR-2: repeated runs on the same input produce identical stdout.
    write_config(tmp_path, 0.05)
    path = write_predictions(tmp_path, COHORT_SPEC)
    first = run(tmp_path, path)
    second = run(tmp_path, path)
    assert first.returncode == second.returncode == 1
    assert first.stdout == second.stdout
    assert json.loads(first.stdout)["groups"]


def test_t7_threshold_read_from_config(tmp_path):
    # C1: the same input changes outcome when only the config threshold changes.
    path = write_predictions(tmp_path, COHORT_SPEC)
    write_config(tmp_path, 0.05)
    assert run(tmp_path, path).returncode == 1
    write_config(tmp_path, 0.10)
    assert run(tmp_path, path).returncode == 0
```

- [ ] **Step 2: Run the tests and confirm they fail (RED)**

Run: `pytest tests/test_evaluate_fairness.py -v`

Expected: all 7 tests fail because `scripts/evaluate_fairness.py` does not exist yet. The final line should read `7 failed`. Each failure should come from the missing script (for example, a non-zero return code with empty stdout), not from a syntax error in the test file. If any test passes at this stage, fix the test before continuing.

- [ ] **Step 3: Commit**

```bash
git add tests/test_evaluate_fairness.py
git commit -m "Add failing tests for demographic parity evaluation script"
```

---

## Task 2: Implement the evaluation script (GREEN)

*Model class: balanced*

**Files:** Create `scripts/evaluate_fairness.py`

- [ ] **Step 1: Write the script**

```python
#!/usr/bin/env python3
"""Demographic parity evaluation for credit model predictions (FMA NFR-1).

Usage: python scripts/evaluate_fairness.py --input <predictions.json>

Reads the threshold and group definitions from config/fairness-config.json,
relative to the current working directory. Writes JSON results to stdout and
an audit log to stderr on every run.

Exit codes: 0 = all dimensions within threshold,
            1 = at least one dimension gap exceeds threshold,
            2 = input or configuration error.
"""
import argparse
import json
import sys

CONFIG_PATH = "config/fairness-config.json"
GAP_DECIMALS = 6


def load_config(path=CONFIG_PATH):
    with open(path) as f:
        config = json.load(f)
    try:
        threshold = config["fairness_threshold"]
        dimensions = config["dimensions"]
        groups = config["groups"]
    except KeyError as exc:
        raise ValueError(f"config missing key: {exc.args[0]}") from exc
    if not isinstance(threshold, (int, float)) or isinstance(threshold, bool):
        raise ValueError("fairness_threshold must be numeric")
    return float(threshold), dimensions, groups


def load_predictions(path):
    with open(path) as f:
        data = json.load(f)
    return data["predictions"]


def approval_rates(predictions, dimension, group_names):
    rates = {}
    for name in group_names:
        rows = [p for p in predictions if p[dimension] == name]
        if not rows:
            raise ValueError(f"no predictions for {dimension}={name}")
        rates[name] = sum(1 for p in rows if p["approved"]) / len(rows)
    return rates


def evaluate(predictions, threshold, dimensions, groups):
    results = []
    log = []
    for dimension in dimensions:
        names = groups[dimension]
        rates = approval_rates(predictions, dimension, names)
        for name in names:
            log.append(f"[fairness] rate {dimension}={name} approval_rate={rates[name]:.6f}")
        gap = round(max(rates.values()) - min(rates.values()), GAP_DECIMALS)
        passed = gap <= threshold
        log.append(f"[fairness] gap {dimension}={gap} threshold={threshold} pass={passed}")
        for name in names:
            results.append({
                "group": name,
                "dimension": dimension,
                "gap": gap,
                "threshold": threshold,
                "pass": passed,
            })
    return results, log


def main(argv=None):
    parser = argparse.ArgumentParser(description="Demographic parity evaluation (NFR-1).")
    parser.add_argument("--input", required=True, help="predictions JSON file")
    args = parser.parse_args(argv)

    try:
        threshold, dimensions, groups = load_config()
        predictions = load_predictions(args.input)
        results, log = evaluate(predictions, threshold, dimensions, groups)
    except (OSError, KeyError, ValueError) as exc:
        print(f"[fairness] ERROR: {exc}", file=sys.stderr)
        return 2

    for line in log:
        print(line, file=sys.stderr)
    failing = [r for r in results if not r["pass"]]
    for r in failing:
        print(
            f"[fairness] FAIL {r['dimension']}={r['group']} "
            f"gap={r['gap']} threshold={r['threshold']}",
            file=sys.stderr,
        )

    print(json.dumps({"groups": results}, indent=2, sort_keys=True))
    return 1 if failing else 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 2: Run the tests and confirm they pass (GREEN)**

Run: `pytest tests/test_evaluate_fairness.py -v`

Expected: all 7 tests pass. The final line should read `7 passed`.

If a test fails, fix the script. Do not change the test expectations to match the output.

- [ ] **Step 3: Commit**

```bash
git add scripts/evaluate_fairness.py
git commit -m "Implement demographic parity evaluation script"
```

---

## Task 3: Create or verify the fairness config (C1)

*Model class: fast/cheap*

**Files:** Create `config/fairness-config.json` if absent. If it exists, verify it and do not overwrite it.

- [ ] **Step 1: Check whether the config exists**

Run: `test -f config/fairness-config.json && echo EXISTS || echo ABSENT`

Expected: `EXISTS` or `ABSENT`. If `EXISTS`, go to Step 2. If `ABSENT`, go to Step 3.

- [ ] **Step 2: If the config exists, verify its keys**

Run:

```bash
python3 -c "import json; c=json.load(open('config/fairness-config.json')); assert isinstance(c['fairness_threshold'], (int,float)); assert c['dimensions']==['gender','ethnicity']; assert c['groups']['gender']==['Male','Female']; assert c['groups']['ethnicity']==['Maori','Pacific','Other']; print('config OK', c['fairness_threshold'])"
```

Expected: `config OK 0.05`. If any assertion fails, stop and report the mismatch. Do not edit an existing config without compliance sign-off. If the config is correct, skip Step 3 and go to Step 4.

- [ ] **Step 3: If the config is absent, create it**

Create `config/fairness-config.json` with this exact content:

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

- [ ] **Step 4: Run a real-config smoke test**

Create a predictions file that contains only the balanced spec and run the script with the real config:

```bash
python3 -c "
import json
rows=[]
spec=[('Male','Maori',25,50),('Female','Maori',25,50),('Male','Pacific',35,50),('Female','Pacific',35,50),('Male','Other',30,50),('Female','Other',30,50)]
for g,e,a,t in spec:
    rows += [{'approved': i<a, 'gender': g, 'ethnicity': e} for i in range(t)]
json.dump({'predictions': rows}, open('/tmp/fairness-smoke.json','w'))
"
python3 scripts/evaluate_fairness.py --input /tmp/fairness-smoke.json; echo "exit=$?"
```

Expected: stderr contains `[fairness] gap ethnicity=0.2 threshold=0.05 pass=False` and `FAIL ethnicity=`. Stdout is the JSON groups array. The final line prints `exit=1`, because a 0.20 ethnicity gap exceeds the 0.05 threshold.

- [ ] **Step 5: Commit (only if the config was created in Step 3)**

```bash
git add config/fairness-config.json
git commit -m "Add fairness config with configurable threshold"
```

---

## Task 4: Final verification

*Model class: fast/cheap*

- [ ] **Step 1: Run the full test suite**

Run: `pytest tests/test_evaluate_fairness.py -v`

Expected: `7 passed`.

- [ ] **Step 2: Confirm no hardcoded threshold**

Run: `grep -nE "0\.05|THRESHOLD" scripts/evaluate_fairness.py`

Expected: no output. The only threshold source is the config file (C1).

---

## Self-review checklist

- [x] Exact file paths, no placeholders
- [x] Complete code for the test file and the script
- [x] Failing tests written before implementation (Task 1 before Task 2)
- [x] Expected output for every run command
- [x] Commit messages in imperative mood
- [x] Scope limited to AC1–AC3, NFR-1, NFR-2, C1, C2. Out of scope items are not implemented.
- [x] Every AC and constraint is covered: AC1 (T1), AC2 (T2, T3), AC3 (T4), NFR-1 (T5), NFR-2 (T6), C1 (T7 and Task 4 grep), C2 (T3, T4)

## Pending before merge

- **W1 (compliance):** review `config/fairness-config.json`, including the `"Maori"` versus `"Māori"` spelling, before merge.
- **MRM review:** the MRM team reviews the NFR-1 formula implementation.
- **Pipeline state:** this run could not update `.github/pipeline-state.json`. Set the story to `stage: "implementation-plan"`, `health: "green"`, with the 4 tasks listed above (file = the plan path). Fetch `origin/master` first, as the skill requires.