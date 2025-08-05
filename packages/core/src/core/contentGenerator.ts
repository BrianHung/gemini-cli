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
  GoogleGenAI,
} from '@google/genai';
import { createCodeAssistContentGenerator } from '../code_assist/codeAssist.js';
import { DEFAULT_GEMINI_MODEL } from '../config/models.js';
import { Config } from '../config/config.js';
import { getEffectiveModel } from './modelCheck.js';
import { UserTierId } from '../code_assist/types.js';

/**
 * Interface abstracting the core functionalities for generating content and counting tokens.
 */
export interface ContentGenerator {
  generateContent(
    request: GenerateContentParameters,
  ): Promise<GenerateContentResponse>;

  generateContentStream(
    request: GenerateContentParameters,
  ): Promise<AsyncGenerator<GenerateContentResponse>>;

  countTokens(request: CountTokensParameters): Promise<CountTokensResponse>;

  embedContent(request: EmbedContentParameters): Promise<EmbedContentResponse>;

  userTier?: UserTierId;
}

export enum AuthType {
  LOGIN_WITH_GOOGLE = 'oauth-personal',
  USE_GEMINI = 'gemini-api-key',
  USE_VERTEX_AI = 'vertex-ai',
  CLOUD_SHELL = 'cloud-shell',
  USE_AI_SDK = 'ai-sdk', // New: Vercel AI SDK with env vars
}

export type ContentGeneratorConfig = {
  model: string;
  apiKey?: string;
  vertexai?: boolean;
  authType?: AuthType | undefined;
  proxy?: string | undefined;
  // New: Vercel AI SDK provider configuration
  provider?: string; // e.g., 'openai', 'anthropic', 'google', 'xai'
  baseURL?: string; // Custom API endpoints
};

export function createContentGeneratorConfig(
  config: Config,
  authType: AuthType | undefined,
): ContentGeneratorConfig {
  const geminiApiKey = process.env.GEMINI_API_KEY || undefined;
  const googleApiKey = process.env.GOOGLE_API_KEY || undefined;
  const googleCloudProject = process.env.GOOGLE_CLOUD_PROJECT || undefined;
  const googleCloudLocation = process.env.GOOGLE_CLOUD_LOCATION || undefined;

  // Use runtime model from config if available; otherwise, fall back to parameter or default
  const effectiveModel = config.getModel() || DEFAULT_GEMINI_MODEL;

  const contentGeneratorConfig: ContentGeneratorConfig = {
    model: effectiveModel,
    authType,
    proxy: config?.getProxy(),
  };

  // If we are using Google auth or we are in Cloud Shell, there is nothing else to validate for now
  if (
    authType === AuthType.LOGIN_WITH_GOOGLE ||
    authType === AuthType.CLOUD_SHELL
  ) {
    return contentGeneratorConfig;
  }

  if (authType === AuthType.USE_GEMINI && geminiApiKey) {
    contentGeneratorConfig.apiKey = geminiApiKey;
    contentGeneratorConfig.vertexai = false;
    getEffectiveModel(
      geminiApiKey,
      contentGeneratorConfig.model,
      contentGeneratorConfig.proxy,
    );

    return contentGeneratorConfig;
  }

  if (
    authType === AuthType.USE_VERTEX_AI &&
    (googleApiKey || (googleCloudProject && googleCloudLocation))
  ) {
    contentGeneratorConfig.apiKey = googleApiKey;
    contentGeneratorConfig.vertexai = true;

    return contentGeneratorConfig;
  }

  // New: Handle Vercel AI SDK configuration
  if (authType === AuthType.USE_AI_SDK) {
    const provider = process.env.AI_PROVIDER || 'openai'; // Default to OpenAI
    const model = config.getModel() || process.env.AI_MODEL || 'gpt-4o-mini';
    
    contentGeneratorConfig.provider = provider;
    contentGeneratorConfig.model = model;
    
    // Set API key based on provider
    switch (provider) {
      case 'openai':
        contentGeneratorConfig.apiKey = process.env.OPENAI_API_KEY;
        break;
      case 'anthropic':
        contentGeneratorConfig.apiKey = process.env.ANTHROPIC_API_KEY;
        break;
      case 'google':
        contentGeneratorConfig.apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        break;
      case 'xai':
        contentGeneratorConfig.apiKey = process.env.XAI_API_KEY;
        break;
      default:
        // For other providers, use a generic API key env var
        contentGeneratorConfig.apiKey = process.env.AI_API_KEY;
    }
    
    // Custom base URL if provided
    if (process.env.AI_BASE_URL) {
      contentGeneratorConfig.baseURL = process.env.AI_BASE_URL;
    }

    return contentGeneratorConfig;
  }

  return contentGeneratorConfig;
}

