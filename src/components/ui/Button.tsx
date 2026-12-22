import React from 'react';
import { useApp } from '../../context/AppContext';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'emergency';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-on-brand hover:bg-brand-hover border border-transparent shadow-xs',
  secondary:
    'bg-teal text-on-teal hover:bg-teal-hover border border-transparent shadow-xs',
  outline:
    'bg-surface text-ink border border-border-strong hover:bg-surface-subtle',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:bg-surface-subtle hover:text-ink',
  emergency:
    'bg-emergency text-on-emergency hover:bg-emergency-hover border border-transparent shadow-xs',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-3.5 py-2 text-sm',
  md: 'min-h-11 px-5 py-2.5 text-sm',
  lg: 'min-h-12 px-6 py-3 text-base',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer cc-transition disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}

export interface AppLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
  variant?: 'plain' | ButtonVariant;
  size?: ButtonSize;
}

export function AppLink({
  to,
  variant = 'plain',
  size = 'md',
  className = '',
  onClick,
  children,
  ...props
}: AppLinkProps) {
  const { navigate } = useApp();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0 ||
      props.target === '_blank'
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };

  if (variant === 'plain') {
    return (
      <a href={to} onClick={handleClick} className={`cc-transition ${className}`} {...props}>
        {children}
      </a>
    );
  }

  return (
    <a
      href={to}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 cc-transition ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </a>
  );
}
