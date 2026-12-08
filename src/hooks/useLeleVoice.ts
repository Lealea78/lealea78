import { useCallback, useEffect, useRef, useState } from "react";
import {
  base64Pcm16ToFloat32,
  float32ToPcm16Base64,
} from "../lib/audioUtils";

export type LanguageCode = "fr" | "en" | "es" | "pt" | "ko";

export interface TranscriptEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export type VoiceStatus = "idle" | "connecting" | "connected" | "error";

export function useLeleVoice() {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [language, setLanguageState] = useState<LanguageCode>("fr");
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const isReadyRef = useRef<boolean>(false);
  const lastSpeakerRef = useRef<"user" | "assistant" | null>(null);
  const pendingPromptRef = useRef<string | null>(null);
  const languageRef = useRef<LanguageCode>("fr");

  const stopPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsSpeaking(false);
  }, []);

  const cleanupResources = useCallback(() => {
    isReadyRef.current = false;
    stopPlayback();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      sourceNodeRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    inputAnalyserRef.current = null;
    outputAnalyserRef.current = null;
    outputGainRef.current = null;
    lastSpeakerRef.current = null;

    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      wsRef.current.onclose = null;
      if (
        wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING
      ) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
  }, [stopPlayback]);

  useEffect(() => {
    return () => {
      cleanupResources();
    };
  }, [cleanupResources]);

  const appendTranscript = useCallback(
    (role: "user" | "assistant", chunk: string) => {
      const cleaned = chunk;
      if (!cleaned) return;

      setTranscript((prev) => {
        if (lastSpeakerRef.current === role && prev.length > 0) {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          const needsSpace =
            last.text.length > 0 &&
            !last.text.endsWith(" ") &&
            !cleaned.startsWith(" ") &&
            !/^[.,!?;:'"’)\]]/.test(cleaned);
          updated[updated.length - 1] = {
            ...last,
            text: last.text + (needsSpace ? " " : "") + cleaned,
          };
          return updated;
        }
        lastSpeakerRef.current = role;
        return [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            role,
            text: cleaned.trimStart(),
          },
        ];
      });
    },
    []
  );

  const playPcmChunk = useCallback((base64Data: string) => {
    const outputCtx = outputCtxRef.current;
    const outputGain = outputGainRef.current;
    if (!outputCtx || !outputGain) return;

    if (outputCtx.state === "suspended") {
      outputCtx.resume().catch(() => {});
    }

    const float32 = base64Pcm16ToFloat32(base64Data);
    const buffer = outputCtx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(new Float32Array(float32), 0);

    const source = outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outputGain);

    const now = outputCtx.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now + 0.025;
    }

    const startTime = nextStartTimeRef.current;
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsSpeaking(false);
      }
    };

    source.start(startTime);
  }, []);

  const startSession = useCallback(
    async (opts?: { lang?: LanguageCode; initialPrompt?: string }) => {
      cleanupResources();
      setErrorMessage(null);
      setStatus("connecting");

      const targetLang = opts?.lang ?? languageRef.current;
      languageRef.current = targetLang;
      setLanguageState(targetLang);

      pendingPromptRef.current = opts?.initialPrompt ?? null;

      try {
        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        await inputCtx.resume();
        await outputCtx.resume();

        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;

        const outputAnalyser = outputCtx.createAnalyser();
        outputAnalyser.fftSize = 512;
        const outputGain = outputCtx.createGain();
        outputGain.gain.value = 1;
        outputGain.connect(outputAnalyser);
        outputAnalyser.connect(outputCtx.destination);
        outputAnalyserRef.current = outputAnalyser;
        outputGainRef.current = outputGain;

        let stream: MediaStream | null = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          streamRef.current = stream;

          const inputSource = inputCtx.createMediaStreamSource(stream);
          sourceNodeRef.current = inputSource;

          const inputAnalyser = inputCtx.createAnalyser();
          inputAnalyser.fftSize = 512;
          inputAnalyserRef.current = inputAnalyser;

          const processor = inputCtx.createScriptProcessor(2048, 1, 1);
          processorRef.current = processor;

          const silentGain = inputCtx.createGain();
          silentGain.gain.value = 0;

          inputSource.connect(inputAnalyser);
          inputAnalyser.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(inputCtx.destination);

          processor.onaudioprocess = (event) => {
            if (!isReadyRef.current || isMutedRef.current) return;
            const ws = wsRef.current;
            if (!ws || ws.readyState !== WebSocket.OPEN) return;

            const channelData = event.inputBuffer.getChannelData(0);
            const audio = float32ToPcm16Base64(channelData);
            ws.send(JSON.stringify({ type: "audio", audio }));
          };
        } catch {
          // Allow text-only fallback if microphone access is unavailable or denied
          isMutedRef.current = true;
          setIsMuted(true);
        }

        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const skipGreeting = pendingPromptRef.current ? "&skipGreeting=1" : "";
        const wsUrl = `${protocol}//${window.location.host}/live?lang=${encodeURIComponent(
          targetLang
        )}&voice=Charon${skipGreeting}`;

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data as string) as {
              type?: string;
              data?: string;
              text?: string;
              message?: string;
            };

            if (msg.type === "ready") {
              isReadyRef.current = true;
              setStatus("connected");
              if (pendingPromptRef.current) {
                const prompt = pendingPromptRef.current;
                pendingPromptRef.current = null;
                lastSpeakerRef.current = null;
                appendTranscript("user", prompt);
                lastSpeakerRef.current = null;
                ws.send(JSON.stringify({ type: "text", text: prompt }));
              }
            } else if (msg.type === "audio" && msg.data) {
              playPcmChunk(msg.data);
            } else if (msg.type === "inputTranscript" && msg.text) {
              appendTranscript("user", msg.text);
            } else if (msg.type === "outputTranscript" && msg.text) {
              appendTranscript("assistant", msg.text);
            } else if (msg.type === "interrupted") {
              stopPlayback();
              lastSpeakerRef.current = null;
            } else if (msg.type === "turnComplete") {
              lastSpeakerRef.current = null;
            } else if (msg.type === "error") {
              setErrorMessage(
                msg.message ?? "Unable to establish voice connection."
              );
              setStatus("error");
              cleanupResources();
            } else if (msg.type === "closed") {
              cleanupResources();
              setStatus("idle");
            }
          } catch {
            // Ignore unparseable messages
          }
        };

        ws.onerror = () => {
          setErrorMessage("WebSocket connection error. Please try again.");
          setStatus("error");
          cleanupResources();
        };

        ws.onclose = () => {
          if (isReadyRef.current) {
            cleanupResources();
            setStatus("idle");
          }
        };
      } catch (err) {
        cleanupResources();
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not initialize audio session."
        );
        setStatus("error");
      }
    },
    [appendTranscript, cleanupResources, playPcmChunk, stopPlayback]
  );

  const stopSession = useCallback(() => {
    cleanupResources();
    setStatus("idle");
    setErrorMessage(null);
  }, [cleanupResources]);

  const toggleMute = useCallback(() => {
    if (!streamRef.current) return;
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    setIsMuted(next);
  }, []);

  const changeLanguage = useCallback(
    (nextLang: LanguageCode) => {
      languageRef.current = nextLang;
      setLanguageState(nextLang);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && isReadyRef.current) {
        lastSpeakerRef.current = null;
        ws.send(JSON.stringify({ type: "setLanguage", lang: nextLang }));
      }
    },
    []
  );

  const sendTextPrompt = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && isReadyRef.current) {
        lastSpeakerRef.current = null;
        appendTranscript("user", trimmed);
        lastSpeakerRef.current = null;
        ws.send(JSON.stringify({ type: "text", text: trimmed }));
      } else {
        startSession({ lang: languageRef.current, initialPrompt: trimmed });
      }
    },
    [appendTranscript, startSession]
  );

  const clearTranscript = useCallback(() => {
    lastSpeakerRef.current = null;
    setTranscript([]);
  }, []);

  return {
    status,
    language,
    isMuted,
    isSpeaking,
    errorMessage,
    transcript,
    inputAnalyserRef,
    outputAnalyserRef,
    startSession,
    stopSession,
    toggleMute,
    changeLanguage,
    sendTextPrompt,
    clearTranscript,
  };
}
