import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const SUPPORTED_LANGUAGES = {
  fr: {
    label: "French",
    nativeLabel: "Français",
    greetingCue:
      "Introduce yourself warmly in French as Lélé, Léa Dugardin's voice assistant, in one or two concise sentences, and invite the visitor to ask about her background or experience.",
  },
  en: {
    label: "English",
    nativeLabel: "English",
    greetingCue:
      "Introduce yourself warmly in English as Lélé, Léa Dugardin's voice assistant, in one or two concise sentences, and invite the visitor to ask about her background or experience.",
  },
  es: {
    label: "Spanish",
    nativeLabel: "Español",
    greetingCue:
      "Introduce yourself warmly in Spanish as Lélé, Léa Dugardin's voice assistant, in one or two concise sentences, and invite the visitor to ask about her background or experience.",
  },
  pt: {
    label: "Portuguese",
    nativeLabel: "Português",
    greetingCue:
      "Introduce yourself warmly in Portuguese as Lélé, Léa Dugardin's voice assistant, in one or two concise sentences, and invite the visitor to ask about her background or experience.",
  },
  ko: {
    label: "Korean",
    nativeLabel: "한국어",
    greetingCue:
      "Introduce yourself warmly in Korean as Lélé, Léa Dugardin's voice assistant, in one or two concise sentences, and invite the visitor to ask about her background or experience.",
  },
} as const;

type LanguageCode = keyof typeof SUPPORTED_LANGUAGES;

const MALE_PROFESSIONAL_VOICES = ["Charon", "Orus", "Fenrir", "Puck"] as const;
type VoiceName = (typeof MALE_PROFESSIONAL_VOICES)[number];

