"use client";

import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  Star,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import type {
  AdminUserRecord,
  PaginationMeta,
} from "@/components/admin/admin-types";

type RoleFilter = "ALL" | "HOUSEHOLD" | "RECYCLER" | "ADMIN";

export function UsersSection({ refreshKey }: { refreshKey: number }) {
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
      });
      if (roleFilter !== "ALL") params.set("role", roleFilter);
      if (query.trim()) params.set("q", query.trim());

      const { response, result } = await apiFetch<{
        users: AdminUserRecord[];
        pagination: PaginationMeta;
      }>(`/api/admin/users?${params.toString()}`);

      if (response.ok && result.success && result.data) {
        setUsers(result.data.users);
        setPagination(result.data.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, query]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers, refreshKey]);

  const handleToggleSuspend = async (u: AdminUserRecord) => {
    setBusyId(u.id);
    try {
      const nextSuspended = !u.isSuspended;
      const { response, result } = await apiFetch(
        `/api/admin/users/${u.id}/suspend`,
        {
          method: "PATCH",
          body: JSON.stringify({ isSuspended: nextSuspended }),
        },
      );
      if (response.ok && result.success) {
        showToast({
          title: nextSuspended ? "User suspended" : "User unsuspended",
          tone: nextSuspended ? "ochre" : "success",
        });
        await loadUsers();
      } else {
        showToast({
          title: result.error?.message ?? "Unable to update user.",
          tone: "danger",
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "HOUSEHOLD", "RECYCLER", "ADMIN"] as RoleFilter[]).map(
            (role) => (
              <button
                key={role}
                type="button"
                onClick={() => {
                  setRoleFilter(role);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  roleFilter === role
                    ? "bg-ledger-forest text-ledger-forestInk"
                    : "bg-ledger-recessed text-ledger-secondary hover:text-ledger-ink"
                }`}
              >
                {role === "ALL"
                  ? "All Roles"
                  : role.charAt(0) + role.slice(1).toLowerCase()}
              </button>
            ),
          )}
        </div>

        <div className="relative w-full sm:w-80">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ledger-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, email, area..."
            aria-label="Search users"
            className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas pl-9 pr-3 text-xs text-ledger-ink placeholder:text-ledger-muted focus:border-ledger-forest focus:outline-none"
          />
        </div>
      </Card>

      {loading ? (
        <div className="h-72 rounded-xl bg-ledger-recessed" />
      ) : users.length === 0 ? (
        <EmptyState
          title="No users found"
          description="Try a different filter or search."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ledger-border bg-ledger-recessed text-xs font-medium text-ledger-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    User
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Contact
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Activity
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Rating
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Joined
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Moderation
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border">
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className="transition hover:bg-ledger-recessed/40"
                  >
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-bold text-ledger-ink">
                        {u.fullName}
                      </p>
                      {u.recycler ? (
                        <p className="mt-0.5 text-[11px] text-ledger-secondary">
                          {u.recycler.businessName}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono text-xs tabular-nums text-ledger-ink">
                        {u.phone}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ledger-muted">
                        {u.email} · {u.area}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={u.role} />
                        {u.recycler ? (
                          <StatusBadge status={u.recycler.verificationStatus} />
                        ) : null}
                        {u.isSuspended ? (
                          <StatusBadge status="REJECTED" />
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-ledger-secondary">
                      {u.role === "HOUSEHOLD" ? (
                        <span>{u._count.wastePosts} posts</span>
                      ) : u.role === "RECYCLER" ? (
                        <span>{u._count.bids} bids</span>
                      ) : (
                        <span>Admin</span>
                      )}
                      {u._count.disputes > 0 ? (
                        <span className="ml-2 text-ledger-crimson">
                          · {u._count.disputes} disputes
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      {u.ratingCount > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-ledger-ochre">
                          <Star size={12} className="fill-current" />
                          {u.ratingAvg.toFixed(1)} ({u.ratingCount})
                        </span>
                      ) : (
                        <span className="text-ledger-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-ledger-muted">
                      {new Date(u.createdAt).toLocaleDateString("en-BD")}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {u.role !== "ADMIN" ? (
                        <Button
                          size="small"
                          variant={u.isSuspended ? "secondary" : "danger"}
                          className="min-h-[34px] px-2.5 text-xs"
                          disabled={busyId === u.id}
                          onClick={() => void handleToggleSuspend(u)}
                        >
                          {u.isSuspended ? (
                            <>
                              <CheckCircle2 size={13} /> Restore
                            </>
                          ) : (
                            <>
                              <Ban size={13} /> Suspend
                            </>
                          )}
                        </Button>
                      ) : (
                        <span className="text-ledger-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-ledger-border px-4 py-3 text-xs text-ledger-secondary">
            <span className="font-mono tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
              users)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ledger-border bg-ledger-surface text-ledger-ink hover:bg-ledger-recessed disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ledger-border bg-ledger-surface text-ledger-ink hover:bg-ledger-recessed disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
