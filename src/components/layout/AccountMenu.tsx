import { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  Compass,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { getDashboardRouteForRoles, getInitials } from '../../utils/authValidation';
import { AppLink } from '../ui/Button';

export function AccountMenu() {
  const { p2, navigate, pushToast } = useApp();
  const { account, loading, user, roles, rolesResolved, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  if (!user) return null;

  const displayName = account?.profile.display_name ?? user.email ?? 'User';
  const avatarUrl = account?.profile.avatar_url ?? null;
  const isAdmin = !loading && rolesResolved && roles.includes('admin');
  const isDoctor = !loading && rolesResolved && !isAdmin && roles.includes('doctor');
  const dashboardRoute = loading || !rolesResolved ? '/dashboard' : getDashboardRouteForRoles(roles);
  const dashboardLabel = isAdmin
    ? p2.accountMenu.adminDashboard
    : isDoctor
      ? p2.accountMenu.doctorDashboard
      : p2.accountMenu.dashboard;
  const DashboardIcon = isAdmin ? ShieldCheck : isDoctor ? Stethoscope : LayoutDashboard;

  const handleSignOut = async () => {
    setOpen(false);
    await signOut();
    pushToast({ title: p2.auth.signOutButton, tone: 'info' });
    navigate('/');
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={p2.accountMenu.label}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-border-strong bg-brand-soft text-sm font-semibold text-brand-strong hover:border-brand cursor-pointer cc-transition"
      >
        {avatarUrl && avatarUrl.startsWith('https://') ? (
          <img
            src={avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{getInitials(displayName)}</span>
        )}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-border bg-surface p-2 shadow-md"
        >
          <div className="border-b border-border px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
          <div className="mt-1 space-y-0.5">
            {!loading ? (
              <AppLink
                to={dashboardRoute}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
              >
                <DashboardIcon className="h-4 w-4" aria-hidden="true" />
                <span>{dashboardLabel}</span>
              </AppLink>
            ) : null}
            <AppLink
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.viewProfile}</span>
            </AppLink>
            <AppLink
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <User className="h-4 w-4 opacity-70" aria-hidden="true" />
              <span>{p2.accountMenu.editProfile}</span>
            </AppLink>
            <AppLink
              to="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.settings}</span>
            </AppLink>
            <AppLink
              to="/easy-mode"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <Accessibility className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.easyMode}</span>
            </AppLink>
            <AppLink
              to="/onboarding"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.onboarding}</span>
            </AppLink>
            <AppLink
              to="/help"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.help}</span>
            </AppLink>
            <AppLink
              to="/contact"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.contact}</span>
            </AppLink>
          </div>
          <div className="mt-1 border-t border-border pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-emergency hover:bg-emergency-soft cursor-pointer cc-transition"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{p2.accountMenu.signOut}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
