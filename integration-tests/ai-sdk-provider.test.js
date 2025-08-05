/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Integration tests for AI SDK provider
 * These tests verify that the AI SDK provider works end-to-end with the Gemini CLI
 */

const { testWithAuth } = require('./test-helper');

describe('AI SDK Provider Integration', () => {
  it('should work with OpenAI when properly configured', async () => {
    if (!process.env.OPENAI_API_KEY) {
      console.log('Skipping AI SDK OpenAI test - no OPENAI_API_KEY');
      return;
    }

    // Set environment variables for AI SDK provider
    const originalEnv = { ...process.env };
    process.env.AI_PROVIDER = 'openai';
    process.env.AI_MODEL = 'gpt-4o-mini';
    
    try {
      await testWithAuth('ai-sdk', {
        prompt: 'Say hello in exactly 2 words',
        expectedInOutput: ['hello', 'hi'],
        // AI SDK provider should work with basic text generation
        timeout: 30000
      });
    } finally {
      // Restore environment
      Object.assign(process.env, originalEnv);
    }
  });

  it('should work with Anthropic when properly configured', async () => {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('Skipping AI SDK Anthropic test - no ANTHROPIC_API_KEY');
      return;
    }

    // Set environment variables for AI SDK provider
    const originalEnv = { ...process.env };
    process.env.AI_PROVIDER = 'anthropic';
    process.env.AI_MODEL = 'claude-3-5-haiku-20241022';
    
    try {
      await testWithAuth('ai-sdk', {
        prompt: 'Say hello in exactly 2 words',
        expectedInOutput: ['hello', 'hi'],
        timeout: 30000
      });
    } finally {
      // Restore environment
      Object.assign(process.env, originalEnv);
    }
  });

  it('should work with xAI when properly configured', async () => {
    if (!process.env.XAI_API_KEY) {
      console.log('Skipping AI SDK xAI test - no XAI_API_KEY');
      return;
    }

    // Set environment variables for AI SDK provider
    const originalEnv = { ...process.env };
    process.env.AI_PROVIDER = 'xai';
    process.env.AI_MODEL = 'grok-beta';
    
    try {
      await testWithAuth('ai-sdk', {
        prompt: 'Say hello in exactly 2 words',
        expectedInOutput: ['hello', 'hi'],
        timeout: 30000
      });
    } finally {
      // Restore environment
      Object.assign(process.env, originalEnv);
    }
  });

  it('should show helpful error when plugin not installed', async () => {
    // Temporarily rename the package to simulate it not being installed
    const fs = require('fs');
    const path = require('path');
    const packagePath = path.join(__dirname, '../packages/ai-sdk-provider');
    const tempPath = path.join(__dirname, '../packages/ai-sdk-provider-temp');
    
    try {
      if (fs.existsSync(packagePath)) {
        fs.renameSync(packagePath, tempPath);
      }

      process.env.AI_PROVIDER = 'openai';
      process.env.OPENAI_API_KEY = 'sk-test';
      
      const { runGeminiCli } = require('./test-helper');
      const result = await runGeminiCli(['--auth-type=ai-sdk', 'test prompt']);
      
      expect(result.exitCode).not.toBe(0);
      expect(result.stderr).toContain('AI SDK provider plugin not installed');
      expect(result.stderr).toContain('npm install @google/gemini-cli-ai-sdk-provider');
    } finally {
      // Restore the package
      if (fs.existsSync(tempPath)) {
        fs.renameSync(tempPath, packagePath);
      }
    }
  });

  it('should show helpful error for missing API key', async () => {
    // Clear API key environment variables
    const originalEnv = { ...process.env };
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.XAI_API_KEY;
    delete process.env.AI_API_KEY;
    
    process.env.AI_PROVIDER = 'openai';
    
    try {
      const { runGeminiCli } = require('./test-helper');
      const result = await runGeminiCli(['--auth-type=ai-sdk', 'test prompt']);
      
      expect(result.exitCode).not.toBe(0);
      expect(result.stderr).toContain('OPENAI_API_KEY environment variable');
    } finally {
      // Restore environment
      Object.assign(process.env, originalEnv);
    }
  });

  it('should support streaming responses', async () => {
    if (!process.env.OPENAI_API_KEY) {
      console.log('Skipping AI SDK streaming test - no OPENAI_API_KEY');
      return;
    }

    const originalEnv = { ...process.env };
    process.env.AI_PROVIDER = 'openai';
    process.env.AI_MODEL = 'gpt-4o-mini';
    
    try {
      const { runGeminiCli } = require('./test-helper');
      const result = await runGeminiCli([
        '--auth-type=ai-sdk',
        '--stream',
        'Count from 1 to 3'
      ]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toBeTruthy();
      // Should have some numbers in the output
      expect(/[1-3]/.test(result.stdout)).toBe(true);
    } finally {
      Object.assign(process.env, originalEnv);
    }
  });

  it('should handle tool usage if supported', async () => {
    if (!process.env.OPENAI_API_KEY) {
      console.log('Skipping AI SDK tool test - no OPENAI_API_KEY');
      return;
    }

    const originalEnv = { ...process.env };
    process.env.AI_PROVIDER = 'openai';
    process.env.AI_MODEL = 'gpt-4o-mini';
    
    try {
      // Test with a simple prompt that might trigger tool usage
      await testWithAuth('ai-sdk', {
        prompt: 'What time is it?',
        expectedInOutput: [], // Don't check specific output for tool usage
        timeout: 30000
      });
    } finally {
      Object.assign(process.env, originalEnv);
    }
  });
});