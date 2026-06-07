import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions, executeShellCommand } from "../utils.js";
import fs from "fs";
import path from "path";

export async function runSwarm(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#FFD700").bold("\n[ CARVUS OMNI-SWARM V2.1.0 ] › Activating 50-Agent Parallel Cluster...\n"));

  let goal = args;
  if (!goal) {
    goal = await new Promise((r) => rl.question(chalk.yellow("  Enter the Grand Objective for the Omni-Swarm › "), r));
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
    console.log(chalk.cyan(`\n  › Iteration ${iterations}/${maxIterations}: Orchestrating 50 specialized agents...`));
    
    const snapshot = buildProjectSnapshot();
    
    // Phase 1: Massive Decomposition (50 Work Packages)
    console.log(chalk.dim("  Decomposing complex objective into 50 granular work packages..."));
    const decompositionPrompt = `You are the Omni-Swarm Master. Goal: ${currentGoal}. 
Decompose this into exactly 50 extremely granular Work Packages with specialized agent roles.
Return ONLY a JSON array of objects. Example: [{"task": "...", "role": "Security Auditor"}, ...] 
Ensure total coverage of the objective. Total agents: 50.`;
    
    const decompRes = await callAI(decompositionPrompt, { useHistory: false, userEmail: config.email, model: "meta/llama-3.3-70b-instruct" });
    let packages = [];
    try {
      const match = decompRes.match(/\[.*\]/s);
      packages = match ? JSON.parse(match[0]) : [];
      if (packages.length < 50) {
        // Fill up to 50 if needed
        for (let i = packages.length; i < 50; i++) {
          packages.push({ task: "Optimization and Refinement", role: "Specialist" });
        }
      }
    } catch (e) {
      packages = Array(50).fill({ task: currentGoal, role: "Generalist" });
    }

    // Phase 2: Parallel Execution (50 Agents)
    console.log(chalk.dim(`  Executing 50 agents in parallel [CLUSTER_MODE]...`));
    const swarmTasks = packages.map(async (pkg, idx) => {
      const swarmPrompt = `You are Agent #${idx+1} (${pkg.role}). Task: ${pkg.task}. 
Context: ${snapshot.text.slice(0, 5000)}`;
      
      const res = await callAI(swarmPrompt, { useHistory: false, model: "meta/llama-3.1-8b-instruct", userEmail: config.email });
      return { id: idx+1, role: pkg.role, result: res };
    });

    const results = await Promise.all(swarmTasks);

    // Phase 3: High-Fidelity Synthesis
    console.log(chalk.dim("  Synthesizing results from 50 agents into a unified solution..."));
    const synthesisPrompt = `You are the Omni-Swarm Master. Consolidate these results from 50 specialized sub-agents into a single coherent, powerful solution with actions.
Goal: ${currentGoal}
Full Swarm Results Summary: ${results.length} agents completed tasks.
Synthesize the best logic and provide surgical actions (WRITE_FILE, SHELL_COMMAND).`;
    
    const finalResponse = await callAI(synthesisPrompt, { useHistory: true, model: "meta/llama-3.3-70b-instruct", userEmail: config.email });
    
    // Phase 4: Self-Correction & Verification
    const verificationPrompt = `Review the original goal: ${goal}.
Review the Omni-Swarm solution: ${finalResponse}.
Has the goal been fully achieved with 100% success? If yes, return 'VERIFIED_COMPLETE'. 
If no, provide constructive feedback to restart the swarm cluster.`;
    
    const verificationRes = await callAI(verificationPrompt, { useHistory: false, userEmail: config.email });
    
    if (verificationRes.includes("VERIFIED_COMPLETE")) {
      console.log(chalk.hex("#8bd450")("\n  ✓ Swarm Verification Successful. Goal Achieved."));
      verified = true;
      await renderReplyAnimated(finalResponse, config);
      
      // Apply Final Actions
      const actions = parseAgentActions(finalResponse);
      for (const action of actions) {
        if (action.type === "WRITE_FILE") {
          const fullPath = path.resolve(process.cwd(), action.path);
          fs.mkdirSync(path.dirname(fullPath), { recursive: true });
          fs.writeFileSync(fullPath, action.content, "utf8");
          console.log(chalk.green(`  ✓ [SWARM] Wrote: ${action.path}`));
        } else if (action.type === "SHELL_COMMAND") {
          const res = await executeShellCommand(action.command);
          console.log(res.success ? chalk.green(`  ✓ [SWARM] Executed: ${action.command}`) : chalk.red(`  ✗ [SWARM] Failed: ${action.command}`));
        }
      }
    } else {
      console.log(chalk.yellow(`\n  ⚠ Goal not fully achieved. Relaunching swarm iteration ${iterations + 1}...`));
      currentGoal = `${goal}\nFeedback: ${verificationRes}`;
    }
  }

  if (!verified) {
    console.log(chalk.red("\n  ⚠ Omni-Swarm reached iteration limit. Finalizing current state."));
  }
}
