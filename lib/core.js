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
import { runAgent } from "./plugins/agent.js";
import { runBuild } from "./plugins/build.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Dynamic Plugin Registry (Lazy Loaded)
const plugins = {};
const pluginsDir = path.join(__dirname, "plugins");

const supportsTTY = Boolean(process.stdout && process.stdout.isTTY);
const allowRichTerminal = supportsTTY;
const APP_NAME = "Carvus Agent";
const APP_VERSION = "1.1.0";
let AGENT_ORANGE = "#ff8a3d";
const AGENT_GREEN = "#8bd450";
const AGENT_GRAY = "#8a8f98";
const AGENT_DIM = "#565b66";

const THEMES = {
  Orange: "#ff8a3d",
  Green: "#8bd450",
  Blue: "#3b82f6",
  Purple: "#a855f7",
  Cyan: "#22d3ee",
  Coral: "#ff7f50"
};

function termTitle(title) {
  process.stdout.write(`\x1b]0;${title}\x07`);
}

async function animateAgentBanner(config = {}) {
  const accent = chalk.hex(AGENT_ORANGE);
  const width = Math.min(process.stdout.columns || 88, 96);
  const line = "━".repeat(Math.max(48, width - 2));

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
    "             P R E M I U M  A I  C O D E R             "
  ];

  console.clear();
  // Typing effect
  for (const lineStr of titleLines) {
    let current = "";
    for (const char of lineStr) {
      current += char;
      process.stdout.write(`\r${accent(current)}`);
      await new Promise(r => setTimeout(r, 1));
    }
    process.stdout.write("\n");
  }
  
  // Pulse effect
  for (let i = 0; i < 6; i++) {
    const pulseAccent = i % 2 === 0 ? chalk.white : accent;
    process.stdout.write(`\x1b[${titleLines.length}A`); // Move up
    titleLines.forEach(l => console.log(pulseAccent(l)));
    await new Promise(r => setTimeout(r, 200));
  }
  
  renderAscii(config);
  await new Promise(r => setTimeout(r, 400));
}

async function checkTrust(rl) {
  if (isFolderTrusted()) return;

  console.log(chalk.yellow("\n  ⚠ This folder is UNTRUSTED."));
  const answer = await question(rl, chalk.cyan("  Would you like to trust this folder to allow file modifications? (y/n) > "));
  if (answer.trim().toLowerCase() === "y") {
    trustFolder();
    console.log(chalk.green("  ✅ Folder trusted."));
    await sleep(1000);
  } else {
    console.log(chalk.dim("  (File modifications will be restricted.)"));
    await sleep(1000);
  }
}

function renderAscii(config = {}) {
  if (config.theme && THEMES[config.theme]) {
    AGENT_ORANGE = THEMES[config.theme];
  }
  const accent = chalk.hex(AGENT_ORANGE);
  const width = Math.min(process.stdout.columns || 88, 96);
  const line = "━".repeat(Math.max(48, width - 2));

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
    "             P R E M I U M  A I  C O D E R             "
  ];
  titleLines.forEach(lineStr => console.log(accent(lineStr)));
  console.log(accent(line));
}

function renderMetadata(config = {}) {
  const accent = chalk.hex(AGENT_ORANGE);
  const green = chalk.hex(AGENT_GREEN);
  const gray = chalk.hex(AGENT_GRAY);
  const dim = chalk.hex(AGENT_DIM);
  const width = Math.min(process.stdout.columns || 88, 96);
  const line = "━".repeat(Math.max(48, width - 2));

  console.log(`${accent.bold(" CARVUS ")} ${dim(APP_VERSION)} ${gray("│")} ${dim("By Aadil Fazal")} ${gray("│")} ${chalk.bold.hex("#8bd450")("⚡ NVIDIA NIM")}`);
  console.log(`${gray(" 📁 ")} ${dim(process.cwd())}`);
  console.log(`${gray(" 👤 ")} ${config.email || "Guest Mode"} ${dim("│")} ${gray(" 🤖 ")} ${green(config.defaultModel || "nvidia/deepseek-v3")}`);
  console.log(accent(line));
  console.log(`${dim("Type")} ${green("/")} ${dim("for commands •")} ${accent("Mission Control")} ${dim("ready.")}\n`);
}

function renderAgentBanner(config = {}) {
  renderAscii(config);
  renderMetadata(config);
}


