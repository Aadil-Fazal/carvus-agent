import fs from "fs";
import path from "path";
import os from "os";

const historyDir = path.join(os.homedir(), ".carvus");
const historyFile = path.join(historyDir, "chat_history.json");

export function loadHistory() {
  if (fs.existsSync(historyFile)) {
    try {
      return JSON.parse(fs.readFileSync(historyFile, "utf8"));
    } catch {
      return [];
    }
  }
  return [];
}

export function saveHistory(history) {
  if (!fs.existsSync(historyDir)) fs.mkdirSync(historyDir, { recursive: true });
  fs.writeFileSync(historyFile, JSON.stringify(history, null, 2), "utf8");
}

export function appendHistory(role, content) {
  const history = loadHistory();
  history.push({ role, content, timestamp: new Date().toISOString() });
  saveHistory(history.slice(-50)); // Keep last 50 messages
}
