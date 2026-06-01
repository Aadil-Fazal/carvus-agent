import chalk from "chalk";
import { executeShellCommand } from "../utils.js";
import { interactiveSelection } from "../core.js";

export async function runGitMode(rl, config) {
  console.log(chalk.hex("#F1502F")("\n[ GIT ASSISTANT ] › Initializing Git command suite...\n"));
  
  const choices = ["Status", "Commit All", "Push", "Log", "Cancel"];
  const choiceIdx = await interactiveSelection("GIT ASSISTANT ACTIONS", choices);

  if (choiceIdx < 0 || choiceIdx >= choices.length - 1) return;

  const action = choices[choiceIdx];
  
  if (action === "Status") {
    const res = await executeShellCommand("git status");
    console.log(chalk.gray("\n" + res.output));
  } else if (action === "Commit All") {
    const msg = await new Promise((r) => rl.question(chalk.hex("#F1502F")("Commit Message › "), r));
    if (!msg.trim()) return;
    await executeShellCommand("git add .");
    const res = await executeShellCommand(`git commit -m "${msg}"`);
    console.log(chalk.green("\n✓ " + res.output));
  } else if (action === "Push") {
    console.log(chalk.gray("\nPushing to remote..."));
    const res = await executeShellCommand("git push");
    console.log(res.success ? chalk.green("\n✓ Pushed successfully.") : chalk.red("\n✗ Push failed: " + res.output));
  } else if (action === "Log") {
    const res = await executeShellCommand("git log --oneline -n 10");
    console.log(chalk.gray("\n" + res.output));
  }
}
