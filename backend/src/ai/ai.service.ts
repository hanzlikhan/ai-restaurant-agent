import { Injectable, Inject, Logger } from '@nestjs/common';
import type {
  SpeechToTextProvider,
  TranscriptionResult,
} from './interfaces/stt-provider.interface';
import { STT_PROVIDER } from './interfaces/stt-provider.interface';
import type {
  ConversationalAIProvider,
  ChatMessage,
  ToolDefinition,
  AIResponse,
} from './interfaces/conversational-ai-provider.interface';
import { LLM_PROVIDER } from './interfaces/conversational-ai-provider.interface';
import type { TextToSpeechProvider } from './interfaces/tts-provider.interface';
import { TTS_PROVIDER } from './interfaces/tts-provider.interface';

/**
 * AI Service — Orchestration Facade
 *
 * This service orchestrates STT → LLM → TTS flow.
 * Business logic callers use this service, never the providers directly.
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(STT_PROVIDER) private readonly sttProvider: SpeechToTextProvider,
    @Inject(LLM_PROVIDER)
    private readonly llmProvider: ConversationalAIProvider,
    @Inject(TTS_PROVIDER) private readonly ttsProvider: TextToSpeechProvider,
  ) {}

  async transcribe(
    audio: Buffer,
    language?: string,
  ): Promise<TranscriptionResult> {
    const available = await this.sttProvider.isAvailable();
    if (!available) {
      this.logger.warn('STT provider unavailable');
      return { text: '' };
    }
    return this.sttProvider.transcribe(audio, { language });
  }

  async chat(
    messages: ChatMessage[],
    tools?: ToolDefinition[],
  ): Promise<AIResponse> {
    const available = await this.llmProvider.isAvailable();
    if (!available) {
      this.logger.warn('LLM provider unavailable');
      return {
        content: 'AI service is currently unavailable. Please try again later.',
        finishReason: 'error',
      };
    }
    return this.llmProvider.chat(messages, tools);
  }

  isTTSClientSide(): boolean {
    return this.ttsProvider.isClientSide();
  }

  async synthesize(text: string, language?: string): Promise<Buffer | null> {
    return this.ttsProvider.synthesize(text, { language });
  }

  async getProviderStatus() {
    const [sttAvailable, llmAvailable, ttsAvailable] = await Promise.all([
      this.sttProvider.isAvailable(),
      this.llmProvider.isAvailable(),
      this.ttsProvider.isAvailable(),
    ]);

    return {
      stt: { available: sttAvailable, provider: 'Groq Whisper' },
      llm: { available: llmAvailable, provider: 'Groq Llama 3 + Google Gemini (Multi-LLM Failover)' },
      tts: {
        available: ttsAvailable,
        provider: 'Browser Web Speech API',
        clientSide: this.ttsProvider.isClientSide(),
      },
    };
  }
}
