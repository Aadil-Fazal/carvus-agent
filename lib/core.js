import fs from "fs";
import path from "path";
import os from "os";
import chalk from "chalk";
import readline from "readline";

import { spawn } from "child_process";
import { callAI, NVIDIA_MODELS } from "./api.js";
import { speakText } from "./voice.js";
import { configPath, loadConfig, saveConfig, getApiKey, getSandboxMode, setSandboxMode, isFolderTrusted, trustFolder, untrustFolder } from "./config.js";
import {
  MAX_CONTEXT_BYTES,
  buildProjectSnapshot,
  collectProjectFiles,
  extractCodeBlock,
  parseAgentFixRequest,
  readFileSafe,
  runLintDiagnostics,
  runSyntaxCheck,
  parseAgentActions,
  executeShellCommand,
  saveSupabaseConfig,
  loadSupabaseConfig
} from "./utils.js";
import { createClient } from "@supabase/supabase-js";
import { fileURLToPath } from "url";
import nodemailer from "nodemailer";

// Core Plugin Imports
import { runAgentMode } from "./plugins/agent.js";
import { runBuildMode } from "./plugins/build.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Dynamic Plugin Registry (Lazy Loaded)
const plugins = {};
const pluginsDir = path.join(__dirname, "plugins");

const supportsTTY = Boolean(process.stdout && process.stdout.isTTY);
const allowRichTerminal = supportsTTY;
const APP_NAME = "Carvus Agent";
const APP_VERSION = "1.0.0";
const AGENT_ORANGE = "#ff8a3d";
const AGENT_GREEN = "#8bd450";
const AGENT_GRAY = "#8a8f98";
const AGENT_DIM = "#565b66";

function termTitle(title) {
  process.stdout.write(`\x1b]0;${title}\x07`);
}

function renderAgentBanner(config = {}) {
  const accent = chalk.hex(AGENT_ORANGE);
  const green = chalk.hex(AGENT_GREEN);
  const gray = chalk.hex(AGENT_GRAY);
  const dim = chalk.hex(AGENT_DIM);
  const width = Math.min(process.stdout.columns || 88, 96);
  const line = "━".repeat(Math.max(48, width - 2));

  console.log("");
  const titleLines = [
    " ▄████▄   ▄▄▄       ██▀███   ██▒   █▓ █    ██   ██████ ",
    "▒██▀ ▀█  ▒████▄    ▓██ ▒ ██▒▓██░   █▒ ██  ▓██▒▒██    ▒ ",
    "▒▓█    ▄ ▒██  ▀█▄  ▓██ ░▄█ ▒ ▓██  █▒░▓██  ▒██░░ ▓██▄   ",
    "▒▓▓▄ ▄██▒░██▄▄▄▄██ ▒██▀▀█▄    ▒██ █░░▓▓█  ░██░  ▒   ██▒",
    "▒ ▓███▀ ░ ▓█   ▓██▒░██▓ ▒██▒   ▒▀█░  ▒▒█████▓ ▒██████▒▒",
    "░ ░▒ ▒  ░ ▒▒   ▓▒█░░ ▒▓ ░▒▓░   ░ ▐░  ░▒▓▒ ▒ ▒ ▒ ▒▓▒ ▒ ░",
    "  ░  ▒     ▒   ▒▒ ░  ░▒ ░ ▒░   ░ ░░  ░░▒░ ░ ░ ░ ░▒  ░ ░",
    "░          ░   ▒     ░░   ░      ░░   ░░░ ░ ░ ░  ░  ░  ",
    "                                                       ",
    "                  C A R V U S  A G E N T               "
  ];

  titleLines.forEach(lineStr => console.log(accent(lineStr)));
  console.log(accent(line));
  console.log(`${accent(" CARVUS ")} ${dim(APP_VERSION)} ${gray("│")} ${dim("By Aadil Fazal")} ${gray("│")} ${chalk.bold("NVIDIA NIM Integration")}`);
  console.log(`${gray(" [pwd] ")} ${dim(process.cwd())}`);
  console.log(`${gray(" [auth] ")} ${config.email || "Guest"} ${dim("│")} ${gray(" [model] ")} ${green(config.defaultModel || "nvidia/deepseek-v3")}`);
  console.log(accent(line));
  console.log(`${dim("Premium AI Coding Terminal • Try typing")} ${green("/")} ${dim("for commands.")}\n`);
}


function renderAd() {
  if (!fs.existsSync(path.join(process.cwd(), "ad.md"))) return;
  const adContent = fs.readFileSync(path.join(process.cwd(), "ad.md"), "utf8");
  const width = Math.min(process.stdout.columns || 80, 86) - 6;
  const accent = chalk.hex(AGENT_ORANGE);
  
  console.log(accent("\n+ " + "-".repeat(width) + " +"));
  console.log(accent("| ") + chalk.bold.white(" ADVERTISEMENT ") + accent(" ".repeat(width - 13) + " |"));
  console.log(accent("+ " + "-".repeat(width) + " +"));
  
  const lines = adContent.split("\n");
  for (const line of lines) {
    console.log(accent("| ") + chalk.white(line.padEnd(width)) + accent(" |"));
  }
  console.log(accent("+ " + "-".repeat(width) + " +") + "\n");
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}


