import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Volume2,
} from "lucide-react";
import { AcousticOrb } from "./components/AcousticOrb";
import { CvModal } from "./components/CvModal";
import { LanguageCode, useLeleVoice } from "./hooks/useLeleVoice";

const CV_PDF_URL = "/assets/aistudio/CV___Le_a_Dugardin_anglais_438a55e6.pdf";

interface LanguageOption {
  code: LanguageCode;
  nativeLabel: string;
  englishLabel: string;
  prompts: string[];
  inputPlaceholder: string;
  idleHint: string;
}

const LANGUAGES: LanguageOption[] = [
  {
    code: "fr",
    nativeLabel: "Français",
    englishLabel: "French",
    prompts: [
      "Présente-moi le parcours de Léa chez Lidl",
      "Quelles sont ses études à l'ESCE Paris ?",
      "Comment contacter Léa Dugardin ?",
    ],
    inputPlaceholder: "Écrire une question à Lélé…",
    idleHint: "Appuyez sur Démarrer pour parler avec Lélé en français.",
  },
  {
    code: "en",
    nativeLabel: "English",
    englishLabel: "English",
    prompts: [
      "Tell me about Léa's role as Supermarket Manager",
      "What is her academic background in Paris?",
      "What are her core leadership strengths?",
    ],
    inputPlaceholder: "Write a question for Lélé…",
    idleHint: "Press Start to speak with Lélé in English.",
  },
  {
    code: "es",
    nativeLabel: "Español",
    englishLabel: "Spanish",
    prompts: [
      "Cuéntame sobre la experiencia de Léa en Lidl",
      "¿Qué está estudiando en ESCE Paris?",
      "¿Cuáles son sus principales competencias?",
    ],
    inputPlaceholder: "Escribe una pregunta para Lélé…",
    idleHint: "Pulsa Iniciar para hablar con Lélé en español.",
  },
  {
    code: "pt",
    nativeLabel: "Português",
    englishLabel: "Portuguese",
    prompts: [
      "Fala-me sobre a experiência da Léa no Lidl",
      "Qual é a formação académica dela em Paris?",
      "Como posso entrar em contacto com a Léa?",
    ],
    inputPlaceholder: "Escreva uma pergunta para o Lélé…",
    idleHint: "Prima Iniciar para falar com o Lélé em português.",
  },
  {
    code: "ko",
    nativeLabel: "한국어",
    englishLabel: "Korean",
    prompts: [
      "레아의 Lidl 매장 매니저 경력을 소개해 줘",
      "ESCE 파리 비즈니스 스쿨 학업 과정을 알려줘",
      "레아 두가르댕의 연락처는 어떻게 되나요?",
    ],
    inputPlaceholder: "Lélé에게 질문 입력하기…",
    idleHint: "시작 버튼을 눌러 한국어로 Lélé와 대화하세요.",
  },
];

const EXPERIENCE_ITEMS = [
  {
    period: "2025 – Present",
    role: "Supermarket Manager",
    company: "Lidl · Achères · Work-Study",
    highlights: [
      "Managing and supporting a store team through task organization, delegation, schedule planning, recruitment, onboarding, and training of new hires.",
      "Optimizing customer satisfaction via rigorous store standards: product availability, sales-floor cleanliness, and fluid checkout flow.",
      "Overseeing supply chain alignment through stock optimization and regular quality control.",
      "Ensuring national procedure compliance, warm customer reception, and adherence to the Lidl store concept.",
    ],
  },
  {
    period: "2024 – 2025",
    role: "Assistant Manager",
    company: "Lidl · Achères · Work-Study",
    highlights: [
      "Collaborated on daily staff management, coaching, and team motivation.",
      "Maintained high standards of store presentation and customer satisfaction.",
      "Coordinated optimal setup and execution of commercial promotional operations.",
    ],
  },
  {
    period: "2022 – 2024",
    role: "Checkout & Reception Coordinator",
    company: "Lidl · Achères · Work-Study",
    highlights: [
      "Supervised a team of multi-skilled store assistants across checkout and reception operations.",
      "Delivered attentive customer service and fostered long-term customer loyalty.",
      "Managed inventory orders and daily shelf restocking.",
    ],
  },
];