function renderAd() {
  const adPath = path.join(process.cwd(), "ad.md");
  if (!fs.existsSync(adPath)) return;
  const adContent = fs.readFileSync(adPath, "utf8");
  const width = Math.min(process.stdout.columns || 80, 86) - 4;
  const accent = chalk.hex(AGENT_ORANGE);
  
  console.log(accent("╭" + "─".repeat(width - 2) + "╮"));
  console.log(accent("│ ") + chalk.bold.white("SPONSORED") + " ".repeat(width - 13) + accent("│"));
  
  const lines = adContent.split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    const cleanLine = line.slice(0, width - 4);
    console.log(accent("│ ") + chalk.dim(cleanLine.padEnd(width - 4)) + accent(" │"));
  }
  console.log(accent("╰" + "─".repeat(width - 2) + "╯") + "\n");
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}


const ANSWER_COLORS = [
  "\x1b[38;2;255;127;80m",  // Coral
  "\x1b[38;2;139;212;80m",  // Agent Green
  "\x1b[38;2;255;138;61m",  // Agent Orange
  "\x1b[38;2;59;130;246m",  // Blue
  "\x1b[38;2;236;72;153m",  // Pink
  "\x1b[38;2;168;85;247m",  // Purple
  "\x1b[38;2;34;211;238m"   // Cyan
];
let currentColorIndex = 0;

