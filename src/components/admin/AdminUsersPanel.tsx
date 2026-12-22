import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, UserCheck, UserX, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminUsersList,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '../../lib/adminService';
import { filterAdminUsers } from '../../utils/adminUtils';
import type { AccountStatus, AdminUserSummary, AppRole } from '../../types/database';
import { Button } from '../ui/Button';

export function AdminUsersPanel() {
  const { p8, pushToast } = useApp();
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | AppRole>('');
  const [statusFilter, setStatusFilter] = useState<'' | AccountStatus>('');
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [actingId, setActingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetchAdminUsersList();
    setUsers(res.ok && res.data ? res.data : []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(
    () => filterAdminUsers(users, search, roleFilter, statusFilter),
    [users, search, roleFilter, statusFilter]
  );

  const handleStatusToggle = async (target: AdminUserSummary) => {
    if (!user) return;
    if (target.id === user.id) {
      pushToast({ title: 'You cannot suspend your own active administrator account.', tone: 'info' });
      return;
    }
    const nextStatus: AccountStatus = target.account_status === 'suspended' ? 'active' : 'suspended';
    setActingId(target.id);
    const res = await updateAdminUserStatus({
      userId: target.id,
      actorId: user.id,
      status: nextStatus,
      reason: reasonMap[target.id],
    });
    setActingId(null);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Failed to update account status.', tone: 'error' });
      return;
    }
    pushToast({ title: `Account marked ${nextStatus}.`, tone: 'success' });
    await load();
  };

  const handleRoleToggle = async (target: AdminUserSummary, role: AppRole) => {
    const hasRole = target.roles.includes(role);
    if (target.id === user?.id && role === 'admin' && hasRole) {
      pushToast({ title: 'Cannot remove your own admin role.', tone: 'info' });
      return;
    }
    setActingId(target.id);
    const res = await updateAdminUserRole({
      userId: target.id,
      role,
      mode: hasRole ? 'revoke' : 'grant',
    });
    setActingId(null);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Role update failed.', tone: 'error' });
      return;
    }
    pushToast({ title: `${hasRole ? 'Removed' : 'Granted'} ${role} role.`, tone: 'success' });
    await load();
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-4 text-xs text-ink-secondary">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <p>{p8.admin.usersTab.privacyNotice}</p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={p8.admin.usersTab.searchPlaceholder}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink sm:col-span-2"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as '' | AppRole)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{p8.admin.usersTab.allRoles}</option>
          <option value="patient">Patient</option>
          <option value="doctor">Doctor</option>
          <option value="admin">Admin</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | AccountStatus)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{p8.admin.usersTab.allStatuses}</option>
          <option value="active">{p8.admin.usersTab.activeStatus}</option>
          <option value="suspended">{p8.admin.usersTab.suspendedStatus}</option>
        </select>
      </div>

      {/* Accounts List */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          Loading accounts...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          <Users className="mx-auto h-6 w-6 text-ink-muted" aria-hidden="true" />
          <p className="mt-2">{p8.admin.usersTab.emptyList}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const suspended = item.account_status === 'suspended';
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-5 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{item.display_name || item.email}</p>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        suspended
                          ? 'bg-emergency-soft text-emergency'
                          : 'bg-success-soft text-success'
                      }`}
                    >
                      {suspended ? p8.admin.usersTab.suspendedStatus : p8.admin.usersTab.activeStatus}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">{item.email}</p>
                  <p className="text-xs text-ink-secondary">
                    {[item.district, item.province].filter(Boolean).join(', ') || 'Nepal'} ·{' '}
                    <span className="uppercase">{item.preferred_language}</span>
                  </p>
                  {item.status_reason ? (
                    <p className="text-xs text-emergency">{item.status_reason}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-3 sm:items-end">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-medium text-ink-muted">
                      {p8.admin.usersTab.assignRoleLabel}:
                    </span>
                    {(['patient', 'doctor', 'admin'] as const).map((r) => {
                      const active = item.roles.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          disabled={actingId === item.id}
                          onClick={() => void handleRoleToggle(item, r)}
                          className={`min-h-8 rounded-md border px-2.5 text-xs font-medium capitalize cursor-pointer ${
                            active
                              ? 'border-brand bg-brand-soft text-brand-strong'
                              : 'border-border bg-canvas text-ink-muted hover:text-ink'
                          }`}
                        >
                          {r}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={reasonMap[item.id] ?? ''}
                      onChange={(e) =>
                        setReasonMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder={p8.admin.usersTab.reasonPrompt}
                      className="min-h-9 w-56 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs text-ink"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant={suspended ? 'outline' : 'emergency'}
                      disabled={actingId === item.id}
                      onClick={() => void handleStatusToggle(item)}
                    >
                      {suspended ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p8.admin.usersTab.reactivateBtn}</span>
                        </>
                      ) : (
                        <>
                          <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p8.admin.usersTab.suspendBtn}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
