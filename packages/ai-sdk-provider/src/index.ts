/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * AI SDK Provider Plugin for Gemini CLI
 * 
 * This plugin enables Gemini CLI to work with multiple AI providers
 * through the Vercel AI SDK, including:
 * - OpenAI (GPT-4, GPT-3.5-turbo, etc.)
 * - Anthropic (Claude)
 * - Google (Gemini via AI SDK)
 * - xAI (Grok)
 * - And 30+ other providers
 * 
 * Installation:
 *   npm install @google/gemini-cli-ai-sdk-provider
 * 
 * Usage:
 *   export AI_PROVIDER="openai"
 *   export AI_MODEL="gpt-4o"
 *   export OPENAI_API_KEY="sk-..."
 *   gemini --auth-type=ai-sdk "Hello world"
 */

// Import types from peer dependency - ContentGenerator interface and config
import type { 
  ContentGenerator, 
  ContentGeneratorConfig 
} from '@google/gemini-cli-core';
import { VercelAIContentGenerator } from './vercelAIProvider.js';

/**
 * Plugin entry point - creates a content generator using Vercel AI SDK
 * This function is called by the core package when authType === 'ai-sdk'
 */
export async function createContentGenerator(
  config: ContentGeneratorConfig
): Promise<ContentGenerator> {
  const { createContentGenerator } = await import('./vercelAIProvider.js');
  return createContentGenerator(config);
}

// Re-export utility functions for advanced users
export {
  convertRequestToVercelAIFormat,
  convertToGeminiResponse,
  convertToolsToVercelAI,
  type VercelAIRequest,
  type VercelAIUsage,
} from './vercelAIConversions.js';

// Re-export the provider class for direct usage
export { VercelAIContentGenerator } from './vercelAIProvider.js';

// Package info
export const PLUGIN_NAME = '@google/gemini-cli-ai-sdk-provider';
export const PLUGIN_VERSION = '0.1.0';
export const SUPPORTED_PROVIDERS = [
  'openai',
  'anthropic', 
  'google',
  'xai',
  'mistral',
  'cohere',
  'bedrock',
  'azure',
  // ... and many more via Vercel AI SDK
];