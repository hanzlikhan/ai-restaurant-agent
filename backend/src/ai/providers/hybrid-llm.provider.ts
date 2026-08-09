import { Injectable, Logger } from '@nestjs/common';
import type {
  ConversationalAIProvider,
  ChatMessage,
  ToolDefinition,
  AIResponse,
} from '../interfaces/conversational-ai-provider.interface';
import { GroqLLMProvider } from './groq-llm.provider';
import { GeminiLLMProvider } from './gemini-llm.provider';

@Injectable()
export class HybridLLMProvider implements ConversationalAIProvider {
  private readonly logger = new Logger(HybridLLMProvider.name);

  constructor(
    private readonly groqProvider: GroqLLMProvider,
    private readonly geminiProvider: GeminiLLMProvider,
  ) {}

  async chat(
    messages: ChatMessage[],
    tools?: ToolDefinition[],
  ): Promise<AIResponse> {
    const groqAvailable = await this.groqProvider.isAvailable();
    const geminiAvailable = await this.geminiProvider.isAvailable();

    // 1. Try Groq Provider as Primary LLM Engine
    if (groqAvailable) {
      this.logger.log('Routing turn to Primary LLM Engine (Groq Llama 3)...');
      const groqResponse = await this.groqProvider.chat(messages, tools);

      if (groqResponse.finishReason !== 'error') {
        return groqResponse;
      }

      this.logger.warn(
        'Primary Groq LLM failed or rate limited. Executing failover to secondary LLM Engine (Google Gemini)...',
      );
    }

    // 2. Failover to Google Gemini LLM Engine
    if (geminiAvailable) {
      this.logger.log('Routing turn to Secondary LLM Engine (Google Gemini)...');
      const geminiResponse = await this.geminiProvider.chat(messages, tools);

      if (geminiResponse.finishReason !== 'error') {
        return geminiResponse;
      }

      this.logger.error('Secondary Gemini LLM also encountered an error.');
    }

    // 3. Fallback response if all providers are exhausted
    return {
      content:
        'I am here to assist with your restaurant order. What would you like to order today?',
      finishReason: 'stop',
    };
  }

  async isAvailable(): Promise<boolean> {
    const groq = await this.groqProvider.isAvailable();
    const gemini = await this.geminiProvider.isAvailable();
    return groq || gemini;
  }
}
