"use client";

import { useState, useCallback, useEffect } from "react";

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasUrduVoice, setHasUrduVoice] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const checkVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        const urduVoice = voices.some(
          (v) => v.lang.includes("ur") || v.lang.includes("ur-PK") || v.name.toLowerCase().includes("urdu"),
        );
        setHasUrduVoice(urduVoice);
      };

      checkVoices();
      window.speechSynthesis.onvoiceschanged = checkVoices;
    }
  }, []);

  const speak = useCallback((text: string, language = "mixed") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) {
      return;
    }

    // Cancel active speech before starting new utterance
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();

    // Determine target language code
    const isUrdu =
      language === "ur" ||
      /[\u0600-\u06FF]/.test(text); // Check if text contains Arabic/Urdu script

    if (isUrdu) {
      const urduVoice = voices.find(
        (v) => v.lang.includes("ur") || v.lang.includes("ur-PK") || v.name.toLowerCase().includes("urdu"),
      );
      if (urduVoice) {
        utterance.voice = urduVoice;
        utterance.lang = "ur-PK";
      } else {
        utterance.lang = "ur-PK"; // Browser fallback
      }
    } else {
      const englishVoice = voices.find(
        (v) => v.lang.includes("en-US") || v.lang.includes("en-GB"),
      );
      if (englishVoice) {
        utterance.voice = englishVoice;
      }
      utterance.lang = "en-US";
    }

    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }, []);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, []);

  return {
    isSpeaking,
    hasUrduVoice,
    speak,
    stop,
  };
}