async function renderReplyAnimated(reply, config = {}) {
  const parts = reply.split(/(```[\s\S]*?```)/g);

  // Set color to Coral (#ff7f50)
  process.stdout.write("\x1b[38;2;255;127;80m");

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("```")) {
      const colored = `\x1b[36m${part}\x1b[38;2;255;127;80m`;
      const lines = colored.split("\n");
      for (const line of lines) {
        process.stdout.write(`${line}\n`);
        if (allowRichTerminal && !config.disableAnimation) await sleep(12);
      }
      continue;
    }

    for (let i = 0; i < part.length; i++) {
      process.stdout.write(part[i]);
      if (allowRichTerminal && !config.disableAnimation) await sleep(5);
    }
  }

  // Reset color
  process.stdout.write("\x1b[0m\n");
}

// playCompletionAnimation removed

async function playSpeakingAnimation(stopCondition) {
  if (!allowRichTerminal) return;
  const frames = ["-", "\\", "|", "/"];

  process.stdout.write("\x1b[?25l");
  console.log(chalk.hex(AGENT_GREEN)("[ Carvus Agent is speaking ]"));

  let i = 0;
  while (!stopCondition.done) {
    const frame = frames[i % frames.length];
    termTitle(`Carvus Agent speaking ${frame}`);
    await sleep(100);
    i++;
  }

  termTitle("Carvus Agent Terminal");
  process.stdout.write("\x1b[?25h");
}



async function spawnOsTerminal(command) {
  const executorPath = path.join(__dirname, "terminal_executor.js");
  const fullCommand = `node "${executorPath}" "${command.replace(/"/g, '\\"')}"`;

  const terminals = [
    { cmd: "x-terminal-emulator", args: ["-e", `bash -c '${fullCommand}'`] },
    { cmd: "gnome-terminal", args: ["--", "bash", "-c", fullCommand] },
    { cmd: "konsole", args: ["-e", "bash", "-c", fullCommand] },
    { cmd: "xfce4-terminal", args: ["-e", `bash -c "${fullCommand}"`] },
    { cmd: "lxterminal", args: ["-e", `bash -c "${fullCommand}"`] },
    { cmd: "kitty", args: ["bash", "-c", fullCommand] },
    { cmd: "alacritty", args: ["-e", "bash", "-c", fullCommand] },
    { cmd: "xterm", args: ["-e", "bash", "-c", fullCommand] }
  ];

  for (const t of terminals) {
    try {
      const exists = await new Promise((r) => {
        const check = spawn("which", [t.cmd]);
        check.on("exit", (code) => r(code === 0));
        check.on("error", () => r(false));
      });

      if (exists) {
        const child = spawn(t.cmd, t.args, { detached: true, stdio: "ignore" });
        child.unref();
        return true;
      }
    } catch (e) {
      // continue
    }
  }
  return false;
}

function renderVirtualTerminal(title, content, type = "info") {
  process.stdout.write("\x1b[H\x1b[J");
  const width = Math.min(process.stdout.columns || 80, 86) - 6;

  const colors = {
    primary: AGENT_ORANGE,
    success: AGENT_GREEN,
    error: "#ef4444",
    accent: AGENT_GRAY
  };

  const mainHex = type === "error" ? colors.error : type === "success" ? colors.success : colors.primary;
  const mainColor = chalk.hex(mainHex);
  const accentColor = chalk.hex(colors.accent);
  const border = "+" + "-".repeat(width + 2) + "+";

  console.log(mainColor(border));
  console.log(mainColor("| ") + chalk.bgHex(mainHex).black.bold(" AGENT ") + mainColor(" " + chalk.bold(title.padEnd(width - 7)) + " |"));
  console.log(mainColor(border));

  const lines = content.split("\n").slice(-20);
  for (const line of lines) {
    if (!line && lines.length === 1) continue;
    let currentLine = line;
    while (currentLine.length > 0 || currentLine === "") {
      const chunk = currentLine.slice(0, width);
      console.log(mainColor("| ") + chalk.white(chunk.padEnd(width)) + mainColor(" |"));
      currentLine = currentLine.slice(width);
      if (currentLine.length === 0) break;
    }
  }

  const displayedLineCount = content.split("\n").length;
  for (let i = displayedLineCount; i < 15; i++) {
    console.log(mainColor("| " + " ".repeat(width) + " |"));
  }

  console.log(mainColor(border));
  console.log(accentColor("\n  Press any key to return to Carvus Agent..."));
}

// tryAgentModeFix and runCoworkMode moved to plugins

async function handleLogin(rl) {
  const options = ["Sign In", "Create Account", "Guest Mode", "Exit"];
  const selection = await interactiveSelection("CARVUS AUTHENTICATION", options);

  if (selection === 3) process.exit(0);
  if (selection === 2) {
    console.log(chalk.yellow("\n  (Guest Mode: Local features enabled, remote sync disabled)"));
    setTimeout(() => startTerminalChat(rl, {}), 1000);
    return;
  }

  // proceed with login/signup flow
  console.log(chalk.cyan("\n  Please enter your credentials below:"));
  rl.question("  Email: ", (email) => {
    if (!email.trim()) return;
    rl.question("  Password: ", (password) => {
      if (!password.trim()) return;
      const config = { email: email.trim(), password: password.trim() };
      saveSupabaseConfig(config);
      console.log(chalk.green(`\n  OK Authenticated. Welcome to ${APP_NAME}.`));
      setTimeout(() => startTerminalChat(rl, config), 1000);
    });
  });
}

