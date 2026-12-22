import type { LanguageCode } from '../../utils/storage';

export interface SwasthyaSetuMarkProps {
  size?: number;
  surface?: 'auto' | 'light' | 'dark';
  className?: string;
}

export function SwasthyaSetuMark({
  size = 32,
  surface = 'auto',
  className = '',
}: SwasthyaSetuMarkProps) {
  const containerClass =
    surface === 'dark'
      ? 'text-[#4EC4BA]'
      : surface === 'light'
        ? 'text-[#126B73]'
        : 'text-brand';

  const bridgeStroke =
    surface === 'dark'
      ? '#072227'
      : surface === 'light'
        ? '#FFFFFF'
        : 'var(--cc-on-brand)';

  const horizonStroke =
    surface === 'dark'
      ? '#163B3D'
      : surface === 'light'
        ? '#DCF0E7'
        : 'var(--cc-brand-soft)';

  const nodeFill =
    surface === 'dark'
      ? '#E88D6F'
      : surface === 'light'
        ? '#E17C5B'
        : 'var(--cc-accent)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${containerClass} ${className}`}
    >
      {/* Clean rounded healthcare tile foundation */}
      <rect x="2" y="2" width="36" height="36" rx="10" fill="currentColor" />
      {/* Subtle horizon bridge deck connecting people & care */}
      <path d="M8 27H32" stroke={horizonStroke} strokeWidth="2.2" strokeLinecap="round" />
      {/* Two steady pillars */}
      <path d="M13 27V21.5M27 27V21.5" stroke={bridgeStroke} strokeWidth="2.2" strokeLinecap="round" />
      {/* Primary architectural Setu bridge span */}
      <path
        d="M9.5 26.5C10.5 18.5 14.8 14 20 14C25.2 14 29.5 18.5 30.5 26.5"
        stroke={bridgeStroke}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Subtle apex care beacon connecting both sides */}
      <circle cx="20" cy="11.5" r="3" fill={nodeFill} stroke={bridgeStroke} strokeWidth="1.2" />
    </svg>
  );
}

export interface SwasthyaSetuLogoProps {
  variant?: 'horizontal' | 'compact' | 'sidebar';
  surface?: 'auto' | 'light' | 'dark';
  language?: LanguageCode;
  showTagline?: boolean;
  showBilingual?: boolean;
  className?: string;
}

export function SwasthyaSetuLogo({
  variant = 'horizontal',
  surface = 'auto',
  language = 'en',
  showTagline = false,
  showBilingual = false,
  className = '',
}: SwasthyaSetuLogoProps) {
  const titleColor =
    surface === 'dark'
      ? 'text-[#F0F5F6]'
      : surface === 'light'
        ? 'text-[#17333B]'
        : 'text-ink';

  const mutedColor =
    surface === 'dark'
      ? 'text-[#B2C2C7]'
      : surface === 'light'
        ? 'text-[#475D64]'
        : 'text-ink-muted';

  const brandName = language === 'ne' ? 'स्वास्थ्य सेतु' : 'SwasthyaSetu';
  const secondaryScript = language === 'ne' ? 'SwasthyaSetu' : 'स्वास्थ्य सेतु';
  const tagline =
    language === 'ne' ? 'स्वास्थ्य सेवासँग जोड्ने सेतु' : 'Connecting You to Better Healthcare';

  if (variant === 'compact') {
    return <SwasthyaSetuMark size={30} surface={surface} className={className} />;
  }

  if (variant === 'sidebar') {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <SwasthyaSetuMark size={36} surface={surface} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className={`font-display text-base font-bold tracking-tight ${titleColor}`}>
              {brandName}
            </span>
            <span className={`text-xs font-medium ${mutedColor}`}>{secondaryScript}</span>
          </div>
          <p className={`truncate text-xs ${mutedColor}`}>{tagline}</p>
        </div>
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap ${className}`}>
      <SwasthyaSetuMark size={32} surface={surface} />
      <span className="flex flex-col leading-none">
        <span className="flex items-baseline gap-2">
          <span className={`font-display text-lg font-bold tracking-tight ${titleColor}`}>
            {brandName}
          </span>
          {showBilingual ? (
            <span className={`text-xs font-medium ${mutedColor}`}>{secondaryScript}</span>
          ) : null}
        </span>
        {showTagline ? (
          <span className={`mt-1 text-xs font-normal ${mutedColor}`}>{tagline}</span>
        ) : null}
      </span>
    </span>
  );
}