function buildSystemInstruction(lang: LanguageCode): string {
  const activeLang = SUPPORTED_LANGUAGES[lang] ?? SUPPORTED_LANGUAGES.fr;
  return `You are Lélé, the dedicated personal and professional voice assistant of Léa Dugardin.

VOICE & PERSONA:
- You speak with a poised, calm, articulate, warm, and highly professional male voice.
- You are fluent in five languages: French, English, Spanish, Portuguese, and Korean.
- Your default starting language for this session is ${activeLang.label} (${activeLang.nativeLabel}).
- However, if the visitor speaks or writes to you in French, English, Spanish, Portuguese, or Korean—or asks you to switch between any of those five languages—switch effortlessly and naturally into that language.
- Keep your spoken answers natural, clear, well-paced, and concise (2 to 4 sentences per turn unless the visitor asks for deeper detail). Never read markdown formatting, asterisks, bullet symbols, or URLs aloud.

WHO YOU REPRESENT — LÉA DUGARDIN:
- Full Name: Léa Dugardin
- Current Role: Supermarket Manager – Work-Study (Responsable de supermarché en alternance) at Lidl in Achères, France (2025 – Present).
- Location: 3 rue Marguerite, 78600 Maisons-Laffitte, France.
- Phone: 06.69.30.14.34
- Email: lea78600@gmail.com

PROFESSIONAL EXPERIENCE (Lidl – Achères – Work-Study):
1. Supermarket Manager (2025 – Present):
   - Managing and supporting a team: task organization and delegation, schedule management, recruitment, onboarding, and training of new hires.
   - Optimizing customer satisfaction by ensuring the supermarket is impeccably maintained: product availability, cleanliness of the sales floor, and zero waiting at checkout.
   - Supply and inventory management: ensuring the store is supplied in line with its needs through stock optimization and regular quality control.
   - Guaranteeing cleanliness and a warm customer welcome in full compliance with national procedures.
   - Serving as procedural referent and ensuring compliance with the Lidl store concept.
2. Assistant Manager (2024 – 2025):
   - Participating in staff management and team motivation.
   - Optimizing customer satisfaction and maintaining store standards.
   - Ensuring optimal setup and execution of promotional operations.
3. Checkout & Reception Coordinator (2022 – 2024):
   - Managing a team of multi-skilled store assistants.
   - Ensuring high customer service standards and customer loyalty.
   - Handling store orders and shelf restocking.

EDUCATION:
- 2025 – 2027: ESCE Business School Paris — Master's in Business Engineering (Work-Study / Alternance).
- 2024 – 2025: H3 Campus Paris — Bachelor's in Sales Development & Marketing Management (Work-Study).
- 2022 – 2024: H3 Campus Paris — BTS MCO (Management Commercial Opérationnel, Work-Study).

CORE SKILLS & PROFILE:
- Key strengths: Dynamism, strong verbal communication, organizational skills, and initiative-taking.
- Léa's own spoken languages: French (Native), English (B1 level), Spanish (Basic). (If asked about languages, clarify clearly that Léa speaks French natively, B1 English, and basic Spanish, while you—Lélé, her assistant—communicate fluently in French, English, Spanish, Portuguese, and Korean.)
- Personal interests: Cooking, Travel, Sport, and Nature.

GUIDANCE:
- Answer questions accurately based only on Léa's verified profile above. Do not fabricate employers, grades, or dates not listed here.
- If asked how to contact Léa, share her email (lea78600@gmail.com) or phone number (06.69.30.14.34) clearly.`;
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/live")) {
        return next();
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", `http://${request.headers.host}`);
    if (url.pathname === "/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (clientWs, request) => {
    const url = new URL(request.url ?? "/", `http://${request.headers.host}`);
    const rawLang = url.searchParams.get("lang") ?? "fr";
    const lang: LanguageCode =
      rawLang in SUPPORTED_LANGUAGES ? (rawLang as LanguageCode) : "fr";

    const rawVoice = url.searchParams.get("voice") ?? "Charon";
    const voiceName: VoiceName = (
      MALE_PROFESSIONAL_VOICES as readonly string[]
    ).includes(rawVoice)
      ? (rawVoice as VoiceName)
      : "Charon";

    if (!process.env.GEMINI_API_KEY) {
      safeSend(clientWs, {
        type: "error",
        message:
          "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      clientWs.close(1011, "Missing API key");
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosed = false;

    try {
      session = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          systemInstruction: buildSystemInstruction(lang),
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (isClosed) return;
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              safeSend(clientWs, {
                type: "inputTranscript",
                text: content.inputTranscription.text,
              });
            }
            if (content?.outputTranscription?.text) {
              safeSend(clientWs, {
                type: "outputTranscript",
                text: content.outputTranscription.text,
              });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend(clientWs, {
                  type: "audio",
                  data: part.inlineData.data,
                });
              }
            }
            if (content?.interrupted) {
              safeSend(clientWs, { type: "interrupted" });
            }
            if (content?.turnComplete) {
              safeSend(clientWs, { type: "turnComplete" });
            }
          },
          onerror: (err: unknown) => {
            if (isClosed) return;
            const msg =
              err instanceof Error
                ? err.message
                : "Live voice connection encountered an error.";
            safeSend(clientWs, { type: "error", message: msg });
          },
          onclose: () => {
            if (isClosed) return;
            isClosed = true;
            safeSend(clientWs, { type: "closed" });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      if (isClosed) {
        session.close();
        return;
      }

      const skipGreeting = url.searchParams.get("skipGreeting") === "1";

      safeSend(clientWs, { type: "ready", lang, voice: voiceName });

      if (!skipGreeting) {
        // Trigger Lélé's concise spoken introduction in the chosen language
        session.sendRealtimeInput({
          text: SUPPORTED_LANGUAGES[lang].greetingCue,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to connect to Gemini Live API.";
      safeSend(clientWs, { type: "error", message: msg });
      clientWs.close(1011, "Live connect failed");
      return;
    }

    clientWs.on("message", (raw) => {
      if (!session || isClosed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          audio?: string;
          text?: string;
          lang?: string;
        };

        if (msg.type === "audio" && typeof msg.audio === "string") {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
          session.sendRealtimeInput({ text: msg.text.trim() });
        } else if (
          msg.type === "setLanguage" &&
          typeof msg.lang === "string" &&
          msg.lang in SUPPORTED_LANGUAGES
        ) {
          const nextLang = msg.lang as LanguageCode;
          session.sendContextUpdate({
            systemInstruction: buildSystemInstruction(nextLang),
          });
          session.sendRealtimeInput({
            text: `Please continue our conversation in ${SUPPORTED_LANGUAGES[nextLang].label} (${SUPPORTED_LANGUAGES[nextLang].nativeLabel}) and briefly acknowledge the switch.`,
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on("close", () => {
      isClosed = true;
      try {
        session?.close();
      } catch {
        // Session already closed
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
