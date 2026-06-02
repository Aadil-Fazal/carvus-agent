import fs from "fs";
import path from "path";
import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions, executeShellCommand } from "../utils.js";

const ORANGE = "#ff8a3d";
const GREEN = "#8bd450";
const GRAY = "#8a8f98";

function separator() {
  return "-".repeat(Math.min(72, process.stdout.columns || 72));
}

function renderAgentHeader(goal, model) {
  const line = separator();
  console.log(`\n${chalk.hex(ORANGE)(line)}`);
  console.log(`${chalk.hex(ORANGE).bold("Carvus Agent")} ${chalk.hex(GRAY)("compact task mode")}`);
  console.log(`${chalk.hex(GREEN)("model")} ${model}`);
  console.log(`${chalk.hex(GREEN)("goal")} ${goal}`);
  console.log(`${chalk.hex(ORANGE)(line)}\n`);
}

async function applyActions(actions, rl) {
  for (const action of actions) {
    if (action.type === "WRITE_FILE" || action.type === "DIFF") {
      const filePath = action.path;
      const fullPath = path.resolve(process.cwd(), filePath);
      const exists = fs.existsSync(fullPath);
      const currentContent = exists ? fs.readFileSync(fullPath, "utf8") : "";
      
      let finalContent;
      if (action.type === "WRITE_FILE") {
        finalContent = action.content;
      } else {
        // DIFF
        if (currentContent.includes(action.oldContent)) {
          finalContent = currentContent.replace(action.oldContent, action.newContent);
        } else {
          console.log(chalk.red(`\n⚠ DIFF FAILED: Could not find OLD content in ${filePath}. Applying full replacement instead.`));
          finalContent = action.newContent;
        }
      }

      console.log(chalk.yellow(`\nFILE ${filePath}`));
      console.log(chalk.gray(exists ? "Existing content detected" : "[New File]"));
      
      const confirm = await new Promise((resolve) => rl.question(chalk.cyan("Apply file change? (y/n) > "), resolve));
      if (confirm.trim().toLowerCase() === "y") {
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, finalContent, "utf8");
        console.log(chalk.hex(GREEN)(`OK wrote ${filePath}`));
      }
    } else if (action.type === "SHELL_COMMAND") {
      console.log(chalk.yellow(`\nCOMMAND ${action.command}`));
      const confirm = await new Promise((resolve) => rl.question(chalk.cyan("Run command? (y/n) > "), resolve));
      if (confirm.trim().toLowerCase() === "y") {
        const result = await executeShellCommand(action.command);
        console.log(result.success ? chalk.hex(GREEN)("OK command finished") : chalk.red("ERROR command failed"));
        console.log(chalk.gray(result.output.slice(0, 1600)));
      }
    }
  }
}

export async function runAgent(args, rl, config, renderReplyAnimated, sleep) {
  const goal = args;
  if (!goal) {
    console.log(chalk.yellow("\n  ⚠ Please provide a goal: /agent <goal>\n"));
    return;
  }
  const model = config.defaultModel || "qwen3-coder";
  renderAgentHeader(goal, model);

  const snapshot = buildProjectSnapshot();
  const systemPrompt = `You are Carvus Agent, a CLI coding agent.
Work like Claude Code: concise terminal output, direct repository edits, no essays.

Task discipline:
- If the goal is complex, break it into smaller subtasks, and execute them one by one.
- Use exactly three internal phases: PLAN, BUILD, CHECK.
- Keep PLAN to 3 bullets maximum per step.
- If code must change, output WRITE_FILE actions.
- If a command must run, output SHELL_COMMAND actions.
- Use ASCII only.`;

  const prompt = `Goal: ${goal}

Project context:
${snapshot.text}

Return the result using this structure:
PLAN
- ...

BUILD
WRITE_FILE: path/to/file
\`\`\`
content
\`\`\`

CHECK
SHELL_COMMAND: command`;

  const response = await callAI(prompt, { 
    model, 
    useHistory: false, 
    systemPrompt, 
    userEmail: config.email 
  });
  await renderReplyAnimated(response, config);

  const actions = parseAgentActions(response);
  if (actions.length === 0) {
    console.log(chalk.hex(GRAY)("\nNo file or command actions were proposed."));
    return;
  }

  console.log(chalk.hex(ORANGE)(`\n${actions.length} proposed action(s)`));
  await applyActions(actions, rl);
  console.log(chalk.hex(GREEN)(`\nOK agent pass complete.`));
}

export async function runCoworkMode(goal, config = {}) {
  const snapshot = buildProjectSnapshot();
  const systemPrompt = `You are Carvus Agent in quick-fix mode.
Be concise. Do not split the task into many agents.
Return direct WRITE_FILE and SHELL_COMMAND actions only when needed.`;

  return callAI(
    `Goal: ${goal}\nProject context:\n${snapshot.text}`,
    { 
      useHistory: false, 
      systemPrompt, 
      model: "qwen3-coder",
      userEmail: config.email
    }
  );
}
