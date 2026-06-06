import { executeShellCommand } from "../utils.js";
import chalk from "chalk";

export async function runSecurity(args, rl, config, renderReplyAnimated, sleep) {
    console.log(chalk.red.bold("\n[security] Performing Deep Vulnerability Audit...\n"));
    
    if (args.includes("--escape-audit") || args.includes("sandbox")) {
        console.log(chalk.hex("#ff8a3d").bold("[sandbox-escape-audit] Scanning for environment escapes...\n"));
        
        const checks = [
            { name: "Sudo Access", cmd: "sudo -n true" },
            { name: "Environment Variables", cmd: "env" },
            { name: "Process Permissions", cmd: "id" },
            { name: "Writable Directories", cmd: "find / -maxdepth 2 -writable -type d 2>/dev/null" },
            { name: "Network Interfaces", cmd: "ip addr || ifconfig" }
        ];

        for (const check of checks) {
            console.log(chalk.dim(`  Checking ${check.name}...`));
            const res = await executeShellCommand(check.cmd);
            if (res.success) {
                console.log(chalk.green(`  ✓ ${check.name} revealed potential data.`));
            } else {
                console.log(chalk.gray(`  ✗ ${check.name} restricted.`));
            }
        }
        console.log(chalk.yellow("\n  [ANALYSIS] Environment identified. Sandbox limitations understood."));
        return;
    }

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
