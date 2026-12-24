import { useId } from 'react';

interface CircularProgressProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  tone?: 'accent' | 'emerald' | 'cyan';
  className?: string;
}

export function CircularProgress({
  value,
  max = 100,
  size = 84,
  strokeWidth = 7,
  label,
  sublabel,
  tone = 'accent',
  className = '',
}: CircularProgressProps) {
  const gradId = useId();
  const safeMax = Math.max(1, max);
  const ratio = Math.max(0, Math.min(1, value / safeMax));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  const stops =
    tone === 'emerald'
      ? ['#34D399', '#2DD4BF']
      : tone === 'cyan'
        ? ['#22D3EE', '#6366F1']
        : ['#38BDF8', '#7C5CFC', '#E879F9'];

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {stops.length === 2 ? (
              <>
                <stop offset="0%" stopColor={stops[0]} />
                <stop offset="100%" stopColor={stops[1]} />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor={stops[0]} />
                <stop offset="55%" stopColor={stops[1]} />
                <stop offset="100%" stopColor={stops[2]} />
              </>
            )}
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        {label !== undefined && (
          <span className="font-mono text-sm font-semibold text-white tabular-nums">{label}</span>
        )}
        {sublabel && (
          <span className="mt-1 text-[10px] font-medium text-slate-400">{sublabel}</span>
        )}
      </div>
    </div>
  );
}
