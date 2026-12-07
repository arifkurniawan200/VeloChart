import { useEffect, type ReactNode } from "react";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  maxWidthClass = "max-w-[520px]",
  children
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070B]/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} overflow-hidden rounded-xl border border-white/15 bg-[#11151E] shadow-2xl`}
      >
        {title ? (
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-sm font-bold text-[#F1F5F9]">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="cursor-pointer rounded-md px-2 py-1 text-xs text-[#94A3B8] hover:bg-[#1E2536] hover:text-[#F1F5F9]"
            >
              ✕
            </button>
          </div>
        ) : null}
        <div className="vc-scrollbar max-h-[78vh] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  subtitle?: string;
  title: string;
  children: ReactNode;
}

export function Drawer({ open, onClose, subtitle, title, children }: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end bg-[#05070B]/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="vc-scrollbar flex h-full w-full max-w-[490px] flex-col gap-4 overflow-y-auto border-l border-white/15 bg-[#11151E] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            {subtitle ? (
              <div className="vc-mono text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                {subtitle}
              </div>
            ) : null}
            <h2 className="mt-0.5 text-lg font-bold text-[#F1F5F9]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md border border-white/15 bg-[#171C28] px-2.5 py-1 text-xs font-semibold text-[#F1F5F9] hover:border-[#3B82F6]"
          >
            ✕ Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
