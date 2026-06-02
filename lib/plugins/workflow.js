import fs from "fs";
import path from "path";
import os from "os";
import chalk from "chalk";
import { interactiveSelection, question } from "../core.js";

const WORKFLOW_PATH = path.join(os.homedir(), ".carvus", "workflow.json");

function loadTasks() {
  if (fs.existsSync(WORKFLOW_PATH)) {
    return JSON.parse(fs.readFileSync(WORKFLOW_PATH, "utf8"));
  }
  return [];
}

function saveTasks(tasks) {
  if (!fs.existsSync(path.dirname(WORKFLOW_PATH))) fs.mkdirSync(path.dirname(WORKFLOW_PATH), { recursive: true });
  fs.writeFileSync(WORKFLOW_PATH, JSON.stringify(tasks, null, 2), "utf8");
}

export async function runWorkflow(args, rl, config, renderReplyAnimated, sleep) {
  console.log(chalk.hex("#8A2BE2").bold("\n[ CARVUS WORKFLOW MANAGER ] › Managing task pipeline...\n"));

  let tasks = loadTasks();
  
  while (true) {
    const choices = [
      "View Tasks",
      "Add Task",
      "Complete Task",
      "Delete Task",
      "Exit Workflow"
    ];

    const idx = await interactiveSelection("WORKFLOW ACTIONS", choices);
    if (idx === 0) { // View
      console.log(chalk.bold("\n  ACTIVE TASKS:"));
      if (tasks.length === 0) console.log(chalk.gray("    (No pending tasks)"));
      tasks.forEach((t, i) => console.log(chalk.white(`    ${i + 1}. [${t.done ? "✓" : " "}] ${t.text}`)));
      console.log("");
    } else if (idx === 1) { // Add
      const text = await question(rl, chalk.cyan("    Task Description › "));
      if (text) {
        tasks.push({ text, done: false });
        saveTasks(tasks);
        console.log(chalk.green("    ✓ Task added."));
      }
    } else if (idx === 2) { // Complete
      const num = await question(rl, chalk.cyan("    Task Number to Toggle › "));
      const i = parseInt(num) - 1;
      if (tasks[i]) {
        tasks[i].done = !tasks[i].done;
        saveTasks(tasks);
        console.log(chalk.green("    ✓ Status updated."));
      }
    } else if (idx === 3) { // Delete
        const num = await question(rl, chalk.cyan("    Task Number to Delete › "));
        const i = parseInt(num) - 1;
        if (tasks[i]) {
          tasks.splice(i, 1);
          saveTasks(tasks);
          console.log(chalk.red("    ✓ Task deleted."));
        }
    } else {
      break;
    }
  }
}
