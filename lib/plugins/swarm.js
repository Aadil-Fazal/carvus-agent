import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions, executeShellCommand } from "../utils.js";
import fs from "fs";
import path from "path";

export async function runSwarm(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#FFD700").bold("\n[ SUPER SWARM ORCHESTRATOR ] › Activating Iterative Agent Cluster...\n"));

  let goal = args;
  if (!goal) {
    goal = await new Promise((r) => rl.question(chalk.yellow("  Enter the Grand Objective for the Swarm › "), r));
  } else {
    console.log(chalk.yellow(`  Objective: ${goal}`));
  }
  
  if (!goal || !goal.trim()) return;

  let currentGoal = goal;
  let iterations = 0;
  const maxIterations = 3;
  let verified = false;

  while (iterations < maxIterations && !verified) {
    iterations++;
    console.log(chalk.cyan(`\n  › Iteration ${iterations}/${maxIterations}: Master orchestrating swarm for: ${currentGoal.slice(0, 50)}...`));
    
    const snapshot = buildProjectSnapshot();
    
    // Phase 1: Decomposition
    const decompositionPrompt = `You are the Swarm Master. Goal: ${currentGoal}. 
Decompose this into 5 distinct Work Packages with specialized agent roles.
Return ONLY a JSON array of objects. Example: [{"task": "...", "role": "Security Auditor"}, {"task": "...", "role": "System Integrator"}]`;
    
    const decompRes = await callAI(decompositionPrompt, { useHistory: false, userEmail: config.email });
    let packages = [];
    try {
      const match = decompRes.match(/\[.*\]/s);
      packages = match ? JSON.parse(match[0]) : [{ task: currentGoal, role: "Generalist" }];
    } catch (e) {
      packages = [{ task: currentGoal, role: "Generalist" }];
    }

    // Phase 2: Execution
    const swarmTasks = packages.map(async (pkg) => {
      const swarmPrompt = `You are a specialized ${pkg.role}. Task: ${pkg.task}. 
Analyze the project context and provide a surgical solution.
Context: ${snapshot.text.slice(0, 10000)}`;
      
      const res = await callAI(swarmPrompt, { useHistory: false, model: "llama-3.1-8b-instant", userEmail: config.email });
      return { role: pkg.role, result: res };
    });

    const results = await Promise.all(swarmTasks);

    // Phase 3: Synthesis
    const synthesisPrompt = `You are the Swarm Master. Consolidate these results from different specialized sub-agents into a single coherent solution with actions.
Goal: ${currentGoal}
Results: ${results.map(r => `[Role: ${r.role}]\n${r.result}`).join("\n\n")}`;
    
    const finalResponse = await callAI(synthesisPrompt, { useHistory: true, model: "llama-3.3-70b-versatile", userEmail: config.email });
    
    // Phase 4: Self-Verification
    const verificationPrompt = `Review the original goal: ${goal}.
Review the consolidated solution and actions: ${finalResponse}.
Has the goal been fully achieved? If yes, return 'VERIFIED'. 
If no, provide specific constructive feedback for the next iteration to achieve the goal.`;
    
    const verificationRes = await callAI(verificationPrompt, { useHistory: false, userEmail: config.email });
    
    if (verificationRes.includes("VERIFIED")) {
      console.log(chalk.hex("#8bd450")("\n  ✓ Goal Verified."));
      verified = true;
      await renderReplyAnimated(finalResponse, config);
      
      // Apply Final Actions
      const actions = parseAgentActions(finalResponse);
      for (const action of actions) {
        if (action.type === "WRITE_FILE") {
          const fullPath = path.resolve(process.cwd(), action.path);
          fs.mkdirSync(path.dirname(fullPath), { recursive: true });
          fs.writeFileSync(fullPath, action.content, "utf8");
          console.log(chalk.green(`  ✓ Swarm applied file: ${action.path}`));
        } else if (action.type === "SHELL_COMMAND") {
          const res = await executeShellCommand(action.command);
          console.log(res.success ? chalk.green(`  ✓ System: ${action.command}`) : chalk.red(`  ✗ Error: ${action.command}`));
        }
      }
    } else {
      console.log(chalk.yellow(`\n  ⚠ Goal not achieved. Feedback: ${verificationRes.slice(0, 100)}...`));
      currentGoal = `${goal}\nFeedback for improvement: ${verificationRes}`;
    }
  }

  if (!verified) {
    console.log(chalk.red("\n  ⚠ Swarm failed to fully achieve goal after maximum iterations."));
  }
}
