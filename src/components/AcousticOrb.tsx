import { useEffect, useRef } from "react";
import { computeRmsLevel } from "../lib/audioUtils";

interface AcousticOrbProps {
  status: "idle" | "connecting" | "connected" | "error";
  isSpeaking: boolean;
  isMuted: boolean;
  inputAnalyserRef: React.RefObject<AnalyserNode | null>;
  outputAnalyserRef: React.RefObject<AnalyserNode | null>;
}

export function AcousticOrb({
  status,
  isSpeaking,
  isMuted,
  inputAnalyserRef,
  outputAnalyserRef,
}: AcousticOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let rafId = 0;
    let smoothedLevel = 0;
    let phase = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const size = 216;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const inputLevel =
        status === "connected" && !isMuted
          ? computeRmsLevel(inputAnalyserRef.current)
          : 0;
      const outputLevel =
        status === "connected" ? computeRmsLevel(outputAnalyserRef.current) : 0;

      const targetLevel = Math.max(inputLevel, outputLevel * 1.15);
      smoothedLevel = smoothedLevel * 0.82 + targetLevel * 0.18;

      if (!prefersReducedMotion) {
        phase += status === "connected" ? 0.025 + smoothedLevel * 0.06 : 0.008;
      }

      const cx = size / 2;
      const cy = size / 2;
      const baseRadius = 56;

      // Outer faint architectural guide ring
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius + 28, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(27, 25, 23, 0.08)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Secondary harmonic ring
      ctx.beginPath();
      const ringCount = 3;
      for (let r = 0; r < ringCount; r++) {
        const ringRadius = baseRadius + r * 11 + smoothedLevel * (8 + r * 4);
        ctx.beginPath();
        const points = 96;
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const wave =
            status === "connected" && !prefersReducedMotion
              ? Math.sin(angle * (3 + r) + phase * (1 + r * 0.35)) *
                  (2.2 + smoothedLevel * 14) +
                Math.cos(angle * 5 - phase * 1.2) * (smoothedLevel * 5)
              : 0;
          const rad = ringRadius + wave;
          const x = cx + Math.cos(angle) * rad;
          const y = cy + Math.sin(angle) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();

        if (r === 0) {
          ctx.strokeStyle =
            status === "connected"
              ? isSpeaking
                ? "rgba(35, 59, 49, 0.85)"
                : "rgba(27, 25, 23, 0.55)"
              : "rgba(27, 25, 23, 0.22)";
          ctx.lineWidth = status === "connected" ? 1.5 : 1;
        } else {
          ctx.strokeStyle =
            status === "connected"
              ? `rgba(35, 59, 49, ${0.28 - r * 0.07})`
              : `rgba(27, 25, 23, ${0.1 - r * 0.025})`;
          ctx.lineWidth = 1;
        }
        ctx.stroke();
      }

      // Inner focal core
      const coreRadius = 26 + smoothedLevel * 6;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fillStyle =
        status === "connected"
          ? isSpeaking
            ? "#233B31"
            : "#1B1917"
          : "#F3EEE3";
      ctx.fill();
      ctx.strokeStyle =
        status === "connected" ? "transparent" : "rgba(27, 25, 23, 0.14)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Monogram in core
      ctx.fillStyle = status === "connected" ? "#FAF7F0" : "#1B1917";
      ctx.font = 'italic 500 20px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("L", cx, cy + 1);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [status, isSpeaking, isMuted, inputAnalyserRef, outputAnalyserRef]);

  return (
    <div className="relative flex items-center justify-center py-2">
      <canvas
        ref={canvasRef}
        className="w-[216px] h-[216px]"
        aria-hidden="true"
      />
    </div>
  );
}
