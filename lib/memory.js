import fs from "fs";
import path from "path";
import os from "os";

const MEMORY_PATH = path.join(os.homedir(), ".carvus", "memory.json");

export function loadMemory() {
  if (!fs.existsSync(path.dirname(MEMORY_PATH))) {
    fs.mkdirSync(path.dirname(MEMORY_PATH), { recursive: true });
  }
  
  if (fs.existsSync(MEMORY_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(MEMORY_PATH, "utf8"));
    } catch (e) {
      return { facts: {}, history: [] };
    }
  }
  return { facts: {}, history: [] };
}

export function saveMemory(memory) {
  if (!fs.existsSync(path.dirname(MEMORY_PATH))) {
    fs.mkdirSync(path.dirname(MEMORY_PATH), { recursive: true });
  }
  fs.writeFileSync(MEMORY_PATH, JSON.stringify(memory, null, 2), "utf8");
}

export function updateFact(key, value) {
  const memory = loadMemory();
  memory.facts[key] = value;
  saveMemory(memory);
}

export function getMemoryContext() {
  const memory = loadMemory() || { facts: {} };
  const facts = memory.facts || {};
  let context = "LEARNED USER MEMORY:\n";
  for (const [key, value] of Object.entries(facts)) {
    context += `- ${key}: ${value}\n`;
  }
  return context;
}
