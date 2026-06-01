/**
 * Configuration Management Module
 * Carvus Agent - MIT License
 * Copyright (c) 2024 Aadil Fazal
 */

import fs from "fs";
import path from "path";
import os from "os";

export const configPath = path.join(os.homedir(), ".carvus_config.json");
export const supportedApiEnvKeys = ["NVIDIA_API_KEY", "ANTHROPIC_API_KEY", "OPENROUTER_API_KEY", "GROQ_API_KEY", "XAI_API_KEY"];

// Optional: put your API key here directly for local development.
// SECURITY: Do NOT commit API keys to version control!
// Set via environment variables (NVIDIA_API_KEY, ANTHROPIC_API_KEY, etc.) instead.
// Example: export const LOCAL_API_KEY = "nvapi_xxx";
export const LOCAL_API_KEY = null;

export function saveConfig(config) {
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
}

export function loadConfig() {
  if (fs.existsSync(configPath)) {
    try {
      return JSON.parse(fs.readFileSync(configPath, "utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

export function setApiKey(key, userEmail = "guest") {
  const config = loadConfig() || {};
  if (!config.userApiKeys) config.userApiKeys = {};
  config.userApiKeys[userEmail] = key;
  saveConfig(config);
}

export function setApiProvider(provider, userEmail = "guest") {
  const config = loadConfig() || {};
  if (!config.userApiProviders) config.userApiProviders = {};
  config.userApiProviders[userEmail] = provider;
  saveConfig(config);
}

export function getApiKey(userEmail = "guest") {
  // 1. Environment variables (highest priority)
  for (const envKey of supportedApiEnvKeys) {
    if (process.env[envKey] && process.env[envKey].trim()) {
      return process.env[envKey].trim();
    }
  }

  // 2. Global config file (account-specific)
  try {
    const config = loadConfig();
    if (config) {
      if (config.userApiKeys && config.userApiKeys[userEmail]) {
        return config.userApiKeys[userEmail];
      }
      if (config.apiKey && config.apiKey.trim()) {
        return config.apiKey.trim();
      }
    }
  } catch (err) {}

  // 3. Fallback
  if (typeof LOCAL_API_KEY !== "undefined" && LOCAL_API_KEY && LOCAL_API_KEY.trim() && !LOCAL_API_KEY.includes("xxx")) {
    return LOCAL_API_KEY.trim();
  }

  return null;
}

export function getApiProvider(userEmail = "guest") {
    const config = loadConfig();
    if (config && config.userApiProviders && config.userApiProviders[userEmail]) {
        return config.userApiProviders[userEmail];
    }
    return config ? config.provider : "openrouter";
}

export function getSandboxMode() {
  const config = loadConfig();
  return config ? !!config.sandbox : false;
}

export function setSandboxMode(enabled) {
  const config = loadConfig() || {};
  config.sandbox = enabled;
  saveConfig(config);
}

export function isFolderTrusted() {
  const config = loadConfig();
  return config ? !!config.trustedFolders?.[process.cwd()] : false;
}

export function trustFolder() {
  const config = loadConfig() || {};
  if (!config.trustedFolders) config.trustedFolders = {};
  config.trustedFolders[process.cwd()] = true;
  saveConfig(config);
}

export function untrustFolder() {
  const config = loadConfig() || {};
  if (config.trustedFolders) {
    delete config.trustedFolders[process.cwd()];
  }
  saveConfig(config);
}

export function getApiCredentials(userEmail = "guest") {
  const apiKey = getApiKey(userEmail);
  const provider = getApiProvider(userEmail);

  return { apiKey, provider };
}
