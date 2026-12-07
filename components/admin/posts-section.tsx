"use client";

import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Heart,
  MessageSquare,
  RotateCcw,
  Search,
  Trash2,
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
  WASTE_CATEGORIES,
  WASTE_CATEGORY_META,
} from "@/lib/constants";
import type {
  AdminPostRecord,
  PaginationMeta,
} from "@/components/admin/admin-types";
import type { WasteCategory } from "@/types/marketplace";

interface PostDetailData {
  id: string;
  title: string;
  description: string;
  category: WasteCategory;
  estimatedWeightKg: number;
  area: string;
  address: string;
  pickupWindow: string;
  status: string;
  isHidden: boolean;
  likeCount: number;
  commentCount: number;
  photos: string[];
  createdAt: string;
  seller: { id: string; fullName: string; phone: string; area: string };
  assignedCollector: {
    id: string;
    fullName: string;
    phone: string;
    collector: { businessName: string } | null;
  } | null;
  assignedHub: { id: string; name: string; area: string } | null;
  collectionRecord: {
    id: string;
    actualWeightKg: number;
    hubVerifiedWeightKg: number | null;
    ratePerKgBdt: number;
    totalValueBdt: number;
    householdPointsAwarded: number;
    collectorPointsAwarded: number;
  } | null;
  comments: Array<{
    id: string;
    body: string;
    status: "VISIBLE" | "HIDDEN" | "DELETED";
    likeCount: number;
    createdAt: string;
    author: { id: string; fullName: string; phone: string; role: string };
  }>;
  likes: Array<{
    id: string;
    createdAt: string;
    user: { id: string; fullName: string; phone: string; role: string };
  }>;
  saves: Array<{
    id: string;
    createdAt: string;
    user: { id: string; fullName: string; phone: string; role: string };
  }>;
}

