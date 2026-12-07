import type { ReactNode } from "react";

export function Kbd({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`vc-mono inline-flex items-center rounded border border-white/10 bg-[#11151E] px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8] ${className}`}
    >
      {children}
    </kbd>
  );
}

export function Toast({ message, visible }: { message: string | null; visible: boolean }) {
  if (!visible || !message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-5 bottom-5 z-50 rounded-lg border border-emerald-400/30 bg-[#10B981] px-4 py-2.5 text-[13px] font-bold text-[#052e16] shadow-xl"
    >
      {message}
    </div>
  );
}
