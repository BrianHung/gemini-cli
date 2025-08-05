/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CountTokensResponse,
  GenerateContentResponse,
  GenerateContentParameters,
  CountTokensParameters,
  EmbedContentResponse,
  EmbedContentParameters,
} from '@google/genai';
import type { ContentGenerator, ContentGeneratorConfig } from '@google/gemini-cli-core';
import {
  convertRequestToVercelAIFormat,
  convertToGeminiResponse,
} from './vercelAIConversions.js';
import { createProviderRegistry, type LanguageModel } from 'ai';

/**
 * Create a provider registry with all supported AI providers
 */
async function createAIProviderRegistry(config: ContentGeneratorConfig) {
  const registryConfig: Record<string, any> = {};

  // Configure providers based on config
  const provider = config.provider || 'openai';
  
  if (provider === 'openai' || provider === 'all') {
    const { createOpenAI } = await import('@ai-sdk/openai');
    registryConfig.openai = createOpenAI({
      ...(config.apiKey && { apiKey: config.apiKey }),
      ...(config.baseURL && { baseURL: config.baseURL }),
    });
  }

  if (provider === 'anthropic' || provider === 'all') {
    const { createAnthropic } = await import('@ai-sdk/anthropic');
    registryConfig.anthropic = createAnthropic({
      ...(config.apiKey && { apiKey: config.apiKey }),
      ...(config.baseURL && { baseURL: config.baseURL }),
    });
  }

  if (provider === 'google' || provider === 'all') {
    const { createGoogleGenerativeAI } = await import('@ai-sdk/google');
    registryConfig.google = createGoogleGenerativeAI({
      ...(config.apiKey && { apiKey: config.apiKey }),
      ...(config.baseURL && { baseURL: config.baseURL }),
    });
  }

  if (provider === 'xai' || provider === 'all') {
    const { createXai } = await import('@ai-sdk/xai');
    registryConfig.xai = createXai({
      ...(config.apiKey && { apiKey: config.apiKey }),
      ...(config.baseURL && { baseURL: config.baseURL }),
    });
  }

  return createProviderRegistry(registryConfig);
}

/**
 * Vercel AI SDK Content Generator
 * 
 * This class wraps the Vercel AI SDK to provide a unified interface
 * for multiple LLM providers (OpenAI, Anthropic, Google, xAI, etc.)
 * while maintaining compatibility with the existing Gemini CLI interface.
 */
export class VercelAIContentGenerator implements ContentGenerator {
  private model: LanguageModel | null = null;
  private config: ContentGeneratorConfig;
  
  constructor(config: ContentGeneratorConfig) {
    this.config = config;
  }

  async init() {
    if (!this.model) {
      const registry = await createAIProviderRegistry(this.config);
      const provider = this.config.provider || 'openai';
      const modelId = this.config.model || this.getDefaultModel(provider);
      
      // Use provider:model format for registry
      this.model = registry.languageModel(`${provider}:${modelId}`);
    }
  }

  private getDefaultModel(provider: string): string {
    switch (provider) {
      case 'openai':
        return 'gpt-4o-mini';
      case 'anthropic':
        return 'claude-3-5-haiku-20241022';
      case 'google':
        return 'gemini-1.5-flash';
      case 'xai':
        return 'grok-beta';
      default:
        return 'gpt-4o-mini';
    }
  }

  async generateContent(
    request: GenerateContentParameters,
  ): Promise<GenerateContentResponse> {
    try {
      // Ensure model is initialized
      await this.init();
      if (!this.model) {
        throw new Error('Model not initialized');
      }
      
      // Convert to Vercel AI SDK format
      const aiRequest = convertRequestToVercelAIFormat(request);
      
      // Import and use the actual Vercel AI SDK
      const { generateText } = await import('ai');
      const result = await generateText({
        model: this.model,
        ...aiRequest
      });
      
      // Convert back to Gemini format  
      return convertToGeminiResponse(
        result.text, 
        result.toolCalls || [], 
        result.usage ? {
          promptTokens: result.usage.promptTokens || 0,
          completionTokens: result.usage.completionTokens || 0,
          totalTokens: result.usage.totalTokens || 0
        } : undefined
      );
    } catch (error) {
      throw new Error(`Vercel AI SDK generateContent failed: ${error}`);
    }
  }

  async generateContentStream(
    request: GenerateContentParameters,
  ): Promise<AsyncGenerator<GenerateContentResponse>> {
    const self = this;
    
    async function* streamGenerator(): AsyncGenerator<GenerateContentResponse> {
      try {
        // Ensure model is initialized
        await self.init();
        if (!self.model) {
          throw new Error('Model not initialized');
        }
        
        // Convert to Vercel AI SDK format
        const aiRequest = convertRequestToVercelAIFormat(request);
        
        // Import and use the actual Vercel AI SDK streaming
        const { streamText } = await import('ai');
        const result = await streamText({
          model: self.model,
          ...aiRequest
        });
        
        // Stream text chunks
        for await (const delta of result.textStream) {
          yield convertToGeminiResponse(delta, [], undefined);
        }
        
        // Final response with usage metadata if available
        const _finalResult = await result.text;
        const usage = await result.usage;
        if (usage) {
          yield convertToGeminiResponse(
            '', 
            [], 
            {
              promptTokens: usage.promptTokens || 0,
              completionTokens: usage.completionTokens || 0,
              totalTokens: usage.totalTokens || 0
            }
          );
        }
      } catch (error) {
        throw new Error(`Vercel AI SDK stream failed: ${error}`);
      }
    }

    return streamGenerator();
  }

  async countTokens(_request: CountTokensParameters): Promise<CountTokensResponse> {
    // For now, return a placeholder
    // Most AI SDK providers don't have direct token counting
    return {
      totalTokens: 0,
    };
  }

  async embedContent(_request: EmbedContentParameters): Promise<EmbedContentResponse> {
    // Will implement with embedding models from Vercel AI SDK
    throw new Error('embedContent not yet implemented for Vercel AI SDK');
  }


}

export async function createContentGenerator(
  config: ContentGeneratorConfig,
): Promise<ContentGenerator> {
  const generator = new VercelAIContentGenerator(config);
  await generator.init();
  return generator;
}