/* eslint-disable @typescript-eslint/no-unused-vars */
import { Injectable } from '@nestjs/common';
import type {
  TextToSpeechProvider,
  TTSOptions,
} from '../interfaces/tts-provider.interface';

/**
 * Browser TTS Provider
 *
 * TTS is handled client-side via the Web Speech API (SpeechSynthesis).
 * This provider exists as a placeholder so the AI module knows that
 * TTS is client-side and returns text instead of audio buffers.
 *
 * To upgrade to server-side TTS, implement a new provider (e.g.,
 * GoogleTTSProvider) and swap via the AI module's dependency injection.
 */
@Injectable()
export class BrowserTTSProvider implements TextToSpeechProvider {
  async synthesize(
    _text: string,
    _options?: TTSOptions,
  ): Promise<Buffer | null> {
    return Promise.resolve(null);
  }

  async isAvailable(): Promise<boolean> {
    return Promise.resolve(true);
  }

  isClientSide(): boolean {
    return true;
  }
}
