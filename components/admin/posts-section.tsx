"use client";

import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/mobile/shared-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import {
  PAYMENT_METHOD_LABELS,
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import type {
  AdminPostRecord,
  PaginationMeta,
} from "@/components/admin/admin-types";

export function PostsSection({
  refreshKey,
  onPostMutated,
}: {
  refreshKey: number;
  onPostMutated: () => void;
}) {
  const { showToast } = useToast();
  const [posts, setPosts] = useState<AdminPostRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<AdminPostRecord | null>(
    null,
  );
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
      });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (query.trim()) params.set("q", query.trim());

      const { response, result } = await apiFetch<{
        posts: AdminPostRecord[];
        pagination: PaginationMeta;
      }>(`/api/admin/posts?${params.toString()}`);

      if (response.ok && result.success && result.data) {
        setPosts(result.data.posts);
        setPagination(result.data.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, categoryFilter, query]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts, refreshKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedPost && !dialog.open) {
      dialog.showModal();
    } else if (!selectedPost && dialog.open) {
      dialog.close();
    }
  }, [selectedPost]);

  const handleStatusChange = async (
    postId: string,
    status: "OPEN" | "CANCELLED",
  ) => {
    setBusyId(postId);
    try {
      const { response, result } = await apiFetch(`/api/admin/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (response.ok && result.success) {
        showToast({
          title:
            status === "CANCELLED" ? "Listing cancelled" : "Listing reopened",
          tone: status === "CANCELLED" ? "ochre" : "success",
        });
        await loadPosts();
        onPostMutated();
      } else if (!result.success) {
        showToast({
          title: result.error?.message ?? "Unable to update listing.",
          tone: "danger",
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs font-medium text-ledger-ink focus:border-ledger-forest focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="BID_ACCEPTED">Bid Accepted</option>
            <option value="PICKUP_IN_PROGRESS">En Route</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs font-medium text-ledger-ink focus:border-ledger-forest focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {WASTE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {WASTE_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-80">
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
            placeholder="Search title, area, seller name or phone..."
            aria-label="Search waste posts"
            className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas pl-9 pr-3 text-xs text-ledger-ink placeholder:text-ledger-muted focus:border-ledger-forest focus:outline-none"
          />
        </div>
      </Card>

      {loading ? (
        <Card className="h-72 animate-pulse p-6" />
      ) : posts.length === 0 ? (
        <EmptyState
          variant="ledger"
          title="No waste posts found"
          description="Try clearing your filters or search query."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ledger-border bg-ledger-recessed/70 font-mono text-[10px] uppercase tracking-wider text-ledger-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Listing
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Seller & Area
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold text-right">
                    Weight
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Bids / Buyer
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border">
                {posts.map((post) => {
                  const meta = WASTE_CATEGORY_META[post.category];
                  return (
                    <tr
                      key={post.id}
                      className="transition hover:bg-ledger-recessed/40"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-ledger-ink">{post.title}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ledger-muted">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: meta.swatchColor }}
                          />
                          {meta.shortLabel} ·{" "}
                          {new Date(post.createdAt).toLocaleDateString("en-BD")}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ledger-ink">
                          {post.seller.fullName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ledger-muted">
                          {post.area} ·{" "}
                          <span className="font-mono tabular-nums">
                            {post.seller.phone}
                          </span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                        <p className="font-semibold text-ledger-ink">
                          {post.transaction
                            ? `${post.transaction.actualWeightKg} kg`
                            : `~${post.estimatedWeightKg} kg`}
                        </p>
                        {post.transaction ? (
                          <p className="text-[11px] font-bold text-ledger-forest">
                            ৳
                            {Math.round(
                              post.transaction.totalAmountBdt,
                            ).toLocaleString("en-BD")}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-[11px] tabular-nums text-ledger-ink">
                          {post.bidCount} {post.bidCount === 1 ? "bid" : "bids"}
                        </p>
                        {post.acceptedBid ? (
                          <p className="mt-0.5 truncate text-[11px] text-ledger-secondary">
                            {post.acceptedBid.recycler.recycler?.businessName ??
                              post.acceptedBid.recycler.fullName}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={post.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="small"
                            variant="secondary"
                            className="min-h-[34px] px-2.5 text-xs"
                            onClick={() => setSelectedPost(post)}
                          >
                            <Eye size={13} />
                            Details
                          </Button>
                          {post.status === "OPEN" ? (
                            <Button
                              size="small"
                              variant="danger"
                              className="min-h-[34px] px-2.5 text-xs"
                              disabled={busyId === post.id}
                              onClick={() =>
                                handleStatusChange(post.id, "CANCELLED")
                              }
                            >
                              <Ban size={13} />
                              Cancel
                            </Button>
                          ) : post.status === "CANCELLED" ? (
                            <Button
                              size="small"
                              variant="secondary"
                              className="min-h-[34px] px-2.5 text-xs"
                              disabled={busyId === post.id}
                              onClick={() => handleStatusChange(post.id, "OPEN")}
                            >
                              <RotateCcw size={13} />
                              Reopen
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-ledger-border px-4 py-3 text-xs text-ledger-secondary">
            <span className="font-mono tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
              total)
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

      {/* Post Inspection Modal */}
      <dialog
        ref={dialogRef}
        onClose={() => setSelectedPost(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSelectedPost(null);
        }}
        className="w-full max-w-xl rounded-2xl border border-ledger-border bg-ledger-surface p-0 text-ledger-ink shadow-2xl backdrop:bg-black/50"
      >
        {selectedPost ? (
          <div className="max-h-[85dvh] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-3 border-b border-ledger-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedPost.status} />
                  <span className="font-mono text-[11px] text-ledger-muted">
                    {WASTE_CATEGORY_META[selectedPost.category].label}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-ledger-ink">
                  {selectedPost.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ledger-muted hover:bg-ledger-recessed hover:text-ledger-ink"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <p className="leading-relaxed text-ledger-secondary">
                {selectedPost.description}
              </p>

              {selectedPost.photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {selectedPost.photos.map((src, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={idx}
                      src={src}
                      alt={`${selectedPost.title} photo ${idx + 1}`}
                      className="h-24 w-full rounded-xl border border-ledger-border object-cover"
                    />
                  ))}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-ledger-border bg-ledger-recessed/60 p-3.5">
                <div>
                  <p className="font-mono text-[10px] uppercase text-ledger-muted">
                    Seller
                  </p>
                  <p className="mt-0.5 font-semibold text-ledger-ink">
                    {selectedPost.seller.fullName}
                  </p>
                  <p className="font-mono text-[11px] text-ledger-secondary">
                    {selectedPost.seller.phone}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-ledger-muted">
                    Pickup Window
                  </p>
                  <p className="mt-0.5 font-semibold text-ledger-ink">
                    {selectedPost.pickupWindow}
                  </p>
                  <p className="text-[11px] text-ledger-secondary">
                    {selectedPost.address}, {selectedPost.area}
                  </p>
                </div>
              </div>

              {selectedPost.transaction ? (
                <div className="rounded-xl border border-ledger-forest/30 bg-ledger-forest/5 p-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase text-ledger-forest">
                    Completed Transaction
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2 font-mono">
                    <div>
                      <span className="block text-[10px] text-ledger-muted">
                        Actual Weight
                      </span>
                      <span className="font-bold text-ledger-ink">
                        {selectedPost.transaction.actualWeightKg} kg
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-ledger-muted">
                        Total Paid
                      </span>
                      <span className="font-bold text-ledger-forest">
                        ৳
                        {Math.round(
                          selectedPost.transaction.totalAmountBdt,
                        ).toLocaleString("en-BD")}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-ledger-muted">
                        Method
                      </span>
                      <span className="font-bold text-ledger-ink">
                        {PAYMENT_METHOD_LABELS[
                          selectedPost.transaction.paymentMethod
                        ] ?? selectedPost.transaction.paymentMethod}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
