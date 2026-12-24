import { CSSProperties } from 'react';

export type AIOrbState = 'idle' | 'listening' | 'processing' | 'responding' | 'error';
export type AIOrbSize = 'xs' | 'sm' | 'md' | 'lg';

interface AIOrbProps {
  state?: AIOrbState;
  size?: AIOrbSize;
  audioLevel?: number;
  className?: string;
  children?: React.ReactNode;
}

const SIZE_PX: Record<AIOrbSize, number> = {
  xs: 36,
  sm: 52,
  md: 96,
  lg: 136,
};

export function AIOrb({
  state = 'idle',
  size = 'md',
  audioLevel = 0,
  className = '',
  children,
}: AIOrbProps) {
  const px = SIZE_PX[size];
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const listeningScale = state === 'listening' ? 1 + clampedLevel * 0.16 : 1;
  const glowOpacity =
    state === 'error'
      ? 0.55
      : state === 'processing'
        ? 0.85
        : state === 'listening'
          ? 0.65 + clampedLevel * 0.35
          : state === 'responding'
            ? 0.72
            : 0.48;

  const isSmall = size === 'xs' || size === 'sm';

  const orbStyle: CSSProperties = {
    width: `${px}px`,
    height: `${px}px`,
  };

  const reactiveStyle: CSSProperties =
    state === 'listening'
      ? {
          transform: `scale(${listeningScale.toFixed(3)})`,
          transition: 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1)',
        }
      : {};

  return (
    <div
      className={`fv-orb-root fv-orb-${state} relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={orbStyle}
      aria-hidden={children ? undefined : true}
    >
      {/* Ambient outer halo */}
      <span
        className="fv-orb-ambient pointer-events-none absolute -inset-[22%] rounded-full"
        style={{ opacity: glowOpacity }}
      />

      {/* Concentric outer ripples for listening / processing / responding */}
      {!isSmall && (state === 'listening' || state === 'processing' || state === 'responding') && (
        <>
          <span
            className="fv-orb-ring pointer-events-none absolute inset-[-10%] rounded-full"
            style={{
              animationDelay: '0ms',
              borderColor:
                state === 'listening'
                  ? 'rgba(56, 189, 248, 0.45)'
                  : state === 'processing'
                    ? 'rgba(139, 92, 246, 0.5)'
                    : 'rgba(99, 102, 241, 0.38)',
            }}
          />
          <span
            className="fv-orb-ring pointer-events-none absolute inset-[-10%] rounded-full"
            style={{
              animationDelay: state === 'processing' ? '700ms' : '900ms',
              borderColor:
                state === 'listening'
                  ? 'rgba(192, 132, 252, 0.35)'
                  : 'rgba(56, 189, 248, 0.32)',
            }}
          />
        </>
      )}

      {/* Orbiting SVG arc & particles while processing */}
      {state === 'processing' && (
        <svg
          className="fv-orb-orbit pointer-events-none absolute -inset-[12%] h-[124%] w-[124%]"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`fv-orbit-${size}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#8B5CF6" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle
            cx="60"
            cy="60"
            r="56"
            stroke={`url(#fv-orbit-${size})`}
            strokeWidth={isSmall ? '2.5' : '1.75'}
            strokeLinecap="round"
            strokeDasharray="95 260"
          />
          <circle cx="60" cy="4" r={isSmall ? '2.4' : '2.2'} fill="#7DD3FC" />
          {!isSmall && <circle cx="110" cy="84" r="1.8" fill="#E879F9" opacity="0.85" />}
        </svg>
      )}

      {/* Main glass orb sphere */}
      <div
        className="fv-orb-sphere relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
        style={reactiveStyle}
      >
        {/* Inner luminous aurora swirl */}
        <span className="fv-orb-swirl pointer-events-none absolute inset-[-18%]" />
        {/* Diagonal plasma wave highlight inspired by glass voice orb */}
        <span className="fv-orb-wave pointer-events-none absolute inset-0" />
        {/* Deep obsidian core vignette */}
        <span className="fv-orb-core pointer-events-none absolute inset-0 rounded-full" />
        {/* Crisp top-edge glass rim */}
        <span className="fv-orb-rim pointer-events-none absolute inset-0 rounded-full" />

        {/* Subtle responding sine bar */}
        {state === 'responding' && !children && !isSmall && (
          <svg
            className="relative z-10 h-6 w-12 opacity-90"
            viewBox="0 0 48 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              className="fv-orb-soundwave"
              d="M2 12 C8 4, 14 20, 20 12 C26 4, 32 20, 38 12 C42 7, 44 12, 46 12"
              stroke="url(#fv-wave-stroke)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="fv-wave-stroke" x1="0" y1="0" x2="48" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="50%" stopColor="#C4B5FD" />
                <stop offset="100%" stopColor="#F472B6" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {/* Optional center interactive content (e.g., mic button) */}
        {children && <div className="relative z-10 flex items-center justify-center">{children}</div>}
      </div>
    </div>
  );
}
