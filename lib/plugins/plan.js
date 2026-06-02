import { callAI } from "../api.js";
import { buildProjectSnapshot } from "../utils.js";
import chalk from "chalk";

export async function runPlan(args, rl, config, renderReplyAnimated, sleep) {
    let goal = args;
    if (!goal) {
        goal = await new Promise((r) => rl.question(chalk.yellow("\nWhat objective would you like to plan? › "), r));
    }
    if (!goal || !goal.trim()) return;

    console.log(chalk.hex("#ff8a3d").bold("\n[ PLAN MODE ] Drafting a comprehensive strategic blueprint...\n"));

    const snapshot = buildProjectSnapshot();
    
    const systemPrompt = `You are the Carvus Strategic Planner. 
Your goal is to draft a massive, highly detailed technical plan for the user's objective.
Do NOT write code yet. Focus exclusively on the strategy, architecture, and step-by-step breakdown.
Provide a very long, comprehensive response covering:
1. High-level Architectural Overview.
2. Component-by-component breakdown.
3. Data structures and state management.
4. Security and performance considerations.
5. A 10-step implementation roadmap.
Be exhaustive. Depth is your priority.`;

    const prompt = `Objective: ${goal}\n\nProject Snapshot:\n${snapshot.text.slice(0, 12000)}`;

    const response = await callAI(prompt, {
        systemPrompt,
        model: config.defaultModel || "nvidia/deepseek-v3",
        userEmail: config.email
    });

    await renderReplyAnimated(response, config);
    
    console.log(chalk.green("\nStrategic plan complete. Use /agent-mode or /coder to begin implementation."));
}
