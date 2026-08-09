import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  SpeechToTextProvider,
  TranscriptionResult,
} from '../interfaces/stt-provider.interface';

interface GroqSTTResponse {
  text?: string;
  language?: string;
  duration?: number;
}

@Injectable()
export class GroqSTTProvider implements SpeechToTextProvider {
  private readonly logger = new Logger(GroqSTTProvider.name);
  private readonly apiKey: string;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('groq.apiKey') || '';
    this.model =
      this.configService.get<string>('groq.sttModel') ||
      'whisper-large-v3-turbo';
  }

  async transcribe(
    audio: Buffer,
    options?: { language?: string; prompt?: string },
  ): Promise<TranscriptionResult> {
    if (!this.apiKey) {
      this.logger.warn('Groq API key not configured — STT unavailable');
      return { text: '', language: options?.language };
    }

    try {
      const formData = new FormData();
      const blob = new Blob([new Uint8Array(audio)], { type: 'audio/webm' });
      formData.append('file', blob, 'audio.webm');
      formData.append('model', this.model);
      formData.append('response_format', 'verbose_json');

      if (options?.language && options.language !== 'mixed' && options.language.length === 2) {
        formData.append('language', options.language);
      }
      if (options?.prompt) {
        formData.append('prompt', options.prompt);
      }

      const response = await fetch(
        'https://api.groq.com/openai/v1/audio/transcriptions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: formData,
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(`Groq STT error (${response.status}): ${errorText}`);

        if (response.status === 429) {
          this.logger.warn('Groq STT rate limit reached — quota exhausted');
        }

        return { text: '', language: options?.language };
      }

      const data = (await response.json()) as GroqSTTResponse;

      return {
        text: data.text || '',
        language: data.language,
        duration: data.duration,
      };
    } catch (error) {
      this.logger.error('Groq STT request failed', error);
      return { text: '', language: options?.language };
    }
  }

  async isAvailable(): Promise<boolean> {
    return Promise.resolve(!!this.apiKey);
  }
}
