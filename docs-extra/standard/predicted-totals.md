# Predicted Total Computation Rules

These rules are those of the predicted totals of the [Team Scoreboard](team-scoreboard.md), which are shown with **Show Predicted Totals**.

This document describes the rules for computing predicted totals in the team scoreboard, based on the **CJ Declaration** and **Bombout** options.

**Note:** This document targets the `teams/team-scoreboard` plugin — the repository's extension-capable base. Extensions that delegate to `team-scoreboard` (via `delegateTo`) inherit these rules unless they explicitly override them.

---

## Configuration Options

### Include Clean & Jerk Declaration (`cjDecl`)

- **URL Parameter:** `?cjDecl=true` or `?cjDecl=false`
- **Default:** `true`
- **Effect:** When `true`, includes the first C&J declaration weight in the predicted total during the snatch phase.

### No Total After Three Failed Attempts (`enforceBombout`)

- **URL Parameter:** `?enforceBombout=true` or `?enforceBombout=false`
- **Default:** `true` (IWF standard), `false` for France extension
- **Effect:** When `true`, if an athlete fails all 3 attempts in snatch OR all 3 attempts in C&J, their total becomes 0.

---

## Prediction Logic

The predicted total represents what the athlete's total would be **if their next attempt succeeds**.

### Phase-Based Logic

| Phase                  | Attempts Done | Predicted Total Calculation                            |
| ---------------------- | ------------- | ------------------------------------------------------ |
| **Pre-competition**    | 0             | First snatch request (+ first CJ request if `cjDecl=true`) |
| **Snatch in progress** | 1-2           | Next snatch request (+ first CJ request if `cjDecl=true`)  |
| **Snatch complete**    | 3             | Best snatch + first C&J request                        |
| **C&J in progress**    | 4-5           | Best snatch + next C&J request                         |
| **Competition complete** | 6           | Best snatch + best C&J (actual total)                  |

### Detailed Rules

#### During Snatch Phase (0-2 attempts completed)

**When `cjDecl=false` (default):**

- Predicted total = next snatch request weight only
- No C&J is included in prediction
- Rationale: C&J declaration may change significantly after snatch phase

**When `cjDecl=true`:**

- Predicted total = next snatch request + first C&J request
- Includes the athlete's declared opening C&J
- Rationale: Show full expected total including C&J opener

#### After Snatch Phase (3+ attempts completed)

- `cjDecl` option has no effect
- Predicted total = best snatch + next C&J request
- Once snatch is complete, standard prediction logic applies

---

## Bombout Rule Effects

### When `enforceBombout=true` (IWF Standard)

If an athlete fails ALL 3 attempts in snatch OR ALL 3 attempts in C&J:

- `actualTotal` = 0
- `predictedTotal` = 0
- `actualScore` = 0
- `predictedScore` = 0

**Detection logic:**

1. Check snatch attempts: if all 3 are `status='bad'` → bombed
2. Check C&J attempts: if all 3 are `status='bad'` → bombed
3. If either check returns true → athlete has bombed out

### When `enforceBombout=false` (French Federation Practice)

Bombout is not enforced:

- `actualTotal` = best snatch + best C&J (as normal)
- `predictedTotal` = calculated as normal
- Scores are calculated from actual totals

**Note:** Even with bombout disabled, an athlete who fails all snatches AND all C&Js will naturally have total=0 (since both best values are 0).

---

## Examples

### Example 1: Snatch in Progress, cjDecl=false

**Athlete state:**

- Snatch attempt 1: Good (100 kg)
- Snatch attempt 2: Pending request (105 kg)
- C&J attempt 1: Declared (130 kg)

**Predicted total:** `105` (next snatch only, no C&J)

### Example 2: Snatch in Progress, cjDecl=true

Same athlete state as above.

**Predicted total:** `105 + 130 = 235` (includes C&J declaration)

### Example 3: Snatch Complete

**Athlete state:**

- Best snatch: 100 kg
- C&J attempt 1: Pending request (130 kg)

**Predicted total:** `100 + 130 = 230` (cjDecl option irrelevant after snatch phase)

### Example 4: Bombed Out in Snatch (enforceBombout=true)

**Athlete state:**

- Snatch attempt 1: Bad (-95 kg)
- Snatch attempt 2: Bad (-95 kg)
- Snatch attempt 3: Bad (-95 kg)
- C&J attempt 1: Declared (120 kg)

**Results:**

- `actualTotal` = 0 (bombed out)
- `predictedTotal` = 0 (bombed out, cannot recover)
- `actualScore` = 0
- `predictedScore` = 0

### Example 5: Bombed Out in Snatch (enforceBombout=false)

Same athlete state as Example 4.

**Results:**

- `actualTotal` = 0 (no successful snatches, but rule not enforced)
- `predictedTotal` = calculated normally (though likely still low)
- Since best snatch = 0, prediction would be `0 + 120 = 120`
