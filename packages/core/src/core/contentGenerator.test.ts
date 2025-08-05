/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import {
  createContentGenerator,
  AuthType,
  createContentGeneratorConfig,
} from './contentGenerator.js';
import { createCodeAssistContentGenerator } from '../code_assist/codeAssist.js';
import { GoogleGenAI } from '@google/genai';
import { Config } from '../config/config.js';

vi.mock('../code_assist/codeAssist.js');
vi.mock('@google/genai');

const mockConfig = {} as unknown as Config;

describe('createContentGenerator', () => {
  it('should create a CodeAssistContentGenerator', async () => {
    const mockGenerator = {} as unknown;
    vi.mocked(createCodeAssistContentGenerator).mockResolvedValue(
      mockGenerator as never,
    );
    const generator = await createContentGenerator(
      {
        model: 'test-model',
        authType: AuthType.LOGIN_WITH_GOOGLE,
      },
      mockConfig,
    );
    expect(createCodeAssistContentGenerator).toHaveBeenCalled();
    expect(generator).toBe(mockGenerator);
  });

  it('should create a GoogleGenAI content generator', async () => {
    const mockGenerator = {
      models: {},
    } as unknown;
    vi.mocked(GoogleGenAI).mockImplementation(() => mockGenerator as never);
    const generator = await createContentGenerator(
      {
        model: 'test-model',
        apiKey: 'test-api-key',
        authType: AuthType.USE_GEMINI,
      },
      mockConfig,
    );
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'test-api-key',
      vertexai: undefined,
      httpOptions: {
        headers: {
          'User-Agent': expect.any(String),
        },
      },
    });
    expect(generator).toBe((mockGenerator as GoogleGenAI).models);
  });

  it('should create AI SDK content generator when plugin is available', async () => {
    const mockGenerator = {
      generateContent: vi.fn(),
      generateContentStream: vi.fn(),
      countTokens: vi.fn(),
      embedContent: vi.fn(),
    };

    // Mock the dynamic import of the AI SDK provider
    const mockAISDKProvider = {
      createContentGenerator: vi.fn().mockResolvedValue(mockGenerator),
    };

    // Mock require.resolve to succeed
    const originalRequire = require;
    global.require = Object.assign(vi.fn(), {
      resolve: vi.fn(() => '/path/to/module'),
    });

    // Mock dynamic import
    vi.doMock('@google/gemini-cli-ai-sdk-provider', () => mockAISDKProvider);

    const generator = await createContentGenerator(
      {
        model: 'gpt-4o',
        authType: AuthType.USE_AI_SDK,
        provider: 'openai',
        apiKey: 'sk-test-key',
      },
      mockConfig,
    );

    expect(mockAISDKProvider.createContentGenerator).toHaveBeenCalledWith({
      model: 'gpt-4o',
      authType: AuthType.USE_AI_SDK,
      provider: 'openai',
      apiKey: 'sk-test-key',
    });
    expect(generator).toBe(mockGenerator);

    global.require = originalRequire;
  });

  it('should throw error when AI SDK provider plugin is not available', async () => {
    // Mock require.resolve to throw
    const originalRequire = require;
    global.require = Object.assign(vi.fn(), {
      resolve: vi.fn(() => {
        throw new Error('Cannot resolve module');
      }),
    });

    // Mock the dynamic import to also fail
    vi.doMock('@google/gemini-cli-ai-sdk-provider', async () => {
      throw new Error('Cannot resolve module');
    });

    await expect(
      createContentGenerator(
        {
          model: 'gpt-4o',
          authType: AuthType.USE_AI_SDK,
          provider: 'openai',
          apiKey: 'sk-test-key',
        },
        mockConfig,
      )
    ).rejects.toThrow('AI SDK provider not available');

    global.require = originalRequire;
    vi.doUnmock('@google/gemini-cli-ai-sdk-provider');
  });

  it('should throw error when AI SDK provider is invalid', async () => {
    // Mock require.resolve to succeed
    const originalRequire = require;
    global.require = Object.assign(vi.fn(), {
      resolve: vi.fn(() => '/path/to/module'),
    });

    // Mock dynamic import to return invalid plugin
    const mockInvalidProvider = {
      // Missing createContentGenerator function
      default: {
        // Empty default export without createContentGenerator
      }
    };
    vi.doMock('@google/gemini-cli-ai-sdk-provider', () => Promise.resolve(mockInvalidProvider));

    await expect(
      createContentGenerator(
        {
          model: 'gpt-4o',
          authType: AuthType.USE_AI_SDK,
          provider: 'openai',
          apiKey: 'sk-test-key',
        },
        mockConfig,
      )
    ).rejects.toThrow('AI SDK provider not available');

    global.require = originalRequire;
    vi.doUnmock('@google/gemini-cli-ai-sdk-provider');
  });
});

