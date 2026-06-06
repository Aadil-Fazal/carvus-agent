import fs from "fs";
import path from "path";
import chalk from "chalk";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions, executeShellCommand, renderAction, renderBoxedShell, renderDiffAccepted } from "../utils.js";

const ORANGE = "#ff8a3d";
const GREEN = "#8bd450";
const GRAY = "#8a8f98";

async function applyActions(actions, rl, config, renderReplyAnimated, sleep) {
  for (const action of actions) {
    if (action.type === "WRITE_FILE" || action.type === "DIFF") {
      const filePath = action.path;
      const fullPath = path.resolve(process.cwd(), filePath);
      const exists = fs.existsSync(fullPath);
      const currentContent = exists ? fs.readFileSync(fullPath, "utf8") : "";
      
      let finalContent;
      let added = 0;
      let removed = 0;

      if (action.type === "WRITE_FILE") {
        finalContent = action.content;
        added = finalContent.split("\n").length;
        removed = exists ? currentContent.split("\n").length : 0;
      } else {
        if (currentContent.includes(action.oldContent)) {
          finalContent = currentContent.replace(action.oldContent, action.newContent);
          added = action.newContent.split("\n").length;
          removed = action.oldContent.split("\n").length;
        } else {
          renderAction("General", `DIFF FAILED: ${filePath}. Falling back to replacement.`);
          finalContent = action.newContent;
          added = finalContent.split("\n").length;
          removed = 0;
        }
      }

      renderAction(exists ? "WriteFile" : "WriteFile", `${filePath} ${chalk.dim(exists ? "(update)" : "(new)")}`);
      
      const confirm = await new Promise((resolve) => rl.question(chalk.cyan("  Apply? (y/n) > "), resolve));
      if (confirm.trim().toLowerCase() === "y") {
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, finalContent, "utf8");
        renderDiffAccepted(filePath, added, removed, finalContent.split("\n").slice(0, 10).join("\n"));
      }
    } else if (action.type === "READ_FILE") {
      renderAction("ReadFile", action.path);
      const fullPath = path.resolve(process.cwd(), action.path);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, "utf8");
        // No extra output for read unless requested, keeping it clean
      }
    } else if (action.type === "GENERATE_IMAGE") {
      renderAction("General", `Image: ${action.prompt}`);
      try {
        const { runImage } = await import("./image.js");
        await runImage(action.prompt, rl, config, renderReplyAnimated, sleep);
      } catch (e) {
        console.log(chalk.red(`  Error launching image plugin: ${e.message}`));
      }
    } else if (action.type === "SHELL_COMMAND") {
      renderAction("Shell", action.command);
      const confirm = await new Promise((resolve) => rl.question(chalk.cyan("  Run? (y/n) > "), resolve));
      if (confirm.trim().toLowerCase() === "y") {
        const result = await executeShellCommand(action.command);
        renderBoxedShell(action.command, result.output);
      }
    }
  }
}

export async function runAgent(args, rl, config, renderReplyAnimated, sleep) {
  const goal = args;
  if (!goal) return;

  const model = config.defaultModel || "qwen3-coder";
  const snapshot = buildProjectSnapshot();
  
  renderAction("Plan", goal);

  const systemPrompt = `You are Carvus Agent. Elite coder.
Be extremely concise. Direct repo edits. Short answers.

Phases: PLAN, BUILD, CHECK.
- WRITE_FILE: path
- SHELL_COMMAND: cmd
- GENERATE_IMAGE: prompt (for UI/UX assets)
- READ_FILE: path`;

  const prompt = `Goal: ${goal}\nContext: ${snapshot.text.slice(0, 8000)}`;

  const response = await callAI(prompt, { 
    model, 
    useHistory: false, 
    systemPrompt, 
    userEmail: config.email 
  });
  
  await renderReplyAnimated(response, config);

  const actions = parseAgentActions(response);
  if (actions.length > 0) {
    console.log(`\n  ${chalk.hex(ORANGE).bold(actions.length)} surgical actions proposed.\n`);
    await applyActions(actions, rl, config, renderReplyAnimated, sleep);
  }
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
