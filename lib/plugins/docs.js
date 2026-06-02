import fs from "fs";
import path from "path";
import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions } from "../utils.js";

export async function runDocs(args, rl, config, renderReplyAnimated, sleep) {
    console.log(chalk.hex("#8BD450").bold("\n[docs] Generating project documentation...\n"));

    const snapshot = buildProjectSnapshot();
    const goal = args || "Generate a comprehensive README.md and documentation for the project core components.";
    
    const systemPrompt = `You are the Carvus Documentation Specialist. 
Your goal is to create high-quality, professional documentation.
Use WRITE_FILE to save the documentation to the project.
Focus on:
1. Clear installation and usage instructions.
2. Architecture overview.
3. API/Plugin documentation.
4. Visual appeal with markdown.`;

    const response = await callAI(`Objective: ${goal}\n\nProject Snapshot:\n${snapshot.text}`, {
        systemPrompt,
        model: config.defaultModel || "nvidia/deepseek-v3",
        userEmail: config.email
    });

    await renderReplyAnimated(response, config);

    const actions = parseAgentActions(response);
    if (actions.length > 0) {
        for (const action of actions) {
            if (action.type === "WRITE_FILE") {
                const fullPath = path.resolve(process.cwd(), action.path);
                const confirm = await new Promise((r) => rl.question(chalk.cyan(`Apply docs to ${action.path}? (y/n) › `), r));
                if (confirm.toLowerCase() === "y") {
                    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
                    fs.writeFileSync(fullPath, action.content, "utf8");
                    console.log(chalk.green(`  ✓ Documented: ${action.path}`));
                }
            }
        }
    }
}
