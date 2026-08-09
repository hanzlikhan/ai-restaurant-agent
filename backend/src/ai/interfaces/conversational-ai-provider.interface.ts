/**
 * Conversational AI Provider Interface
 *
 * Abstracts LLM/chat functionality so any provider (Groq, OpenAI, Anthropic,
 * local Ollama, etc.) can be swapped without touching business logic.
 */
export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  toolCallId?: string;
  toolCalls?: ToolCall[];
  name?: string;
}

export interface ToolParameter {
  type: string;
  description?: string;
  enum?: string[];
  items?: ToolParameter;
  properties?: Record<string, ToolParameter>;
  required?: string[];
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, ToolParameter>;
      required?: string[];
    };
  };
}

export interface AIResponse {
  content: string | null;
  toolCalls?: ToolCall[];
  finishReason: 'stop' | 'tool_calls' | 'length' | 'error';
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface ConversationalAIProvider {
  /**
   * Send a chat completion request with optional tool definitions.
   */
  chat(messages: ChatMessage[], tools?: ToolDefinition[]): Promise<AIResponse>;

  /**
   * Check if the provider is available.
   */
  isAvailable(): Promise<boolean>;
}

export const LLM_PROVIDER = 'LLM_PROVIDER';
