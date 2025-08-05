/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthType } from '@google/gemini-cli-core';
import { vi } from 'vitest';
import { validateAuthMethod } from './auth.js';

vi.mock('./settings.js', () => ({
  loadEnvironment: vi.fn(),
}));

describe('validateAuthMethod', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = {};
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should return null for LOGIN_WITH_GOOGLE', () => {
    expect(validateAuthMethod(AuthType.LOGIN_WITH_GOOGLE)).toBeNull();
  });

  it('should return null for CLOUD_SHELL', () => {
    expect(validateAuthMethod(AuthType.CLOUD_SHELL)).toBeNull();
  });

  describe('USE_GEMINI', () => {
    it('should return null if GEMINI_API_KEY is set', () => {
      process.env.GEMINI_API_KEY = 'test-key';
      expect(validateAuthMethod(AuthType.USE_GEMINI)).toBeNull();
    });

    it('should return an error message if GEMINI_API_KEY is not set', () => {
      expect(validateAuthMethod(AuthType.USE_GEMINI)).toBe(
        'GEMINI_API_KEY environment variable not found. Add that to your environment and try again (no reload needed if using .env)!',
      );
    });
  });

  describe('USE_VERTEX_AI', () => {
    it('should return null if GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION are set', () => {
      process.env.GOOGLE_CLOUD_PROJECT = 'test-project';
      process.env.GOOGLE_CLOUD_LOCATION = 'test-location';
      expect(validateAuthMethod(AuthType.USE_VERTEX_AI)).toBeNull();
    });

    it('should return null if GOOGLE_API_KEY is set', () => {
      process.env.GOOGLE_API_KEY = 'test-api-key';
      expect(validateAuthMethod(AuthType.USE_VERTEX_AI)).toBeNull();
    });

    it('should return an error message if no required environment variables are set', () => {
      expect(validateAuthMethod(AuthType.USE_VERTEX_AI)).toBe(
        'When using Vertex AI, you must specify either:\n' +
          '• GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION environment variables.\n' +
          '• GOOGLE_API_KEY environment variable (if using express mode).\n' +
          'Update your environment and try again (no reload needed if using .env)!',
      );
    });
  });

  describe('USE_AI_SDK', () => {
    const originalRequire = require;

    beforeEach(() => {
      // Reset require.resolve mock
      vi.clearAllMocks();
    });

    it('should return error if plugin not installed', () => {
      // Mock require.resolve to throw
      const mockRequire = vi.fn(() => {
        throw new Error('Cannot find module');
      });
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => {
          throw new Error('Cannot resolve module');
        })
      });

      const result = validateAuthMethod(AuthType.USE_AI_SDK);
      expect(result).toContain('AI SDK provider plugin not installed');
      expect(result).toContain('npm install @google/gemini-cli-ai-sdk-provider');

      global.require = originalRequire;
    });

    it('should return null when OpenAI provider configured correctly', () => {
      // Mock require.resolve to succeed
      const mockRequire = vi.fn();
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => '/path/to/module')
      });

      process.env.AI_PROVIDER = 'openai';
      process.env.OPENAI_API_KEY = 'sk-test-key';
      
      expect(validateAuthMethod(AuthType.USE_AI_SDK)).toBeNull();

      global.require = originalRequire;
    });

    it('should return error when API key missing for OpenAI provider', () => {
      // Mock require.resolve to succeed
      const mockRequire = vi.fn();
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => '/path/to/module')
      });

      process.env.AI_PROVIDER = 'openai';
      delete process.env.OPENAI_API_KEY;
      
      const result = validateAuthMethod(AuthType.USE_AI_SDK);
      expect(result).toContain('OPENAI_API_KEY environment variable');
      expect(result).toContain('openai provider');

      global.require = originalRequire;
    });

    it('should return error when API key missing for Anthropic provider', () => {
      // Mock require.resolve to succeed
      const mockRequire = vi.fn();
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => '/path/to/module')
      });

      process.env.AI_PROVIDER = 'anthropic';
      delete process.env.ANTHROPIC_API_KEY;
      
      const result = validateAuthMethod(AuthType.USE_AI_SDK);
      expect(result).toContain('ANTHROPIC_API_KEY environment variable');
      expect(result).toContain('anthropic provider');

      global.require = originalRequire;
    });

    it('should return null for all supported providers when configured correctly', () => {
      // Mock require.resolve to succeed
      const mockRequire = vi.fn();
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => '/path/to/module')
      });

      const testCases = [
        { provider: 'openai', key: 'OPENAI_API_KEY', value: 'sk-test' },
        { provider: 'anthropic', key: 'ANTHROPIC_API_KEY', value: 'sk-ant-test' },
        { provider: 'google', key: 'GOOGLE_GENERATIVE_AI_API_KEY', value: 'test-key' },
        { provider: 'xai', key: 'XAI_API_KEY', value: 'xai-test' },
      ];

      testCases.forEach(({ provider, key, value }) => {
        // Clear all env vars
        delete process.env.AI_PROVIDER;
        delete process.env.OPENAI_API_KEY;
        delete process.env.ANTHROPIC_API_KEY;
        delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        delete process.env.XAI_API_KEY;
        delete process.env.AI_API_KEY;

        // Set the specific provider and key
        process.env.AI_PROVIDER = provider;
        process.env[key] = value;

        expect(validateAuthMethod(AuthType.USE_AI_SDK)).toBeNull();
      });

      global.require = originalRequire;
    });

    it('should default to openai provider when AI_PROVIDER not set', () => {
      // Mock require.resolve to succeed
      const mockRequire = vi.fn();
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => '/path/to/module')
      });

      delete process.env.AI_PROVIDER;
      delete process.env.OPENAI_API_KEY;
      
      const result = validateAuthMethod(AuthType.USE_AI_SDK);
      expect(result).toContain('OPENAI_API_KEY environment variable');
      expect(result).toContain('openai provider');

      global.require = originalRequire;
    });

    it('should use generic AI_API_KEY for unknown providers', () => {
      // Mock require.resolve to succeed
      const mockRequire = vi.fn();
      global.require = Object.assign(mockRequire, {
        resolve: vi.fn(() => '/path/to/module')
      });

      process.env.AI_PROVIDER = 'unknown-provider';
      delete process.env.AI_API_KEY;
      
      const result = validateAuthMethod(AuthType.USE_AI_SDK);
      expect(result).toContain('AI_API_KEY environment variable');
      expect(result).toContain('unknown-provider provider');

      global.require = originalRequire;
    });
  });

  it('should return an error message for an invalid auth method', () => {
    expect(validateAuthMethod('invalid-method')).toBe(
      'Invalid auth method selected.',
    );
  });
});
