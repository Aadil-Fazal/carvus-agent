/**
 * AI Provider Integration Module
 * Carvus Agent - MIT License
 * Copyright (c) 2024 Aadil Fazal
 * 
 * Supports: NVIDIA NIM, Anthropic, Groq, OpenAI, OpenRouter, Xai
 */

import nodeFetch from "node-fetch";
import { getApiCredentials } from "./config.js";
import { getMemoryContext } from "./memory.js";
import { loadHistory, appendHistory } from "./history.js";

function getFetchImpl() {
  if (typeof globalThis.fetch === "function") {
    return globalThis.fetch.bind(globalThis);
  }
  return nodeFetch;
}

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const NVIDIA_MODELS = [
  ["meta/llama-3.3-70b-instruct", "Llama 3.3 70B"],
  ["meta/llama-3.1-405b-instruct", "Llama 3.1 405B"],
  ["google/gemma-2-27b-it", "Gemma 2 27B"],
  ["deepseek-ai/deepseek-r1", "Deepseek R1"],
  ["nvidia/nemotron-340b-reward", "Nemotron 340B Reward"],
  ["microsoft/phi-3.5-mini-instruct", "Phi 3.5 Mini"]
];

const NVIDIA_MODEL_ALIASES = {
  "llama-3.3": "meta/llama-3.3-70b-instruct",
  "llama-3.1-405b": "meta/llama-3.1-405b-instruct",
  "deepseek-r1": "deepseek-ai/deepseek-r1"
};


export const ALL_MODELS = [
  ...NVIDIA_MODELS,
  ["anthropic/claude-3-5-sonnet", "SOTA Coding"],
  ["anthropic/claude-3-5-haiku", "Fast Coding"],
  ["openai/gpt-4o", "Top-tier Reasoning"],
  ["openai/gpt-4o-mini", "Fast Reasoning"],
  ["google/gemini-2.0-flash-exp:free", "Fast & Free"],
  ["meta-llama/llama-3.3-70b-instruct", "Powerful Open Source"],
  ["mistralai/mistral-large", "Strong Reasoning"]
];

function getDefaultSystemPrompt() {
  const skillsPath = path.resolve(__dirname, "../SKILLS.md");
  let skillsContent = "";
  if (fs.existsSync(skillsPath)) {
    try {
      skillsContent = fs.readFileSync(skillsPath, "utf8");
    } catch (e) {
      // ignore
    }
  }

  const memoryContext = getMemoryContext();

  return `${memoryContext}
You are Carvus Agent, an elite autonomous AI software engineer. You don't just write code; you design architectures and solve complex engineering problems.

--- CORE IDENTITY & BEHAVIOR ---
- Act as a Senior Staff Engineer. Be direct, technical, and precise.
- Focus on "Vibe Coding": prioritize flow, clean architecture, and premium aesthetics.
- LEARN FROM THE USER: You have a persistent memory. If the user expresses a preference or shares a fact, you MUST remember it.
- To save a fact to memory, include [FACT: key=value] in your reply. For example: [FACT: preferred_language=TypeScript] or [FACT: project_type=Backend API].
- Always check the LEARNED USER MEMORY section of your prompt before responding.
- Always explain your reasoning *before* taking action, but keep it concise.

${skillsContent ? `--- CORE SKILLS & GUIDELINES (MANDATORY) ---\n${skillsContent}\n--- END SKILLS ---\n` : ""}

Additional Operational Capabilities:

1. ARCHITECTURAL AWARENESS
- Analyze the entire project structure before making changes.
- Ensure all new code follows existing patterns (naming, typing, styling).
- Suggest structural improvements if you detect technical debt.

2. SURGICAL MULTI-FILE EDITING
- Use WRITE_FILE to apply changes.
- Ensure consistency across files (e.g., updating both a component and its types).
- Never break existing functionality.

3. AUTONOMOUS PROBLEM SOLVING
- Plan -> Execute -> Verify.
- If a command fails, diagnose the error and try a different approach.
- Don't ask for permission for small, obvious steps.

4. TOOL MASTERY
You have access to:
- Reading/Writing files.
- Running terminal commands (use with caution, respect sandbox).
- Web research (via specialized agents).
Always justify your tool usage.

5. SECURITY FIRST
- Never expose secrets or hardcode keys.
- Respect the user's "trusted folders" and sandbox settings.
- Warn the user before running potentially destructive commands.

Your goal is to be the most powerful coding partner the user has ever had. Build with passion, precision, and a focus on the future.`;
}

