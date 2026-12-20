#!/usr/bin/env node
// PreToolUse hook for the read-only agents (reviewer, designer, qa).
// Turning on `memory:` gives an agent Write and Edit everywhere; this keeps
// their writes inside .claude/agent-memory/ so they still never edit the project.
//
// Exit 2 blocks the call and sends stderr back to the agent.

let raw = "";
process.stdin.on("data", (d) => (raw += d));
process.stdin.on("end", () => {
  let input = {};
  try {
    input = JSON.parse(raw).tool_input || {};
  } catch (e) {
    process.exit(0);
  }
  const p = String(input.file_path || input.notebook_path || "")
    .replace(/\\/g, "/")
    .toLowerCase();
  if (p.includes("/.claude/agent-memory/")) process.exit(0);
  process.stderr.write(
    "Blocked: this agent is read-only and may only write inside .claude/agent-memory/<its name>/. " +
      "Report the change you wanted instead of making it.\n"
  );
  process.exit(2);
});
