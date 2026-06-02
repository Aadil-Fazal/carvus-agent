import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions, executeShellCommand } from "../utils.js";
import fs from "fs";
import path from "path";

export async function runSwarm(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#FFD700").bold("\n[ SUPER SWARM ORCHESTRATOR ] › Activating 50-Agent Cluster...\n"));

  let goal = args;
  if (!goal) {
    goal = await new Promise((r) => rl.question(chalk.yellow("  Enter the Grand Objective for the Swarm › "), r));
  } else {
    console.log(chalk.yellow(`  Objective: ${goal}`));
  }
  
  if (!goal || !goal.trim()) return;
  console.log(chalk.cyan("  › Phase 1: Swarm Master decomposing task into work packages..."));
  
  const snapshot = buildProjectSnapshot();
  
  const decompositionPrompt = `You are the Swarm Master. Goal: ${goal}. 
Decompose this into 10 distinct Work Packages. Each package will be handled by a swarm of 5 agents.
Return ONLY a JSON array of 10 strings.`;
  
  const decompRes = await callAI(decompositionPrompt, { useHistory: false, userEmail: config.email });
  let packages = [];
  try {
    packages = JSON.parse(decompRes.match(/\[.*\]/s)[0]);
  } catch (e) {
    packages = [goal]; // fallback
  }

  const results = [];
  
  // Phase 2: Parallel Swarm Execution (Simulated Parallelism with staggered calls)
  console.log(chalk.cyan(`  › Phase 2: Executing ${packages.length} Work Packages across 50 agents...\n`));
  
  for (let i = 0; i < packages.length; i++) {
    const pkg = packages[i];
    console.log(chalk.gray(`    [ Swarm Unit ${i+1}/10 ] › Processing: ${pkg.slice(0, 40)}...`));
    
    const swarmPrompt = `You are a Swarm Unit of 5 agents. Package: ${pkg}. 
Analyze the project context and provide a surgical solution.
Context: ${snapshot.text.slice(0, 10000)}`;
    
    const res = await callAI(swarmPrompt, { useHistory: false, model: "llama-3.1-8b-instant", userEmail: config.email });
    results.push(res);
  }

  // Phase 3: Final Synthesis
  console.log(chalk.cyan("\n  › Phase 3: Consolidating swarm results into master solution..."));
  const synthesisPrompt = `You are the Swarm Consolidator. Merge these 10 swarm results into a single coherent solution with actions.
Results: ${results.join("\n\n")}`;
  
  const finalResponse = await callAI(synthesisPrompt, { useHistory: true, model: "llama-3.3-70b-versatile", userEmail: config.email });
  await renderReplyAnimated(finalResponse);

  // Apply Actions
  const actions = parseAgentActions(finalResponse);
  if (actions.length > 0) {
    for (const action of actions) {
      if (action.type === "WRITE_FILE") {
        const fullPath = path.resolve(process.cwd(), action.path);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, action.content, "utf8");
        console.log(chalk.green(`  ✓ Swarm applied file: ${action.path}`));
      } else if (action.type === "SHELL_COMMAND") {
        await executeShellCommand(action.command);
        console.log(chalk.green(`  ✓ Swarm executed: ${action.command}`));
      }
    }
  }
}

export async function runSwarm(rl, config, renderReplyAnimated, sleep) {
  const goal = await new Promise((r) => rl.question(chalk.cyan("What is your Super Swarm goal? › "), r));
  if (goal.trim()) {
    await runSwarmMode(goal, rl, config, renderReplyAnimated, sleep);
  }
}
