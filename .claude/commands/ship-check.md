---
description: Run the reviewer and QA (and designer if the change is visual) on the current changes
---

Run a pre-ship check on the current uncommitted changes. Do not edit any files yourself.

1. Run `git status` and `git diff --stat` to see what changed. If nothing changed, say so and stop.
2. Start the `reviewer` agent and the `qa` agent in parallel, each told what changed. If the diff touches CSS, markup or UI, also start the `designer` agent in the same step.
3. Wait for all of them. Combine their reports into one list ranked by severity: data loss first, then bugs, then style. Remove duplicates.
4. End with one line: "ready to ship" only if there are no data-loss or bug findings and QA passed; otherwise "not ready" with the blocking items.

Do not fix anything. Hand the list back so the user can decide, or ask for the `engineer` agent to fix specific items.

$ARGUMENTS
