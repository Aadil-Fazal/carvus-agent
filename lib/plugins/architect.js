import { buildProjectSnapshot } from "../utils.js";
import { callAI } from "../api.js";
import chalk from "chalk";

export async function runArchitect(args, rl, config, renderReplyAnimated, sleep) {
    if (!args || !args.trim()) {
        args = await new Promise((r) => rl.question(chalk.yellow("\nEnter system or feature architecture objective > "), r));
    }
    if (!args || !args.trim()) return;

    console.log(chalk.hex("#8bd450")(`\n[ARCHITECT AGENT] Designing blueprint for: "${args}"...\n`));

    const snapshot = buildProjectSnapshot();
    const prompt = `You are the Lead Software Architect.
Your task is to draft a comprehensive system architecture blueprint and directory/database/flow design for:
"${args}"

Context of current project structure:
${snapshot.text.slice(0, 8000)}

Please output:
1. Architectural Blueprint (Design pattern, components involved).
2. Data structures, types, or database schemas if applicable.
3. Flow diagram (in textual/ASCII format or explanation).
4. List of files to modify or create.`;

    const response = await callAI(prompt, { 
        model: config.defaultModel, 
        useHistory: false,
        userEmail: config.email 
    });
    await renderReplyAnimated(response, config);
}
