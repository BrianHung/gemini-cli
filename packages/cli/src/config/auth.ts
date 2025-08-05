/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthType } from '@google/gemini-cli-core';
import { loadEnvironment } from './settings.js';

export const validateAuthMethod = (authMethod: string): string | null => {
  loadEnvironment();
  if (
    authMethod === AuthType.LOGIN_WITH_GOOGLE ||
    authMethod === AuthType.CLOUD_SHELL
  ) {
    return null;
  }

  if (authMethod === AuthType.USE_GEMINI) {
    if (!process.env.GEMINI_API_KEY) {
      return 'GEMINI_API_KEY environment variable not found. Add that to your environment and try again (no reload needed if using .env)!';
    }
    return null;
  }

  if (authMethod === AuthType.USE_VERTEX_AI) {
    const hasVertexProjectLocationConfig =
      !!process.env.GOOGLE_CLOUD_PROJECT && !!process.env.GOOGLE_CLOUD_LOCATION;
    const hasGoogleApiKey = !!process.env.GOOGLE_API_KEY;
    if (!hasVertexProjectLocationConfig && !hasGoogleApiKey) {
      return (
        'When using Vertex AI, you must specify either:\n' +
        '• GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION environment variables.\n' +
        '• GOOGLE_API_KEY environment variable (if using express mode).\n' +
        'Update your environment and try again (no reload needed if using .env)!'
      );
    }
    return null;
  }

  if (authMethod === AuthType.USE_AI_SDK) {
    // First check if AI SDK provider plugin is available
    try {
      require.resolve('@google/gemini-cli-ai-sdk-provider');
    } catch (error) {
      return (
        'AI SDK provider plugin not installed.\n\n' +
        'Install with:\n' +
        '• npm install @google/gemini-cli-ai-sdk-provider\n\n' +
        'Then configure your provider:\n' +
        '• export AI_PROVIDER="openai"  # or anthropic, xai, etc.\n' +
        '• export OPENAI_API_KEY="sk-your-key"\n' +
        '• export AI_MODEL="gpt-4o"  # optional\n\n' +
        'See: https://github.com/google-gemini/gemini-cli/tree/main/packages/ai-sdk-provider'
      );
    }

    const provider = process.env.AI_PROVIDER || 'openai';
    
    // Check for required API key based on provider
    let apiKeyVar: string;
    switch (provider) {
      case 'openai':
        apiKeyVar = 'OPENAI_API_KEY';
        break;
      case 'anthropic':
        apiKeyVar = 'ANTHROPIC_API_KEY';
        break;
      case 'google':
        apiKeyVar = 'GOOGLE_GENERATIVE_AI_API_KEY';
        break;
      case 'xai':
        apiKeyVar = 'XAI_API_KEY';
        break;
      default:
        apiKeyVar = 'AI_API_KEY';
    }
    
    if (!process.env[apiKeyVar]) {
      return (
        `AI SDK requires ${apiKeyVar} environment variable for ${provider} provider.\n` +
        'Set the API key and try again:\n' +
        `• export ${apiKeyVar}="your-api-key"\n` +
        '• Optional: export AI_PROVIDER="openai|anthropic|google|xai"\n' +
        '• Optional: export AI_MODEL="model-name"\n' +
        'Update your environment and try again (no reload needed if using .env)!'
      );
    }
    return null;
  }

  return 'Invalid auth method selected.';
};
