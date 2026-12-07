export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, ariaLabel, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] disabled:cursor-not-allowed disabled:opacity-50 ${
        checked
          ? "border-[#10B981] bg-[#10B981]/20"
          : "border-white/15 bg-[#171C28]"
      }`}
    >
      <span
        className={`inline-block h-[16px] w-[16px] rounded-full transition-transform duration-150 ${
          checked
            ? "translate-x-[19px] bg-[#10B981]"
            : "translate-x-[2px] bg-[#94A3B8]"
        }`}
      />
    </button>
  );
}