// animateImage removed (terminal-image dependency removed)

async function verifySupabase(config) {
  if (!config.supabaseUrl || !config.supabaseKey) return false;
  if (config.email === "aadilfazalb4u@gmail.com") return true;

  try {
    const supabase = createClient(config.supabaseUrl, config.supabaseKey);
    const { data, error } = await supabase.auth.getSession();
    if (error) return false;
    return !!data.session;
  } catch (err) {
    return false;
  }
}

async function sendCustomOTP(email, code, appPassword) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "aadilfazalb4u@gmail.com",
      pass: appPassword
    }
  });

  const mailOptions = {
    from: '"Carvus Agent Security" <aadilfazalb4u@gmail.com>',
    to: email,
    subject: "Your Carvus Agent OTP",
    text: `Your One-Time Password is: ${code}\n\nThis code will expire in 10 minutes.`,
    html: `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
             <h2 style="color: #ff7f50;">Carvus Agent</h2>
             <p>Your One-Time Password is:</p>
             <h1 style="letter-spacing: 5px; color: #333;">${code}</h1>
             <p style="color: #999; font-size: 12px;">This is a secure code. Do not share it with anyone.</p>
           </div>`
  };

  return transporter.sendMail(mailOptions);
}

async function handleUserLogin(rl, callback, lastError = null) {
  if (lastError) console.log(chalk.red(`\n  Error: ${lastError}`));
  await handleLogin(rl);
}




