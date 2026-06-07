import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import os from "os";
import chalk from "chalk";
import { callAI } from "./api.js";
import { speakText } from "./voice.js";

const execAsync = promisify(exec);
const MAX_CONTEXT_FILES = 40;
const MAX_CONTEXT_BYTES = 12000;
const SOURCE_EXTENSIONS = new Set([
  ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".json", ".md", ".txt", ".rst", ".html", ".xml", 
  ".yaml", ".yml", ".toml", ".ini", ".dockerfile", "Dockerfile", ".tf", ".hcl", ".csv", ".rtf", ".pdf", ".docx", ".odt", ".epub", ".xlsx"
]);

export function collectProjectFiles(baseDir) {
  const results = [];
  const ignored = new Set(["node_modules", ".git", ".cursor", ".vscode", "dist", "build", ".next"]);

  function walk(currentDir) {
    let entries = [];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch (e) {
      // Skip restricted directories (EPERM, EACCES)
      return;
    }
    
    for (const entry of entries) {
      try {
        if (entry.isDirectory()) {
          if (ignored.has(entry.name)) continue;
          walk(path.join(currentDir, entry.name));
          continue;
        }

        if (!entry.isFile()) continue;

        const ext = path.extname(entry.name).toLowerCase();
        if (!SOURCE_EXTENSIONS.has(ext)) continue;

        const absolutePath = path.join(currentDir, entry.name);
        const relativePath = path.relative(baseDir, absolutePath).replace(/\\/g, "/");
        results.push(relativePath);
      } catch (e) {
        // Skip individual files/folders that cause errors
      }
    }
  }

  walk(baseDir);
  results.sort();
  return results.slice(0, MAX_CONTEXT_FILES);
}

