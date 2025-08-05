/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createContentGenerator } from './vercelAIProvider.js';
import type { ContentGeneratorConfig } from '@google/gemini-cli-core';

// These are integration tests that require actual API keys
// They will be skipped if the required environment variables are not set

describe('Vercel AI Provider Integration Tests', () => {
  describe('OpenAI Provider', () => {
    let config: ContentGeneratorConfig;

    beforeEach(() => {
      config = {
        provider: 'openai',
        model: 'gpt-4o-mini',
        apiKey: process.env.OPENAI_API_KEY,
        authType: 'ai-sdk' as any,
      };
    });

    it('should generate text with OpenAI', async () => {
      if (!process.env.OPENAI_API_KEY) {
        console.log('Skipping OpenAI test - no OPENAI_API_KEY');
        return;
      }

      const generator = await createContentGenerator(config);
      
      const response = await generator.generateContent({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Say hello in exactly 3 words' }]
          }
        ]
      } as any);

      expect(response.text).toBeTruthy();
      expect(response.candidates).toHaveLength(1);
      expect(response.candidates![0].content.role).toBe('model');
      expect(response.usageMetadata).toBeDefined();
    });

    it('should handle streaming with OpenAI', async () => {
      if (!process.env.OPENAI_API_KEY) {
        console.log('Skipping OpenAI streaming test - no OPENAI_API_KEY');
        return;
      }

      const generator = await createContentGenerator(config);
      
      const stream = await generator.generateContentStream({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Count from 1 to 3' }]
          }
        ]
      } as any);

      const chunks: string[] = [];
      for await (const response of stream) {
        if (response.text) {
          chunks.push(response.text);
        }
      }

      expect(chunks.length).toBeGreaterThan(0);
    });
  });

  describe('Anthropic Provider', () => {
    let config: ContentGeneratorConfig;

    beforeEach(() => {
      config = {
        provider: 'anthropic',
        model: 'claude-3-5-haiku-20241022',
        apiKey: process.env.ANTHROPIC_API_KEY,
        authType: 'ai-sdk' as any,
      };
    });

    it('should generate text with Anthropic', async () => {
      if (!process.env.ANTHROPIC_API_KEY) {
        console.log('Skipping Anthropic test - no ANTHROPIC_API_KEY');
        return;
      }

      const generator = await createContentGenerator(config);
      
      const response = await generator.generateContent({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Say hello in exactly 3 words' }]
          }
        ]
      } as any);

      expect(response.text).toBeTruthy();
      expect(response.candidates).toHaveLength(1);
      expect(response.candidates![0].content.role).toBe('model');
    });
  });

  describe('xAI Provider', () => {
    let config: ContentGeneratorConfig;

    beforeEach(() => {
      config = {
        provider: 'xai',
        model: 'grok-beta',
        apiKey: process.env.XAI_API_KEY,
        authType: 'ai-sdk' as any,
      };
    });

    it('should generate text with xAI', async () => {
      if (!process.env.XAI_API_KEY) {
        console.log('Skipping xAI test - no XAI_API_KEY');
        return;
      }

      const generator = await createContentGenerator(config);
      
      const response = await generator.generateContent({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Say hello in exactly 3 words' }]
          }
        ]
      } as any);

      expect(response.text).toBeTruthy();
      expect(response.candidates).toHaveLength(1);
      expect(response.candidates![0].content.role).toBe('model');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid API key', async () => {
      const config: ContentGeneratorConfig = {
        provider: 'openai',
        model: 'gpt-4o-mini',
        apiKey: 'invalid-key',
        authType: 'ai-sdk' as any,
      };

      const generator = await createContentGenerator(config);
      
      await expect(generator.generateContent({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Hello' }]
          }
        ]
      } as any)).rejects.toThrow();
    });

    it('should handle unsupported provider', async () => {
      const config: ContentGeneratorConfig = {
        provider: 'unsupported-provider',
        model: 'some-model',
        apiKey: 'test-key',
        authType: 'ai-sdk' as any,
      };

      await expect(createContentGenerator(config)).rejects.toThrow();
    });
  });

  describe('Complex Scenarios', () => {
    it('should handle system instructions with OpenAI', async () => {
      if (!process.env.OPENAI_API_KEY) {
        console.log('Skipping OpenAI system instruction test - no OPENAI_API_KEY');
        return;
      }

      const config: ContentGeneratorConfig = {
        provider: 'openai',
        model: 'gpt-4o-mini',
        apiKey: process.env.OPENAI_API_KEY,
        authType: 'ai-sdk' as any,
      };

      const generator = await createContentGenerator(config);
      
      const response = await generator.generateContent({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'What is 2+2?' }]
          }
        ],
        config: {
          systemInstruction: {
            parts: [{ text: 'You are a helpful math tutor. Always explain your reasoning.' }]
          }
        }
      } as any);

      expect(response.text).toBeTruthy();
      expect(response.text.toLowerCase()).toContain('4');
    });
  });
});