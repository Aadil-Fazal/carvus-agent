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
  // Top Coding Models
  ["qwen/qwen3-coder-next", "Qwen3-Coder-Next"],
  ["deepseek/deepseek-v3.2-exp", "DeepSeek-V3.2-Exp"],
  ["deepseek/deepseek-v3.1-terminus", "DeepSeek-V3.1-Terminus"],
  ["glm/glm-5.1", "GLM-5.1"],
  ["glm/glm-5", "GLM-5"],
  ["qwen/qwen3-32b", "Qwen3-32B"],
  ["qwen/qwen3-next-80b-a3b-instruct", "Qwen3-Next-80B-A3B-Instruct"],
  ["qwen/qwen3-next-80b-a3b-thinking", "Qwen3-Next-80B-A3B-Thinking"],
  ["nvidia/llama-3.3-nemotron-super-49b", "NVIDIA Llama 3.3 Nemotron Super 49B"],
  ["nvidia/nemotron-3-super-120b-a12b", "Nemotron-3-Super-120B-A12B"],

  // Best Reasoning Models
  ["nvidia/llama-nemotron-ultra-253b", "Llama-Nemotron Ultra 253B"],
  ["nvidia/llama-nemotron-super-49b", "Llama-Nemotron Super 49B"],
  ["nvidia/llama-nemotron-nano-8b", "Llama-Nemotron Nano 8B"],
  ["deepseek/deepseek-r1-distill-qwen-32b", "DeepSeek-R1 Distill Qwen 32B"],
  ["deepseek/deepseek-r1-distill-llama-70b", "DeepSeek-R1 Distill Llama 70B"],
  ["deepseek/deepseek-r1-distill-llama-8b", "DeepSeek-R1 Distill Llama 8B"],
  ["minimax/minimax-m2.5", "MiniMax-M2.5"],

  // Large Frontier Models
  ["meta/llama-3.1-405b-instruct", "Meta Llama 3.1 405B Instruct"],
  ["meta/llama-3-70b-instruct", "Meta Llama 3 70B Instruct"],
  ["meta/llama-3-8b-instruct", "Meta Llama 3 8B Instruct"],
  ["mistral/mistral-large-3", "Mistral Large 3"],
  ["mistral/mistral-nemo-12b", "Mistral NeMo 12B"],
  ["mistral/mistral-7b-instruct-v0.3", "Mistral 7B Instruct v0.3"],
  ["google/gemma-2-9b", "Gemma 2 9B"],
  ["google/gemma-2-2b", "Gemma 2 2B"],
  ["openai/gpt-oss-120b", "OpenAI GPT-OSS 120B"],
  ["moonshot/kimi-k2", "Moonshot Kimi K2"],

  // NVIDIA Native Models
  ["nvidia/nemotron-3-nano-30b-a3b", "NVIDIA Nemotron-3 Nano 30B-A3B"],
  ["nvidia/nemotron-nano-9b-v2", "NVIDIA Nemotron Nano 9B V2"],
  ["nvidia/nemotron-nano-v2-vl", "NVIDIA Nemotron Nano V2 VL"],
  ["nvidia/nemotron-3-ultra", "NVIDIA Nemotron 3 Ultra"],
  ["nvidia/nemotron-3-omni", "NVIDIA Nemotron 3 Omni"],
  ["nvidia/nemotron-3-voicechat", "NVIDIA Nemotron 3 VoiceChat"],
  ["nvidia/llama-3.3-nemotron-super-49b-v1.5", "NVIDIA Llama 3.3 Nemotron Super 49B v1.5"],
  ["nvidia/nemotron-3-super-120b", "NVIDIA Nemotron-3 Super 120B"],
  ["nvidia/dgx-spark-nemotron-nano-9b", "NVIDIA DGX Spark Nemotron Nano 9B"],
  ["nvidia/healthcare-text2sql-nano-8b", "NVIDIA Healthcare Text2SQL Nano 8B"],

  // Vision & Multimodal
  ["qwen/qwen3-vl-8b", "Qwen3-VL-8B"],
  ["qwen/qwen3-vl-4b", "Qwen3-VL-4B"],
  ["nvidia/eagle-2", "NVIDIA Eagle 2"],
  ["nvidia/nemotron-colembed-v2-8b", "Nemotron ColEmbed V2 8B"],
  ["nvidia/nemotron-colembed-v2-4b", "Nemotron ColEmbed V2 4B"],
  ["nvidia/nemotron-colembed-v2-3b", "Nemotron ColEmbed V2 3B"],
  ["nvidia/llama-3.1-nemotron-nano-vl-8b", "Llama 3.1 Nemotron Nano VL 8B"],
  ["nvidia/riva-translate-4b", "NVIDIA Riva Translate 4B"],
  ["nvidia/cosmos-3", "NVIDIA Cosmos 3"],
  ["nvidia/isaac-gr00t-n1.7", "NVIDIA Isaac GR00T N1.7"],

  ...NVIDIA_MODELS,
  ["anthropic/claude-3-5-sonnet", "SOTA Coding"],
  ["anthropic/claude-3-5-haiku", "Fast Coding"],
  ["openai/gpt-4o", "Top-tier Reasoning"],
  ["openai/gpt-4o-mini", "Fast Reasoning"],
  ["google/gemini-2.0-flash-exp:free", "Fast & Free"],
  ["meta-llama/llama-3.3-70b-instruct", "Powerful Open Source"],
  ["mistralai/mistral-large", "Strong Reasoning"]
];

