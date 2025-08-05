/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  convertRequestToVercelAIFormat,
  convertToolsToVercelAI,
  convertToGeminiResponse,
  VercelAIUsage,
} from './vercelAIConversions.js';
import { GenerateContentParameters } from '@google/genai';

describe('Vercel AI Conversions', () => {
  describe('convertRequestToVercelAIFormat', () => {
    it('should convert simple text message', () => {
      const request: GenerateContentParameters = {
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Hello, how are you?' }]
          }
        ]
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages).toHaveLength(1);
      expect(result.messages[0]).toEqual({
        role: 'user',
        content: 'Hello, how are you?'
      });
    });

    it('should handle system instructions', () => {
      const request: GenerateContentParameters = {
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Hi there!' }]
          }
        ],
        config: {
          systemInstruction: { parts: [{ text: 'You are a helpful assistant.' }] }
        }
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages).toHaveLength(2);
      expect(result.messages[0]).toEqual({
        role: 'system',
        content: 'You are a helpful assistant.'
      });
      expect(result.messages[1]).toEqual({
        role: 'user',
        content: 'Hi there!'
      });
    });

    it('should convert model role to assistant', () => {
      const request: GenerateContentParameters = {
        contents: [
          {
            role: 'model',
            parts: [{ text: 'I am doing well, thank you!' }]
          }
        ]
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages[0].role).toBe('assistant');
    });

    it('should handle multi-modal content with images', () => {
      const request: GenerateContentParameters = {
        contents: [
          {
            role: 'user',
            parts: [
              { text: 'What do you see in this image?' },
              {
                image: {
                  inlineData: {
                    data: 'base64encodedimagedata',
                    mimeType: 'image/png'
                  }
                }
              }
            ]
          }
        ]
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages[0].content).toHaveLength(2);
      expect(result.messages[0].content[0]).toEqual({
        type: 'text',
        text: 'What do you see in this image?'
      });
      expect(result.messages[0].content[1]).toEqual({
        type: 'image',
        data: 'base64encodedimagedata',
        mimeType: 'image/png'
      });
    });

    it('should handle function calls', () => {
      const request: GenerateContentParameters = {
        contents: [
          {
            role: 'model',
            parts: [
              {
                functionCall: {
                  name: 'search_files',
                  args: { query: 'test.ts', path: './src' }
                }
              }
            ]
          }
        ]
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages[0].content).toHaveLength(1);
      expect(result.messages[0].content[0].type).toBe('tool-call');
      expect(result.messages[0].content[0].toolName).toBe('search_files');
      expect(result.messages[0].content[0].args).toEqual({
        query: 'test.ts',
        path: './src'
      });
    });

    it('should handle function responses', () => {
      const request: GenerateContentParameters = {
        contents: [
          {
            role: 'user',
            parts: [
              {
                functionResponse: {
                  name: 'search_files',
                  response: { files: ['test.ts', 'app.ts'] }
                }
              }
            ]
          }
        ]
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages[0].content).toHaveLength(1);
      expect(result.messages[0].content[0]).toEqual({
        type: 'tool-result',
        toolCallId: 'search_files_response',
        result: { files: ['test.ts', 'app.ts'] }
      });
    });

    it('should map temperature and maxTokens from config', () => {
      const request: GenerateContentParameters = {
        contents: [{ role: 'user', parts: [{ text: 'Test' }] }],
        config: {
          temperature: 0.7,
          maxOutputTokens: 1000
        }
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.temperature).toBe(0.7);
      expect(result.maxTokens).toBe(1000);
    });

    it('should handle empty contents gracefully', () => {
      const request: GenerateContentParameters = {
        contents: []
      };

      const result = convertRequestToVercelAIFormat(request);

      expect(result.messages).toHaveLength(0);
    });
  });

  describe('convertToolsToVercelAI', () => {
    it('should convert Gemini function declarations to Vercel AI tools', () => {
      const tools = [
        {
          functionDeclarations: [
            {
              name: 'search_files',
              description: 'Search for files in the project',
              parameters: {
                type: 'object',
                properties: {
                  query: { type: 'string', description: 'Search query' },
                  path: { type: 'string', description: 'Path to search in' }
                },
                required: ['query']
              }
            },
            {
              name: 'edit_file',
              description: 'Edit a file',
              parameters: {
                type: 'object',
                properties: {
                  filepath: { type: 'string' },
                  content: { type: 'string' }
                }
              }
            }
          ]
        }
      ];

      const result = convertToolsToVercelAI(tools);

      expect(result.search_files).toBeDefined();
      expect(result.search_files.description).toBe('Search for files in the project');
      expect(result.search_files.parameters).toEqual(tools[0].functionDeclarations[0].parameters);
      expect(result.search_files.execute).toBeUndefined();

      expect(result.edit_file).toBeDefined();
      expect(result.edit_file.description).toBe('Edit a file');
    });

    it('should return empty object for empty tools', () => {
      expect(convertToolsToVercelAI([])).toEqual({});
      expect(convertToolsToVercelAI(undefined)).toEqual({});
    });

    it('should handle tools without function declarations', () => {
      const tools = [{ someOtherProperty: 'value' }];
      const result = convertToolsToVercelAI(tools);
      expect(result).toEqual({});
    });

    it('should not include execute function for client-side execution model', () => {
      const tools = [
        {
          functionDeclarations: [
            {
              name: 'test_tool',
              description: 'Test tool',
              parameters: { type: 'object' }
            }
          ]
        }
      ];

      const result = convertToolsToVercelAI(tools);
      
      expect(result.test_tool.execute).toBeUndefined();
      expect(result.test_tool.description).toBe('Test tool');
      expect(result.test_tool.parameters).toEqual({ type: 'object' });
    });
  });

  describe('convertToGeminiResponse', () => {
    it('should convert simple text response', () => {
      const result = convertToGeminiResponse('Hello world!');

      expect(result.candidates).toHaveLength(1);
      expect(result.candidates[0].content.role).toBe('model');
      expect(result.candidates[0].content.parts).toEqual([{ text: 'Hello world!' }]);
      expect(result.candidates[0].finishReason).toBe('STOP');
    });

    it('should handle tool calls in response', () => {
      const toolCalls = [
        {
          toolName: 'search_files',
          args: { query: 'test', path: './src' }
        },
        {
          toolName: 'edit_file',
          args: { filepath: 'test.ts', content: 'new content' }
        }
      ];

      const result = convertToGeminiResponse('Found files:', toolCalls);

      expect(result.candidates[0].content.parts).toHaveLength(3);
      expect(result.candidates[0].content.parts[0]).toEqual({ text: 'Found files:' });
      expect(result.candidates[0].content.parts[1]).toEqual({
        functionCall: {
          name: 'search_files',
          args: { query: 'test', path: './src' }
        }
      });
      expect(result.candidates[0].content.parts[2]).toEqual({
        functionCall: {
          name: 'edit_file',
          args: { filepath: 'test.ts', content: 'new content' }
        }
      });
    });

    it('should include usage metadata when provided', () => {
      const usage: VercelAIUsage = {
        promptTokens: 15,
        completionTokens: 25,
        totalTokens: 40
      };

      const result = convertToGeminiResponse('Test response', [], usage);

      expect(result.usageMetadata).toEqual({
        promptTokenCount: 15,
        candidatesTokenCount: 25,
        totalTokenCount: 40
      });
    });

    it('should handle missing usage metadata', () => {
      const result = convertToGeminiResponse('Test response');

      expect(result.usageMetadata).toBeUndefined();
    });

    it('should handle empty text with only tool calls', () => {
      const toolCalls = [{ toolName: 'test_tool', args: { param: 'value' } }];
      const result = convertToGeminiResponse('', toolCalls);

      expect(result.candidates[0].content.parts).toHaveLength(1);
      expect(result.candidates[0].content.parts[0]).toEqual({
        functionCall: {
          name: 'test_tool',
          args: { param: 'value' }
        }
      });
    });

    it('should handle partial usage metadata', () => {
      const usage: VercelAIUsage = {
        promptTokens: 10,
        // Missing completionTokens and totalTokens
      };

      const result = convertToGeminiResponse('Test', [], usage);

      expect(result.usageMetadata).toEqual({
        promptTokenCount: 10,
        candidatesTokenCount: 0,
        totalTokenCount: 0
      });
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete round-trip conversion', () => {
      // Create a complex Gemini request
      const geminiRequest: GenerateContentParameters = {
        contents: [
          {
            role: 'user',
            parts: [
              { text: 'Please search for TypeScript files' },
              {
                image: {
                  inlineData: {
                    data: 'imagedata',
                    mimeType: 'image/png'
                  }
                }
              }
            ]
          },
          {
            role: 'model',
            parts: [
              {
                functionCall: {
                  name: 'search_files',
                  args: { query: '*.ts' }
                }
              }
            ]
          },
          {
            role: 'user',
            parts: [
              {
                functionResponse: {
                  name: 'search_files',
                  response: { files: ['app.ts', 'test.ts'] }
                }
              }
            ]
          }
        ],
        config: {
          systemInstruction: { parts: [{ text: 'You are a code assistant.' }] },
          tools: [
            {
              functionDeclarations: [
                {
                  name: 'search_files',
                  description: 'Search files',
                  parameters: { type: 'object' }
                }
              ]
            }
          ],
          temperature: 0.5,
          maxOutputTokens: 500
        }
      };

      // Convert to Vercel AI format
      const vercelRequest = convertRequestToVercelAIFormat(geminiRequest);

      // Verify conversion
      expect(vercelRequest.messages).toHaveLength(4); // system + 3 content messages
      expect(vercelRequest.messages[0].role).toBe('system');
      expect(vercelRequest.messages[1].role).toBe('user');
      expect(vercelRequest.messages[2].role).toBe('assistant');
      expect(vercelRequest.messages[3].role).toBe('user');
      expect(vercelRequest.temperature).toBe(0.5);
      expect(vercelRequest.maxTokens).toBe(500);
      expect(vercelRequest.tools.search_files).toBeDefined();

      // Convert back to Gemini format
      const geminiResponse = convertToGeminiResponse(
        'Found 2 TypeScript files',
        [{ toolName: 'search_files', args: { query: '*.ts' } }],
        { promptTokens: 20, completionTokens: 15, totalTokens: 35 }
      );

      // Verify response
      expect(geminiResponse.candidates[0].content.parts).toHaveLength(2);
      expect(geminiResponse.usageMetadata?.totalTokenCount).toBe(35);
    });
  });
});