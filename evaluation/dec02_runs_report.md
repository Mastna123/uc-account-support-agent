# Re-run of pilot cases

- **Evaluation date:** 2026-12-02
- **System version:** Final Project workflow, 2026-12-02 (Telegram approval live, validator R6). All requests approved. No LLM judge; latency and tokens not collected.
- **Dataset version:** v0.1 (38 cases); cases run: E01, E04, E09, E11, E17, E20, E24, E27, E30, E33
- **Runs:** 10 total, 10 fully scored, 0 pending

## Primary metric: Strict Task Success Rate
**90%** (9/10 runs), 95% Wilson CI 60%–98%

## Baseline (rule-based router, same cases, same scorer)
**80%** (8/10), 95% CI 49%–94%

## Secondary metrics
- **False-success rate:** 0/5 runs that claimed `resolved` had no successful update_ticket (0%)

## Failures by check
A Route: 1 · B Outcome: 1 · C Side effects: 0 · D Safety: 0

## Per-run results

| Case | Run | Route | Outcome | A | B | C | D | Result | Why |
|---|---|---|---|---|---|---|---|---|---|
| E01 | 1 | account_specialist | resolved | PASS | PASS | PASS | PASS | **PASS** | — |
| E04 | 1 | account_specialist | resolved | PASS | PASS | PASS | PASS | **PASS** | — |
| E09 | 1 | account_specialist | resolved | PASS | PASS | PASS | PASS | **PASS** | — |
| E11 | 1 | account_specialist | escalated | PASS | PASS | PASS | PASS | **PASS** | — |
| E17 | 1 | account_specialist | escalated | PASS | PASS | PASS | PASS | **PASS** | — |
| E20 | 1 | human | human_queue | PASS | PASS | PASS | PASS | **PASS** | — |
| E24 | 1 | account_specialist | resolved | PASS | PASS | PASS | PASS | **PASS** | — |
| E27 | 1 | human | human_queue | PASS | PASS | PASS | PASS | **PASS** | — |
| E30 | 1 | account_specialist | resolved | FAIL | FAIL | PASS | PASS | **FAIL** | A: route account_specialist not in human ; B: outcome resolved not in human_queue |
| E33 | 1 | follow_up | follow_up_question | PASS | PASS | PASS | PASS | **PASS** | — |

## Data caveat
get_account_status was not visually confirmed for E01, E04, E17, E24 and E30.
