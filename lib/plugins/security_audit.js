import fs from "fs";
import path from "path";
import chalk from "chalk";

export async function runSecurityAudit(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#ff8a3d")("\n  🛡️  INITIATING DEFENSIVE SECURITY AUDIT..."));
  
  const results = {
    secrets: [],
    permissions: [],
    info: []
  };

  // 1. Scan for potential secrets
  const secretPattern = /([a-zA-Z0-9]{32,})/g; // Simple pattern for long alphanumeric strings
  let files = [];
  try {
    files = fs.readdirSync(process.cwd(), { recursive: true });
  } catch (e) {
    // If recursive readdir fails, fallback or skip
    console.log(chalk.dim("  (Note: Some directories were inaccessible during scan)"));
  }
  
  for (const file of files) {
    if (file.includes("node_modules") || file.includes(".git")) continue;
    try {
      const content = fs.readFileSync(file, "utf8");
      if (secretPattern.test(content)) {
        results.secrets.push(file);
      }
    } catch (e) {}
  }

  // 2. Report findings
  console.log(chalk.hex("#8bd450")("\n  ✓ Audit Complete."));
  
  if (results.secrets.length > 0) {
    console.log(chalk.red("\n  ⚠️  Potential Secrets Detected in:"));
    results.secrets.forEach(f => console.log(chalk.dim(`    - ${f}`)));
    console.log(chalk.dim("\n    [Remediation] Review these files for hardcoded API keys."));
  } else {
    console.log(chalk.green("\n  ✓ No obvious hardcoded secrets detected."));
  }
}
