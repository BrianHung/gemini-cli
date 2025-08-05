#!/usr/bin/env node
/**
 * Demo script showing how to use the AI SDK provider plugin
 * 
 * Usage:
 *   export AI_PROVIDER="openai"
 *   export AI_MODEL="gpt-4o"
 *   export OPENAI_API_KEY="sk-..."
 *   node demo.js
 */

// Simulate loading the plugin
async function demo() {
  console.log('🚀 AI SDK Provider Plugin Demo\n');

  // Simulate the core package loading the plugin
  console.log('1. Core package detects authType=ai-sdk');
  console.log('2. Dynamic plugin discovery...');
  
  try {
    // Load the built plugin
    const plugin = await import('./dist/index.js');
    console.log('✅ Plugin loaded successfully!');
    
    console.log('\n📦 Plugin exports:');
    console.log('- createContentGenerator():', typeof plugin.createContentGenerator);
    console.log('- convertRequestToVercelAIFormat():', typeof plugin.convertRequestToVercelAIFormat);
    console.log('- convertToGeminiResponse():', typeof plugin.convertToGeminiResponse);
    console.log('- PLUGIN_NAME:', plugin.PLUGIN_NAME);
    console.log('- PLUGIN_VERSION:', plugin.PLUGIN_VERSION);
    console.log('- SUPPORTED_PROVIDERS:', plugin.SUPPORTED_PROVIDERS?.slice(0, 6), '...');
    
    // Test the conversion functions
    console.log('\n🧪 Testing conversion functions...');
    const testRequest = {
      contents: [{ role: 'user', parts: [{ text: 'Hello world' }] }],
      config: { temperature: 0.7 }
    };
    
    const converted = plugin.convertRequestToVercelAIFormat(testRequest);
    console.log('✓ convertRequestToVercelAIFormat() works');
    console.log('  Input messages:', converted.messages.length);
    console.log('  Temperature:', converted.temperature);
    
    const response = plugin.convertToGeminiResponse('Test response', [], { totalTokens: 10 });
    console.log('✓ convertToGeminiResponse() works');
    console.log('  Response text:', response.text);
    console.log('  Token count:', response.usageMetadata?.totalTokenCount);
    
  } catch (error) {
    console.log('❌ Plugin load failed:', error.message);
    console.log('This would mean: npm install @google/gemini-cli-ai-sdk-provider');
  }

  console.log('\n🔧 Environment Configuration:');
  console.log(`AI_PROVIDER: ${process.env.AI_PROVIDER || 'not set'}`);
  console.log(`AI_MODEL: ${process.env.AI_MODEL || 'not set'}`);
  console.log(`OPENAI_API_KEY: ${process.env.OPENAI_API_KEY ? '***set***' : 'not set'}`);
  console.log(`ANTHROPIC_API_KEY: ${process.env.ANTHROPIC_API_KEY ? '***set***' : 'not set'}`);

  console.log('\n💡 Example Usage:');
  console.log('  export AI_PROVIDER="openai"');
  console.log('  export AI_MODEL="gpt-4o"');
  console.log('  export OPENAI_API_KEY="sk-your-key"');
  console.log('  gemini --auth-type=ai-sdk "Hello world!"');

  console.log('\n🎯 Benefits:');
  console.log('✓ Optional installation - no forced dependencies');
  console.log('✓ 30+ AI providers supported');
  console.log('✓ Backwards compatible with existing Gemini CLI');
  console.log('✓ Maintains same CLI experience');
  console.log('✓ Easy to add new providers');
}

demo().catch(console.error);