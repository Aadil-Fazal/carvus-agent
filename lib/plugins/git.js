import chalk from "chalk";
import { executeShellCommand } from "../utils.js";
import { interactiveSelection, question } from "../core.js";

export async function runGit(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#F1502F")("\n[ GIT ASSISTANT ] › Initializing Git command suite...\n"));
  
  const choices = ["Status", "Commit All", "Push", "Log", "Cancel"];
  const choiceIdx = await interactiveSelection("GIT ASSISTANT ACTIONS", choices);

  if (choiceIdx < 0 || choiceIdx >= choices.length - 1) return;

  const action = choices[choiceIdx];
  
  if (action === "Status") {
    const res = await executeShellCommand("git status");
    console.log(chalk.gray("\n" + res.output));
  } else if (action === "Commit All") {
    const msg = await question(rl, chalk.hex("#F1502F")("Commit Message › "));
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
