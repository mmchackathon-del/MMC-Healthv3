import { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { signInWithGoogleOAuth } from '../../lib/authService';

interface GoogleSignInButtonProps {
  disabled?: boolean;
  onError?: (message: string) => void;
  showDivider?: boolean;
  showRoleNote?: boolean;
}

function GoogleBrandIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GoogleSignInButton({
  disabled = false,
  onError,
  showDivider = true,
  showRoleNote = false,
}: GoogleSignInButtonProps) {
  const { p2 } = useApp();
  const { configured } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  const isDisabled = disabled || submitting || !configured;

  const handleClick = async () => {
    if (inFlightRef.current || isDisabled) return;
    inFlightRef.current = true;
    setSubmitting(true);

    const res = await signInWithGoogleOAuth();
    if (!res.ok) {
      inFlightRef.current = false;
      setSubmitting(false);
      onError?.(res.error ?? p2.auth.oauthErrorTitle);
    }
    // On success, the browser redirects to Google / Supabase OAuth; keep button locked.
  };

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={isDisabled}
        aria-busy={submitting}
        aria-label={submitting ? p2.auth.connectingGoogle : p2.auth.continueWithGoogle}
        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-lg border border-border-strong bg-surface px-4 text-sm font-semibold text-ink shadow-xs cc-transition hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
      >
        {submitting ? (
          <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />
        ) : (
          <GoogleBrandIcon />
        )}
        <span>{submitting ? p2.auth.connectingGoogle : p2.auth.continueWithGoogle}</span>
      </button>

      {!configured ? (
        <p className="mt-2 text-center text-xs text-ink-muted">{p2.auth.googleUnavailableHint}</p>
      ) : showRoleNote ? (
        <p className="mt-2 text-center text-xs leading-relaxed text-ink-muted">
          {p2.auth.googleRegisterNote}
        </p>
      ) : null}

      {showDivider ? (
        <div className="mt-5 flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs font-medium text-ink-muted">{p2.auth.orContinueWithEmail}</span>
          <div className="h-px flex-1 bg-border" />
        </div>
      ) : null}
    </div>
  );
}
