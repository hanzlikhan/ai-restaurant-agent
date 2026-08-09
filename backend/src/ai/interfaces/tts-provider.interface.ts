/**
 * Text-to-Speech Provider Interface
 *
 * Abstracts TTS functionality. For the free tier, TTS runs client-side
 * via the Web Speech API. This interface exists so a server-side provider
 * (Google, Azure, ElevenLabs) can be added later without changing the flow.
 */
export interface TTSOptions {
  language?: string;
  voice?: string;
  speed?: number;
}

export interface TextToSpeechProvider {
  /**
   * Convert text to speech audio.
   * @returns Audio buffer (WAV/MP3) or null if handled client-side.
   */
  synthesize(text: string, options?: TTSOptions): Promise<Buffer | null>;

  /**
   * Check if the provider is available.
   */
  isAvailable(): Promise<boolean>;

  /**
   * Whether this provider runs client-side (e.g., Web Speech API).
   * If true, the backend returns text and the client handles synthesis.
   */
  isClientSide(): boolean;
}

export const TTS_PROVIDER = 'TTS_PROVIDER';
