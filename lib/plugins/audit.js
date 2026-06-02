import fs from "fs";
import path from "path";
import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, renderVirtualTerminal } from "../utils.js";

export async function runAudit(args, rl, config, renderReplyAnimated, sleep) {
    console.log(chalk.hex("#FF8A3D").bold("\n[audit] Starting Deep Project Audit...\n"));

    const snapshot = buildProjectSnapshot();
    const systemPrompt = `You are the Carvus Audit Specialist. 
Analyze the project for:
1. Architectural consistency and patterns.
2. Potential security vulnerabilities (hardcoded keys, unsafe patterns).
3. Performance bottlenecks.
4. Code quality and technical debt.

Be critical but constructive. Provide a detailed report.`;

    const response = await callAI(`Perform a full audit of this project.\n\nProject Snapshot:\n${snapshot.text}`, {
        systemPrompt,
        model: config.defaultModel || "nvidia/deepseek-v3",
        userEmail: config.email
    });

    await renderReplyAnimated(response, config);
    
    console.log(chalk.green("\nAudit complete. Review the findings above."));
}
