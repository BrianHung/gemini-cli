# Gemini CLI AI SDK Provider

Route Gemini CLI to 30+ AI providers including OpenAI, Anthropic, Google, and xAI through a single interface.

## 🚀 Quick Start

### 1. Install
```bash
npm install @google/gemini-cli-ai-sdk-provider
```

### 2. Setup API Key
```bash
# For OpenAI
export AI_PROVIDER=openai
export OPENAI_API_KEY=your_openai_api_key

# For Anthropic  
export AI_PROVIDER=anthropic
export ANTHROPIC_API_KEY=your_anthropic_api_key

# For xAI
export AI_PROVIDER=xai
export XAI_API_KEY=your_xai_api_key
```

### 3. Use with Gemini CLI
```bash
# Basic usage
gemini --auth-type=ai-sdk "Hello, how are you?"

# With specific model
AI_MODEL=gpt-4o gemini --auth-type=ai-sdk "Explain quantum computing"

# With streaming
gemini --auth-type=ai-sdk --stream "Count from 1 to 10"
```

## ✨ Features & Benefits

- **🔄 Transparent Proxy**: Works with existing Gemini CLI workflows
- **🌐 Multi-Provider**: OpenAI, Anthropic, Google, xAI, and 30+ others
- **🚀 Streaming**: Real-time responses for better UX
- **🛠️ Tool Calling**: Function calling where supported
- **📱 Zero Changes**: Same CLI experience, different AI providers
- **🔌 Optional**: Install only if you need multi-provider support

## 📋 Configuration Options

All providers use environment variables for configuration:

| Provider | Env Variables | Default Model |
|----------|---------------|---------------|
| OpenAI | `OPENAI_API_KEY` | `gpt-4o-mini` |
| Anthropic | `ANTHROPIC_API_KEY` | `claude-3-5-haiku-20241022` |
| xAI | `XAI_API_KEY` | `grok-beta` |
| Google | `GOOGLE_GENERATIVE_AI_API_KEY` | `gemini-1.5-flash` |

Override models with `AI_MODEL` or inline: `AI_MODEL=gpt-4o gemini --auth-type=ai-sdk "prompt"`

## 📊 Supported Features

| Feature | OpenAI | Anthropic | Google | xAI |
|---------|--------|-----------|--------|-----|
| Text Generation | ✅ | ✅ | ✅ | ✅ |
| Streaming | ✅ | ✅ | ✅ | ✅ |
| Function Calling | ✅ | ✅ | ✅ | ⚠️ |
| Image Input | ✅ | ✅ | ✅ | ⚠️ |
| System Messages | ✅ | ✅ | ✅ | ✅ |

*⚠️ = Provider dependent, check latest provider documentation*

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "AI SDK provider package not installed" | `npm install @google/gemini-cli-ai-sdk-provider` |
| "Missing API key" | Set `OPENAI_API_KEY` (or provider-specific key) |
| "Unsupported provider" | Use `openai`, `anthropic`, `google`, or `xai` |

## 📄 License

Apache License 2.0 - see LICENSE file for details.

## 🔗 Related

- [Gemini CLI](https://github.com/google/gemini-cli) - Main CLI tool
- [Vercel AI SDK](https://sdk.vercel.ai/) - Underlying AI SDK
- [Architecture Documentation](./ARCHITECTURE.md) - Technical architecture and implementation details