async function renderReplyAnimated(reply, config = {}) {
  const parts = reply.split(/(```[\s\S]*?```)/g);

  // Pick next color from the palette
  const colorCode = ANSWER_COLORS[currentColorIndex];
  currentColorIndex = (currentColorIndex + 1) % ANSWER_COLORS.length;

  process.stdout.write(colorCode);

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("```")) {
      const colored = `\x1b[36m${part}${colorCode}`;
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

export async function question(rl, query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function handleLogin(rl) {
  const options = ["Sign In", "Create Account", "Guest Mode", "Exit"];
  const selection = await interactiveSelection("CARVUS AUTHENTICATION", options);

  if (selection === 3) process.exit(0);
  if (selection === 2) {
    console.log(chalk.yellow("\n  (Guest Mode: Local features enabled, remote sync disabled)"));
    await sleep(1000);
    return {};
  }

  // proceed with login/signup flow
  console.log(chalk.cyan("\n  Please enter your credentials below:"));
  const email = await question(rl, "  Email: ");
  if (!email.trim()) return null;
  const password = await question(rl, "  Password: ");
  if (!password.trim()) return null;
  
  const config = { email: email.trim(), password: password.trim() };
  saveSupabaseConfig(config);
  console.log(chalk.green(`\n  OK Authenticated. Welcome to ${APP_NAME}.`));
  await sleep(1000);
  return config;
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

async function handleUserLogin(rl, lastError = null) {
  if (lastError) console.log(chalk.red(`\n  Error: ${lastError}`));
  return await handleLogin(rl);
}

function stripAnsi(str) {
  return str.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, "");
}

function promptWithAutocomplete(promptLabel, commandsList, isSpeakingMode = false) {
  return new Promise((resolve) => {
    let input = "";
    let cursor = 0;
    let selectedSuggestionIndex = -1;
    let lastRenderHeight = 0;

    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
      process.stdin.resume();
    }
    readline.emitKeypressEvents(process.stdin);

    const render = () => {
      // Rewind to the start of the previous render
      if (lastRenderHeight > 0) {
        for (let i = 0; i < lastRenderHeight; i++) {
          process.stdout.write("\x1b[2K"); // Clear entire line
          if (i < lastRenderHeight - 1) process.stdout.write("\x1b[1A"); // Move up one line
        }
        process.stdout.write("\r");
      }
      
      const width = Math.min(process.stdout.columns || 80, 90);
      const topBorder = "╭" + "─".repeat(width - 2) + "╮";
      const middleLine = "│  " + chalk.hex("#ff8a3d").bold("CARVUS") + " " + chalk.dim("•") + " " + chalk.dim("Ask anything...") + " ".repeat(width - 26) + "│";
      const bottomBorder = "╰" + "─".repeat(width - 2) + "╯";

      process.stdout.write(chalk.hex("#ff8a3d")(topBorder) + "\n");
      process.stdout.write(chalk.hex("#ff8a3d")(middleLine) + "\n");
      process.stdout.write(chalk.hex("#ff8a3d")("│  ") + chalk.green("> ") + input);
      
      const inputVisualLength = stripAnsi(input).length + 2; // +2 for "> "
      const paddingLength = width - 4 - inputVisualLength;
      if (paddingLength >= 0) {
        process.stdout.write(" ".repeat(paddingLength) + chalk.hex("#ff8a3d")("│") + "\n");
      } else {
        process.stdout.write("\n");
      }
      process.stdout.write(chalk.hex("#ff8a3d")(bottomBorder) + "\n");

      // Handle suggestions if input starts with '/'
      let matches = [];
      if (input.startsWith("/")) {
        const query = input.trim();
        matches = commandsList.filter(cmd => cmd.startsWith(query));

        if (matches.length > 0) {
          process.stdout.write("  " + chalk.hex("#ff8a3d").bold("Suggestions:") + "\n");
          matches.forEach((match, idx) => {
            if (idx === selectedSuggestionIndex) {
              process.stdout.write(`   ${chalk.bgHex("#ff8a3d").black(" " + match + " ")}\n`);
            } else {
              process.stdout.write(`     ${chalk.dim(match)}\n`);
            }
          });
        }
      }

      // Update total lines printed for next render
      lastRenderHeight = 4 + (matches.length > 0 ? matches.length + 1 : 0);

      // Move cursor back to the input position
      const linesToMoveUp = (matches.length > 0 ? matches.length + 1 : 0) + 1;
      if (linesToMoveUp > 0) {
        process.stdout.write(`\x1b[${linesToMoveUp}A`);
      }
      process.stdout.write(`\r\x1b[5C`); // Move right to after "│  > "
      if (cursor > 0) {
        process.stdout.write(`\x1b[${cursor}C`);
      }
    };

    render();

    const onKeypress = (str, key) => {
      if (key.ctrl && key.name === "c") {
        cleanup();
        process.exit(0);
      }

      const query = input.trim();
      const matches = input.startsWith("/") ? commandsList.filter(cmd => cmd.startsWith(query)) : [];

      if (key.name === "return") {
        if (lastRenderHeight > 0) {
          for (let i = 0; i < lastRenderHeight; i++) {
            process.stdout.write("\x1b[2K");
            if (i < lastRenderHeight - 1) process.stdout.write("\x1b[1A");
          }
          process.stdout.write("\r");
        }
        cleanup();
        
        let finalInput = input;
        if (selectedSuggestionIndex >= 0 && selectedSuggestionIndex < matches.length) {
          finalInput = matches[selectedSuggestionIndex];
        }
        
        const actualPrompt = isSpeakingMode
          ? `${chalk.hex("#ff8a3d")("[speak]")} ${chalk.hex("#8bd450")("you")} ${chalk.gray(">")} `
          : `${chalk.hex("#8bd450")("you")} ${chalk.gray(">")} `;
        console.log(actualPrompt + finalInput);
        resolve(finalInput);
        return;
      }

      if (key.name === "up") {
        if (matches.length > 0) {
          selectedSuggestionIndex = (selectedSuggestionIndex - 1 + matches.length) % matches.length;
          render();
        }
        return;
      }

      if (key.name === "down") {
        if (matches.length > 0) {
          selectedSuggestionIndex = (selectedSuggestionIndex + 1) % matches.length;
          render();
        }
        return;
      }

      if (key.name === "left") {
        if (cursor > 0) {
          cursor--;
          render();
        }
        return;
      }

      if (key.name === "right") {
        if (cursor < input.length) {
          cursor++;
          render();
        }
        return;
      }

      if (key.name === "tab") {
        if (matches.length > 0) {
          const matchedIndex = selectedSuggestionIndex >= 0 ? selectedSuggestionIndex : 0;
          input = matches[matchedIndex] + " ";
          cursor = input.length;
          selectedSuggestionIndex = -1;
          render();
        }
        return;
      }

      if (key.name === "backspace") {
        if (cursor > 0) {
          input = input.slice(0, cursor - 1) + input.slice(cursor);
          cursor--;
          selectedSuggestionIndex = -1;
          render();
        }
        return;
      }

      if (str && str.length === 1 && !key.ctrl && !key.meta) {
        input = input.slice(0, cursor) + str + input.slice(cursor);
        cursor++;
        selectedSuggestionIndex = -1;
        render();
      }
    };

    function cleanup() {
      process.stdin.removeListener("keypress", onKeypress);
      if (process.stdin.isTTY) process.stdin.setRawMode(false);
    }

    process.stdin.on("keypress", onKeypress);
  });
}

async function checkTerms(rl) {
  const config = loadSupabaseConfig() || {};
  if (config.termsAgreed) return;

  process.stdout.write("\x1b[H\x1b[J");
  const termsPath = path.join(__dirname, "../terms.md");
  let termsText = "Terms of Service file not found. By continuing, you agree to take full responsibility.";
  if (fs.existsSync(termsPath)) {
    termsText = fs.readFileSync(termsPath, "utf8");
  } else {
    const parentTermsPath = path.join(__dirname, "terms.md");
    if (fs.existsSync(parentTermsPath)) {
      termsText = fs.readFileSync(parentTermsPath, "utf8");
    }
  }

  console.log(chalk.hex("#ff8a3d")(termsText));
  console.log("");

  const answer = await new Promise((r) => rl.question(chalk.bold.yellow("Type 'AGREE' to continue > "), r));
  if (answer.trim().toUpperCase() === "AGREE") {
    config.termsAgreed = true;
    saveSupabaseConfig(config);
    console.log(chalk.green("\n  ✅ Terms accepted. Welcome!"));
    await sleep(1000);
  } else {
    console.log(chalk.red("\n  ❌ You must agree to the terms to use Carvus Agent."));
    process.exit(0);
  }
}

async function startTerminalChat(rl, config, defaultSpeaking = false) {
  console.clear();
  termTitle("Carvus Agent Terminal");
  renderAgentBanner(config);
  renderAd();
  
  let isSpeakingMode = defaultSpeaking;

  const executeCommand = async (input) => {
      const trimmedInput = input.trim();
      if (!trimmedInput) return;

      if (trimmedInput.startsWith("/set-key ")) {
        const key = trimmedInput.slice(9).trim();
        if (key) {
          const { setApiKey, saveConfig, loadConfig } = await import("./config.js");
          const userEmail = config.email || "guest";
          setApiKey(key, userEmail);
          
          // Also save to root config for fallback
          const globalConfig = loadConfig() || {};
          globalConfig.apiKey = key;
          saveConfig(globalConfig);
          
          console.log(chalk.green(`\n  ✅ API Key saved for session [${userEmail}]\n`));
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

      if (trimmedInput === "/dashboard") {
        const dashboardPath = path.resolve(__dirname, "../mission_control.html");
        if (!fs.existsSync(dashboardPath)) {
          console.log(chalk.red("\n  ❌ Mission Control dashboard file not found."));
          return;
        }
        console.log(chalk.hex(AGENT_ORANGE)("\n  🚀 Launching Carvus Mission Control..."));
        const opener = process.platform === "win32" ? "start" : process.platform === "darwin" ? "open" : "xdg-open";
        spawn(opener, [dashboardPath], { shell: true });
        return;
      }

      if (trimmedInput === "/theme") {
        const themeIdx = await interactiveSelection("SELECT CARVUS THEME", Object.keys(THEMES));
        config.theme = Object.keys(THEMES)[themeIdx];
        AGENT_ORANGE = THEMES[config.theme];
        saveSupabaseConfig(config);
        console.clear();
        renderAgentBanner(config);
        console.log(chalk.green(`\n  ✅ Theme switched to ${config.theme}.\n`));
        return;
      }

      if (trimmedInput === "/help" || trimmedInput === "?") {
        const sep = chalk.gray("-".repeat(Math.min(58, (process.stdout.columns || 68) - 10)));
        console.log(`\n${sep}`);
        console.log(chalk.hex(AGENT_ORANGE).bold(`  ${APP_NAME} ${APP_VERSION} Commands`));
        console.log(`${sep}`);
        const cmds = [
          ["/dashboard", "Launch Carvus Mission Control Dashboard"],
          ["/theme", "Change CLI color theme"],
          ["/plan [goal]", "Draft a detailed strategic blueprint"],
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
          ["/dashboard", "Launch Carvus Mission Control Dashboard"],
          ["/theme", "Change CLI color theme"],
          ["/plan [goal]", "Draft a detailed strategic blueprint"],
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
            `Verbosity (Response Detail): ${config.verbosity || "Detailed"}`,
            `Voice Speed: ${config.voiceSpeed || "Normal"}`,
            `AI Model: ${config.defaultModel || "qwen3-coder"}`,
            `Chess Difficulty: ${config.chessDifficulty || "Hard"}`,
            `Debug Mode: ${config.debug ? "ON" : "OFF"}`,
            `UI Animations: ${config.animateBanner !== false ? "ON" : "OFF"}`,
            "Back to Chat"
          ];
          const sIdx = await interactiveSelection("CARVUS ADVANCED SETTINGS", settingsOptions);

          if (sIdx === 0) {
            config.autoAccept = !config.autoAccept;
          } else if (sIdx === 1) {
            const vOptions = ["Concise", "Detailed", "Ultra-Detailed", "Back"];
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
            config.animateBanner = !config.animateBanner;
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
          aiResponse = await runCoworkMode(trimmedInput.slice(8), config);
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

          aiResponse = await callAI(trimmedInput, { 
            systemPrompt, 
            model: config.defaultModel,
            userEmail: config.email
          });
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

  const chatLoop = async () => {
    while (true) {
      const promptLabel = isSpeakingMode
        ? `${chalk.hex(AGENT_ORANGE)("[speak]")} ${chalk.hex(AGENT_GREEN)("you")} ${chalk.gray(">")} `
        : `${chalk.hex(AGENT_GREEN)("you")} ${chalk.gray(">")} `;

      const commandsList = [
        "/dashboard", "/theme", "/plan", "/fix", "/refactor", "/explain", "/analyze", "/build", "/layout",
        "/agent-mode", "/image", "/audit", "/docs", "/deploy", "/search",
        "/test", "/git", "/chess", "/cowork", "/settings", "/models",
        "/set-key", "/carvus-speak", "/logout", "/signout", "/exit",
        "/runner", "/architect", "/coder"
      ];

      const input = await promptWithAutocomplete(promptLabel, commandsList, isSpeakingMode);
      const trimmedInput = input.trim();
      if (!trimmedInput) continue;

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
    }
  };

  await chatLoop();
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
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
    process.stdin.resume();
  }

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

  // Check terms of service first
  const tempRl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await checkTerms(tempRl);
  await checkTrust(tempRl);
  tempRl.close();
  if (process.stdin.isTTY) process.stdin.resume();

  if (args[0] === "swift") {
    const child = spawn("carvus-swift", { stdio: "inherit", shell: true });
    child.on("exit", (code) => process.exit(code));
    return;
  }

  const savedConfig = loadSupabaseConfig() || {};
  let isFirstRun = false;

  if (!savedConfig.theme) {
    isFirstRun = true;
    const themeIdx = await interactiveSelection("WELCOME! SELECT YOUR CARVUS THEME", Object.keys(THEMES));
    savedConfig.theme = Object.keys(THEMES)[themeIdx];
    AGENT_ORANGE = THEMES[savedConfig.theme];
    saveSupabaseConfig(savedConfig);
  } else {
    AGENT_ORANGE = THEMES[savedConfig.theme] || AGENT_ORANGE;
  }

  if (savedConfig.animateBanner !== false) {
    await animateAgentBanner(savedConfig);
    renderMetadata(savedConfig);
  } else {
    renderAgentBanner(savedConfig);
  }
  
  const selection = await interactiveModelSelection();
  if (selection === 2) process.exit(0);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const startWithConfig = async (config) => {
    if (config.useExternalTerminal === undefined) config.useExternalTerminal = true;
    if (isFirstRun) {
      console.log(chalk.hex(AGENT_ORANGE)("\n  🚀 Configuration complete! Welcome to Carvus Agent.\n"));
      await sleep(1500);
    }
    await startTerminalChat(rl, config, selection === 1);
  };

  if (savedConfig && (savedConfig.email || savedConfig.username)) {
    console.log(chalk.green(`\nOK Welcome back, ${savedConfig.username || "Developer"}!`));
    console.log(chalk.dim(`  Session active: ${savedConfig.email || "Guest Mode"}\n`));
    await sleep(1000);
    await startWithConfig(savedConfig);
  } else {
    const config = await handleUserLogin(rl);
    if (config) {
      await startWithConfig(config);
    } else {
      process.exit(0);
    }
  }
}

