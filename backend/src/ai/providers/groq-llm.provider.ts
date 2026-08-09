import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  ConversationalAIProvider,
  ChatMessage,
  ToolDefinition,
  AIResponse,
  ToolCall,
} from '../interfaces/conversational-ai-provider.interface';

interface GroqChoice {
  finish_reason?: string;
  message?: {
    content?: string | null;
    tool_calls?: Array<{
      id: string;
      type: 'function';
      function: {
        name: string;
        arguments: string;
      };
    }>;
  };
}

interface GroqResponse {
  choices?: GroqChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// Model fallback tier list ordered by rate limits & capabilities
const FALLBACK_MODELS = [
  'llama-3.1-8b-instant',    // High-capacity active model (30,000 TPM limit)
  'llama-3.3-70b-versatile', // High reasoning active model
];

@Injectable()
export class GroqLLMProvider implements ConversationalAIProvider {
  private readonly logger = new Logger(GroqLLMProvider.name);
  private readonly apiKey: string;
  private readonly configuredModel: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('groq.apiKey') || '';
    this.configuredModel =
      this.configService.get<string>('groq.llmModel') ||
      'llama-3.3-70b-versatile';
  }

  async chat(
    messages: ChatMessage[],
    tools?: ToolDefinition[],
  ): Promise<AIResponse> {
    if (!this.apiKey) {
      this.logger.warn('Groq API key not configured — LLM unavailable');
      return {
        content: 'AI service is currently unavailable. Please try again later.',
        finishReason: 'error',
      };
    }

    // Try models in order: configured model -> llama-3.1-8b-instant -> gemma2-9b-it
    const modelsToTry = Array.from(
      new Set([this.configuredModel, ...FALLBACK_MODELS]),
    );

    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      const result = await this.executeChatRequest(model, messages, tools);

      if (result.finishReason !== 'error' || !result.shouldFallback) {
        return result;
      }

      this.logger.warn(
        `Groq model ${model} failed (Rate limit / Tool generation error). Attempting fallback model (${i + 1}/${modelsToTry.length})...`,
      );

      // Brief backoff before fallback attempt
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    // Final fallback response if all models encounter temporary error -> triggers Hybrid Failover to Gemini
    return {
      content: 'Groq API rate limit or execution error',
      finishReason: 'error',
    };
  }

  private async executeChatRequest(
    model: string,
    messages: ChatMessage[],
    tools?: ToolDefinition[],
  ): Promise<AIResponse & { shouldFallback?: boolean }> {
    try {
      const groqFormattedMessages = messages.map((msg) => {
        if (msg.role === 'tool') {
          return {
            role: 'tool',
            tool_call_id: msg.toolCallId,
            name: msg.name,
            content: msg.content || '',
          };
        }

        if (
          msg.role === 'assistant' &&
          msg.toolCalls &&
          msg.toolCalls.length > 0
        ) {
          return {
            role: 'assistant',
            content: msg.content || null,
            tool_calls: msg.toolCalls.map((tc) => ({
              id: tc.id,
              type: tc.type,
              function: {
                name: tc.function.name,
                arguments: tc.function.arguments,
              },
            })),
          };
        }

        return {
          role: msg.role,
          content: msg.content,
        };
      });

      // Low temperature (0.1) for deterministic tool calling without pseudo-XML generation
      const body: Record<string, unknown> = {
        model,
        messages: groqFormattedMessages,
        temperature: tools && tools.length > 0 ? 0.1 : 0.7,
        max_tokens: 1024,
      };

      if (tools && tools.length > 0) {
        body.tools = tools;
        body.tool_choice = 'auto';
      }

      const response = await fetch(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(
          `Groq LLM error [${model}] (${response.status}): ${errorText}`,
        );

        if (response.status === 429 || response.status === 400) {
          return {
            content: 'Model execution error',
            finishReason: 'error',
            shouldFallback: true,
          };
        }

        return {
          content: 'An error occurred. Please try again.',
          finishReason: 'error',
        };
      }

      const data = (await response.json()) as GroqResponse;
      const choice = data.choices?.[0];

      if (!choice) {
        return { content: 'No response generated.', finishReason: 'error' };
      }

      const result: AIResponse = {
        content: choice.message?.content || null,
        finishReason:
          choice.finish_reason === 'tool_calls' ? 'tool_calls' : 'stop',
      };

      if (choice.message?.tool_calls) {
        result.toolCalls = choice.message.tool_calls.map((tc): ToolCall => ({
          id: tc.id,
          type: tc.type,
          function: {
            name: tc.function.name,
            arguments: tc.function.arguments,
          },
        }));
        result.finishReason = 'tool_calls';
      }

      if (data.usage) {
        result.usage = {
          promptTokens: data.usage.prompt_tokens,
          completionTokens: data.usage.completion_tokens,
          totalTokens: data.usage.total_tokens,
        };
      }

      return result;
    } catch (error) {
      this.logger.error(`Groq LLM request failed for model ${model}`, error);
      return {
        content: 'Connection error',
        finishReason: 'error',
        shouldFallback: true,
      };
    }
  }

  async isAvailable(): Promise<boolean> {
    return Promise.resolve(!!this.apiKey);
  }
}