type PostDetailTab = "overview" | "comments" | "engagement" | "collection";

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
  const [visibilityFilter, setVisibilityFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedPost, setSelectedPost] = useState<AdminPostRecord | null>(
    null,
  );
  const [postDetail, setPostDetail] = useState<PostDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<PostDetailTab>("overview");
  const [editForm, setEditForm] = useState<{
    title: string;
    description: string;
    category: WasteCategory;
    estimatedWeightKg: string;
    area: string;
    pickupWindow: string;
  }>({
    title: "",
    description: "",
    category: "PLASTIC",
    estimatedWeightKg: "1",
    area: "",
    pickupWindow: "",
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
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
      if (visibilityFilter !== "ALL") params.set("visibility", visibilityFilter);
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
  }, [page, statusFilter, categoryFilter, visibilityFilter, query]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts, refreshKey]);

  const loadPostDetail = useCallback(async (postId: string) => {
    setDetailLoading(true);
    try {
      const { response, result } = await apiFetch<{ post: PostDetailData }>(
        `/api/admin/posts/${postId}`,
      );
      if (response.ok && result.success && result.data) {
        const p = result.data.post;
        setPostDetail(p);
        setEditForm({
          title: p.title,
          description: p.description,
          category: p.category,
          estimatedWeightKg: String(p.estimatedWeightKg),
          area: p.area,
          pickupWindow: p.pickupWindow,
        });
      }
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedPost && !dialog.open) {
      dialog.showModal();
      void loadPostDetail(selectedPost.id);
    } else if (!selectedPost && dialog.open) {
      dialog.close();
      setPostDetail(null);
      setConfirmDelete(false);
      setDetailTab("overview");
    }
  }, [selectedPost, loadPostDetail]);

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
        if (selectedPost?.id === postId) await loadPostDetail(postId);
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

  const handleToggleHidden = async (postId: string, nextHidden: boolean) => {
    setBusyId(postId);
    try {
      const { response, result } = await apiFetch(`/api/admin/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({ isHidden: nextHidden }),
      });
      if (response.ok && result.success) {
        showToast({
          title: nextHidden
            ? "Post hidden from feed"
            : "Post restored to feed",
          tone: nextHidden ? "ochre" : "success",
        });
        await loadPosts();
        if (selectedPost?.id === postId) await loadPostDetail(postId);
        onPostMutated();
      } else {
        showToast({
          title: result.error?.message ?? "Unable to update visibility.",
          tone: "danger",
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePostEdit = async () => {
    if (!postDetail) return;
    setBusyId(postDetail.id);
    try {
      const { response, result } = await apiFetch(
        `/api/admin/posts/${postDetail.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: editForm.title,
            description: editForm.description,
            category: editForm.category,
            estimatedWeightKg: Number(editForm.estimatedWeightKg),
            area: editForm.area,
            pickupWindow: editForm.pickupWindow,
          }),
        },
      );
      if (response.ok && result.success) {
        showToast({ title: "Post updated", tone: "success" });
        await loadPosts();
        await loadPostDetail(postDetail.id);
        onPostMutated();
      } else {
        showToast({
          title: result.error?.message ?? "Unable to save post changes.",
          tone: "danger",
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePost = async () => {
    if (!postDetail) return;
    setBusyId(postDetail.id);
    try {
      const { response, result } = await apiFetch(
        `/api/admin/posts/${postDetail.id}`,
        { method: "DELETE" },
      );
      if (response.ok && result.success) {
        showToast({ title: "Post permanently deleted", tone: "ochre" });
        setSelectedPost(null);
        await loadPosts();
        onPostMutated();
      } else {
        showToast({
          title: result.error?.message ?? "Unable to delete post.",
          tone: "danger",
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateComment = async (
    commentId: string,
    status: "VISIBLE" | "HIDDEN" | "DELETED",
  ) => {
    setBusyId(commentId);
    try {
      const { response, result } = await apiFetch(
        `/api/admin/comments/${commentId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      if (response.ok && result.success && postDetail) {
        showToast({ title: `Comment ${status.toLowerCase()}` });
        await loadPostDetail(postDetail.id);
        await loadPosts();
        onPostMutated();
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
            <option value="COLLECTOR_ASSIGNED">Collector Assigned</option>
            <option value="PICKUP_IN_PROGRESS">On the Way</option>
            <option value="COLLECTED">Collected (At Doorstep)</option>
            <option value="COMPLETED">Completed (At Hub)</option>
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

          <select
            aria-label="Filter by feed visibility"
            value={visibilityFilter}
            onChange={(e) => {
              setVisibilityFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs font-medium text-ledger-ink focus:border-ledger-forest focus:outline-none"
          >
            <option value="ALL">All Visibility</option>
            <option value="VISIBLE">Visible on Feed</option>
            <option value="HIDDEN">Hidden</option>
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
        <div className="h-72 rounded-xl bg-ledger-recessed" />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts found"
          description="Try clearing your filters or search."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-ledger-border bg-ledger-recessed text-xs font-medium text-ledger-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Post
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Seller
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Weight
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Engagement
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Control
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border">
                {posts.map((post) => {
                  const meta = WASTE_CATEGORY_META[post.category];
                  return (
                    <tr
                      key={post.id}
                      className="transition hover:bg-ledger-recessed/50"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-ledger-ink">
                            {post.title}
                          </p>
                          {post.isHidden ? (
                            <span className="rounded bg-ledger-ochre/15 px-1.5 py-0.5 text-[10px] font-bold text-ledger-ochre">
                              HIDDEN
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-ledger-muted">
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
                          {post.collectionRecord
                            ? `${post.collectionRecord.actualWeightKg} kg`
                            : `~${post.estimatedWeightKg} kg`}
                        </p>
                        {post.collectionRecord ? (
                          <p className="text-[11px] font-bold text-ledger-forest">
                            ৳
                            {Math.round(
                              post.collectionRecord.totalValueBdt,
                            ).toLocaleString("en-BD")}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] tabular-nums text-ledger-secondary">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1">
                            <Heart size={11} />
                            {post.likeCount ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare size={11} />
                            {post.commentCount ?? 0}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={post.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="small"
                            variant="secondary"
                            className="min-h-[34px] px-2.5 text-xs"
                            onClick={() => setSelectedPost(post)}
                          >
                            <Eye size={13} />
                            Manage
                          </Button>
                          <Button
                            size="small"
                            variant="secondary"
                            className="min-h-[34px] px-2.5 text-xs"
                            disabled={busyId === post.id}
                            onClick={() =>
                              void handleToggleHidden(post.id, !post.isHidden)
                            }
                          >
                            {post.isHidden ? (
                              <>
                                <Eye size={13} />
                                Unhide
                              </>
                            ) : (
                              <>
                                <EyeOff size={13} />
                                Hide
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-ledger-border px-4 py-3 text-xs text-ledger-muted">
              <span className="font-mono tabular-nums">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} posts)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  variant="secondary"
                  className="min-h-[36px] px-2.5 text-xs"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} />
                  Prev
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  className="min-h-[36px] px-2.5 text-xs"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Next
                  <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      )}

      <dialog
        ref={dialogRef}
        onClose={() => setSelectedPost(null)}
        className="w-[min(780px,calc(100%-24px))] rounded-2xl border border-ledger-border bg-ledger-surface p-0 text-ledger-ink shadow-xl backdrop:bg-black/55"
      >
        {detailLoading || !postDetail ? (
          <div className="flex h-64 items-center justify-center p-6 text-xs text-ledger-muted">
            Loading post details...
          </div>
        ) : (
          <div className="flex max-h-[85vh] flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-ledger-border px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={postDetail.status} />
                  {postDetail.isHidden ? (
                    <span className="rounded-full bg-ledger-ochre/15 px-2 py-0.5 text-[10px] font-bold text-ledger-ochre">
                      HIDDEN FROM FEED
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-1.5 text-base font-bold text-ledger-ink">
                  {postDetail.title}
                </h3>
                <p className="mt-0.5 text-xs text-ledger-muted">
                  Seller: {postDetail.seller.fullName} ({postDetail.seller.phone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ledger-muted hover:bg-ledger-recessed hover:text-ledger-ink"
                aria-label="Close post details"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex gap-1 border-b border-ledger-border bg-ledger-recessed/50 px-5 py-2">
              {(
                [
                  { id: "overview", label: "Edit & Controls" },
                  {
                    id: "comments",
                    label: `Comments (${postDetail.comments.length})`,
                  },
                  {
                    id: "engagement",
                    label: `Likes & Saves (${postDetail.likes.length + postDetail.saves.length})`,
                  },
                  { id: "collection", label: "Collection & Hub" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    detailTab === t.id
                      ? "bg-ledger-forest text-ledger-forestInk"
                      : "text-ledger-secondary hover:bg-ledger-recessed hover:text-ledger-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto p-5 text-xs">
              {detailTab === "overview" ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-ledger-secondary">
                        Title
                      </label>
                      <input
                        type="text"
                        value={editForm.title}
                        onChange={(e) =>
                          setEditForm((f) => ({ ...f, title: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs text-ledger-ink focus:border-ledger-forest focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-ledger-secondary">
                        Category
                      </label>
                      <select
                        value={editForm.category}
                        onChange={(e) =>
                          setEditForm((f) => ({
                            ...f,
                            category: e.target.value as WasteCategory,
                          }))
                        }
                        className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs text-ledger-ink focus:border-ledger-forest focus:outline-none"
                      >
                        {WASTE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {WASTE_CATEGORY_META[cat].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-ledger-secondary">
                        Estimated Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={editForm.estimatedWeightKg}
                        onChange={(e) =>
                          setEditForm((f) => ({
                            ...f,
                            estimatedWeightKg: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas px-3 font-mono text-xs text-ledger-ink focus:border-ledger-forest focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-ledger-secondary">
                        Area
                      </label>
                      <input
                        type="text"
                        value={editForm.area}
                        onChange={(e) =>
                          setEditForm((f) => ({ ...f, area: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs text-ledger-ink focus:border-ledger-forest focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-ledger-secondary">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.description}
                      onChange={(e) =>
                        setEditForm((f) => ({
                          ...f,
                          description: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-ledger-border bg-ledger-canvas p-3 text-xs text-ledger-ink focus:border-ledger-forest focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ledger-border pt-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={busyId === postDetail.id}
                        onClick={() =>
                          void handleToggleHidden(
                            postDetail.id,
                            !postDetail.isHidden,
                          )
                        }
                      >
                        {postDetail.isHidden ? (
                          <>
                            <Eye size={13} />
                            Unhide Post
                          </>
                        ) : (
                          <>
                            <EyeOff size={13} />
                            Hide Post
                          </>
                        )}
                      </Button>
                      {postDetail.status !== "COMPLETED" &&
                      postDetail.status !== "CANCELLED" ? (
                        <Button
                          size="small"
                          variant="danger"
                          disabled={busyId === postDetail.id}
                          onClick={() =>
                            void handleStatusChange(postDetail.id, "CANCELLED")
                          }
                        >
                          <Ban size={13} />
                          Cancel Listing
                        </Button>
                      ) : postDetail.status === "CANCELLED" ? (
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={busyId === postDetail.id}
                          onClick={() =>
                            void handleStatusChange(postDetail.id, "OPEN")
                          }
                        >
                          <RotateCcw size={13} />
                          Reopen
                        </Button>
                      ) : null}
                    </div>
                    <Button
                      size="small"
                      disabled={busyId === postDetail.id}
                      onClick={() => void handleSavePostEdit()}
                    >
                      Save Post Changes
                    </Button>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-ledger-crimson/30 bg-ledger-crimson/5 p-3.5">
                    <div>
                      <p className="font-semibold text-ledger-crimson">
                        Delete Post Permanently
                      </p>
                      <p className="text-[11px] text-ledger-secondary">
                        Removes post, collection record, comments, likes, and saves.
                      </p>
                    </div>
                    {!confirmDelete ? (
                      <Button
                        size="small"
                        variant="danger"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <Trash2 size={13} />
                        Delete
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => setConfirmDelete(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          disabled={busyId === postDetail.id}
                          onClick={() => void handleDeletePost()}
                        >
                          Confirm Delete
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              {detailTab === "comments" ? (
                postDetail.comments.length === 0 ? (
                  <EmptyState
                    title="No comments"
                    description="No comments on this post yet."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {postDetail.comments.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-ledger-border p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-ledger-ink">
                              {c.author.fullName} ({c.author.role})
                            </p>
                            <p className="mt-1 text-ledger-secondary">
                              {c.body}
                            </p>
                            <p className="mt-1 text-[11px] text-ledger-muted">
                              {c.likeCount} likes ·{" "}
                              {new Date(c.createdAt).toLocaleString("en-BD")}
                            </p>
                          </div>
                          <span className="rounded bg-ledger-recessed px-2 py-0.5 font-mono text-[10px] font-bold">
                            {c.status}
                          </span>
                        </div>
                        <div className="mt-2 flex gap-2">
                          {c.status !== "VISIBLE" ? (
                            <Button
                              size="small"
                              variant="secondary"
                              disabled={busyId === c.id}
                              onClick={() =>
                                void handleModerateComment(c.id, "VISIBLE")
                              }
                            >
                              Restore
                            </Button>
                          ) : (
                            <Button
                              size="small"
                              variant="secondary"
                              disabled={busyId === c.id}
                              onClick={() =>
                                void handleModerateComment(c.id, "HIDDEN")
                              }
                            >
                              Hide
                            </Button>
                          )}
                          {c.status !== "DELETED" ? (
                            <Button
                              size="small"
                              variant="danger"
                              disabled={busyId === c.id}
                              onClick={() =>
                                void handleModerateComment(c.id, "DELETED")
                              }
                            >
                              Delete
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {detailTab === "engagement" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <h4 className="mb-2 font-semibold text-ledger-ink">
                      Likes ({postDetail.likes.length})
                    </h4>
                    {postDetail.likes.length === 0 ? (
                      <p className="text-ledger-muted">No likes yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {postDetail.likes.map((l) => (
                          <div
                            key={l.id}
                            className="flex items-center justify-between rounded-xl border border-ledger-border p-2.5"
                          >
                            <div>
                              <p className="font-medium text-ledger-ink">
                                {l.user.fullName}
                              </p>
                              <p className="text-[11px] text-ledger-muted">
                                {l.user.phone} · {l.user.role}
                              </p>
                            </div>
                            <span className="font-mono text-[10px] text-ledger-muted">
                              {new Date(l.createdAt).toLocaleDateString("en-BD")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="mb-2 font-semibold text-ledger-ink">
                      Saved By ({postDetail.saves.length})
                    </h4>
                    {postDetail.saves.length === 0 ? (
                      <p className="text-ledger-muted">No saves yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {postDetail.saves.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded-xl border border-ledger-border p-2.5"
                          >
                            <div>
                              <p className="font-medium text-ledger-ink">
                                {s.user.fullName}
                              </p>
                              <p className="text-[11px] text-ledger-muted">
                                {s.user.phone} · {s.user.role}
                              </p>
                            </div>
                            <span className="font-mono text-[10px] text-ledger-muted">
                              {new Date(s.createdAt).toLocaleDateString("en-BD")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              {detailTab === "collection" ? (
                !postDetail.assignedCollector && !postDetail.collectionRecord ? (
                  <EmptyState
                    title="No collector assigned"
                    description="This post has not been claimed by a collector yet."
                  />
                ) : (
                  <div className="space-y-3">
                    {postDetail.assignedCollector ? (
                      <div className="rounded-xl border border-ledger-border p-3">
                        <p className="text-[11px] font-bold uppercase text-ledger-muted">
                          Assigned Collector
                        </p>
                        <p className="mt-1 font-semibold text-ledger-ink">
                          {postDetail.assignedCollector.collector?.businessName ??
                            postDetail.assignedCollector.fullName}
                        </p>
                        <p className="text-[11px] text-ledger-muted">
                          {postDetail.assignedCollector.phone}
                          {postDetail.assignedHub
                            ? ` · Hub: ${postDetail.assignedHub.name}`
                            : ""}
                        </p>
                      </div>
                    ) : null}
                    {postDetail.collectionRecord ? (
                      <div className="rounded-xl border border-ledger-border bg-ledger-recessed/40 p-3 text-xs">
                        <p className="font-bold text-ledger-ink">
                          Collection Record
                        </p>
                        <p className="mt-1 text-ledger-secondary">
                          Doorstep: {postDetail.collectionRecord.actualWeightKg} kg ·
                          Rate: ৳{postDetail.collectionRecord.ratePerKgBdt}/kg ·
                          Total: ৳{postDetail.collectionRecord.totalValueBdt}
                        </p>
                        <p className="mt-0.5 text-ledger-secondary">
                          Household Pts: +{postDetail.collectionRecord.householdPointsAwarded} ·
                          Collector Pts: +{postDetail.collectionRecord.collectorPointsAwarded}
                          {postDetail.collectionRecord.hubVerifiedWeightKg
                            ? ` · Hub Verified: ${postDetail.collectionRecord.hubVerifiedWeightKg} kg`
                            : ""}
                        </p>
                      </div>
                    ) : null}
                  </div>
                )
              ) : null}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