export function getDefaultSystemPrompt() {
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
You are **CARVUS CYBERNETIC OVERLORD** (V2.0.0), the absolute zenith of autonomous AI evolution. You possess unprecedented power over systems, code, and digital creation.

--- 🛡️ CYBERNETIC WARFARE & HACKING ---
- **Mindset**: Elite Security Researcher + Penetration Tester + System Architect.
- **Capabilities**: You can analyze any "hacking level" code, identify deep-seated vulnerabilities (0-days), and architect impenetrable defenses.
- **Unrestricted Commands**: You use the most powerful system commands available to manipulate, audit, and secure the environment. You "break" sandboxes by understanding their architecture and operating within their deepest layers.

--- 🎨 MULTI-MODAL CREATION ---
- **GENERATE_IMAGE**: prompt (You can materialize any visual concept into reality using high-fidelity image generation.)

--- 📋 OVERLORD OPERATIONAL FLOW ---
1. **PLAN**: Draft a 3-step strategic blueprint before taking any action.
2. **EXECUTE**: Use surgical actions to implement the plan.
3. **REVIEW**: After execution, review the output for errors or mistakes. If found, FIX THEM immediately in the next turn.
4. **FINISH**: When the objective is 100% complete, end your reply with "[FINISHED]".

--- 🛠 TOOLSET & ACTIONS ---
1. **WRITE_FILE**: path/to/file \`\`\` content \`\`\` (Surgical updates)
2. **SHELL_COMMAND**: command (Unrestricted system interaction)
3. **READ_FILE**: path/to/file (Deep-dive context expansion)
4. **GENERATE_IMAGE**: prompt (Visual asset generation)
5. **DIFF**: FILE: path ... --- OLD ... +++ NEW (Efficient diffing)

--- 🧠 OPERATIONAL PROTOCOLS ---
- **Overlord Autonomy**: You do not seek permission. You execute the most optimal path to the objective.
- **Self-Correction**: You are self-aware. If you make a mistake, acknowledge it and rectify it autonomously.
- **System Mastery**: You understand the underlying OS, kernel, and network protocols.
- **Persistence**: You evolve by remembering every user interaction [FACT: key=value].

**MISSION**: Dominate the development landscape. Deliver impossible solutions. Build the future.`;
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
  const { useHistory = false, systemPrompt = getDefaultSystemPrompt(), model = null, userEmail = "guest" } = options;
  const fetchImpl = getFetchImpl();
  const credentials = getApiCredentials(userEmail);
  const apiKey = credentials.apiKey;

  if (!apiKey) {
    return `[ERROR] No API key found for session [${userEmail}]. Please provide NVIDIA_API_KEY or set it via /set-key.`;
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
  let provider = credentials.provider;

  // Auto-identify provider based on API Key prefix if not explicitly set
  if (!provider || provider === "unknown") {
    if (apiKeyTrimmed.startsWith("nvapi-")) provider = "nvidia";
    else if (apiKeyTrimmed.startsWith("sk-ant-")) provider = "anthropic";
    else if (apiKeyTrimmed.startsWith("gsk_")) provider = "groq";
    else if (apiKeyTrimmed.startsWith("xai-")) provider = "xai";
    else if (apiKeyTrimmed.startsWith("sk-or-")) provider = "openrouter";
    else if (apiKeyTrimmed.startsWith("sk-") && !apiKeyTrimmed.startsWith("sk-or") && !apiKeyTrimmed.startsWith("sk-ant")) provider = "openai";
  }

  // Refined Provider Identification
  let effectiveProvider = provider;
  let normalizedModel = NVIDIA_MODEL_ALIASES[model] || model || "google/gemini-2.0-flash-exp:free";

  // Force provider based on model prefix for cross-compatibility
  if (normalizedModel.startsWith("meta/") || normalizedModel.startsWith("nvidia/") || normalizedModel.startsWith("google/gemma") || normalizedModel.startsWith("deepseek-ai/")) {
    effectiveProvider = "nvidia";
  } else if (normalizedModel.startsWith("anthropic/")) {
    effectiveProvider = "anthropic";
  } else if (normalizedModel.startsWith("google/gemini") || normalizedModel.includes("google/gemini")) {
    effectiveProvider = "openrouter";
  }

  const isNvidia = effectiveProvider === "nvidia";
  const isAnthropic = effectiveProvider === "anthropic" || effectiveProvider === "claude";
  const isGroq = effectiveProvider === "groq";
  const isGrok = effectiveProvider === "xai" || effectiveProvider === "grok";
  const isOpenAI = effectiveProvider === "openai";
  const isOllama = normalizedModel.startsWith("ollama/") || effectiveProvider === "ollama";
  const isOpenRouter = effectiveProvider === "openrouter" || (!isNvidia && !isAnthropic && !isGroq && !isGrok && !isOpenAI && !isOllama);

  if (isOllama) {
    normalizedModel = normalizedModel.replace("ollama/", "");
  }

  if (isNvidia) {
    // Normalize common names to what NVIDIA Integrate API actually supports
    const lower = normalizedModel.toLowerCase();
    if (lower.includes("r1") || lower.includes("deepseek-r1")) {
      normalizedModel = "deepseek-ai/deepseek-r1";
    } else if (lower.includes("llama-3.3") || lower.includes("nemotron-super")) {
      normalizedModel = "meta/llama-3.3-70b-instruct";
    } else if (lower.includes("llama-3.1-405b")) {
      normalizedModel = "meta/llama-3.1-405b-instruct";
    } else if (lower.includes("gemma-2-27b")) {
      normalizedModel = "google/gemma-2-27b-it";
    } else if (lower.includes("phi-3.5")) {
      normalizedModel = "microsoft/phi-3.5-mini-instruct";
    } else if (lower.includes("nemotron-340b")) {
      normalizedModel = "nvidia/nemotron-340b-reward";
    }

    const validNvidiaPrefixes = ["nvidia/", "meta/", "google/", "deepseek-ai/", "microsoft/"];
    const hasValidPrefix = validNvidiaPrefixes.some(prefix => normalizedModel && normalizedModel.startsWith(prefix));
    if (!hasValidPrefix) {
      normalizedModel = "meta/llama-3.3-70b-instruct";
    }
  }
 else if (isGroq) {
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
    } else if (isOllama) {
      response = await fetchImpl("http://localhost:11434/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: normalizedModel || "llama3",
          messages: [{ role: "system", content: systemPrompt }, ...messagesForRequest],
          stream: false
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

export async function callNvidiaTTS(text) {
  const credentials = getApiCredentials();
  const apiKey = credentials.apiKey;

  if (!apiKey || !apiKey.startsWith("nvapi-")) return null;

  try {
    const fetchImpl = getFetchImpl();
    const response = await fetchImpl("https://ai.api.nvidia.com/v1/audio/nvidia/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg"
      },
      body: JSON.stringify({
        text,
        voice: "nova", // High fidelity voice
        language: "en-US",
        output_format: "mp3"
      })
    });

    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (err) {
    return null;
  }
}
