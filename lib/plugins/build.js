import fs from "fs";
import path from "path";
import { callAI } from "../api.js";
import { buildProjectSnapshot, parseAgentActions, executeShellCommand } from "../utils.js";

export async function runBuild(args, rl, config, renderReplyAnimated, sleep) {
  let idea = args;
  if (!idea) {
    idea = await new Promise((r) => rl.question(`\x1b[36m  What project should I build for you today? › \x1b[0m`, r));
  }
  
  if (!idea || !idea.trim()) return;

  console.log(`\n\x1b[38;2;119;255;80m[ BUILD MODE ]\x1b[0m Generating project: "${idea}"...`);
  const snapshot = buildProjectSnapshot();
  const systemPrompt = `You are Carvus Build Mode. 
Goal: Generate a full project based on: "${idea}"
Rules:
1. Create a logical directory structure.
2. Generate all necessary boilerplate and core files.
3. Use WRITE_FILE for every file.
4. Provide setup instructions at the end.
Project context:
${snapshot.text}`;

  const response = await callAI(`Build idea: ${idea}`, { 
    systemPrompt, 
    useHistory: false, 
    model: "llama-3.3-70b-versatile",
    userEmail: config.email 
  });
  await renderReplyAnimated(response);
  
  const actions = parseAgentActions(response);
  if (actions.length > 0) {
    console.log(`\n\x1b[36mBuild mode generated ${actions.length} actions. Reviewing...\x1b[0m`);
    for (const action of actions) {
      if (action.type === "WRITE_FILE" || action.type === "DIFF") {
        const filePath = action.path;
        const fullPath = path.resolve(process.cwd(), filePath);
        const oldContent = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, "utf8") : "[New File]";
        const newContent = action.type === "WRITE_FILE" ? action.content : action.newContent;

        console.log(`\n\x1b[33mBUILD PREVIEW: ${filePath}\x1b[0m`);
        if (oldContent !== "[New File]") {
          console.log("\x1b[31m--- OLD\x1b[0m");
          console.log(oldContent.split("\n").slice(0, 5).join("\n") + "\n...");
        }
        console.log("\x1b[32m+++ NEW (Generated)\x1b[0m");
        console.log(newContent.split("\n").slice(0, 8).join("\n") + "\n...");

        const confirm = await new Promise((r) => rl.question(`\x1b[36mCreate/Update ${filePath}? (y/n) › \x1b[0m`, r));
        if (confirm.toLowerCase() === "y") {
          fs.mkdirSync(path.dirname(fullPath), { recursive: true });
          fs.writeFileSync(fullPath, newContent, "utf8");
          console.log(`\x1b[32m[Built]\x1b[0m ${filePath}`);
        }
      } else if (action.type === "SHELL_COMMAND") {
        console.log(`\n\x1b[33mBUILD COMMAND: ${action.command}\x1b[0m`);
        const confirm = await new Promise((r) => rl.question(`\x1b[36mExecute this build command? (y/n) › \x1b[0m`, r));
        if (confirm.toLowerCase() === "y") {
          console.log(`\x1b[34m[Running]\x1b[0m \`${action.command}\`...`);
          const result = await executeShellCommand(action.command);
          if (result.success) {
            console.log(`\x1b[32m[Output]\x1b[0m\n${result.output.slice(0, 1000)}`);
          } else {
            console.log(`\x1b[31m[Error]\x1b[0m\n${result.output.slice(0, 1000)}`);
          }
        }
      }
    }
  }
}
