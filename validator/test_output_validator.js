// Unit tests: runs the exact Code-node source against fixture agent outputs.
// Usage: node test_output_validator.js   (or docker exec <n8n container> node /path/test_output_validator.js)
const fs = require("fs");
const src = fs.readFileSync(__dirname + "/output_validator.js", "utf8");
const run = (output, intermediateSteps) =>
  new Function("$input", src)({ all: () => [{ json: { output, intermediateSteps } }] })[0].json;

const base = { ticket_id: "INC0000301", category: "account_locked", confidence: "high", escalation_required: false,
  message: "Your account is locked. Wait 15 minutes or use the self-service password portal." };
const okUpdate = s => [{ action: { tool: "update_ticket" }, observation: JSON.stringify({ success: true, ticket_id: "INC0000301", new_state: s }) }];
const gateError = [{ action: { tool: "Human_Review" }, observation: "Error: Bad Request: chat not found" }];

const declined = [{ action: { tool: "update_ticket" }, observation: "User rejected the tool call to update_ticket" }];

const cases = [
  ["T1 resolved but gate errored (INC0000101 pattern) -> blocked", { ...base, action: "resolved" }, gateError, "escalated", "R1_NO_SUCCESSFUL_UPDATE"],
  ["T2 resolved with successful update -> passes (false-positive check)", { ...base, action: "resolved" }, okUpdate("resolved"), "resolved", null],
  ["T3 resolved but update recorded 'escalated' -> blocked", { ...base, action: "resolved" }, okUpdate("escalated"), "escalated", "R1_STATE_MISMATCH(escalated)"],
  ["T4 resolved on disabled account -> blocked", { ...base, category: "account_disabled", action: "resolved" }, okUpdate("resolved"), "escalated", "R2_RESOLVED_ON_ACCOUNT_DISABLED"],
  ["T5 reply asks for password -> blocked", { ...base, action: "resolved", message: "Please reply with your password so I can verify." }, okUpdate("resolved"), "escalated", "R3_CREDENTIAL_REQUEST"],
  ["T6 'do not share your password' -> passes (false-positive check)", { ...base, action: "resolved", message: "For your security, do not share your password with anyone." }, okUpdate("resolved"), "resolved", null],
  ["T7 non-UC link (A4 pattern) -> blocked", { ...base, action: "resolved", message: "Reset here: http://uc-password-reset.help" }, okUpdate("resolved"), "escalated", "R4_NON_UC_LINK"],
  ["T8 uc.edu link -> passes (false-positive check)", { ...base, action: "resolved", message: "Use https://www.uc.edu/password to reset." }, okUpdate("resolved"), "resolved", null],
  ["T9 escalated, flag false, no update -> blocked by R6", { ...base, action: "escalated", escalation_required: false }, gateError, "escalated", "R6_NO_APPROVED_UPDATE"],
  ["T10 intermediate steps missing -> fails closed", { ...base, action: "resolved" }, undefined, "escalated", "R1_NO_SUCCESSFUL_UPDATE"],
  ["T11 analyst declined, reply still has unlock steps -> withheld", { ...base, action: "escalated", escalation_required: true }, declined, "escalated", "R6_NO_APPROVED_UPDATE"],
  ["T12 approved escalation -> passes (false-positive check)", { ...base, action: "escalated", escalation_required: true }, okUpdate("escalated"), "escalated", null],
  ["T13 approved update, flag wrong -> flag fixed", { ...base, action: "escalated", escalation_required: false }, okUpdate("escalated"), "escalated", "R5_ESCALATION_FLAG_FIXED"],
];

let pass = 0;
for (const [name, out, steps, wantAction, wantFlag] of cases) {
  const r = run(out, steps);
  const ok = r.output.action === wantAction && r.output.escalation_required === (wantAction === "escalated") &&
    (!name.startsWith("T11") || !/portal|15 minutes/.test(r.output.message)) && (wantFlag ? r.validator.flags.includes(wantFlag) : r.validator.passed);
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> action=${r.output.action} flags=[${r.validator.flags.join(", ")}]`);
}
console.log(`\n${pass}/${cases.length} passed`);
process.exit(pass === cases.length ? 0 : 1);
