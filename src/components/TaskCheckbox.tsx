interface TaskCheckboxProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

export function TaskCheckbox({ checked, onChange, ariaLabel, size = 'md' }: TaskCheckboxProps) {
  const boxSize = size === 'sm' ? 'h-5 w-5 rounded-[6px]' : 'h-6 w-6 rounded-[7px]';
  const iconSize = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <button
      type="button"
      onClick={onChange}
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      className={`group relative flex shrink-0 items-center justify-center border transition-all duration-200 ${boxSize} ${
        checked
          ? 'fv-checkbox-checked border-emerald-400 bg-gradient-to-br from-emerald-400 to-teal-400 text-[#04140F] shadow-[0_0_16px_-3px_rgba(52,211,153,0.65)]'
          : 'border-white/[0.22] bg-white/[0.02] text-transparent hover:border-sky-400/75 hover:bg-sky-400/[0.1] active:scale-95'
      }`}
    >
      {checked && (
        <span
          className="fv-checkbox-ripple pointer-events-none absolute -inset-1 rounded-[9px] border border-emerald-300/70"
          aria-hidden="true"
        />
      )}
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className={`${iconSize} relative z-10 overflow-visible`}
        aria-hidden="true"
      >
        <path
          d="M3.2 8.4L6.4 11.6L12.8 4.8"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={checked ? 'fv-checkmark-draw' : 'opacity-0'}
        />
      </svg>
    </button>
  );
}
