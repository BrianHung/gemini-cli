/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  GenerateContentParameters,
  GenerateContentResponse,
  Content,
  ContentUnion,
  Tool,
  FinishReason,
} from '@google/genai';

/**
 * Conversion utilities for transforming between Gemini API format
 * and Vercel AI SDK format. These functions handle the complex mapping
 * between different message structures, tool calls, and response formats.
 */

export interface VercelAIRequest {
  messages: any[];
  tools?: any;
  temperature?: number;
  maxTokens?: number;
}

export interface VercelAIUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

/**
 * Convert Gemini GenerateContentParameters to Vercel AI SDK format
 * Handles: system instructions, multi-modal content, tool calls, role mapping
 */
export function convertRequestToVercelAIFormat(
  request: GenerateContentParameters
): VercelAIRequest {
  const messages: any[] = [];
  
  // Add system instruction if present in config
  if (request.config?.systemInstruction) {
    const systemContent = extractTextFromContent(request.config.systemInstruction);
    if (systemContent) {
      messages.push({
        role: 'system',
        content: systemContent
      });
    }
  }
  
  // Convert contents to messages
  if (request.contents && Array.isArray(request.contents)) {
    for (const contentItem of request.contents) {
      // Handle Content objects (not strings or Parts)
      if (typeof contentItem === 'object' && contentItem !== null && 'role' in contentItem) {
        const content = contentItem as Content;
        const message: any = {
          role: content.role === 'model' ? 'assistant' : content.role,
          content: []
        };
        
        if (content.parts) {
          for (const partItem of content.parts) {
            // Handle Part objects (not strings)
            if (typeof partItem === 'object' && partItem !== null) {
              const part = partItem as any;
              if ('text' in part && part.text) {
                message.content.push({
                  type: 'text',
                  text: part.text
                });
              } else if ('image' in part && part.image) {
                // Handle image parts
                if ('inlineData' in part.image) {
                  message.content.push({
                    type: 'image',
                    data: part.image.inlineData.data,
                    mimeType: part.image.inlineData.mimeType
                  });
                }
              } else if ('functionCall' in part) {
                // Handle function calls - these become tool calls in Vercel AI SDK
                message.content.push({
                  type: 'tool-call',
                  toolCallId: part.functionCall.name + '_' + Date.now(),
                  toolName: part.functionCall.name,
                  args: part.functionCall.args || {}
                });
              } else if ('functionResponse' in part) {
                // Handle function responses
                message.content.push({
                  type: 'tool-result',
                  toolCallId: part.functionResponse.name + '_response',
                  result: part.functionResponse.response
                });
              }
            } else if (typeof partItem === 'string') {
              // Handle string parts
              message.content.push({
                type: 'text',
                text: partItem
              });
            }
          }
        }
        
        // Flatten simple text-only messages
        if (message.content.length === 1 && message.content[0].type === 'text') {
          message.content = message.content[0].text;
        }
        
        messages.push(message);
      }
    }
  }
  
  return {
    messages,
    tools: convertToolsToVercelAI(request.config?.tools as Tool[] | undefined),
    // Map other Gemini config to Vercel AI SDK format
    temperature: request.config?.temperature,
    maxTokens: request.config?.maxOutputTokens,
  };
}

/**
 * Helper function to extract text from ContentUnion (can be string or Content)
 */
function extractTextFromContent(content: ContentUnion): string {
  if (typeof content === 'string') {
    return content;
  }
  if (typeof content === 'object' && content !== null) {
    if ('text' in content) {
      return content.text || '';
    }
    if ('parts' in content && content.parts) {
      return content.parts
        .map(part => (typeof part === 'string' ? part : ('text' in part ? part.text : '')))
        .filter(Boolean)
        .join(' ');
    }
  }
  return '';
}

/**
 * Convert Gemini function declarations to Vercel AI SDK tools format
 */
export function convertToolsToVercelAI(tools?: Tool[]): any {
  // Convert Gemini function declarations to Vercel AI SDK tools format
  if (!tools || tools.length === 0) return {};
  
  const convertedTools: any = {};
  
  for (const tool of tools) {
    if (tool.functionDeclarations) {
      for (const func of tool.functionDeclarations) {
        const funcName = func.name;
        if (funcName) {
                  convertedTools[funcName] = {
          description: func.description,
          parameters: func.parameters,
          // No execute function needed - Gemini CLI handles tool execution on client side
        };
        }
      }
    }
  }
  
  return convertedTools;
}

/**
 * Convert Vercel AI SDK response back to Gemini format
 * Handles: text responses, tool calls, usage metadata
 */
export function convertToGeminiResponse(
  text: string, 
  toolCalls?: any[], 
  usage?: VercelAIUsage
): GenerateContentResponse {
  const parts: any[] = [];
  
  // Add text if present
  if (text) {
    parts.push({ text });
  }
  
  // Add tool calls if present
  if (toolCalls && toolCalls.length > 0) {
    for (const toolCall of toolCalls) {
      parts.push({
        functionCall: {
          name: toolCall.toolName,
          args: toolCall.args
        }
      });
    }
  }
  
  return {
    candidates: [{
      content: {
        role: 'model',
        parts,
      },
      finishReason: 'STOP' as FinishReason,
    }],
    usageMetadata: usage ? {
      promptTokenCount: usage.promptTokens || 0,
      candidatesTokenCount: usage.completionTokens || 0,
      totalTokenCount: usage.totalTokens || 0,
    } : undefined,
    // Add required properties to match GenerateContentResponse interface
    text: parts.find(p => 'text' in p)?.text || '',
    functionCalls: parts.filter(p => 'functionCall' in p).map(p => (p as any).functionCall),
  } as GenerateContentResponse;
}