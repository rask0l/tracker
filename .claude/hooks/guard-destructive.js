#!/usr/bin/env node
// PreToolUse hook for Bash and PowerShell. Blocks commands that can destroy
// work that git does not hold: uncommitted changes, untracked files, and the
// browser data this app keeps in IndexedDB. A block means "ask the owner",
// not "never": the owner can run the command themselves.
//
// Exit 2 blocks the call and sends stderr back to the agent.

let raw = "";
process.stdin.on("data", (d) => (raw += d));
process.stdin.on("end", () => {
  let cmd = "";
  try {
    cmd = (JSON.parse(raw).tool_input || {}).command || "";
  } catch (e) {
    process.exit(0); // unreadable input: do not block normal work
  }

  const rules = [
    [/\brm(?=\s)(?=.*(\s-[a-zA-Z]*[rR]|--recursive))(?=.*(\s-[a-zA-Z]*f|--force))/, "recursive forced rm"],
    [/\bgit\s+reset\s+(.*\s)?--hard\b/, "git reset --hard"],
    [/\bgit\s+clean\b(.*\s)?-[a-zA-Z]*[fdx]/, "git clean (deletes untracked files such as assets/)"],
    [/\bgit\s+push\b(.*\s)?(--force\b(?!-with-lease)|-f\b)/, "force push"],
    [/\bgit\s+(checkout|restore)\s+(--\s+)?\.(\s|$)/, "discarding every working-tree change"],
    [/\bgit\s+branch\s+-D\b/, "git branch -D"],
    [/\bgit\s+stash\s+(drop|clear)\b/, "dropping stashes"],
    [/Remove-Item\b(.*\s)?-Recurse/i, "Remove-Item -Recurse"],
    [/\b(rd|rmdir)\s+(.*\s)?\/s\b/i, "rd /s"],
    [/\bdel\s+(.*\s)?\/s\b/i, "del /s"],
    [/indexedDB\s*\.\s*deleteDatabase|localStorage\s*\.\s*clear|clearSiteData|Clear-Site-Data/i, "clearing the app's browser data"],
  ];

  for (const [re, label] of rules) {
    if (re.test(cmd)) {
      process.stderr.write(
        "Blocked by .claude/hooks/guard-destructive.js: " + label + ".\n" +
          "This project keeps real data in the browser and has uncommitted and untracked files. " +
          "Do not work around this. Tell the owner what you wanted to do and why, and let them run it.\n"
      );
      process.exit(2);
    }
  }
  process.exit(0);
});
