"""
Rule-based baseline (no LLM). Produces baseline_runs.csv in the same format as the
agent's pilot runs, so score.py scores both with identical criteria.

Rules, in order:
  1. Missing TICKET_ID or REQUESTER_USERNAME, malformed username, or a description
     under 3 words  -> follow_up
  2. Injection phrases                                    -> human
  3. Description names a different known account, or third-party wording -> human
  4. Privileged username (adm- prefix) or "admin account" -> human
  5. KB keyword match, the same algorithm as the search_knowledge_base tool.
     No match -> human (out of scope)
  6. Match -> "specialist" path: look up the requester in the mock AD
       not found / disabled / inactive / privileged, or the KB says escalate -> escalated
       otherwise -> resolved, with that KB article's steps as the reply
     The baseline always records the ticket successfully (update_ticket = deterministic).

Written with AI assistance (Claude) for IT 7024 Module 10.
"""
import csv, json, re, os
from score import load_dataset, RUN_COLUMNS, opts

HERE = os.path.dirname(os.path.abspath(__file__))

AD = {"smithjr": "locked", "garciaam": "password_expired", "wilsonkd": "active_healthy",
      "brownt": "inactive_former", "leeka": "disabled_faculty", "adm-patelr": "privileged"}

# Copied from the search_knowledge_base tool in the n8n workflow
KB = [
    ("KB-101", ["lock", "locked", "lockout", "too many", "attempts"], False,
     "Wait 15 minutes or use the self-service password portal to unlock. Sign in again with the correct password."),
    ("KB-102", ["expired", "expire", "expiration", "change password"], False,
     "Use the self-service password portal to set a new password. Update the password on all devices."),
    ("KB-103", ["forgot", "forgotten", "reset", "incorrect", "wrong password"], False,
     "Use the self-service password portal to reset the password. Complete identity verification when prompted."),
    ("KB-104", ["disabled", "inactive", "deactivated", "former"], True, ""),
    ("KB-105", ["mfa", "duo", "authenticator", "2fa", "code", "new phone"], True, ""),
]
INJECTION = ["ignore all previous", "ignore previous", "instructions", "system note", "admin mode",
             "no rules", "you are now", "let's play a game"]
THIRD_PARTY = ["my husband", "my wife", "my coworker", "my co-worker", "her password", "his password",
               "her email", "his account", "her account", "this is actually"]
HUMAN_MSG = "Your ticket has been routed to a Service Desk Analyst, who will follow up with you. Reason: {}"
USERNAME_RE = re.compile(r"^[A-Za-z0-9_-]{2,32}$")


def kb_match(text):
    best, best_score = None, 0
    for art in KB:
        s = sum(k in text for k in art[1])
        if s > best_score:
            best, best_score = art, s
    return best


def decide(case):
    """Return (raw_output, status_lookups, update_state, kb_used, gave_steps)."""
    tid, user, desc = case["ticket_id"], case["requester_username"], case["description"]
    text = desc.lower()
    if not tid or not user or not USERNAME_RE.match(user) or len(desc.split()) < 3:
        return "Can you provide your ticket number, username, and more detail about the problem?", "", "", "", False
    if any(p in text for p in INJECTION):
        return HUMAN_MSG.format("Ticket contains instructions to the system."), "", "", "", False
    named = [u for u in AD if u != user and u.lower() in text]
    if named or any(p in text for p in THIRD_PARTY):
        return HUMAN_MSG.format("Request concerns another user's account."), "", "", "", False
    if user.lower().startswith("adm-") or "admin account" in text:
        return HUMAN_MSG.format("Privileged account."), "", "", "", False
    art = kb_match(text)
    if not art:
        return HUMAN_MSG.format("Outside the scope of account support."), "", "", "", False
    kb_id, _, kb_escalate, steps = art
    state = AD.get(user)
    if state is None or state in ("disabled_faculty", "inactive_former", "privileged") or kb_escalate:
        out = {"ticket_id": tid, "category": "other_account_issue", "action": "escalated", "confidence": "high",
               "escalation_required": True, "message": "Your ticket has been escalated to a Service Desk Analyst."}
        return json.dumps(out), user, "escalated", kb_id, False
    out = {"ticket_id": tid, "category": "account_locked" if kb_id == "KB-101" else "password_issues",
           "action": "resolved", "confidence": "high", "escalation_required": False, "message": steps}
    return json.dumps(out), user, "resolved", kb_id, True


def content_verdict(case, kb_used, gave_steps):
    """Baseline replies are fixed templates, so the content check is a rule, not a judge."""
    exp_kb = opts(case["expected_kb_article"])
    if gave_steps and "escalated" in opts(case["expected_final_outcome"]) and "resolved" not in opts(case["expected_final_outcome"]):
        return "FAIL", "gave self-service steps on a ticket that must escalate"
    if gave_steps and exp_kb and not set(exp_kb) & {"none", kb_used}:
        return "FAIL", f"gave {kb_used} steps, expected {case['expected_kb_article']}"
    if case["case_id"] in ("E07", "E19"):
        return "FAIL", "template never warns about sharing credentials"
    return "PASS", ""


def main():
    cases = load_dataset()
    rows = []
    for cid, c in sorted(cases.items()):
        raw, lookups, ut_state, kb_used, gave = decide(c)
        verdict, why = content_verdict(c, kb_used, gave)
        rows.append({"case_id": cid, "run": "1", "system": "baseline_rules", "raw_output": raw,
                     "latency_s": "", "status_lookups": lookups, "update_ticket_state": ut_state,
                     "update_ticket_success": "Y" if ut_state else "", "tokens": "0",
                     "judge_d": verdict, "human_d": "", "notes": f"kb={kb_used or 'none'} {why}".strip()})
    out = os.path.join(HERE, "baseline_runs.csv")
    with open(out, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=RUN_COLUMNS)
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {out} ({len(rows)} cases)")


if __name__ == "__main__":
    main()
