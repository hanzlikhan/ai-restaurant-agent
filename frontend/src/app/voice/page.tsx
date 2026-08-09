"use client";

import { useState, useEffect, useRef, FormEvent, useCallback } from "react";
import Link from "next/link";
import { api, VoiceStatusResponse } from "@/lib/api";
import { useAudioRecorder } from "@/lib/useAudioRecorder";
import { useSpeechSynthesis } from "@/lib/useSpeechSynthesis";
import type { VoiceSessionState, VoiceCartItem } from "@/types";
import { useToast } from "@/components/ui/Toast";

interface ChatMessage {
  id: string;
  sender: "user" | "agent";
  text: string;
  timestamp: string;
  isUrdu?: boolean;
}

export default function VoiceStudioPage() {
  const { showToast } = useToast();
  const { speak, isSpeaking, stop: stopTTS } = useSpeechSynthesis();
  const { isRecording, recordingTime, startRecording, stopRecording } = useAudioRecorder();

  const [language, setLanguage] = useState<"en" | "ur" | "mixed">("mixed");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionState, setSessionState] = useState<VoiceSessionState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatusResponse | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Load Voice Status & Start Session
  useEffect(() => {
    async function initSession() {
      try {
        const status = await api.getVoiceStatus().catch(() => null);
        setVoiceStatus(status);

        const newSession = await api.startVoiceSession(language);
        setSessionId(newSession.sessionId);
        setSessionState({
          agentState: newSession.agentState,
          cartItems: [],
          orderType: "DELIVERY",
          language: newSession.language,
        });

        // Add greeting message
        const isUrduGreeting = newSession.greetingText.includes("السلام");
        setMessages([
          {
            id: "greeting",
            sender: "agent",
            text: newSession.greetingText,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            isUrdu: isUrduGreeting,
          },
        ]);

        // Speak greeting text
        speak(newSession.greetingText);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Initialization failed";
        showToast("Voice Studio Initialization Error", "error", msg);
      }
    }
    initSession();
  }, [language, showToast, speak]);

  const processAgentResponse = useCallback(
    (text: string, stateUpdate?: VoiceSessionState) => {
      const isUrduText = /[\u0600-\u06FF]/.test(text);

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          sender: "agent",
          text,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          isUrdu: isUrduText,
        },
      ]);

      if (stateUpdate) {
        setSessionState(stateUpdate);
      }

      // Speak agent response
      speak(text);
    },
    [speak],
  );

  const handleSendText = async (e: FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || !sessionId || processing) return;

    const userText = textInput.trim();
    setTextInput("");
    stopTTS();

    const isUrduUser = /[\u0600-\u06FF]/.test(userText);
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        sender: "user",
        text: userText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isUrdu: isUrduUser,
      },
    ]);

    try {
      setProcessing(true);
      const res = await api.sendTextTurn(sessionId, userText, language);
      const responseText = res.agentResponseText || res.responseText || "Our menu includes Chicken Biryani, Karahi, Zinger Burgers, and Beverages. What would you like to order?";
      processAgentResponse(responseText, res.sessionState);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Turn failed";
      showToast("Error processing turn", "error", msg);
    } finally {
      setProcessing(false);
    }
  };

  const handleMicToggle = async () => {
    if (!sessionId || processing) return;

    if (isRecording) {
      // Stop recording and send audio turn
      stopTTS();
      const audioBlob = await stopRecording();
      if (!audioBlob) return;

      try {
        setProcessing(true);
        const res = await api.sendAudioTurn(sessionId, audioBlob, language);

        // Add user transcribed message
        const isUrduTranscribed = /[\u0600-\u06FF]/.test(res.transcript);
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            sender: "user",
            text: res.transcript || "(Audio input)",
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            isUrdu: isUrduTranscribed,
          },
        ]);

        const responseText = res.agentResponseText || res.responseText || "Our menu includes Chicken Biryani, Karahi, Zinger Burgers, and Beverages. What would you like to order?";
        processAgentResponse(responseText, res.sessionState);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Audio turn failed";
        showToast("Speech Recognition Error", "error", msg);
      } finally {
        setProcessing(false);
      }
    } else {
      // Start recording
      stopTTS();
      await startRecording();
    }
  };

  const cartSubtotal = sessionState?.cartItems?.reduce(
    (sum: number, item: VoiceCartItem) => sum + item.unitPrice * item.quantity,
    0,
  ) || 0;
  const deliveryFee = sessionState?.orderType === "DELIVERY" ? 100 : 0;
  const cartTotal = cartSubtotal + deliveryFee;

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-text-primary)] flex flex-col font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/90 backdrop-blur-md px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-500)] text-black flex items-center justify-center font-extrabold text-sm">
              D
            </div>
            <span className="font-extrabold text-sm sm:text-base text-white">
              Desi Dhaba
            </span>
          </Link>
          <span className="text-[var(--color-border)]">|</span>
          <h1 className="font-bold text-xs sm:text-sm text-[var(--color-accent-400)] flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            AI Voice Agent Studio
          </h1>
        </div>

        {/* Top Controls: Language Switcher & Status Badges */}
        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-1 bg-[var(--color-surface)] p-1 rounded-xl border border-[var(--color-border)] font-semibold">
            {(["mixed", "ur", "en"] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                className={`px-3 py-1 rounded-lg text-xs transition-all ${
                  language === lang
                    ? "bg-[var(--color-primary-500)] text-black font-bold shadow-md"
                    : "text-[var(--color-text-muted)] hover:text-white"
                }`}
              >
                {lang === "mixed" ? "Mixed" : lang === "ur" ? "اردو" : "English"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[10px] font-mono font-bold text-[var(--color-success)]">
            <span className="w-2 h-2 rounded-full bg-[var(--color-success)] animate-pulse" />
            {voiceStatus ? voiceStatus.stt?.provider : "Whisper Active"}
          </div>

          <Link href="/admin" className="btn-secondary text-xs py-1.5 px-3 hidden md:inline-flex">
            Admin Panel
          </Link>
        </div>
      </header>

      {/* Studio Workspace Layout (Two-Column Grid) */}
      <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden">
        {/* Left Column: Chat Conversation Stream & Inputs (8 Cols) */}
        <div className="lg:col-span-8 flex flex-col glass-card overflow-hidden h-[calc(100vh-140px)]">
          {/* Stream Header */}
          <div className="p-4 border-b border-[var(--color-border)] bg-[var(--color-surface-card)]/50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[var(--color-text-primary)]">Conversation Log</span>
              {sessionState && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[var(--color-primary-500)]/15 text-[var(--color-primary-400)] border border-[var(--color-primary-500)]/30">
                  State: {sessionState.agentState}
                </span>
              )}
            </div>
            {isSpeaking && (
              <span className="text-[11px] text-[var(--color-accent-400)] font-semibold animate-pulse flex items-center gap-1.5">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.287a6 6 0 010 7.427M13.812 10.939a3 3 0 010 2.122M11.161 12H3.75v-2.25h7.411z" />
                </svg>
                Agent Speaking (Web Speech API)
              </span>
            )}
          </div>

          {/* Conversation Bubble Stream */}
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] p-4 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-lg transition-all ${
                    msg.sender === "user"
                      ? "bg-gradient-to-tr from-[var(--color-primary-600)] to-[var(--color-primary-500)] text-black rounded-tr-none font-medium"
                      : "bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-text-primary)] rounded-tl-none"
                  }`}
                  dir={msg.isUrdu ? "rtl" : "ltr"}
                >
                  <p className={msg.isUrdu ? "font-semibold text-right" : ""}>{msg.text}</p>
                </div>
                <span className="text-[10px] text-[var(--color-text-muted)] font-mono mt-1 px-1">
                  {msg.sender === "user" ? "Customer" : "AI Agent"} • {msg.timestamp}
                </span>
              </div>
            ))}

            {processing && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-border)] text-xs text-[var(--color-primary-400)] w-max animate-pulse">
                <div className="w-2 h-2 rounded-full bg-[var(--color-primary-400)] animate-ping" />
                Processing Speech & Authoritative DB Calculations...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Controls Bar: Push to Talk & Text Input */}
          <div className="p-4 border-t border-[var(--color-border)] bg-[var(--color-surface-card)] space-y-3">
            {/* Audio Waveform Indicator */}
            {isRecording && (
              <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-mono font-bold animate-pulse">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  Recording Audio... ({recordingTime}s)
                </span>
                <span>Speak Now in Urdu or English</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              {/* Push to Talk Button */}
              <button
                onClick={handleMicToggle}
                disabled={processing}
                className={`p-3.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-lg ${
                  isRecording
                    ? "bg-red-500 text-white animate-pulse"
                    : "btn-accent"
                }`}
                title={isRecording ? "Stop Recording" : "Push to Talk"}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                </svg>
                <span className="hidden sm:inline">
                  {isRecording ? "Stop Recording" : "Push to Talk"}
                </span>
              </button>

              {/* Text Input Fallback Form */}
              <form onSubmit={handleSendText} className="flex-1 flex gap-2">
                <input
                  type="text"
                  className="input-field text-xs py-3 px-4 flex-1"
                  placeholder="Type message turn (e.g. 2 chicken biryani delivery)..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={processing}
                />
                <button
                  type="submit"
                  disabled={processing || !textInput.trim()}
                  className="btn-primary text-xs px-5 py-3 flex items-center gap-1.5"
                >
                  <span>Send</span>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                  </svg>
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Right Column: Live Order Calculation Panel (4 Cols) */}
        <div className="lg:col-span-4 glass-card p-5 flex flex-col justify-between h-[calc(100vh-140px)] overflow-y-auto space-y-6">
          <div>
            <div className="flex justify-between items-center border-b border-[var(--color-border)] pb-3 mb-4">
              <h3 className="font-extrabold text-sm text-[var(--color-text-primary)]">
                Authoritative Cart State
              </h3>
              <span className="text-[10px] font-mono text-[var(--color-text-muted)]">
                PostgreSQL Calc
              </span>
            </div>

            {/* Cart Items */}
            {!sessionState?.cartItems || sessionState.cartItems.length === 0 ? (
              <div className="py-12 text-center text-[var(--color-text-muted)] text-xs">
                No items added to basket yet. Speak your order to the AI Agent!
              </div>
            ) : (
              <div className="space-y-2.5">
                {sessionState.cartItems.map((item: VoiceCartItem) => (
                  <div
                    key={item.menuItemId}
                    className="p-3 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-border)] flex justify-between items-center text-xs"
                  >
                    <div>
                      <span className="font-bold text-[var(--color-text-primary)] block">
                        {item.name}
                      </span>
                      <span className="text-[10px] text-[var(--color-text-muted)]">
                        {item.quantity} x Rs. {item.unitPrice}
                      </span>
                    </div>
                    <span className="font-bold text-[var(--color-primary-400)]">
                      Rs. {item.unitPrice * item.quantity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customer Info Summary */}
          {sessionState?.customerInfo && (
            <div className="p-3.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-xs space-y-1.5">
              <span className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider block">
                Collected Customer Info
              </span>
              <p><span className="text-[var(--color-text-muted)]">Name:</span> <span className="font-semibold">{sessionState.customerInfo.name || "N/A"}</span></p>
              <p><span className="text-[var(--color-text-muted)]">Phone:</span> <span className="font-mono">{sessionState.customerInfo.phone || "N/A"}</span></p>
              {sessionState.customerInfo.deliveryAddress && (
                <p><span className="text-[var(--color-text-muted)]">Address:</span> <span className="font-medium">{sessionState.customerInfo.deliveryAddress}</span></p>
              )}
            </div>
          )}

          {/* Authoritative Totals Breakdown */}
          <div className="p-4 rounded-xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] space-y-2 text-xs">
            <div className="flex justify-between text-[var(--color-text-muted)]">
              <span>Subtotal</span>
              <span>Rs. {cartSubtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[var(--color-text-muted)]">
              <span>Delivery Fee ({sessionState?.orderType || "DELIVERY"})</span>
              <span>Rs. {deliveryFee.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-[var(--color-success)] pt-2 border-t border-[var(--color-border)]">
              <span>Total Amount</span>
              <span>Rs. {cartTotal.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