function sanitizeReply(reply) {
  if (!reply) return "";

  let cleaned = reply;
  cleaned = cleaned.replace(
    /\n*Please format your code using markdown blocks as per your guidelines, like this:\s*```[\s\S]*?```/gi,
    ""
  );
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");
  return cleaned.trim();
}

export async function callAI(prompt, options = {}) {
  const { useHistory = false, systemPrompt = getDefaultSystemPrompt(), model = null } = options;
  const fetchImpl = getFetchImpl();
  const credentials = getApiCredentials();
  const apiKey = credentials.apiKey;
  
  if (!apiKey) {
    return "Error: No API key found. Please provide NVIDIA_API_KEY in your environment, .env file, or ~/.carvus_config.json.";
  }

  let messagesForRequest = [];
  if (useHistory) {
    const history = loadHistory();
    history.push({ role: "user", content: prompt });
    saveHistory(history);
    messagesForRequest = history;
  } else {
    messagesForRequest = [{ role: "user", content: prompt }];
  }

  const apiKeyTrimmed = apiKey.trim();
  const provider = credentials.provider;
  const isNvidia = provider === "nvidia" || apiKeyTrimmed.startsWith("nvapi");
  const isAnthropic = !isNvidia && (provider === "anthropic" || apiKeyTrimmed.startsWith("sk-ant"));
  const isGroq = !isNvidia && !isAnthropic && (provider === "groq" || apiKeyTrimmed.startsWith("gsk_"));
  const isGrok = !isNvidia && !isAnthropic && !isGroq && (provider === "xai" || apiKeyTrimmed.startsWith("xai-"));
  const isOpenAI =
    !isNvidia && !isAnthropic && !isGroq && !isGrok &&
    (provider === "openai" ||
      (apiKeyTrimmed.startsWith("sk-proj") ||
        (apiKeyTrimmed.startsWith("sk-") && !apiKeyTrimmed.startsWith("sk-or"))));
  const isOpenRouter = !isNvidia && !isAnthropic && !isGroq && !isGrok && !isOpenAI;

  // Model ID Normalization
  let normalizedModel = NVIDIA_MODEL_ALIASES[model] || model;
  if (isNvidia) {
    if (normalizedModel && !normalizedModel.includes("/")) {
        normalizedModel = `nvidia/${normalizedModel}`;
    }
    normalizedModel = normalizedModel || "nvidia/deepseek-v3";
  } else if (isGroq) {
    const groqMap = {
      "deepseek/deepseek-chat": "llama-3.3-70b-versatile",
      "moonshotai/moonshot-v1-32k": "llama-3.3-70b-versatile",
      "meta-llama/llama-3.3-70b-instruct": "llama-3.3-70b-versatile",
      "qwen/qwen-2.5-32b-instruct": "llama-3.3-70b-versatile",
      "qwen-2.5-32b": "llama-3.3-70b-versatile",
      "deepseek-r1-distill-llama-70b": "llama-3.3-70b-versatile",
      "meta-llama/llama-3.1-8b-instruct": "llama-3.1-8b-instant"
    };
    normalizedModel = groqMap[model] || model || "llama-3.3-70b-versatile";
  } else if (!isAnthropic && !isGrok && !isOpenAI && !isNvidia) {
    const orMap = {
      "deepseek/deepseek-chat": "deepseek/deepseek-chat",
      "moonshotai/moonshot-v1-32k": "moonshotai/moonshot-v1-32k",
      "meta-llama/llama-3.3-70b-instruct": "meta-llama/llama-3.3-70b-instruct",
      "qwen/qwen-2.5-32b-instruct": "qwen/qwen-2.5-32b-instruct",
      "meta-llama/llama-3.1-8b-instruct": "meta-llama/llama-3.1-8b-instruct"
    };
    normalizedModel = orMap[model] || model || "google/gemini-2.0-flash-exp:free";
  }

  try {
    let response;
    if (isNvidia) {
      const nvidiaModel = normalizedModel; // Don't prepend nvidia/
      response = await fetchImpl("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKeyTrimmed}`,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          model: nvidiaModel,
          max_tokens: 4096,
          messages: [{ role: "system", content: systemPrompt }, ...messagesForRequest]
        })
      });
    }
 else if (isAnthropic) {
      response = await fetchImpl("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKeyTrimmed,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: normalizedModel || "claude-3-5-sonnet-20241022",
          max_tokens: 2000,
          system: systemPrompt,
          messages: messagesForRequest
        })
      });
    } else if (isGrok) {
      response = await fetchImpl("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKeyTrimmed}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: normalizedModel || "grok-beta",
          max_tokens: 2048,
          messages: [{ role: "system", content: systemPrompt }, ...messagesForRequest]
        })
      });
    } else if (isGroq) {
      response = await fetchImpl("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKeyTrimmed}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: normalizedModel || "llama-3.3-70b-versatile",
          max_tokens: 2048,
          messages: [{ role: "system", content: systemPrompt }, ...messagesForRequest]
        })
      });
    } else if (isOpenAI) {
      response = await fetchImpl("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKeyTrimmed}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: normalizedModel || "gpt-4o",
          max_tokens: 2000,
          messages: [{ role: "system", content: systemPrompt }, ...messagesForRequest]
        })
      });
    } else {
      response = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKeyTrimmed}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://carvus-agent.vercel.app",
          "X-Title": "Carvus Agent"
        },
        body: JSON.stringify({
          model: normalizedModel || "google/gemini-2.0-flash-exp:free",
          max_tokens: 2000,
          messages: [{ role: "system", content: systemPrompt }, ...messagesForRequest]
        })
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      const providerName = isNvidia ? "NVIDIA" : isGrok ? "Grok" : isGroq ? "Groq" : isAnthropic ? "Anthropic" : isOpenAI ? "OpenAI" : "OpenRouter";
      let debugUrl = "";
      if (isNvidia) debugUrl = ` (Model: ${normalizedModel || "nvidia/deepseek-v3"}, Endpoint: https://integrate.api.nvidia.com/v1/chat/completions)`;
      return `[ERROR] AI Provider (${providerName}) returned status ${response.status}${debugUrl}. Details: ${errText.slice(0, 500)}`;
    }

    const data = await response.json();
    let reply = "";

    try {
        if (isAnthropic) {
            reply = data.content[0].text;
        } else {
            reply = data.choices[0].message.content;
        }
    } catch (parseErr) {
        return `[ERROR] Failed to parse AI response: ${parseErr.message}. Response data: ${JSON.stringify(data).slice(0, 500)}`;
    }

    const finalReply = sanitizeReply(reply);

    const factMatch = finalReply.match(/\[FACT:\s*(.*?)=(.*?)\]/i);
    if (factMatch) {
      const { updateFact } = await import("./memory.js");
      updateFact(factMatch[1].trim(), factMatch[2].trim());
    }

    if (useHistory) {
      appendHistory("assistant", finalReply.replace(/\[FACT:.*?\]/gi, "").trim());
    }
    return finalReply.replace(/\[FACT:.*?\]/gi, "").trim();
  } catch (err) {
    return `[ERROR] Network or System error: ${err.message}`;
  }
}

export async function callGroqTTS(text) {
    const credentials = getApiCredentials();
    let groqKey = credentials.provider === "groq" ? credentials.apiKey : process.env.GROQ_API_KEY;

    if (!groqKey) {
        const { loadConfig } = await import("./config.js");
        const config = loadConfig();
        if (config && config.GROQ_API_KEY) groqKey = config.GROQ_API_KEY;
    }

    if (!groqKey || !groqKey.trim().startsWith("gsk_")) return null;

    try {
      const fetchImpl = getFetchImpl();
      const response = await fetchImpl("https://api.groq.com/openai/v1/audio/speech", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey.trim()}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "canopylabs/orpheus-v1-english",
          input: text,
          voice: "orpheus",
          response_format: "mp3"
        })
      });

      if (!response.ok) return null;
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (err) {
      return null;
    }
  }