const EDUCATION_ITEMS = [
  {
    period: "2025 – 2027",
    institution: "ESCE Business School Paris",
    program: "Master's in Business Engineering · Work-Study",
    detail:
      "Graduate business engineering curriculum uniting commercial strategy, operational management, and applied retail leadership.",
  },
  {
    period: "2024 – 2025",
    institution: "H3 Campus Paris",
    program: "Bachelor's in Sales Development & Marketing Management · Work-Study",
    detail:
      "Focused on commercial development, promotional strategy, and team coordination.",
  },
  {
    period: "2022 – 2024",
    institution: "H3 Campus Paris",
    program: "BTS MCO · Operational Commercial Management · Work-Study",
    detail:
      "Foundational operational retail management, merchandising, and customer relationship training.",
  },
];

export default function App() {
  const {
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
  } = useLeleVoice();

  const [textInput, setTextInput] = useState("");
  const [isCvOpen, setIsCvOpen] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const activeLangMeta =
    LANGUAGES.find((item) => item.code === language) ?? LANGUAGES[0];

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    sendTextPrompt(textInput);
    setTextInput("");
  };

  const stateLabel =
    status === "connecting"
      ? "Connecting"
      : status === "connected"
      ? isSpeaking
        ? "Speaking"
        : isMuted
        ? "Muted"
        : "Listening"
      : status === "error"
      ? "Unavailable"
      : "Standby";

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1B1917] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#FAF7F0]/90 backdrop-blur-sm border-b border-[#E4DDD0]">
        <div className="max-w-[1160px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#assistant"
            className="font-serif text-2xl font-medium tracking-tight text-[#1B1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#233B31] rounded"
          >
            Lélé
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm text-[#625D55]"
          >
            <a
              href="#assistant"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Assistant
            </a>
            <a
              href="#experience"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Experience
            </a>
            <a
              href="#education"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Education
            </a>
            <a
              href="#profile"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              Profile
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsCvOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#233B31] text-[#FAF7F0] rounded-lg hover:bg-[#1A2D25] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#233B31]"
            >
              Curriculum Vitae
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section
          id="assistant"
          className="max-w-[1160px] mx-auto px-6 md:px-10 pt-10 pb-12 md:pt-14 md:pb-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <p className="text-xs tracking-[0.14em] uppercase text-[#625D55]">
                  Personal Voice Assistant · Léa Dugardin
                </p>

                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-normal leading-[1.06] tracking-tight text-[#1B1917] text-balance max-w-xl">
                  Speak with Lélé in{" "}
                  <span className="italic">five languages</span>.
                </h1>

                <p className="text-[15px] leading-[1.7] text-[#4A4640] max-w-[58ch]">
                  Lélé is Léa Dugardin&rsquo;s dedicated voice assistant, speaking
                  with a calm, professional male voice fluently across French,
                  English, Spanish, Portuguese, and Korean. Ask anything about
                  her retail leadership at Lidl, her Master&rsquo;s studies at
                  ESCE Paris, or how to reach her.
                </p>

                {/* Language Selector Segmented Control */}
                <div className="space-y-2.5 pt-1">
                  <span className="block text-xs text-[#625D55]">
                    Preferred conversation language
                  </span>
                  <div
                    role="group"
                    aria-label="Conversation language"
                    className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EEE3] border border-[#E4DDD0] rounded-xl"
                  >
                    {LANGUAGES.map((lang) => {
                      const active = language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => changeLanguage(lang.code)}
                          aria-pressed={active}
                          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#233B31] ${
                            active
                              ? "bg-[#FFFDF9] text-[#1B1917] shadow-xs"
                              : "text-[#625D55] hover:text-[#1B1917]"
                          }`}
                        >
                          {lang.nativeLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary Voice Action Row */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {status === "connected" || status === "connecting" ? (
                    <>
                      <button
                        type="button"
                        onClick={stopSession}
                        className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium bg-[#1B1917] text-[#FAF7F0] rounded-xl hover:bg-[#332F2B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B1917]"
                      >
                        <PhoneOff className="w-4 h-4" aria-hidden="true" />
                        {status === "connecting"
                          ? "Connecting…"
                          : "End Conversation"}
                      </button>

                      <button
                        type="button"
                        onClick={toggleMute}
                        disabled={status !== "connected"}
                        className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium bg-[#FFFDF9] border border-[#E4DDD0] text-[#1B1917] rounded-xl hover:bg-[#F3EEE3] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#233B31]"
                      >
                        {isMuted ? (
                          <>
                            <MicOff className="w-4 h-4" aria-hidden="true" />
                            Unmute Mic
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" aria-hidden="true" />
                            Mute Mic
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startSession({ lang: language })}
                      className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium bg-[#233B31] text-[#FAF7F0] rounded-xl hover:bg-[#1A2D25] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#233B31]"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      Start Voice Conversation
                    </button>
                  )}
                </div>
              </div>

              {/* Suggested Prompts */}
              <div className="pt-6 border-t border-[#E4DDD0] space-y-2.5">
                <p className="text-xs text-[#625D55]">
                  Suggested prompts in {activeLangMeta.englishLabel}
                </p>
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  {activeLangMeta.prompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendTextPrompt(prompt)}
                      className="text-left text-[13px] text-[#233B31] hover:text-[#1B1917] underline decoration-[#D6CEBE] underline-offset-4 hover:decoration-[#1B1917] transition-colors py-1"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Acoustic Presence & Transcript Card */}
            <div className="lg:col-span-5 flex">
              <div className="w-full bg-[#FFFDF9] border border-[#E4DDD0] rounded-2xl p-6 md:p-7 flex flex-col justify-between min-h-[460px]">
                {/* Card Header */}
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#EFEAE0]">
                  <div className="text-xs text-[#625D55] flex items-center gap-2">
                    <span className="font-medium text-[#1B1917]">Lélé</span>
                    <span aria-hidden="true">·</span>
                    <span>Male Voice</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeLangMeta.nativeLabel}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#625D55]">
                    {status === "connected" && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#233B31]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{stateLabel}</span>
                  </div>
                </div>

                {/* Acoustic Orb */}
                <div className="py-3 flex flex-col items-center justify-center">
                  <AcousticOrb
                    status={status}
                    isSpeaking={isSpeaking}
                    isMuted={isMuted}
                    inputAnalyserRef={inputAnalyserRef}
                    outputAnalyserRef={outputAnalyserRef}
                  />
                  {errorMessage ? (
                    <p
                      role="alert"
                      className="mt-2 text-xs text-[#7F1D1D] text-center max-w-xs"
                    >
                      {errorMessage}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-[#625D55] text-center max-w-xs">
                      {status === "idle"
                        ? activeLangMeta.idleHint
                        : status === "connecting"
                        ? "Establishing live audio session…"
                        : isSpeaking
                        ? "Lélé is speaking…"
                        : isMuted
                        ? "Microphone muted · type below or unmute."
                        : "Listening · speak naturally in any of the 5 languages."}
                    </p>
                  )}
                </div>

                {/* Transcript Area */}
                <div className="mt-3 pt-3 border-t border-[#EFEAE0] flex-1 flex flex-col min-h-[140px]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#625D55]">
                      Transcript
                    </span>
                    {transcript.length > 0 && (
                      <button
                        type="button"
                        onClick={clearTranscript}
                        className="text-[11px] text-[#625D55] hover:text-[#1B1917] transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex-1 max-h-40 overflow-y-auto pr-1 space-y-2.5 text-[13px] leading-relaxed">
                    {transcript.length === 0 ? (
                      <p className="text-[#8A8378] italic font-serif text-base">
                        Your conversation with Lélé will appear here in real
                        time.
                      </p>
                    ) : (
                      transcript.map((entry) => (
                        <div key={entry.id} className="space-y-0.5">
                          <span className="block text-[11px] font-medium text-[#625D55]">
                            {entry.role === "assistant" ? "Lélé" : "You"}
                          </span>
                          <p
                            className={
                              entry.role === "assistant"
                                ? "text-[#1B1917]"
                                : "text-[#4A4640]"
                            }
                          >
                            {entry.text}
                          </p>
                        </div>
                      ))
                    )}
                    <div ref={transcriptEndRef} />
                  </div>

                  {/* Text Input Fallback */}
                  <form
                    onSubmit={handleFormSubmit}
                    className="mt-3 pt-3 border-t border-[#EFEAE0] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={activeLangMeta.inputPlaceholder}
                      aria-label={activeLangMeta.inputPlaceholder}
                      className="flex-1 min-w-0 bg-transparent text-sm text-[#1B1917] placeholder:text-[#8A8378] focus:outline-none py-1.5"
                    />
                    <button
                      type="submit"
                      disabled={!textInput.trim()}
                      aria-label="Send message to Lélé"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#F3EEE3] text-[#1B1917] hover:bg-[#E4DDD0] disabled:opacity-40 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#233B31]"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-Column Summary Strip Below Hero Split */}
          <div className="mt-12 pt-8 border-t border-[#E4DDD0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-[#625D55]">Current Position</p>
              <p className="mt-1 font-serif text-xl text-[#1B1917]">
                Supermarket Manager
              </p>
              <p className="text-xs text-[#625D55]">
                Lidl Achères · Work-Study
              </p>
            </div>
            <div>
              <p className="text-xs text-[#625D55]">Education</p>
              <p className="mt-1 font-serif text-xl text-[#1B1917]">
                ESCE Business School
              </p>
              <p className="text-xs text-[#625D55] tabular-nums">
                Master&rsquo;s in Business Engineering · 2025–2027
              </p>
            </div>
            <div>
              <p className="text-xs text-[#625D55]">Assistant Languages</p>
              <p className="mt-1 font-serif text-xl text-[#1B1917]">
                FR · EN · ES · PT · KO
              </p>
              <p className="text-xs text-[#625D55]">
                Fluent real-time voice dialogue
              </p>
            </div>
            <div>
              <p className="text-xs text-[#625D55]">Location</p>
              <p className="mt-1 font-serif text-xl text-[#1B1917]">
                Maisons-Laffitte
              </p>
              <p className="text-xs text-[#625D55] tabular-nums">
                78600 · Paris Region, France
              </p>
            </div>
          </div>
        </section>

        {/* Section 01 · Experience */}
        <section
          id="experience"
          className="border-t border-[#E4DDD0] bg-[#F3EEE3]/50"
        >
          <div className="max-w-[1160px] mx-auto px-6 md:px-10 py-14 md:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
              <div className="lg:col-span-4 space-y-3">
                <p className="text-xs tracking-[0.14em] uppercase text-[#625D55]">
                  01. Professional Experience
                </p>
                <h2 className="font-serif text-3xl md:text-4xl font-normal text-[#1B1917] text-balance">
                  Progressive retail leadership at Lidl.
                </h2>
                <p className="text-sm text-[#625D55] max-w-xs leading-relaxed">
                  Three consecutive work-study appointments in Achères, advancing
                  from checkout coordination to full supermarket management.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-[#E4DDD0]">
                {EXPERIENCE_ITEMS.map((item, idx) => (
                  <article
                    key={item.period}
                    className={idx === 0 ? "pb-8" : "py-8 last:pb-0"}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                      <h3 className="font-serif text-2xl font-medium text-[#1B1917]">
                        {item.role}
                      </h3>
                      <span className="text-xs text-[#625D55] tabular-nums">
                        {item.period}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#233B31] font-medium">
                      {item.company}
                    </p>
                    <ul className="mt-4 space-y-2 text-[14.5px] text-[#4A4640] leading-relaxed">
                      {item.highlights.map((line) => (
                        <li key={line} className="flex gap-3">
                          <span
                            className="text-[#8A8378] select-none"
                            aria-hidden="true"
                          >
                            —
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 02 · Education */}
        <section id="education" className="border-t border-[#E4DDD0]">
          <div className="max-w-[1160px] mx-auto px-6 md:px-10 py-14 md:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
              <div className="lg:col-span-4 space-y-3">
                <p className="text-xs tracking-[0.14em] uppercase text-[#625D55]">
                  02. Academic Background
                </p>
                <h2 className="font-serif text-3xl md:text-4xl font-normal text-[#1B1917] text-balance">
                  Business engineering &amp; commercial strategy.
                </h2>
                <p className="text-sm text-[#625D55] max-w-xs leading-relaxed">
                  Five years of dual academic and hands-on work-study formation
                  in Paris.
                </p>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-8">
                {EDUCATION_ITEMS.map((edu) => (
                  <article
                    key={edu.program}
                    className="pt-4 border-t border-[#D6CEBE] flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#625D55] tabular-nums">
                        {edu.period}
                      </p>
                      <h3 className="mt-2 font-serif text-2xl font-medium text-[#1B1917] leading-snug">
                        {edu.institution}
                      </h3>
                      <p className="mt-1.5 text-sm font-medium text-[#233B31]">
                        {edu.program}
                      </p>
                      <p className="mt-3 text-sm text-[#4A4640] leading-relaxed">
                        {edu.detail}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 03 · Profile, Languages & Contact */}
        <section
          id="profile"
          className="border-t border-[#E4DDD0] bg-[#F3EEE3]/50"
        >
          <div className="max-w-[1160px] mx-auto px-6 md:px-10 py-14 md:py-20">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12">
              {/* Competencies & Interests */}
              <div className="space-y-6">
                <p className="text-xs tracking-[0.14em] uppercase text-[#625D55]">
                  03. Strengths &amp; Interests
                </p>
                <div>
                  <h3 className="font-serif text-2xl text-[#1B1917]">
                    Core Competencies
                  </h3>
                  <p className="mt-3 text-sm text-[#4A4640] leading-relaxed">
                    Dynamism · Strong verbal communication · Organizational
                    skills · Initiative-taking
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E4DDD0]">
                  <h4 className="font-serif text-xl text-[#1B1917]">
                    Personal Interests
                  </h4>
                  <p className="mt-2 text-sm text-[#4A4640]">
                    Cooking · Travel · Sport · Nature
                  </p>
                </div>
              </div>

              {/* Languages */}
              <div className="space-y-6">
                <p className="text-xs tracking-[0.14em] uppercase text-[#625D55]">
                  Languages
                </p>
                <div>
                  <h3 className="font-serif text-2xl text-[#1B1917]">
                    Léa Dugardin
                  </h3>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between border-b border-[#E4DDD0] pb-1.5">
                      <dt className="text-[#1B1917]">French</dt>
                      <dd className="text-[#625D55]">Native</dd>
                    </div>
                    <div className="flex justify-between border-b border-[#E4DDD0] pb-1.5">
                      <dt className="text-[#1B1917]">English</dt>
                      <dd className="text-[#625D55]">B1 Level</dd>
                    </div>
                    <div className="flex justify-between pb-1">
                      <dt className="text-[#1B1917]">Spanish</dt>
                      <dd className="text-[#625D55]">Basic</dd>
                    </div>
                  </dl>
                </div>
                <div className="pt-2">
                  <p className="text-xs text-[#625D55] leading-relaxed">
                    Lélé represents Léa fluently in French, English, Spanish,
                    Portuguese, and Korean.
                  </p>
                </div>
              </div>

              {/* Contact */}
              <div className="space-y-6">
                <p className="text-xs tracking-[0.14em] uppercase text-[#625D55]">
                  Direct Contact
                </p>
                <div>
                  <h3 className="font-serif text-2xl text-[#1B1917]">
                    Léa Dugardin
                  </h3>
                  <dl className="mt-3 space-y-2.5 text-sm">
                    <div>
                      <dt className="text-xs text-[#625D55]">Email</dt>
                      <dd>
                        <a
                          href="mailto:lea78600@gmail.com"
                          className="text-[#1B1917] underline decoration-[#D6CEBE] underline-offset-4 hover:decoration-[#1B1917]"
                        >
                          lea78600@gmail.com
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#625D55]">Telephone</dt>
                      <dd className="tabular-nums">
                        <a
                          href="tel:+33669301434"
                          className="text-[#1B1917] hover:underline underline-offset-4"
                        >
                          06.69.30.14.34
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#625D55]">Address</dt>
                      <dd className="text-[#4A4640]">
                        3 rue Marguerite, 78600 Maisons-Laffitte
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E4DDD0] bg-[#FAF7F0]">
        <div className="max-w-[1160px] mx-auto px-6 md:px-10 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#625D55]">
          <p>Lélé · Voice Assistant for Léa Dugardin</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setIsCvOpen(true)}
              className="hover:text-[#1B1917] transition-colors underline-offset-4 hover:underline"
            >
              View Curriculum Vitae
            </button>
            <a
              href="mailto:lea78600@gmail.com"
              className="hover:text-[#1B1917] transition-colors underline-offset-4 hover:underline"
            >
              lea78600@gmail.com
            </a>
          </div>
        </div>
      </footer>

      <CvModal
        isOpen={isCvOpen}
        onClose={() => setIsCvOpen(false)}
        pdfUrl={CV_PDF_URL}
      />
    </div>
  );
}