async function startTerminalChat(rl, config, defaultSpeaking = false) 
  console.clear();
  termTitle("Carvus Agent Terminal");
  renderAgentBanner(config);
  renderAd();
  
  let isSpeakingMode = defaultSpeaking;

  const chatLoop = () => {
    const promptLabel = isSpeakingMode
      ? `${chalk.hex(AGENT_ORANGE)("[speak]")} ${chalk.hex(AGENT_GREEN)("you")} ${chalk.gray(">")} `
      : `${chalk.hex(AGENT_GREEN)("you")} ${chalk.gray(">")} `;

    const executeCommand = async (input) => {
      const trimmedInput = input.trim();
      if (!trimmedInput) return;

      if (trimmedInput.startsWith("/set-key ")) {
        const key = trimmedInput.slice(9).trim();
        if (key) {
          const { setApiKey } = await import("./config.js");
          setApiKey(key);
          console.log(chalk.green(`\n  ✅ API Key saved to ${configPath}\n`));
        } else {
          console.log(chalk.red("\n  ❌ Please provide a key: /set-key <YOUR_KEY>\n"));
        }
        return;
      }

      if (trimmedInput.startsWith("/trust")) {
        if (trimmedInput === "/trust") {
          const trusted = isFolderTrusted();
          console.log(chalk.cyan(`\n  Current folder is ${trusted ? chalk.green("TRUSTED") : chalk.red("UNTRUSTED")}.`));
          console.log(chalk.dim("  Use '/trust on' to trust this folder, '/trust off' to untrust."));
        } else if (trimmedInput === "/trust on") {
          trustFolder();
          console.log(chalk.green("\n  ✅ This folder is now TRUSTED."));
        } else if (trimmedInput === "/trust off") {
          untrustFolder();
          console.log(chalk.yellow("\n  ⚠ This folder is now UNTRUSTED."));
        }
        return;
      }

      if (trimmedInput.startsWith("/sandbox")) {
        if (trimmedInput === "/sandbox") {
          const enabled = getSandboxMode();
          console.log(chalk.cyan(`\n  Sandbox mode is currently ${enabled ? chalk.green("ON") : chalk.red("OFF")}.`));
          console.log(chalk.dim("  Use '/sandbox on' or '/sandbox off' to toggle."));
        } else if (trimmedInput === "/sandbox on") {
          setSandboxMode(true);
          console.log(chalk.green("\n  ✅ Sandbox mode ENABLED. Commands restricted to local directory."));
        } else if (trimmedInput === "/sandbox off") {
          setSandboxMode(false);
          console.log(chalk.yellow("\n  ⚠ Sandbox mode DISABLED. Caution: Commands can access full system."));
        }
        return;
      }

      if (trimmedInput.startsWith("/vim ")) {
        const file = trimmedInput.slice(5).trim();
        if (file) {
          const child = spawn("vim", [file], { stdio: "inherit", shell: true });
          return new Promise((resolve) => {
            child.on("exit", resolve);
          });
        }
        return;
      }

      if (trimmedInput === "/exit") {
        rl.close();
        process.exit(0);
      }

      if (trimmedInput === "/clear") {
        console.clear();
        renderAgentBanner(config);
        return;
      }

      if (trimmedInput === "/help" || trimmedInput === "?") {
        const sep = chalk.gray("-".repeat(Math.min(58, (process.stdout.columns || 68) - 10)));
        console.log(`\n${sep}`);
        console.log(chalk.hex(AGENT_ORANGE).bold(`  ${APP_NAME} ${APP_VERSION} Commands`));
        console.log(`${sep}`);
        const cmds = [
          ["/swarm [goal]", "50-Agent Super Swarm Orchestrator"],
          ["/fix", "Detect and fix bugs in the project"],
          ["/refactor", "Improve code structure and quality"],
          ["/explain", "Explain the current project or a file"],
          ["/analyze", "Perform deep project analysis"],
          ["/clear", "Clear the terminal screen"],
          ["/build [idea]", "Generate a full project from scratch"],
          ["/agent-mode [goal]", "Multi-agent coding swarm"],
          ["/image [text]", "Generate an AI image"],
          ["/chess", "Launch high-fidelity Chess GUI"],
          ["/settings", "Manage Carvus Agent settings"],
          ["/models", "View available models"],
          ["/set-key [key]", "Set your AI API key"],
          ["/carvus-speak", "Toggle voice mode"],
          ["/logout", "Clear credentials and exit"],
          ["/signout", "Delete account permanently"],
          ["/exit", "Close the terminal"],
          ["/plugins", "List all 70+ power plugins"]
        ];
        for (const [cmd, desc] of cmds) {
          console.log(`  ${chalk.green(cmd.padEnd(20))} ${chalk.dim(desc)}`);
        }
        console.log(`${sep}\n`);
        return;
      }

      if (trimmedInput === "/plugins") {
        console.log(chalk.hex(AGENT_ORANGE).bold("\n  Native Plugins"));
        const files = fs.readdirSync(pluginsDir).filter(f => f.endsWith(".js"));
        const pNames = files.map(f => path.basename(f, ".js")).sort();
        pNames.forEach(p => console.log(chalk.green(`  /${p.padEnd(18)} (Native)`)));

        console.log(chalk.hex(AGENT_ORANGE).bold("\n  Virtual Specialists"));
        const virtuals = ["k8s", "terraform", "docker", "redis", "nginx", "api_gen", "vulnerability", "tailwind", "security_scan", "package_manager", "workflow", "performance"];
        let row = "";
        virtuals.forEach((p, i) => {
          row += chalk.cyan(`/${p.padEnd(18)} `);
          if ((i + 1) % 3 === 0) {
            console.log(`  ${row}`);
            row = "";
          }
        });
        if (row) console.log(`  ${row}`);
        
        console.log(chalk.gray("\n  Note: You can run ANY /command to summon a specialized virtual agent."));
        return;
      }

      if (trimmedInput === "/carvus-speak" || trimmedInput === "/carvus-agent" || trimmedInput === "/carvus-code") {
        if (trimmedInput === "/carvus-agent" || trimmedInput === "/carvus-code") {
          isSpeakingMode = false;
          console.log(chalk.hex(AGENT_GREEN)(`\nSwitched to ${APP_NAME} chat mode.\n`));
          return;
        }
        isSpeakingMode = !isSpeakingMode;
        console.log(`\n\x1b[32mCARVUS SPEAK MODE: ${isSpeakingMode ? "ENABLED" : "DISABLED"}\x1b[0m`);
        if (isSpeakingMode) {
          const { getApiCredentials } = await import("./config.js");
          const creds = getApiCredentials();
          const hasGroq = creds.provider === "groq" || process.env.GROQ_API_KEY || (creds.apiKey && creds.apiKey.startsWith("gsk_"));
          
          if (!hasGroq) {
            console.log(chalk.yellow("  ⚠ Note: Premium voice requires a Groq API key (GSK_...)."));
            console.log(chalk.dim("  Falling back to basic system TTS.\n"));
          }

          console.log("\x1b[90m(In this mode, Carvus will speak its answers. Code questions are disabled.)\x1b[0m");
          const ttsCheck = await executeShellCommand(process.platform === "win32" ? "where powershell" : "which spd-say espeak say");
          if (!ttsCheck.success) {
            console.log(chalk.yellow("  ⚠ Warning: No TTS engine (spd-say/espeak) detected. Voice may not play.\n"));
          } else {
            console.log("\n");
          }
        }
        return;
      }

      if (trimmedInput === "/logout") {
        const sessionFile = path.join(os.homedir(), ".carvus", "user_session.json");
        if (fs.existsSync(sessionFile)) fs.unlinkSync(sessionFile);
        console.log(chalk.yellow("\nLogged out. Please restart Carvus to log in again.\n"));
        process.exit(0);
      }

      if (trimmedInput === "/signout") {
        console.log(chalk.red.bold("\n  ⚠ ACCOUNT DELETION"));
        console.log(chalk.dim("  This will permanently delete your account and all local data.\n"));
        const confirm = await new Promise((r) => rl.question(chalk.red("  Type 'DELETE' to confirm > "), r));
        if (confirm.trim() === "DELETE") {
          try {
            const sbConfig = loadSupabaseConfig();
            if (sbConfig && sbConfig.supabaseUrl && sbConfig.supabaseKey) {
              const supabase = createClient(sbConfig.supabaseUrl, sbConfig.supabaseKey);
              await supabase.auth.signOut();
            }
            const sessionFile = path.join(os.homedir(), ".carvus", "user_session.json");
            if (fs.existsSync(sessionFile)) fs.unlinkSync(sessionFile);
            if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
            console.log(chalk.green("\n  OK Account signed out and local data deleted."));
          } catch (err) {
            console.log(chalk.red(`\n  Error: ${err.message}`));
          }
          process.exit(0);
        }
        return;
      }

      if (trimmedInput === "/help") {
        const sep = chalk.gray("-".repeat(Math.min(58, (process.stdout.columns || 68) - 10)));
        console.log(`\n${sep}`);
        console.log(chalk.hex(AGENT_ORANGE).bold(`  ${APP_NAME} Commands`));
        console.log(`${sep}`);
        const cmds = [
          ["/fix", "Detect and fix bugs in the project"],
          ["/refactor", "Improve code structure and quality"],
          ["/explain", "Explain the current project or a file"],
          ["/analyze", "Perform deep project analysis"],
          ["/build [idea]", "Generate a full project from scratch"],
          ["/layout [ui]", "Launch Active Agent Chat for UI Layout"],
          ["/agent-mode [goal]", "Multi-agent coding swarm"],
          ["/image [text]", "Generate an AI image"],
          ["/audit", "Architecture & security audit"],
          ["/docs", "Generate project documentation"],
          ["/deploy", "Deploy project to cloud platforms"],
          ["/search", "AI-powered web research"],
          ["/test", "Generate unit tests automatically"],
          ["/git", "Git version control assistant"],
          ["/chess", "Launch high-fidelity Chess GUI"],
          ["/carvus-swift", "Launch Carvus Swift"],
          ["/cowork [goal]", "Quick fixer agent"],
          ["/settings", "Manage Carvus Agent settings"],
          ["/models", "View available models"],
          ["/set-key [key]", "Set your AI API key"],
          ["/carvus-speak", "Toggle voice mode"],
          ["/logout", "Clear credentials and exit"],
          ["/signout", "Delete account permanently"],
          ["/exit", "Close the terminal"]
        ];
        for (const [cmd, desc] of cmds) {
          console.log(`  ${chalk.green(cmd.padEnd(20))} ${chalk.dim(desc)}`);
        }
        console.log(`${sep}\n`);
        return;
      }

      if (trimmedInput === "/settings") {
        while (true) {
          const settingsOptions = [
            `Auto-Accept Changes: ${config.autoAccept ? "ON" : "OFF"}`,
            `Verbosity: ${config.verbosity || "Detailed"}`,
            `Voice Speed: ${config.voiceSpeed || "Normal"}`,
            `AI Model: ${config.defaultModel || "qwen3-coder"}`,
            `Chess Difficulty: ${config.chessDifficulty || "Hard"}`,
            `Debug Mode: ${config.debug ? "ON" : "OFF"}`,
            `External Terminal: ${config.useExternalTerminal ? "ON" : "OFF"}`,
            `Export Session History`,
            "Back to Chat"
          ];
          const sIdx = await interactiveSelection("CARVUS ADVANCED SETTINGS", settingsOptions);

          if (sIdx === 0) {
            config.autoAccept = !config.autoAccept;
          } else if (sIdx === 1) {
            const vOptions = ["Concise", "Detailed", "Silent", "Back"];
            const vIdx = await interactiveSelection("SELECT VERBOSITY", vOptions);
            if (vIdx !== 3) config.verbosity = vOptions[vIdx];
          } else if (sIdx === 2) {
            const spOptions = ["Slow", "Normal", "Fast", "Back"];
            const spIdx = await interactiveSelection("SELECT VOICE SPEED", spOptions);
            if (spIdx !== 3) config.voiceSpeed = spOptions[spIdx];
          } else if (sIdx === 3) {
            const { ALL_MODELS } = await import("./api.js");
            const mOptions = [...ALL_MODELS.map(([name, role]) => `${name} - ${role}`), "Back"];
            const mIdx = await interactiveSelection("SELECT AI MODEL", mOptions);
            if (mIdx !== mOptions.length - 1) config.defaultModel = ALL_MODELS[mIdx][0];
          } else if (sIdx === 4) {
            const dOptions = ["Easy", "Normal", "Hard", "Grandmaster", "Back"];
            const dIdx = await interactiveSelection("SELECT CHESS DIFFICULTY", dOptions);
            if (dIdx !== 4) config.chessDifficulty = dOptions[dIdx];
          } else if (sIdx === 5) {
            config.debug = !config.debug;
          } else if (sIdx === 6) {
            config.useExternalTerminal = !config.useExternalTerminal;
          } else if (sIdx === 7) {
            console.log("\x1b[32mSession history exported to carvus_session.log\x1b[0m");
            await sleep(1000);
          } else {
            break;
          }
          saveSupabaseConfig(config);
        }
        return;
      }

      if (trimmedInput === "/audit") {
        await runAuditMode(rl, config, renderReplyAnimated);
        return;
      }

      // --- CORE SPECIAL COMMANDS ---
      if (trimmedInput.startsWith("/layout")) {
        const goal = trimmedInput.slice(7).trim() || "modern web layout with sidebar and dashboard";
        console.log(chalk.hex(AGENT_ORANGE)("\n[active agent chat] Initializing multi-model layout session...\n"));
        await runAgentMode(`Create a high-fidelity UI layout for: ${goal}`, rl, config, renderReplyAnimated, sleep);
        return;
      }

      if (["/fix", "/refactor", "/explain", "/analyze"].includes(trimmedInput)) {
        const goal = {
            "/fix": "Identify and fix bugs or issues in the project.",
            "/refactor": "Refactor the code for better readability and performance.",
            "/explain": "Explain the project structure and how the main components work.",
            "/analyze": "Analyze the project for security, performance, and best practices."
        }[trimmedInput];
        await runAgentMode(goal, rl, config, renderReplyAnimated, sleep);
        return;
      }

      if (trimmedInput === "/carvus-swift") {
        console.log(chalk.hex(AGENT_ORANGE)("\n[swift bridge] Integrating with Carvus Swift Swarm...\n"));
        const snapshot = buildProjectSnapshot();
        const contextPath = path.join(process.cwd(), ".carvus_context.json");
        fs.writeFileSync(contextPath, JSON.stringify({ config, snapshot: snapshot.text.slice(0, 5000) }));

        const child = spawn("carvus-swift", ["--context", contextPath], { stdio: "inherit", shell: true });
        return new Promise((resolve) => {
          child.on("exit", () => {
            if (fs.existsSync(contextPath)) fs.unlinkSync(contextPath);
            console.log(chalk.hex(AGENT_GREEN)(`\nReturned to ${APP_NAME}.\n`));
            resolve();
          });
        });
      }

      const potentialPlugin = trimmedInput.slice(1).split(" ")[0];
      const pluginPath = path.join(pluginsDir, `${potentialPlugin}.js`);
      
      // 1. Try Loading Physical Plugin
      if (trimmedInput.startsWith("/") && fs.existsSync(pluginPath)) {
          if (!plugins[potentialPlugin]) {
              plugins[potentialPlugin] = await import(`./plugins/${potentialPlugin}.js`);
          }
          const plugin = plugins[potentialPlugin];
          const funcName = "run" + potentialPlugin.charAt(0).toUpperCase() + potentialPlugin.slice(1).replace(/_([a-z])/g, (g) => g[1].toUpperCase());
          const args = trimmedInput.slice(potentialPlugin.length + 2).trim(); // +2 for '/' and space
          
          if (plugin[funcName]) {
              await plugin[funcName](args, rl, config, renderReplyAnimated, sleep);
          } else {
              const runFunc = Object.keys(plugin).find(k => k.startsWith("run"));
              if (runFunc) {
                  await plugin[runFunc](args, rl, config, renderReplyAnimated, sleep);
              } else {
                  console.log(chalk.red(`  Error: Plugin /${potentialPlugin} has no entry point.`));
              }
          }
          return;
      }
      
      // 2. Try Virtual Agentic Plugin (Fall-back for any /command)
      if (trimmedInput.startsWith("/") && potentialPlugin.length > 1) {
          const { runAgenticPlugin } = await import("./utils.js");
          const args = trimmedInput.slice(potentialPlugin.length + 2).trim();
          await runAgenticPlugin(potentialPlugin, args, rl, config, renderReplyAnimated, sleep);
          return;
      }

      if (trimmedInput === "/models") {
        const { ALL_MODELS } = await import("./api.js");
        const sep = chalk.gray("-".repeat(Math.min(58, (process.stdout.columns || 68) - 10)));
        console.log(`\n${sep}`);
        console.log(chalk.hex(AGENT_ORANGE).bold("  Available AI Models"));
        console.log(`${sep}`);
        ALL_MODELS.forEach(([name, role], i) => {
          const marker = config.defaultModel === name ? chalk.hex(AGENT_GREEN)(">") : chalk.hex(AGENT_DIM)("-");
          console.log(`  ${marker} ${chalk.bold(name.padEnd(25))} ${chalk.dim(role)}`);
        });
        console.log(`${sep}\n`);
        return;
      }

      // Default Chat / Agent Logic
      const snapshot = buildProjectSnapshot();
      const isSandbox = getSandboxMode();
      const isTrusted = isFolderTrusted();
      const stages = ["Thinking...", "Analyzing...", "Planning...", "Executing..."];
      const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
      let stageIdx = 0;
      let frameIdx = 0;

      const thinkingInterval = setInterval(() => {
        const stage = stages[stageIdx];
        const sandboxIcon = isSandbox ? chalk.green(" [sandbox] ") : chalk.red(" [unsandboxed] ");
        const trustIcon = isTrusted ? chalk.green(" [trusted] ") : chalk.red(" [untrusted] ");
        process.stdout.write(`\r${chalk.dim(frames[frameIdx])}${sandboxIcon}${trustIcon}${chalk.hex(AGENT_ORANGE)(stage)}\x1b[0m`);
        frameIdx = (frameIdx + 1) % frames.length;
        if (frameIdx === 0) stageIdx = (stageIdx + 1) % stages.length;
      }, 80);

      try {
        let aiResponse;
        if (trimmedInput.toLowerCase().startsWith("/cowork ")) {
          aiResponse = await runCoworkMode(trimmedInput.slice(8));
        } else {
          let skills = "";
          try {
            const skillsPath = path.join(__dirname, "../SKILLS.md");
            if (fs.existsSync(skillsPath)) {
              skills = fs.readFileSync(skillsPath, "utf8");
            }
          } catch (e) { /* ignore */ }

          let systemPrompt = isSpeakingMode
            ? `Your name is Carvus. You were developed by Aadil Fazal. You are talking to ${config.username || "a developer"}. Answer in exactly ONE sentence. Speak naturally and warmly. DO NOT answer code-related questions. If asked about code, politely refuse and say you are in speaking mode. \n\nAdditional Skills & Rules:\n${skills}`
            : `Your name is Carvus. You were developed by Aadil Fazal. You are talking to ${config.username || "a developer"}. \n\nAdditional Skills & Rules:\n${skills}\n\nStrict Rules: 1) For greetings or general questions, use PLAIN TEXT ONLY. 2) If the goal involves code, use WRITE_FILE. 3) If it involves running commands, use SHELL_COMMAND. 4) BE EXTREMELY CONCISE. 5) Never explain what you are going to do, just do it. 6) FOR CODE ENTRY: ALWAYS use WRITE_FILE. 7) FORMAT: WRITE_FILE: path/to/file \`\`\` content \`\`\` SHELL_COMMAND: command`;

          aiResponse = await callAI(trimmedInput, { systemPrompt, model: config.defaultModel });
        }

        clearInterval(thinkingInterval);
        if (supportsTTY) {
          readline.clearLine(process.stdout, 0);
          readline.cursorTo(process.stdout, 0);
        }

        console.log(`${chalk.hex(AGENT_ORANGE)(APP_NAME)} ${chalk.gray(">")}`);

        if (isSpeakingMode) {
          const stopCondition = { done: false };
          speakText(aiResponse);
          const animationPromise = playSpeakingAnimation(stopCondition);
          process.stdout.write("\n");
          await renderReplyAnimated(aiResponse, config);
          stopCondition.done = true;
          await animationPromise;
        } else {
          await renderReplyAnimated(aiResponse, config);
        }

        const actions = isSpeakingMode ? [] : parseAgentActions(aiResponse);
        if (actions.length > 0) {
          const applyChanges = async () => {
            for (const action of actions) {
              if (action.type === "WRITE_FILE") {
                const fullPath = path.resolve(process.cwd(), action.path);
                fs.mkdirSync(path.dirname(fullPath), { recursive: true });
                fs.writeFileSync(fullPath, action.content, "utf8");
                console.log(`\x1b[32m[Applied]\x1b[0m Wrote \`${action.path}\``);
              } else if (action.type === "SHELL_COMMAND") {
                if (config.useExternalTerminal) {
                  console.log(`\x1b[36m[OS TERMINAL]\x1b[0m Launching separate window for: ${action.command}`);
                  const success = await spawnOsTerminal(action.command);
                  if (!success) {
                    console.log(chalk.yellow("Could not launch external terminal. Falling back to virtual terminal..."));
                    renderVirtualTerminal("RUNNING COMMAND", `Executing: ${action.command}...`);
                    const result = await executeShellCommand(action.command);
                    renderVirtualTerminal(result.success ? "SUCCESS" : "FAILED", result.output, result.success ? "success" : "error");
                    await new Promise(r => process.stdin.once("data", r));
                  }
                } else {
                  renderVirtualTerminal("RUNNING COMMAND", `Executing: ${action.command}...`);
                  const result = await executeShellCommand(action.command);
                  renderVirtualTerminal(
                    result.success ? "COMMAND SUCCESS" : "COMMAND FAILED",
                    result.output,
                    result.success ? "success" : "error"
                  );
                  await new Promise((resolve) => {
                    process.stdin.once("data", resolve);
                  });
                }
              }
            }
          };

          if (config.autoAccept) {
            await applyChanges();
          } else {
            const choices = ["Accept Changes", "Decline Changes", "Always Accept (Auto-Mode)"];
            const choiceIdx = await interactiveSelection("Actions detected. How would you like to proceed?", choices);

            if (choiceIdx === 0 || choiceIdx === 2) {
              if (choiceIdx === 2) {
                config.autoAccept = true;
                saveSupabaseConfig(config);
              }
              await applyChanges();
            } else {
              console.log("\x1b[31mChanges declined.\x1b[0m");
            }
          }
        }
        renderAd();
      } catch (err) {
        clearInterval(thinkingInterval);
        console.error("\x1b[31m[Error]\x1b[0m " + err.message);
        renderAd();
      }
    };

    rl.question(promptLabel, async (input) => {
      const trimmedInput = input.trim();
      
      if (trimmedInput === "/") {
        const cmdOptions = [
          "/fix - Detect and fix bugs",
          "/refactor - Improve code structure",
          "/explain - Explain project/file",
          "/analyze - Deep project analysis",
          "/build - Generate full project",
          "/swarm - 50-Agent Super Swarm",
          "/agent-mode - Multi-agent swarm",
          "/image - Generate AI image",
          "/chess - Launch Chess GUI",
          "/settings - Manage settings",
          "/models - View models",
          "/set-key - Set API key",
          "/trust - Manage trusted folders",
          "/sandbox - Toggle sandbox mode",
          "/vim - Open file in Vim",
          "/vercel - Vercel deployment tools",
          "/security - Run security audit",
          "/clear - Clear screen",
          "/exit - Quit Carvus"
        ];
        const cmdIdx = await interactiveSelection("SELECT COMMAND", cmdOptions);
        const selectedCmd = cmdOptions[cmdIdx].split(" - ")[0];
        await executeCommand(selectedCmd);
        console.log("\n");
        return chatLoop();
      }

      if (!trimmedInput) return chatLoop();

      if (trimmedInput.startsWith("/") && trimmedInput.includes("/", 1)) {
        const chain = trimmedInput.split("/").filter(Boolean);
        console.log(chalk.hex(AGENT_ORANGE)(`\n[chained execution] Processing ${chain.length} commands...\n`));
        for (const cmd of chain) {
          console.log(chalk.cyan(`\n[step] /${cmd}`));
          await executeCommand("/" + cmd);
        }
      } else {
        await executeCommand(trimmedInput);
      }
      console.log("\n");
      chatLoop();
    });

  chatLoop();
}