describe('createContentGeneratorConfig', () => {
  const originalEnv = process.env;
  const mockConfig = {
    getModel: vi.fn().mockReturnValue('gemini-pro'),
    setModel: vi.fn(),
    flashFallbackHandler: vi.fn(),
    getProxy: vi.fn(),
  } as unknown as Config;

  beforeEach(() => {
    // Reset modules to re-evaluate imports and environment variables
    vi.resetModules();
    // Restore process.env before each test
    process.env = { ...originalEnv };
    vi.clearAllMocks();
  });

  afterAll(() => {
    // Restore original process.env after all tests
    process.env = originalEnv;
  });

  it('should configure for Gemini using GEMINI_API_KEY when set', async () => {
    process.env.GEMINI_API_KEY = 'env-gemini-key';
    const config = await createContentGeneratorConfig(
      mockConfig,
      AuthType.USE_GEMINI,
    );
    expect(config.apiKey).toBe('env-gemini-key');
    expect(config.vertexai).toBe(false);
  });

  it('should not configure for Gemini if GEMINI_API_KEY is empty', async () => {
    process.env.GEMINI_API_KEY = '';
    const config = await createContentGeneratorConfig(
      mockConfig,
      AuthType.USE_GEMINI,
    );
    expect(config.apiKey).toBeUndefined();
    expect(config.vertexai).toBeUndefined();
  });

  it('should configure for Vertex AI using GOOGLE_API_KEY when set', async () => {
    process.env.GOOGLE_API_KEY = 'env-google-key';
    const config = await createContentGeneratorConfig(
      mockConfig,
      AuthType.USE_VERTEX_AI,
    );
    expect(config.apiKey).toBe('env-google-key');
    expect(config.vertexai).toBe(true);
  });

  it('should configure for Vertex AI using GCP project and location when set', async () => {
    process.env.GOOGLE_CLOUD_PROJECT = 'env-gcp-project';
    process.env.GOOGLE_CLOUD_LOCATION = 'env-gcp-location';
    const config = await createContentGeneratorConfig(
      mockConfig,
      AuthType.USE_VERTEX_AI,
    );
    expect(config.vertexai).toBe(true);
    expect(config.apiKey).toBeUndefined();
  });

  it('should not configure for Vertex AI if required env vars are empty', async () => {
    process.env.GOOGLE_API_KEY = '';
    process.env.GOOGLE_CLOUD_PROJECT = '';
    process.env.GOOGLE_CLOUD_LOCATION = '';
    const config = await createContentGeneratorConfig(
      mockConfig,
      AuthType.USE_VERTEX_AI,
    );
    expect(config.apiKey).toBeUndefined();
    expect(config.vertexai).toBeUndefined();
  });

  describe('USE_AI_SDK configuration', () => {
    it('should configure for OpenAI provider with defaults', async () => {
      process.env.OPENAI_API_KEY = 'sk-test-key';
      delete process.env.AI_PROVIDER;
      delete process.env.AI_MODEL;

      const config = await createContentGeneratorConfig(
        mockConfig,
        AuthType.USE_AI_SDK,
      );

      expect(config.provider).toBe('openai');
      expect(config.apiKey).toBe('sk-test-key');
      expect(config.model).toBe('gemini-pro'); // From mockConfig.getModel()
    });

    it('should configure for Anthropic provider', async () => {
      process.env.AI_PROVIDER = 'anthropic';
      process.env.ANTHROPIC_API_KEY = 'sk-ant-test';
      process.env.AI_MODEL = 'claude-3-5-sonnet';

      const config = await createContentGeneratorConfig(
        mockConfig,
        AuthType.USE_AI_SDK,
      );

      expect(config.provider).toBe('anthropic');
      expect(config.apiKey).toBe('sk-ant-test');
      expect(config.model).toBe('gemini-pro'); // config.getModel() takes precedence
    });

    it('should use AI_MODEL when config.getModel() returns null', async () => {
      const mockConfigWithoutModel = {
        ...mockConfig,
        getModel: vi.fn().mockReturnValue(null),
      } as unknown as Config;

      process.env.AI_PROVIDER = 'openai';
      process.env.OPENAI_API_KEY = 'sk-test';
      process.env.AI_MODEL = 'gpt-4';

      const config = await createContentGeneratorConfig(
        mockConfigWithoutModel,
        AuthType.USE_AI_SDK,
      );

      expect(config.model).toBe('gpt-4');
    });

    it('should fall back to default model when neither config nor env are set', async () => {
      const mockConfigWithoutModel = {
        ...mockConfig,
        getModel: vi.fn().mockReturnValue(null),
      } as unknown as Config;

      process.env.AI_PROVIDER = 'openai';
      process.env.OPENAI_API_KEY = 'sk-test';
      delete process.env.AI_MODEL;

      const config = await createContentGeneratorConfig(
        mockConfigWithoutModel,
        AuthType.USE_AI_SDK,
      );

      expect(config.model).toBe('gpt-4o-mini');
    });

    it('should configure custom base URL when provided', async () => {
      process.env.AI_PROVIDER = 'openai';
      process.env.OPENAI_API_KEY = 'sk-test';
      process.env.AI_BASE_URL = 'https://custom-api.example.com';

      const config = await createContentGeneratorConfig(
        mockConfig,
        AuthType.USE_AI_SDK,
      );

      expect(config.baseURL).toBe('https://custom-api.example.com');
    });

    it('should use generic AI_API_KEY for unknown providers', async () => {
      process.env.AI_PROVIDER = 'unknown-provider';
      process.env.AI_API_KEY = 'generic-key';

      const config = await createContentGeneratorConfig(
        mockConfig,
        AuthType.USE_AI_SDK,
      );

      expect(config.provider).toBe('unknown-provider');
      expect(config.apiKey).toBe('generic-key');
    });

    it('should configure for all supported providers', async () => {
      const providers = [
        { name: 'openai', key: 'OPENAI_API_KEY', value: 'sk-test' },
        { name: 'anthropic', key: 'ANTHROPIC_API_KEY', value: 'sk-ant-test' },
        { name: 'google', key: 'GOOGLE_GENERATIVE_AI_API_KEY', value: 'google-test' },
        { name: 'xai', key: 'XAI_API_KEY', value: 'xai-test' },
      ];

      for (const provider of providers) {
        // Clear env
        delete process.env.AI_PROVIDER;
        delete process.env.OPENAI_API_KEY;
        delete process.env.ANTHROPIC_API_KEY;
        delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        delete process.env.XAI_API_KEY;
        delete process.env.AI_API_KEY;

        // Set provider specific env
        process.env.AI_PROVIDER = provider.name;
        process.env[provider.key] = provider.value;

        const config = await createContentGeneratorConfig(
          mockConfig,
          AuthType.USE_AI_SDK,
        );

        expect(config.provider).toBe(provider.name);
        expect(config.apiKey).toBe(provider.value);
      }
    });
  });
});
