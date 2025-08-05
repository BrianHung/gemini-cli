# AI SDK Provider Architecture

This document describes the technical architecture of the Gemini CLI AI SDK Provider plugin, which enables routing requests to multiple AI providers through a transparent proxy pattern.

## Overview

The AI SDK Provider acts as a **transparent proxy** that converts between Gemini CLI's native format and the Vercel AI SDK format, allowing seamless integration with 30+ AI providers while maintaining full backward compatibility.

## Request-Response Flow

```mermaid
sequenceDiagram
    participant User
    participant GeminiCLI as Gemini CLI
    participant Plugin as AI SDK Plugin
    participant Registry as Provider Registry
    participant Provider as AI Provider (OpenAI/Anthropic/etc)
    
    User->>GeminiCLI: gemini --auth-type=ai-sdk "Hello"
    GeminiCLI->>Plugin: GenerateContentParameters (Gemini format)
    
    Note over Plugin: convertRequestToVercelAIFormat()
    Plugin->>Plugin: Convert messages, tools, config
    
    Plugin->>Registry: Get provider model
    Registry->>Plugin: Language model instance
    
    Plugin->>Provider: Vercel AI SDK format
    Provider->>Plugin: Provider response
    
    Note over Plugin: convertToGeminiResponse()
    Plugin->>Plugin: Convert to Gemini format
    
    Plugin->>GeminiCLI: GenerateContentResponse (Gemini format)
    GeminiCLI->>User: Response output
```

## Core Components

### 1. Plugin Discovery & Loading

```mermaid
graph TD
    A[Gemini CLI] --> B[--auth-type=ai-sdk]
    B --> C[Dynamic Plugin Discovery]
    C --> D{Plugin Available?}
    D -->|Yes| E[Load @google/gemini-cli-ai-sdk-provider]
    D -->|No| F[Show Installation Error]
    E --> G[Initialize Provider Registry]
```

### 2. Provider Registry Architecture

```mermaid
graph TD
    A[Provider Registry] --> B[OpenAI Provider]
    A --> C[Anthropic Provider]
    A --> D[Google Provider]
    A --> E[xAI Provider]
    
    B --> F[gpt-4o, gpt-4o-mini]
    C --> G[claude-3-5-sonnet, claude-3-5-haiku]
    D --> H[gemini-1.5-flash, gemini-1.5-pro]
    E --> I[grok-beta, grok-2]
    
    style A fill:#2ca02c,stroke:#fff,stroke-width:2px,color:#fff
    style B fill:#ff7f0e,stroke:#fff,stroke-width:2px,color:#fff
    style C fill:#9467bd,stroke:#fff,stroke-width:2px,color:#fff
    style D fill:#1f77b4,stroke:#fff,stroke-width:2px,color:#fff
    style E fill:#d62728,stroke:#fff,stroke-width:2px,color:#fff
```

### 3. Format Conversion Pipeline

```mermaid
graph LR
    A[Gemini Request] --> B[Message Conversion]
    B --> C[Tool Conversion]
    C --> D[Config Mapping]
    D --> E[AI SDK Format]
    
    F[Provider Response] --> G[Response Parsing]
    G --> H[Tool Call Mapping]
    H --> I[Usage Metadata]
    I --> J[Gemini Response]
    
    style A fill:#1f77b4,stroke:#fff,stroke-width:2px,color:#fff
    style E fill:#ff7f0e,stroke:#fff,stroke-width:2px,color:#fff
    style F fill:#ff7f0e,stroke:#fff,stroke-width:2px,color:#fff
    style J fill:#1f77b4,stroke:#fff,stroke-width:2px,color:#fff
```

## Data Flow Transformations

### Request Transformation

```typescript
// Input: Gemini CLI Format
interface GenerateContentParameters {
  contents: Array<{
    role: 'user' | 'model';
    parts: Array<{
      text?: string;
      functionCall?: { name: string; args: any };
      functionResponse?: { name: string; response: any };
    }>;
  }>;
  config?: {
    systemInstruction?: Content;
    tools?: Tool[];
    temperature?: number;
  };
}

// ↓ convertRequestToVercelAIFormat() ↓

// Output: Vercel AI SDK Format
interface VercelAIRequest {
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string | Array<{
      type: 'text' | 'image' | 'tool-call' | 'tool-result';
      text?: string;
      image?: string;
      toolCallId?: string;
      toolName?: string;
      args?: any;
    }>;
  }>;
  tools?: Record<string, {
    description: string;
    parameters: JSONSchema;
  }>;
  temperature?: number;
  maxTokens?: number;
}
```

### Response Transformation