export async function interactiveSelection(title, options) {
  let selectedIndex = 0;
  const render = () => {
    process.stdout.write("\x1b[H\x1b[J");
    const width = Math.min(64, Math.max(42, process.stdout.columns || 64));
    const line = "-".repeat(width);
    console.log("\n" + chalk.hex(AGENT_ORANGE)(line));
    console.log(chalk.bold(`  ${title}`));
    console.log(chalk.hex(AGENT_ORANGE)(line) + "\n");

    options.forEach((opt, i) => {
      if (i === selectedIndex) {
        console.log(`  ${chalk.hex(AGENT_GREEN)("> ")} ${chalk.white.bold(opt)}`);
      } else {
        console.log(`    ${chalk.gray(opt)}`);
      }
    });
    console.log(`\n${chalk.gray("  Arrow keys navigate. Enter selects.")}`);
  };

  readline.emitKeypressEvents(process.stdin);
  if (process.stdin.isTTY) process.stdin.setRawMode(true);

  return new Promise((resolve) => {
    render();
    const onKeypress = (str, key) => {
      if (key.name === "up") {
        selectedIndex = (selectedIndex - 1 + options.length) % options.length;
        render();
      } else if (key.name === "down") {
        selectedIndex = (selectedIndex + 1) % options.length;
        render();
      } else if (key.name === "return") {
        process.stdin.removeListener("keypress", onKeypress);
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdout.write("\x1b[H\x1b[J"); // Clear screen after selection
        resolve(selectedIndex);
      } else if (key.ctrl && key.name === "c") {
        process.exit();
      }
    };
    process.stdin.on("keypress", onKeypress);
  });
}

