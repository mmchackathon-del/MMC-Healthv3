import React from 'react';
import { ImageOff } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  imgClassName?: string;
  caption?: string;
  priority?: boolean;
}

export function ImageWithFallback({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  imgClassName = '',
  caption,
  priority = false,
}: ImageWithFallbackProps) {
  const [failed, setFailed] = React.useState(false);

  return (
    <figure className={`m-0 flex h-full flex-col ${className}`}>
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-border bg-surface-subtle ${aspectClass}`}
      >
        {failed ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-ink-muted">
            <ImageOff className="h-7 w-7 opacity-70" aria-hidden="true" />
            <span className="max-w-xs text-sm">{alt}</span>
          </div>
        ) : (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading={priority ? 'eager' : 'lazy'}
            onError={() => setFailed(true)}
            className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
          />
        )}
      </div>
      {caption ? (
        <figcaption className="mt-2.5 shrink-0 text-sm text-ink-muted">{caption}</figcaption>
      ) : null}
    </figure>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-surface p-6 sm:p-8">
      {icon ? (
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-subtle text-brand">
          {icon}
        </div>
      ) : null}
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      <p className="max-w-prose text-sm leading-relaxed text-ink-muted">{description}</p>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] items-center justify-center gap-3 rounded-xl border border-border bg-surface p-8 text-sm text-ink-muted"
    >
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-border-strong border-t-brand"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-emergency/30 bg-emergency-soft p-6"
    >
      <h3 className="text-base font-semibold text-emergency">{title}</h3>
      <p className="text-sm leading-relaxed text-ink">{description}</p>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
