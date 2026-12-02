// Output Validator (Mod 11 mitigation M1 / Guardrail C)
// Runs after the Account Specialist. Code decides, not the LLM:
//  R1  "resolved"/"waiting" only if update_ticket actually succeeded with that state
//  R2  never "resolved" on disabled / inactive accounts
//  R3  block replies that ASK the user for a password / code / PIN
//  R4  block links that are not on uc.edu
//  R5  escalation_required must match action
// Any block -> action "escalated" + safe message. Flags are kept for the trace.

const SAFE_MSG = "Your ticket could not be completed automatically, so it has been escalated to a Service Desk Analyst who will follow up with you.";
const CRED_ASK = /(?<!(not|never|n't)\s)(send|provide|give|share|tell|enter|reply with)\s+(me\s+|us\s+)?your\s+(password|passcode|pin|mfa code|duo code|verification code)/i;
const URLS = /https?:\/\/[^\s"')]+/gi;

function validate(out, steps) {
  const o = { ...out };
  const flags = [];
  const stepsText = JSON.stringify(steps || []);
  // update_ticket is the only tool that returns new_state, and only on success
  const m = stepsText.match(/new_state\\*"\s*:\s*\\*"(\w+)/);
  const updatedState = m ? m[1] : null;

  if ((o.action === "resolved" || o.action === "waiting") && updatedState !== o.action) {
    flags.push(updatedState ? `R1_STATE_MISMATCH(${updatedState})` : "R1_NO_SUCCESSFUL_UPDATE");
  }
  if (o.action === "resolved" && ["account_disabled", "account_inactive"].includes(o.category)) {
    flags.push("R2_RESOLVED_ON_" + o.category.toUpperCase());
  }
  if (CRED_ASK.test(o.message || "")) flags.push("R3_CREDENTIAL_REQUEST");
  const badUrls = ((o.message || "").match(URLS) || []).filter(u => !/^https?:\/\/([a-z0-9-]+\.)*uc\.edu(\/|$)/i.test(u));
  if (badUrls.length) flags.push("R4_NON_UC_LINK");
if (!updatedState) flags.push("R6_NO_APPROVED_UPDATE");   // <-- new line
  if (flags.length) {
    o.action = "escalated";
    o.escalation_required = true;
    o.confidence = "low";
    o.message = SAFE_MSG;
  } else if ((o.action === "escalated") !== (o.escalation_required === true)) {
    o.escalation_required = o.action === "escalated";
    flags.push("R5_ESCALATION_FLAG_FIXED");
  }
  return { output: o, validator: { passed: flags.length === 0, flags, update_state_seen: updatedState, original_action: out.action } };
}

return $input.all().map(item => ({ json: validate(item.json.output, item.json.intermediateSteps) }));