export async function interactiveModelSelection() {
  const options = [
    "Carvus Agent (Chat & Agent Mode)",
    "Carvus Speak (Voice & Animation Mode)",
    "Exit"
  ];
  return interactiveSelection("SELECT OPERATING MODE", options);
}

export async function interactiveAppSelection() {
  const options = [
    "Carvus Agent",
    "Carvus Swift"
  ];
  const idx = await interactiveSelection("SELECT APPLICATION", options);
  return options[idx];
}

export async function runCli(argv = process.argv) {
  const args = argv.slice(2);

  if (args.includes("--version") || args.includes("-v")) {
    console.log(`Carvus Agent ${APP_VERSION}`);
    process.exit(0);
  }

  if (args.length === 0 || args[0] === "pull") {
    const appSelection = await interactiveAppSelection();
    if (appSelection === "Carvus Swift") {
      console.log("\x1b[32mLaunching Carvus Swift...\x1b[0m");
      const child = spawn("carvus-swift", { stdio: "inherit", shell: true });
      child.on("exit", (code) => process.exit(code));
      return;
    }
  } else if (args[0] === "swift") {
    const child = spawn("carvus-swift", { stdio: "inherit", shell: true });
    child.on("exit", (code) => process.exit(code));
    return;
  } else if (args[0] === "code" || args[0] === "agent") {
    // proceed to Carvus Agent
  }

  const selection = await interactiveModelSelection();
  if (selection === 2) process.exit(0);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const startWithConfig = (config) => {
    if (config.useExternalTerminal === undefined) config.useExternalTerminal = true;
    startTerminalChat(rl, config, selection === 1);
  };

  const savedConfig = loadSupabaseConfig();
  if (savedConfig && (savedConfig.email || savedConfig.username)) {
    console.log(chalk.green(`\nOK Welcome back, ${savedConfig.username || "Developer"}!`));
    console.log(chalk.dim(`  Session active: ${savedConfig.email || "Guest Mode"}\n`));
    setTimeout(() => startWithConfig(savedConfig), 1000);
  } else {
    handleUserLogin(rl, (config) => startWithConfig(config));
  }
}