export function readFileSafe(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

export function extractCodeBlock(text) {
  const match = text.match(/```(?:\w+)?\n([\s\S]*?)```/);
  return match ? match[1].trimEnd() : text.trim();
}

export function parseAgentFixRequest(input) {
  const normalized = input.trim();
  const hasFixIntent = /(fix|debug|repair|resolve).*(file|error|bug)|find the errors/i.test(normalized);
  if (!hasFixIntent) return null;

  const lineMatch = normalized.match(/#L(\d+)/i);
  const lineNumber = lineMatch ? Number(lineMatch[1]) : null;

  const filePathRegexes = [
    /(?:fix|debug|repair|resolve)\s+(?:this\s+)?file\s+([^\s#,]+)/i,
    /([A-Za-z0-9_\-./\\]+\.(?:js|mjs|cjs|ts|tsx|jsx|json))/i
  ];

  let filePath = null;
  for (const regex of filePathRegexes) {
    const match = normalized.match(regex);
    if (match && match[1]) {
      filePath = match[1].trim().replace(/^["']|["']$/g, "");
      break;
    }
  }

  if (!filePath) return null;
  return { filePath, lineNumber };
}

export async function runLintDiagnostics(filePath) {
  const escapedPath = filePath.replace(/"/g, '\\"');
  try {
    const { stdout } = await execAsync(`npx eslint "${escapedPath}" -f json --no-error-on-unmatched-pattern`);
    if (!stdout.trim()) return "No lint output.";
    return stdout.slice(0, 8000);
  } catch (error) {
    const stdout = error.stdout || "";
    const stderr = error.stderr || "";
    const combined = `${stdout}\n${stderr}`.trim();
    return (combined || error.message || "Lint command failed.").slice(0, 8000);
  }
}

export async function runSyntaxCheck(filePath) {
  if (!filePath.endsWith(".js") && !filePath.endsWith(".mjs") && !filePath.endsWith(".cjs")) {
    return "Syntax check skipped (non-JS file).";
  }

  const escapedPath = filePath.replace(/"/g, '\\"');
  try {
    await execAsync(`node --check "${escapedPath}"`);
    return "Syntax check passed.";
  } catch (error) {
    return (error.stderr || error.stdout || error.message || "Syntax check failed.").slice(0, 4000);
  }
}

export function buildProjectSnapshot() {
  const cwd = process.cwd();
  const files = collectProjectFiles(cwd);
  const topFiles = files.slice(0, 18);
  const snippets = [];

  for (const file of topFiles.slice(0, 8)) {
    const full = path.resolve(cwd, file);
    const content = readFileSafe(full).slice(0, 700);
    if (content) snippets.push(`FILE: ${file}\n${content}`);
  }

  return {
    cwd,
    files,
    text: [
      `Project root: ${cwd}`,
      `Known files (${files.length}):`,
      files.join("\n"),
      "\nContext snippets:\n",
      snippets.join("\n\n")
    ].join("\n")
  };
}

export function parseAgentActions(text) {
  const actions = [];
  
  // Standard WRITE_FILE
  const writeRegex = /WRITE_FILE:\s*([^\n]+)\n```(?:\w+)?\n([\s\S]*?)```/g;
  let match;
  while ((match = writeRegex.exec(text)) !== null) {
    const rawPath = match[1].trim();
    const cleanPath = rawPath.replace(/[*`'"]/g, "").trim();
    actions.push({ type: "WRITE_FILE", path: cleanPath, content: match[2].trimEnd() });
  }

  // Support the new DIFF format
  const diffRegex = /FILE:\s*([^\n]+)\n--- OLD\n([\s\S]*?)\n\+\+\+ NEW\n([\s\S]*?)(?=\nFILE:|\nSHELL_COMMAND:|$)/g;
  while ((match = diffRegex.exec(text)) !== null) {
    const rawPath = match[1].trim();
    const cleanPath = rawPath.replace(/[*`'"]/g, "").trim();
    actions.push({ type: "DIFF", path: cleanPath, oldContent: match[2].trim(), newContent: match[3].trim() });
  }

  const shellRegex = /SHELL_COMMAND:\s*([^\n]+)/g;
  while ((match = shellRegex.exec(text)) !== null) {
    actions.push({ type: "SHELL_COMMAND", command: match[1].trim() });
  }

  const readRegex = /READ_FILE:\s*([^\n]+)/g;
  while ((match = readRegex.exec(text)) !== null) {
    const rawPath = match[1].trim();
    const cleanPath = rawPath.replace(/[*`'"]/g, "").trim();
    actions.push({ type: "READ_FILE", path: cleanPath });
  }

  const imageRegex = /GENERATE_IMAGE:\s*([^\n]+)/g;
  while ((match = imageRegex.exec(text)) !== null) {
    actions.push({ type: "GENERATE_IMAGE", prompt: match[1].trim() });
  }

  return actions;
}

export async function executeShellCommand(command) {
  try {
    const { stdout, stderr } = await execAsync(command);
    return { success: true, output: stdout || stderr };
  } catch (error) {
    return { success: false, output: error.message };
  }
}

import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function playCompletionSound() {
  const soundPath = path.resolve(__dirname, "../completion sound.wav");
  if (!fs.existsSync(soundPath)) {
    // Fallback to beep if file missing
    if (process.platform === "win32") {
      exec(`powershell -c "[console]::beep(1000, 300)"`);
    }
    return;
  }

  try {
    if (process.platform === "win32") {
      const winPath = soundPath.replace(/\//g, "\\");
      await execAsync(`powershell -c "$player = New-Object System.Media.SoundPlayer '${winPath}'; $player.PlaySync()"`);
    } else if (process.platform === "darwin") {
      await execAsync(`afplay "${soundPath}" &`);
    } else {
      await execAsync(`aplay "${soundPath}" &`);
    }
  } catch (e) {
    if (process.platform === "win32") {
      exec(`powershell -c "[console]::beep(1000, 300)"`);
    }
  }
}

const supabaseConfigDir = path.join(os.homedir(), ".carvus");
const sessionFile = path.join(supabaseConfigDir, "user_session.json");

export function renderAction(type, label) {
  const icon = "✓";
  const colors = {
    ReadFile: "#3b82f6",
    WriteFile: "#10b981",
    Shell: "#f59e0b",
    Plan: "#a855f7",
    General: "#8a8f98"
  };
  const color = colors[type] || colors.General;
  console.log(`  ${chalk.hex(color)(icon)}  ${chalk.white(type)}  ${chalk.dim(label)}`);
}

export function renderBoxedShell(command, output) {
  const width = Math.min(process.stdout.columns || 100, 120);
  const border = "─".repeat(width - 2);
  console.log(chalk.hex("#8a8f98")(`╭${border}╮`));
  console.log(chalk.hex("#8a8f98")(`│ ${chalk.hex("#10b981")("✓")}  ${chalk.white("Shell")} ${chalk.dim(command.padEnd(width - 12))} │`));
  
  if (output) {
    console.log(chalk.hex("#8a8f98")(`│ ${" ".repeat(width - 4)} │`));
    const lines = output.split("\n").slice(0, 20);
    for (const line of lines) {
      const cleanLine = line.replace(/\r/g, "").slice(0, width - 6);
      console.log(chalk.hex("#8a8f98")(`│ ${chalk.dim(cleanLine.padEnd(width - 4))} │`));
    }
  }
  console.log(chalk.hex("#8a8f98")(`╰${border}╯`));
}

export function renderDiffAccepted(filePath, added, removed, content) {
  console.log(`  ${chalk.hex("#10b981")("✓")}  ${chalk.white("WriteFile")}  ${chalk.dim(filePath)} ${chalk.hex("#10b981")("→ Accepted")} ${chalk.gray(`(+${added}, -${removed})`)}\n`);
  
  if (content) {
    const width = Math.min(process.stdout.columns || 100, 120);
    const border = "─".repeat(width - 2);
    console.log(chalk.hex("#8a8f98")(`╭${border}╮`));
    const lines = content.split("\n");
    lines.forEach((line, i) => {
      const lineNum = (i + 1).toString().padStart(3);
      const cleanLine = line.slice(0, width - 10);
      console.log(chalk.hex("#8a8f98")(`│ ${chalk.dim(lineNum)} ${chalk.white(cleanLine.padEnd(width - 8))} │`));
    });
    console.log(chalk.hex("#8a8f98")(`╰${border}╯`));
  }
}

export function saveSupabaseConfig(config) {
  if (!fs.existsSync(supabaseConfigDir)) fs.mkdirSync(supabaseConfigDir, { recursive: true });
  fs.writeFileSync(sessionFile, JSON.stringify(config, null, 2), "utf8");
}

export function loadSupabaseConfig() {
  if (fs.existsSync(sessionFile)) {
    try {
      return JSON.parse(fs.readFileSync(sessionFile, "utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

export async function runAgenticPlugin(pluginName, args, rl, config, renderReplyAnimated, sleep, options = {}) {
  const name = pluginName.charAt(0).toUpperCase() + pluginName.slice(1).replace(/_/g, " ");
  console.clear();
  console.log(chalk.hex("#FF7F50").bold(`\n╔════════════════════════════════════════════════════════════╗`));
  console.log(chalk.hex("#FF7F50").bold(`║ `) + chalk.white.bold(`CARVUS SPECIALIZED AGENT: ${name.toUpperCase().padEnd(32)}`) + chalk.hex("#FF7F50").bold(` ║`));
  console.log(chalk.hex("#FF7F50").bold(`╚════════════════════════════════════════════════════════════╝\n`));

  const capabilities = {
    package_manager: ["Optimize package.json", "Switch from npm to yarn", "Audit dependencies", "Automate versioning"],
    docker: ["Generate Dockerfile", "Optimize image layers", "Setup multi-stage builds", "Audit container security"],
    api_gen: ["Build REST endpoints", "Generate GraphQL schemas", "Document with Swagger", "Setup Auth middleware"],
    vulnerability: ["Deep CVE scan", "Fix insecure dependencies", "Audit OWASP Top 10", "Sanitize inputs"],
    redis: ["Config caching layer", "Setup Pub/Sub logic", "Optimize TTL policies", "Cluster configuration"],
    nginx: ["Reverse proxy setup", "SSL/TLS hardening", "Load balancing config", "Rate limiting"],
    default: ["Analyze domain structure", "Generate best practices", "Optimize implementation", "Secure architecture"]
  };
  
  const pluginCaps = capabilities[name] || capabilities.default;
  console.log(chalk.white("  RECOGNIZED CAPABILITIES:"));
  pluginCaps.forEach(c => console.log(chalk.green(`  ✓ ${c}`)));
  console.log("");

  // Professional Voice Briefing
  const briefing = `I am your ${name} specialist. I am ready to architect, optimize, and secure your ${name} infrastructure. What is our objective?`;
  speakText(briefing);
  
  let goal = args;
  if (!goal) {
    goal = await new Promise((r) => rl.question(chalk.cyan(`  Enter your ${name} objective › `), r));
  } else {
    console.log(chalk.cyan(`  Objective: ${goal}`));
  }
  
  if (!goal || !goal.trim()) return;

  console.log(chalk.yellow(`\n  › ${name} Agent is analyzing codebase context...\n`));

  const snapshot = buildProjectSnapshot();
  const systemPrompt = `You are the Carvus ${name} Specialist. Your goal is to perform: ${goal}.
You have 100x developer potential. Provide surgical, production-ready solutions.
Your domain is strictly ${name}. Focus on this specialty.
${Object.keys(options).length > 0 ? `\nAdditional Context/Options: ${JSON.stringify(options)}` : ""}

Format your response with:
WRITE_FILE: path/to/file
\`\`\`
content
\`\`\`

SHELL_COMMAND: command`;

  const response = await callAI(`Objective: ${goal}\nProject context summary:\n${snapshot.text.slice(0, 15000)}`, { 
    systemPrompt, 
    model: "llama-3.3-70b-versatile",
    userEmail: config.email
  });

  await renderReplyAnimated(response, config);
  
  const actions = parseAgentActions(response);
  if (actions.length > 0) {
    console.log(chalk.hex("#10b981")(`\n  ✓ ${name} Agent proposed ${actions.length} surgical action(s)`));
    for (const action of actions) {
      if (action.type === "WRITE_FILE") {
        console.log(chalk.yellow(`\n  [ FILE ACTION ] › ${action.path}`));
        const confirm = await new Promise((r) => rl.question(chalk.cyan("  Execute change? (y/n) › "), r));
        if (confirm.toLowerCase() === "y") {
          const fullPath = path.resolve(process.cwd(), action.path);
          fs.mkdirSync(path.dirname(fullPath), { recursive: true });
          fs.writeFileSync(fullPath, action.content, "utf8");
          console.log(chalk.green(`  ✓ Implementation successful.`));
        }
      } else if (action.type === "SHELL_COMMAND") {
        console.log(chalk.yellow(`\n  [ SYSTEM ACTION ] › ${action.command}`));
        const confirm = await new Promise((r) => rl.question(chalk.cyan("  Execute command? (y/n) › "), r));
        if (confirm.toLowerCase() === "y") {
          const res = await executeShellCommand(action.command);
          console.log(res.success ? chalk.green(`  Output:\n${res.output}`) : chalk.red(`  Error:\n${res.output}`));
        }
      }
    }
  }
}

export { MAX_CONTEXT_BYTES };
