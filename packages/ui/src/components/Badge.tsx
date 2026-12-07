import type { ReactNode } from "react";

export type BadgeVariant =
  | "free"
  | "paid"
  | "vip"
  | "override"
  | "restricted"
  | "bull"
  | "bear";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  free: "bg-slate-400/15 text-slate-300 border-slate-400/25",
  paid: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  vip: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  override: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  restricted: "bg-red-500/15 text-red-300 border-red-500/30",
  bull: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  bear: "bg-red-500/15 text-red-300 border-red-500/30"
};

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

export function Badge({ variant = "free", children, className = "" }: BadgeProps) {
  return (
    <span
      className={`vc-mono inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-tight ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
