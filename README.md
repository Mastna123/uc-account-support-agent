# UC Account Support Agent

IT 7024C (Agentic AI) semester project by Nick Mast.
A prototype help desk agent built in n8n: triage agent, account specialist agent, Telegram analyst approval, and a code-based output validator. All accounts and tickets are mock data, and ticket updates are simulated.

## Contents
- `workflow/` n8n workflow export. Credentials are not included. Replace `YOUR_TELEGRAM_CHAT_ID` after import.
- `validator/` output validator code and tests (`node test_output_validator.js`).
- `evaluation/` 38-case dataset, rule-based baseline, scoring script, and the 2026-12-02 re-run of 10 cases.

Not included: environment files, Docker setup, and database setup.

## AI assistance
Parts of the code and project materials were developed with AI assistance (Claude). Details are in the Implementation section of the final report.
