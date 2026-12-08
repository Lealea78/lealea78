import { useEffect } from "react";
import { Download, X } from "lucide-react";

interface CvModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfUrl: string;
}

export function CvModal({ isOpen, onClose, pdfUrl }: CvModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1917]/50 backdrop-blur-[2px] p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl h-[86vh] bg-[#FAF7F0] border border-[#E4DDD0] rounded-2xl shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E4DDD0] bg-[#FFFDF9]">
          <div>
            <h2
              id="cv-modal-title"
              className="font-serif text-2xl font-medium text-[#1B1917] leading-none"
            >
              Léa Dugardin — Curriculum Vitae
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={pdfUrl}
              download="Lea_Dugardin_CV.pdf"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#233B31] text-[#FAF7F0] rounded-lg hover:bg-[#1A2D25] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close resume preview"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E4DDD0] text-[#1B1917] hover:bg-[#F3EEE3] transition-colors focus-visible:outline-2 focus-visible:outline-[#233B31]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="flex-1 bg-[#F3EEE3]">
          <iframe
            src={pdfUrl}
            title="Léa Dugardin Curriculum Vitae PDF"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
