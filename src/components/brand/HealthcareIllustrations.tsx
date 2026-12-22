/**
 * Lightweight, theme-reactive vector healthcare visuals.
 * All fills and strokes consume semantic CSS custom properties so colors shift cleanly
 * across all four SwasthyaSetu palettes and Light/Dark modes.
 */

export function HealthcareNetworkGraphic({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 120"
      fill="none"
      aria-hidden="true"
      className={`h-auto w-full select-none ${className}`}
    >
      <rect
        x="1"
        y="1"
        width="358"
        height="118"
        rx="14"
        fill="var(--cc-surface-subtle)"
        stroke="var(--cc-border)"
      />
      {/* Bridge horizon curve connecting patient node, doctor node, and hospital node */}
      <path
        d="M52 78C105 32 255 32 308 78"
        stroke="var(--cc-brand)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="6 5"
      />
      <path d="M52 78H308" stroke="var(--cc-border-strong)" strokeWidth="2" strokeLinecap="round" />

      {/* Node 1: Patient & Family */}
      <circle cx="52" cy="78" r="18" fill="var(--cc-surface)" stroke="var(--cc-brand)" strokeWidth="2" />
      <circle cx="52" cy="73" r="4" fill="var(--cc-brand)" />
      <path d="M44 85C45.5 80.5 58.5 80.5 60 85" stroke="var(--cc-brand)" strokeWidth="2" strokeLinecap="round" />

      {/* Node 2: Central SwasthyaSetu Bridge Node */}
      <circle cx="180" cy="43" r="20" fill="var(--cc-brand)" />
      <path
        d="M170 48C171.8 40 175.6 36.5 180 36.5C184.4 36.5 188.2 40 190 48"
        stroke="var(--cc-on-brand)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="180" cy="33" r="3" fill="var(--cc-accent)" />

      {/* Node 3: Verified Hospital & Clinician */}
      <circle cx="308" cy="78" r="18" fill="var(--cc-surface)" stroke="var(--cc-teal)" strokeWidth="2" />
      <rect x="301" y="70" width="14" height="15" rx="2.5" stroke="var(--cc-teal)" strokeWidth="1.8" />
      <path d="M308 74V81M304.5 77.5H311.5" stroke="var(--cc-teal)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function MaternalSupportGraphic({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 110"
      fill="none"
      aria-hidden="true"
      className={`h-auto w-full max-w-[140px] select-none ${className}`}
    >
      <rect x="4" y="6" width="132" height="98" rx="18" fill="var(--cc-accent-soft)" />
      <path
        d="M28 76C36 46 56 32 70 32C84 32 104 46 112 76"
        stroke="var(--cc-brand)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="62" cy="54" r="9" fill="var(--cc-surface)" stroke="var(--cc-brand)" strokeWidth="2.2" />
      <circle cx="82" cy="60" r="6.5" fill="var(--cc-surface)" stroke="var(--cc-accent-text)" strokeWidth="2" />
      <path
        d="M48 77C51 68 69 68 72 77"
        stroke="var(--cc-brand)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="70" cy="24" r="4" fill="var(--cc-accent)" />
    </svg>
  );
}
