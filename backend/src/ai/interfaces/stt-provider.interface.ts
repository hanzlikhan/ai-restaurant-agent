/**
 * Speech-to-Text Provider Interface
 *
 * Abstracts STT functionality so any provider (Groq Whisper, Google, Azure,
 * local Whisper, etc.) can be swapped without touching business logic.
 */
export interface TranscriptionResult {
  text: string;
  language?: string;
  confidence?: number;
  duration?: number;
}

export interface SpeechToTextProvider {
  /**
   * Transcribe audio to text.
   * @param audio - Raw audio buffer
   * @param options - Optional configuration
   * @returns Transcription result with text and metadata
   */
  transcribe(
    audio: Buffer,
    options?: {
      language?: string;
      prompt?: string;
    },
  ): Promise<TranscriptionResult>;

  /**
   * Check if the provider is available (API key set, quota remaining, etc.)
   */
  isAvailable(): Promise<boolean>;
}

export const STT_PROVIDER = 'STT_PROVIDER';
