# 🚀 Carvus Agent - AI Setup Guide

## Quick Start: Enable AI

Your Carvus Agent is ready to go! Follow these steps to activate the AI:

### Step 1: Get an API Key

Choose any of these AI providers:

#### 🔵 **NVIDIA NIM** (Recommended - Fast & Free Tier)
1. Visit: https://docs.nvidia.com/nim/
2. Sign up and get your `NVIDIA_API_KEY` (starts with `nvapi-`)
3. Free tier includes thousands of requests

#### 🔴 **Anthropic Claude**
1. Visit: https://console.anthropic.com/
2. Create API key: `ANTHROPIC_API_KEY` (starts with `sk-ant-`)

#### 🟦 **Groq** (Fastest Free Tier)
1. Visit: https://console.groq.com/
2. Get your `GROQ_API_KEY` (starts with `gsk_`)

#### 🟡 **OpenRouter** (Multiple Models)
1. Visit: https://openrouter.ai/
2. Get your `OPENROUTER_API_KEY` (starts with `sk-or-`)

#### ⚫ **OpenAI**
1. Visit: https://platform.openai.com/
2. Create API key: `OPENAI_API_KEY` (starts with `sk-proj-`)

### Step 2: Configure Your API Key

**Option A: Environment Variable (Recommended)**
```bash
# Linux/macOS
export NVIDIA_API_KEY="nvapi-your-key-here"

# Windows PowerShell
$env:NVIDIA_API_KEY = "nvapi-your-key-here"

# Windows Command Prompt
set NVIDIA_API_KEY=nvapi-your-key-here
```

**Option B: Create .env File**
```bash
# Copy the example file
cp .env.example .env

# Edit .env with your favorite editor
# Uncomment and fill in your API key
```

**Option C: Global Config File**
```bash
carvus
# Inside Carvus, type: /set-key <your-api-key>
```

### Step 3: Run Carvus Agent

```bash
npm start
# or
npx carvus
# or
carvus (if globally installed)
```

## 🎯 Commands to Try

Once running, try these commands:

```
/ fix              - Auto-detect and fix bugs
/ refactor         - Improve code structure
/ explain          - Understand your project
/ analyze          - Deep security & performance analysis
/ build [idea]     - Generate a full project from scratch
/ agent-mode       - Multi-agent coding swarm
/ image [text]     - Generate AI images
/ chess            - Play chess against AI
/ models           - View all available AI models
```

## 🔐 Security Notes

- ✅ API keys are **never stored** in version control
- ✅ The `.env` file is in `.gitignore`
- ✅ Use environment variables for production
- ❌ Never commit your `.carvus_config.json` file
- ❌ Never hardcode API keys in source code

## 🆘 Troubleshooting

**"No API key found" error**
- Make sure your API key is set in one of these places:
  1. Environment variable (e.g., `NVIDIA_API_KEY`)
  2. `.env` file in the project root
  3. Via `/set-key` command in Carvus
  4. `~/.carvus_config.json` file

**"API Provider returned error 401"**
- Your API key is invalid or expired
- Try creating a new key from your provider's dashboard

**"Network error"**
- Check your internet connection
- Verify the API provider's status page

## 📚 More Info

- 📖 **GitHub**: https://github.com/Aadil-Fazal/carvus-agent
- 🤖 **NVIDIA NIM**: https://www.nvidia.com/en-us/ai-data-center/gpu-cloud/
- 📝 **License**: MIT (See LICENSE file)

---

**Built by Aadil Fazal** | **For the Vibe Coding Community**