export async function createContentGenerator(
  config: ContentGeneratorConfig,
  gcConfig: Config,
  sessionId?: string,
): Promise<ContentGenerator> {
  const version = process.env.CLI_VERSION || process.version;
  const httpOptions = {
    headers: {
      'User-Agent': `GeminiCLI/${version} (${process.platform}; ${process.arch})`,
    },
  };
  if (
    config.authType === AuthType.LOGIN_WITH_GOOGLE ||
    config.authType === AuthType.CLOUD_SHELL
  ) {
    return createCodeAssistContentGenerator(
      httpOptions,
      config.authType,
      gcConfig,
      sessionId,
    );
  }

  if (
    config.authType === AuthType.USE_GEMINI ||
    config.authType === AuthType.USE_VERTEX_AI
  ) {
    const googleGenAI = new GoogleGenAI({
      apiKey: config.apiKey === '' ? undefined : config.apiKey,
      vertexai: config.vertexai,
      httpOptions,
    });

    return googleGenAI.models;
  }

  // New: Handle Vercel AI SDK via plugin
  if (config.authType === AuthType.USE_AI_SDK) {
    try {
      const aiSdkProvider = await loadAISDKProvider();
      return aiSdkProvider.createContentGenerator(config);
    } catch (error) {
      throw new Error(
        `AI SDK provider not available. Install with: npm install @google/gemini-cli-ai-sdk-provider\n` +
        `Original error: ${error}`
      );
    }
  }

  throw new Error(
    `Error creating contentGenerator: Unsupported authType: ${config.authType}`,
  );
}

/**
 * Interface for AI SDK provider plugin
 */
interface AISDKProvider {
  createContentGenerator(config: ContentGeneratorConfig): Promise<ContentGenerator>;
}

/**
 * Dynamically load AI SDK provider plugin if available
 * This allows users to optionally install @google/gemini-cli-ai-sdk-provider
 * without forcing it as a dependency for all users
 */
async function loadAISDKProvider(): Promise<AISDKProvider> {
  const packageName = '@google/gemini-cli-ai-sdk-provider';
  
  try {
    // Check if package is available first
    require.resolve(packageName);
    
    // Dynamically import the plugin package
    const plugin = await import(packageName) as { default?: AISDKProvider } & Partial<AISDKProvider>;
    
    // Handle both default and named exports
    const provider: AISDKProvider = plugin.createContentGenerator ? plugin as AISDKProvider : plugin.default!;
    
    if (!provider || typeof provider.createContentGenerator !== 'function') {
      throw new Error('Invalid AI SDK provider: missing createContentGenerator function');
    }
    
    return provider;
  } catch (resolveError) {
    const errorMessage = resolveError instanceof Error ? resolveError.message : String(resolveError);
    if (errorMessage.includes('Cannot resolve module')) {
      throw new Error(
        'AI SDK provider package not installed. Install with: npm install @google/gemini-cli-ai-sdk-provider'
      );
    }
    throw new Error(`Failed to load AI SDK provider: ${errorMessage}`);
  }
}