```typescript
// Input: AI Provider Response
interface ProviderResponse {
  text: string;
  toolCalls?: Array<{
    toolName: string;
    args: any;
  }>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

// ↓ convertToGeminiResponse() ↓

// Output: Gemini CLI Format
interface GenerateContentResponse {
  candidates: Array<{
    content: {
      role: 'model';
      parts: Array<
        | { text: string }
        | { functionCall: { name: string; args: any } }
      >;
    };
    finishReason: 'STOP' | 'LENGTH' | 'SAFETY' | 'OTHER';
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}
```

## Tool Calling Architecture

The plugin implements the **client-side execution model** where:

1. **Model generates tool calls** with parameters
2. **Client executes tools** locally in Gemini CLI environment
3. **No server-side execution** on AI provider side

```mermaid
sequenceDiagram
    participant CLI as Gemini CLI
    participant Plugin as AI SDK Plugin
    participant Model as AI Model
    
    CLI->>Plugin: Tool schemas (function declarations)
    Note over Plugin: Strip execute functions
    Plugin->>Model: Tool schemas only
    Model->>Plugin: Tool call with parameters
    Plugin->>CLI: Tool call in Gemini format
    CLI->>CLI: Execute tool locally
    CLI->>Plugin: Tool result
    Plugin->>Model: Continue conversation
```

### Tool Conversion Example

```typescript
// Input: Gemini Tool Declaration
const geminiTool = {
  functionDeclarations: [{
    name: 'search_files',
    description: 'Search for files in project',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        path: { type: 'string' }
      },
      required: ['query']
    }
  }]
};

// Output: AI SDK Tool Format (no execute function)
const aiSdkTool = {
  search_files: {
    description: 'Search for files in project',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        path: { type: 'string' }
      },
      required: ['query']
    }
    // No execute function - client handles execution
  }
};
```

## Streaming Architecture

Streaming responses are handled through async generators:

```mermaid
graph LR
    A[Provider Stream] --> B[Text Chunks]
    B --> C[Tool Call Deltas]
    C --> D[Usage Metadata]
    D --> E[Gemini Stream]
    
    F[convertToGeminiResponse] --> G[Chunk by Chunk]
    G --> H[AsyncGenerator]
    H --> I[Gemini CLI Display]
```

## Error Handling Strategy

```mermaid
graph TD
    A[Request Error] --> B{Error Type}
    B -->|API Key Missing| C[Show Provider Setup Guide]
    B -->|Network Error| D[Retry with Backoff]
    B -->|Rate Limit| E[Wait and Retry]
    B -->|Invalid Model| F[Suggest Valid Models]
    B -->|Plugin Missing| G[Show Installation Instructions]
    
    style C fill:#ff6b6b,stroke:#fff,stroke-width:2px,color:#fff
    style G fill:#ff6b6b,stroke:#fff,stroke-width:2px,color:#fff
```

## Performance Optimizations

1. **Lazy Loading**: Providers loaded only when needed
2. **Registry Caching**: Provider instances reused across requests  
3. **Streaming**: Real-time chunk processing for better UX
4. **Connection Pooling**: HTTP connections reused via AI SDK

## Configuration Flow

```mermaid
graph TD
    A[Environment Variables] --> B[Provider Selection]
    B --> C[Model Selection]
    C --> D[API Key Validation]
    D --> E[Registry Creation]
    E --> F[Model Instance]
    
    G[AI_PROVIDER=openai] --> B
    H[AI_MODEL=gpt-4o] --> C
    I[OPENAI_API_KEY=sk-...] --> D
```

## Extension Points

The architecture supports easy extension:

1. **New Providers**: Add to registry configuration
2. **Custom Models**: Provider-specific model aliases
3. **Middleware**: Request/response transformation layers
4. **Custom Tools**: Additional tool conversion logic

## Security Considerations

- **API Keys**: Environment variable storage only
- **Plugin Isolation**: Separate package prevents core pollution
- **Validation**: Input sanitization at conversion boundaries
- **Error Sanitization**: No API keys leaked in error messages

## Testing Strategy

```mermaid
graph TD
    A[Unit Tests] --> B[Conversion Functions]
    A --> C[Provider Registry]
    A --> D[Error Handling]
    
    E[Integration Tests] --> F[Real API Calls]
    E --> G[Streaming Tests]
    E --> H[Tool Calling]
    
    I[End-to-End Tests] --> J[Full CLI Workflow]
    I --> K[Multiple Providers]
```

This architecture ensures that the AI SDK Provider plugin is robust, extensible, and maintains perfect compatibility with existing Gemini CLI workflows while providing access to the entire ecosystem of AI providers.