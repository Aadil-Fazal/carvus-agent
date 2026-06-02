import { buildProjectSnapshot, parseAgentActions } from "../utils.js";
import { callAI } from "../api.js";
import fs from "fs";
import path from "path";
import chalk from "chalk";

export async function runCoder(args, rl, config, renderReplyAnimated, sleep) {
    if (!args || !args.trim()) {
        args = await new Promise((r) => rl.question(chalk.yellow("\nEnter coding task or description > "), r));
    }
    if (!args || !args.trim()) return;

    console.log(chalk.hex("#3b82f6")(`\n[CODER AGENT] Drafting code for: "${args}"...\n`));

    const snapshot = buildProjectSnapshot();
    const prompt = `You are a Senior Coding Specialist Agent.
Goal: ${args}

Project context:
${snapshot.text.slice(0, 10000)}

Please solve the task and return the code using this structure:
WRITE_FILE: path/to/file
\`\`\`
content
\`\`\`
Provide clean, structured, and modular code.`;

    const response = await callAI(prompt, { 
        model: config.defaultModel, 
        useHistory: false,
        userEmail: config.email
    });
    await renderReplyAnimated(response, config);

    const actions = parseAgentActions(response);
    if (actions.length === 0) {
        console.log(chalk.gray("\n[CODER AGENT] No coding actions were proposed."));
        return;
    }

    console.log(chalk.hex("#ff8a3d")(`\n[CODER AGENT] Proposed ${actions.length} action(s):`));
    for (const action of actions) {
        if (action.type === "WRITE_FILE") {
            const fullPath = path.resolve(process.cwd(), action.path);
            const exists = fs.existsSync(fullPath);
            console.log(chalk.yellow(`\nFILE: ${action.path} ${exists ? "(will overwrite)" : "(new file)"}`));
            
            const confirm = await new Promise((resolve) => rl.question(chalk.cyan("Apply this code? (y/n) > "), resolve));
            if (confirm.trim().toLowerCase() === "y") {
                fs.mkdirSync(path.dirname(fullPath), { recursive: true });
                fs.writeFileSync(fullPath, action.content, "utf8");
                console.log(chalk.green(`✅ Successfully wrote ${action.path}`));
            }
        }
    }
}
