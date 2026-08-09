"use client";

import React, { useState, useEffect, useRef, useCallback, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, VoiceAgentResponsePayload } from "@/lib/api";
import { UIAction } from "@/types";
import { useSpeechSynthesis } from "@/lib/useSpeechSynthesis";
import { useToast } from "@/components/ui/Toast";

export function GlobalVoiceControl() {
  const router = useRouter();
  const { showToast } = useToast();
  const { speak, stop: stopTTS } = useSpeechSynthesis();

  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"mixed" | "en" | "ur">("mixed");
  const [messages, setMessages] = useState<
    Array<{ id: string; sender: "user" | "agent"; text: string; isUrdu?: boolean }>
  >([]);
  const [agentState, setAgentState] = useState<string>("IDLE");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  // Start voice session when widget opens
  const initializeSession = useCallback(async () => {
    if (sessionId) return;
    try {
      setProcessing(true);
      const res = await api.startVoiceSession(preferredLanguage);
      setSessionId(res.sessionId);
      setAgentState(res.agentState);

      // Check if logged-in customer exists in localStorage
      let customerContext = "";
      if (typeof window !== "undefined") {
        const saved = localStorage.getItem("desi_dhaba_customer");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.name && parsed.phone) {
              customerContext = ` (Customer Signed In: ${parsed.name}, Phone: ${parsed.phone})`;
              // Pass logged-in profile context to agent
              api.sendTextTurn(res.sessionId, `System context: Customer is signed in as ${parsed.name}, phone ${parsed.phone}, address ${parsed.address || 'none'}.`, preferredLanguage).catch(() => {});
            }
          } catch {}
        }
      }

      setMessages([
        {
          id: `init-${Date.now()}`,
          sender: "agent",
          text: res.greetingText + customerContext,
          isUrdu: /[\u0600-\u06FF]/.test(res.greetingText),
        },
      ]);
    } catch {
      showToast("Voice Agent", "error", "Failed to connect to AI Voice Agent server.");
    } finally {
      setProcessing(false);
    }
  }, [sessionId, preferredLanguage, showToast]);

  const toggleWidget = () => {
    if (!isOpen && !sessionId) {
      initializeSession();
    }
    setIsOpen((prev) => !prev);
  };

  // Dispatch UI Actions executed by the agent
  const handleUIActions = useCallback(
    (actions?: UIAction[]) => {
      if (!actions || actions.length === 0) return;

      actions.forEach((action) => {
        if (action.type === "NAVIGATE" && action.payload.path) {
          showToast("Voice Navigation", "info", `Navigating to ${action.payload.label || action.payload.path}`);
          router.push(action.payload.path);
        } else if (action.type === "TOGGLE_UI") {
          const { element, open } = action.payload;
          if (element === "CART_DRAWER") {
            window.dispatchEvent(new CustomEvent("toggle-cart-drawer", { detail: { open } }));
            showToast("Voice Action", "success", open ? "Opening Cart Slide-over Drawer..." : "Closing Cart Drawer");
          } else if (element === "ORDER_TRACKER") {
            window.dispatchEvent(new CustomEvent("toggle-order-tracker", { detail: { open } }));
            showToast("Voice Action", "success", "Opening Order Tracker View");
          } else if (element === "CUSTOMER_LOGIN") {
            window.dispatchEvent(new CustomEvent("toggle-customer-login", { detail: { open: true } }));
            showToast("Customer Sign In Required", "warning", "Please sign in or enter your name & phone number to place your order.");
          }
        } else if (action.type === "ADMIN_ACTION") {
          const { action: adminAct, targetId, value } = action.payload;
          if (adminAct === "TOGGLE_STOCK" && targetId) {
            api.toggleMenuItemAvailability(targetId, value === "true")
              .then(() => {
                showToast("Admin Voice Control", "success", `Updated stock availability for dish`);
                window.dispatchEvent(new CustomEvent("refresh-admin-menu"));
              })
              .catch((err) => showToast("Admin Action Failed", "error", err.message));
          } else if (adminAct === "UPDATE_ORDER_STATUS" && targetId && value) {
            api.updateOrderStatus(targetId, value)
              .then(() => {
                showToast("Admin Voice Control", "success", `Order ${targetId} status updated to ${value}`);
                window.dispatchEvent(new CustomEvent("refresh-admin-orders"));
              })
              .catch((err) => showToast("Admin Action Failed", "error", err.message));
          }
        }
      });
    },
    [router, showToast],
  );

  const processResponse = useCallback(
    (res: VoiceAgentResponsePayload) => {
      const responseText =
        res.agentResponseText ||
        res.responseText ||
        "I am ready to assist with your order or application navigation.";
      const isUrdu = /[\u0600-\u06FF]/.test(responseText);

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          sender: "agent",
          text: responseText,
          isUrdu,
        },
      ]);

      if (res.agentState) {
        setAgentState(res.agentState);
      }

      // Sync backend cart calculation into frontend cart state
      if (res.currentOrder?.items && res.currentOrder.items.length > 0) {
        window.dispatchEvent(
          new CustomEvent("sync-voice-cart", {
            detail: { items: res.currentOrder.items },
          }),
        );
        window.dispatchEvent(new CustomEvent("toggle-cart-drawer", { detail: { open: true } }));
      }

      // If order was confirmed and created
      if (res.orderId) {
        window.dispatchEvent(
          new CustomEvent("sync-voice-order-created", {
            detail: { orderId: res.orderId },
          }),
        );
      }

      // Execute returned UI Actions
      handleUIActions(res.uiActions);

      // Speak agent response
      speak(responseText);
    },
    [speak, handleUIActions],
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
        id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        sender: "user",
        text: userText,
        isUrdu: isUrduUser,
      },
    ]);

    try {
      setProcessing(true);
      const res = await api.sendTextTurn(sessionId, userText, preferredLanguage);
      processResponse(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Turn processing failed";
      showToast("Voice Agent Error", "error", msg);
    } finally {
      setProcessing(false);
    }
  };

  const fallbackMediaRecorderUpload = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });

        try {
          setProcessing(true);
          const res = await api.sendAudioTurn(sessionId!, audioBlob, preferredLanguage);

          const isUrduTranscribed = /[\u0600-\u06FF]/.test(res.transcript);
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              sender: "user",
              text: res.transcript || "(Voice Command)",
              isUrdu: isUrduTranscribed,
            },
          ]);

          processResponse(res);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Audio turn failed";
          showToast("Voice Agent Error", "error", msg);
        } finally {
          setProcessing(false);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      showToast("Microphone Error", "error", "Could not access browser microphone permission.");
    }
  };

  const handleMicToggle = async () => {
    if (!sessionId || processing) return;

    if (isRecording) {
      stopTTS();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    // Try Web Speech API for real-time live browser transcription
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        stopTTS();
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = preferredLanguage === "ur" ? "ur-PK" : preferredLanguage === "en" ? "en-US" : "ur-PK";

        recognition.onstart = () => {
          setIsRecording(true);
          setAgentState("LISTENING");
        };

        recognition.onresult = async (event: any) => {
          const transcriptText = event.results[0][0]?.transcript || "";
          setIsRecording(false);

          if (!transcriptText.trim()) return;

          const isUrduUser = /[\u0600-\u06FF]/.test(transcriptText);
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              sender: "user",
              text: transcriptText,
              isUrdu: isUrduUser,
            },
          ]);

          try {
            setProcessing(true);
            const res = await api.sendTextTurn(sessionId, transcriptText, preferredLanguage);
            processResponse(res);
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Voice processing failed";
            showToast("Voice Agent Error", "error", msg);
          } finally {
            setProcessing(false);
          }
        };

        recognition.onerror = async () => {
          fallbackMediaRecorderUpload();
        };

        recognition.start();
        recognitionRef.current = recognition;
        return;
      } catch {
        // Fallback
      }
    }

    fallbackMediaRecorderUpload();
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Expanded Voice Agent Drawer */}
      {isOpen && (
        <div className="mb-4 w-[360px] sm:w-[400px] h-[500px] bg-neutral-900/95 backdrop-blur-xl border border-amber-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-300">
          {/* Header */}
          <div className="px-4 py-3 bg-neutral-800/80 border-b border-neutral-700/50 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
              </span>
              <span className="font-semibold text-amber-400 text-sm">Desi Dhaba AI Voice Agent</span>
            </div>

            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                {agentState}
              </span>
              <button
                onClick={() => setIsOpen(false)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg transition-colors"
                title="Minimize Voice Assistant"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Sub-Header: Language Preference Selector */}
          <div className="px-4 py-1.5 bg-neutral-950/80 border-b border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
            <span>Language Mode:</span>
            <div className="flex gap-1">
              <button
                onClick={() => setPreferredLanguage("mixed")}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  preferredLanguage === "mixed" ? "bg-amber-500 text-black font-bold" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                }`}
              >
                Auto / Mixed 🌐
              </button>
              <button
                onClick={() => setPreferredLanguage("en")}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  preferredLanguage === "en" ? "bg-amber-500 text-black font-bold" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                }`}
              >
                English 🇬🇧
              </button>
              <button
                onClick={() => setPreferredLanguage("ur")}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  preferredLanguage === "ur" ? "bg-amber-500 text-black font-bold" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                }`}
              >
                Urdu 🇵🇰
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin scrollbar-thumb-neutral-700">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-amber-600 text-white rounded-br-none shadow-md"
                      : "bg-neutral-800 text-neutral-100 border border-neutral-700/60 rounded-bl-none shadow"
                  } ${msg.isUrdu ? "font-serif text-right tracking-wide" : ""}`}
                  dir={msg.isUrdu ? "rtl" : "ltr"}
                >
                  {msg.text}
                </div>
                <span className="text-[10px] text-neutral-500 mt-1 px-1">
                  {msg.sender === "user" ? "You" : "AI Agent"}
                </span>
              </div>
            ))}
            {processing && (
              <div className="flex items-center space-x-2 text-amber-400 text-xs py-2 px-1">
                <svg className="animate-spin h-4 w-4 text-amber-500" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>AI Agent is executing command...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Controls Bar */}
          <form onSubmit={handleSendText} className="p-3 bg-neutral-800/90 border-t border-neutral-700/50 flex items-center space-x-2">
            <button
              type="button"
              onClick={handleMicToggle}
              disabled={processing}
              className={`p-2.5 rounded-xl transition-all flex items-center justify-center shrink-0 ${
                isRecording
                  ? "bg-red-600 text-white animate-pulse shadow-lg shadow-red-600/50"
                  : "bg-neutral-700 hover:bg-neutral-600 text-amber-400"
              }`}
              title={isRecording ? "Stop Listening" : "Push to Talk Voice Command"}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </button>

            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Voice or type command (e.g. Go to orders)..."
              disabled={processing}
              className="flex-1 bg-neutral-900 border border-neutral-700 text-white placeholder-neutral-500 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-amber-500"
            />

            <button
              type="submit"
              disabled={processing || !textInput.trim()}
              className="p-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-neutral-950 font-bold rounded-xl transition-colors shrink-0"
              title="Send Command"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Floating Microphone Trigger Button */}
      <button
        onClick={toggleWidget}
        className={`group relative flex items-center justify-center p-4 rounded-full shadow-2xl transition-all duration-300 hover:scale-105 ${
          isOpen
            ? "bg-amber-500 text-neutral-950 ring-4 ring-amber-500/30"
            : "bg-gradient-to-r from-amber-500 to-amber-600 text-neutral-950 hover:from-amber-400 hover:to-amber-500 ring-2 ring-amber-400/40"
        }`}
        title="Open Full Agentic AI Voice Assistant"
      >
        <span className="absolute -top-1 -right-1 flex h-4 w-4">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-400"></span>
        </span>

        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
          />
        </svg>

        <span className="hidden group-hover:block absolute right-full mr-3 px-3 py-1.5 bg-neutral-900 text-amber-400 text-xs font-semibold rounded-xl border border-amber-500/30 whitespace-nowrap shadow-xl">
          🎙️ Speak to Control App
        </span>
      </button>
    </div>
  );
}
