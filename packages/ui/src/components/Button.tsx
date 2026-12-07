import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "subtle" | "ghost" | "bull" | "bear";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[#3B82F6] text-white border border-transparent hover:brightness-110 active:scale-[0.98]",
  subtle:
    "bg-[#171C28] text-[#F1F5F9] border border-white/15 hover:border-[#3B82F6]/60 hover:bg-[#1E2536]",
  ghost:
    "bg-transparent text-[#94A3B8] border border-transparent hover:bg-[#1E2536] hover:text-[#F1F5F9]",
  bull: "bg-[#10B981] text-[#052e16] border border-transparent hover:brightness-110",
  bear: "bg-[#EF4444] text-white border border-transparent hover:brightness-110"
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  active?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "subtle",
  size = "md",
  active = false,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const sizeClass = size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-[13px]";
  const activeClass = active
    ? "!bg-[#3B82F6]/20 !border-[#3B82F6]/50 !text-blue-300"
    : "";

  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] disabled:cursor-not-allowed disabled:opacity-45 ${BUTTON_VARIANTS[variant]} ${sizeClass} ${activeClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
