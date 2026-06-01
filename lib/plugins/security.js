import { executeShellCommand } from "../utils.js";
import chalk from "chalk";

export async function runSecurity(args, rl, config, renderReplyAnimated, sleep) {
    console.log(chalk.red.bold("\n[security] Performing vulnerability audit...\n"));
    
    console.log(chalk.dim("Running 'npm audit'..."));
    const auditResult = await executeShellCommand("npm audit");
    console.log(auditResult.output);

    console.log(chalk.red.bold("\n[security] Scanning for hardcoded secrets..."));
    // Simple regex scan simulation
    const secretsResult = await executeShellCommand("grep -rE 'api_key|secret|password|token' . --exclude-dir=node_modules --exclude=package-lock.json");
    if (secretsResult.output.trim()) {
        console.log(chalk.yellow("⚠ Potential secrets found in codebase:"));
        console.log(chalk.dim(secretsResult.output));
    } else {
        console.log(chalk.green("✅ No obvious hardcoded secrets detected."));
    }
}
