"use client";

import { AlertCircle, LoaderCircle, Send, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CommentItem } from "@/components/community/CommentItem";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { COMMENT_MAX_LENGTH } from "@/lib/community-config";
import { triggerHaptic } from "@/lib/native";
import { useForegroundPolling } from "@/lib/use-polling";
import { useRealtimeEvents } from "@/lib/use-realtime";
import type {
  CommentSort,
  CommunityCommentItem,
  CommunityPostItem,
} from "@/types/community";

interface CommentSheetProps {
  open: boolean;
  post: CommunityPostItem | null;
  viewerId: string;
  isSuspended?: boolean;
  commentBannedUntil?: string | null;
  onClose: () => void;
  onCommentCountChange: (postId: string, nextCount: number) => void;
  onReportComment: (comment: CommunityCommentItem) => void;
}

export function CommentSheet({
  open,
  post,
  viewerId,
  isSuspended = false,
  commentBannedUntil = null,
  onClose,
  onCommentCountChange,
  onReportComment,
}: CommentSheetProps) {
  const { showToast } = useToast();
  const [comments, setComments] = useState<CommunityCommentItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [sort, setSort] = useState<CommentSort>("newest");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<CommunityCommentItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const isCommentBanned = Boolean(
    commentBannedUntil && new Date(commentBannedUntil) > new Date(),
  );

  const loadComments = useCallback(
    async (cursor?: string, silent = false) => {
      if (!post) return;
      if (cursor) setLoadingMore(true);
      else if (!silent) setLoading(true);

      try {
        const params = new URLSearchParams({ sort, limit: "15" });
        if (cursor) params.set("cursor", cursor);

        const { response, result } = await apiFetch<{
          comments: CommunityCommentItem[];
          nextCursor: string | null;
        }>(`/api/community/posts/${post.id}/comments?${params.toString()}`);

        if (response.ok && result.success && result.data) {
          const incoming = result.data.comments;
          setComments((prev) => {
            if (cursor) {
              return [
                ...prev,
                ...incoming.filter((c) => !prev.some((p) => p.id === c.id)),
              ];
            }
            if (silent && prev.length > incoming.length) {
              const incomingIds = new Set(incoming.map((c) => c.id));
              const olderLoaded = prev.filter((c) => !incomingIds.has(c.id));
              return sort === "newest"
                ? [...incoming, ...olderLoaded]
                : [...olderLoaded, ...incoming];
            }
            return incoming;
          });
          if (!silent || !nextCursor) {
            setNextCursor(result.data.nextCursor);
          }
        }
      } finally {
        if (!silent) setLoading(false);
        setLoadingMore(false);
      }
    },
    [post, sort, nextCursor],
  );

  useEffect(() => {
    if (open && post) {
      setFormError("");
      setReplyTo(null);
      void loadComments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, post?.id, sort]);

  const sseConnected = useRealtimeEvents(
    (event) => {
      if (!post) return;
      if (
        event.type === "community:post_commented" &&
        event.payload.postId === post.id
      ) {
        const { comment, parentId, commentCount, actorId } = event.payload;
        const normalized: CommunityCommentItem = {
          ...comment,
          viewerHasLiked:
            actorId === viewerId ? comment.viewerHasLiked : false,
        };
        if (parentId) {
          setComments((prev) =>
            prev.map((c) => {
              if (c.id !== parentId) return c;
              const existingReplies = c.replies ?? [];
              if (existingReplies.some((r) => r.id === normalized.id)) {
                return c;
              }
              return {
                ...c,
                replyCount: c.replyCount + 1,
                replies: [...existingReplies, normalized],
              };
            }),
          );
        } else {
          setComments((prev) => {
            if (prev.some((c) => c.id === normalized.id)) return prev;
            return sort === "newest"
              ? [normalized, ...prev]
              : [...prev, normalized];
          });
        }
        onCommentCountChange(post.id, commentCount);
      } else if (
        event.type === "community:comment_updated" &&
        event.payload.postId === post.id
      ) {
        const updated = event.payload.comment;
        setComments((prev) =>
          prev.map((c) => {
            if (c.id === updated.id) {
              return {
                ...updated,
                viewerHasLiked: c.viewerHasLiked,
                replies: c.replies,
              };
            }
            if (c.replies) {
              return {
                ...c,
                replies: c.replies.map((r) =>
                  r.id === updated.id
                    ? {
                        ...updated,
                        viewerHasLiked: r.viewerHasLiked,
                      }
                    : r,
                ),
              };
            }
            return c;
          }),
        );
      } else if (
        event.type === "community:comment_deleted" &&
        event.payload.postId === post.id
      ) {
        const { commentId, commentCount } = event.payload;
        setComments((prev) =>
          prev
            .filter((c) => c.id !== commentId)
            .map((c) => ({
              ...c,
              replies: c.replies?.filter((r) => r.id !== commentId),
            })),
        );
        onCommentCountChange(post.id, commentCount);
      } else if (
        event.type === "community:comment_liked" &&
        event.payload.postId === post.id
      ) {
        const { commentId, likeCount, actorId, liked } = event.payload;
        setComments((prev) =>
          prev.map((c) => {
            if (c.id === commentId) {
              return {
                ...c,
                likeCount,
                viewerHasLiked:
                  actorId === viewerId ? liked : c.viewerHasLiked,
              };
            }
            if (c.replies) {
              return {
                ...c,
                replies: c.replies.map((r) =>
                  r.id === commentId
                    ? {
                        ...r,
                        likeCount,
                        viewerHasLiked:
                          actorId === viewerId ? liked : r.viewerHasLiked,
                      }
                    : r,
                ),
              };
            }
            return c;
          }),
        );
      }
    },
    open && Boolean(post),
  );

  useForegroundPolling(
    () => loadComments(undefined, true),
    sseConnected ? 15_000 : 2_500,
    open && Boolean(post),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !body.trim() || submitting) return;
    setSubmitting(true);
    setFormError("");
    try {
      const { response, result } = await apiFetch<{
        comment: CommunityCommentItem;
        commentCount: number;
      }>(`/api/community/posts/${post.id}/comments`, {
        method: "POST",
        body: JSON.stringify({
          body: body.trim(),
          ...(replyTo ? { parentId: replyTo.id } : {}),
        }),
      });

      if (!response.ok || !result.success || !result.data) {
        setFormError(result.error?.message ?? "Unable to post comment.");
        void triggerHaptic("error");
        return;
      }

      const created = result.data.comment;
      if (replyTo) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTo.id
              ? {
                  ...c,
                  replyCount: c.replyCount + 1,
                  replies: [...(c.replies ?? []), created],
                }
              : c,
          ),
        );
      } else {
        setComments((prev) => [created, ...prev]);
      }

      onCommentCountChange(post.id, result.data.commentCount);
      setBody("");
      setReplyTo(null);
      void triggerHaptic("success");
    } catch {
      setFormError("Connection error. Try again.");
      void triggerHaptic("error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditComment = async (
    commentId: string,
    nextBody: string,
  ): Promise<string | null> => {
    const { response, result } = await apiFetch<{
      comment: CommunityCommentItem;
    }>(`/api/community/comments/${commentId}`, {
      method: "PATCH",
      body: JSON.stringify({ body: nextBody }),
    });
    if (!response.ok || !result.success || !result.data) {
      return result.error?.message ?? "Unable to update comment.";
    }
    const updated = result.data.comment;
    setComments((prev) =>
      prev.map((c) => {
        if (c.id === commentId) return { ...updated, replies: c.replies };
        if (c.replies) {
          return {
            ...c,
            replies: c.replies.map((r) => (r.id === commentId ? updated : r)),
          };
        }
        return c;
      }),
    );
    showToast({ title: "Comment updated" });
    return null;
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!post) return;
    const { response, result } = await apiFetch<{ commentCount: number }>(
      `/api/community/comments/${commentId}`,
      { method: "DELETE" },
    );
    if (!response.ok || !result.success || !result.data) {
      showToast({
        title: result.error?.message ?? "Unable to delete comment.",
        tone: "danger",
      });
      return;
    }

    setComments((prev) =>
      prev
        .filter((c) => c.id !== commentId)
        .map((c) => ({
          ...c,
          replies: c.replies?.filter((r) => r.id !== commentId),
        })),
    );
    onCommentCountChange(post.id, result.data.commentCount);
    showToast({ title: "Comment removed", tone: "ochre" });
  };

  const handleToggleCommentLike = async (commentId: string) => {
    // Optimistic toggle across top-level & replies
    const toggleList = (items: CommunityCommentItem[]): CommunityCommentItem[] =>
      items.map((item) => {
        if (item.id === commentId) {
          const nextLiked = !item.viewerHasLiked;
          return {
            ...item,
            viewerHasLiked: nextLiked,
            likeCount: Math.max(0, item.likeCount + (nextLiked ? 1 : -1)),
          };
        }
        if (item.replies) {
          return { ...item, replies: toggleList(item.replies) };
        }
        return item;
      });

    const snapshot = comments;
    setComments((prev) => toggleList(prev));

    const { response, result } = await apiFetch<{
      liked: boolean;
      likeCount: number;
    }>(`/api/community/comments/${commentId}/like`, { method: "POST" });

    if (!response.ok || !result.success || !result.data) {
      setComments(snapshot);
      return;
    }

    const syncExact = (items: CommunityCommentItem[]): CommunityCommentItem[] =>
      items.map((item) => {
        if (item.id === commentId && result.data) {
          return {
            ...item,
            viewerHasLiked: result.data.liked,
            likeCount: result.data.likeCount,
          };
        }
        if (item.replies) {
          return { ...item, replies: syncExact(item.replies) };
        }
        return item;
      });
    setComments((prev) => syncExact(prev));
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Comments"
      subtitle={post?.title}
    >
      <div className="space-y-4">
        {/* Sort Controls */}
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-semibold tabular-nums text-ledger-muted">
            {post?.commentCount ?? 0}{" "}
            {(post?.commentCount ?? 0) === 1 ? "comment" : "comments"}
          </span>
          <div className="flex gap-1 rounded-xl border border-ledger-border bg-ledger-recessed p-0.5">
            {(["newest", "top"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSort(mode)}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-bold transition ${
                  sort === mode
                    ? "bg-ledger-surface text-ledger-ink shadow-sm"
                    : "text-ledger-muted hover:text-ledger-ink"
                }`}
              >
                {mode === "newest" ? "Newest" : "Top"}
              </button>
            ))}
          </div>
        </div>

        {/* Composer */}
        {isSuspended || isCommentBanned ? (
          <div className="rounded-2xl border border-ledger-ochre/30 bg-ledger-ochre/10 px-3.5 py-2.5 text-xs font-medium text-ledger-ochre">
            {isSuspended
              ? "Your account is suspended in read-only mode."
              : "Commenting is temporarily restricted on your account."}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2">
            {replyTo ? (
              <div className="flex items-center justify-between rounded-xl border border-ledger-glassBorder bg-ledger-forest/10 px-3 py-1.5 text-xs text-ledger-accentInk">
                <span>
                  Replying to <strong>{replyTo.author.displayName}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  aria-label="Cancel reply"
                  className="p-1"
                >
                  <X size={13} />
                </button>
              </div>
            ) : null}

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <textarea
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (formError) setFormError("");
                  }}
                  maxLength={COMMENT_MAX_LENGTH}
                  rows={2}
                  placeholder={
                    replyTo
                      ? "Write a reply (keep phone/links private)..."
                      : "Ask about material condition or pickup..."
                  }
                  aria-label="Write a comment"
                  className="w-full resize-none rounded-2xl border border-ledger-border bg-ledger-recessed/70 px-3.5 py-2.5 text-sm text-ledger-ink outline-none placeholder:text-ledger-muted focus:border-ledger-forest focus:bg-ledger-surface"
                />
              </div>
              <Button
                type="submit"
                disabled={submitting || !body.trim()}
                className="h-12 w-12 shrink-0 px-0"
                aria-label="Post comment"
              >
                {submitting ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Send size={17} />
                )}
              </Button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-ledger-muted">
              <span>No phone numbers, links, or handles — use in-app bids.</span>
              <span className="font-mono tabular-nums">
                {body.length}/{COMMENT_MAX_LENGTH}
              </span>
            </div>

            {formError ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-ledger-crimson/35 bg-ledger-crimson/10 px-3 py-2 text-xs font-medium text-ledger-crimson"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{formError}</span>
              </p>
            ) : null}
          </form>
        )}

        {/* Comment Thread */}
        {loading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-16 w-full" />
            <SkeletonBlock className="h-16 w-full" />
          </div>
        ) : comments.length === 0 ? (
          <p className="rounded-2xl bg-ledger-recessed px-4 py-8 text-center text-xs text-ledger-secondary">
            No comments yet. Start the conversation!
          </p>
        ) : (
          <div className="space-y-3.5">
            {comments.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                viewerId={viewerId}
                isSuspended={isSuspended || isCommentBanned}
                onReply={(c) => setReplyTo(c)}
                onEdit={handleEditComment}
                onDelete={handleDeleteComment}
                onToggleLike={handleToggleCommentLike}
                onReport={onReportComment}
              />
            ))}

            {nextCursor ? (
              <Button
                variant="secondary"
                size="small"
                className="w-full"
                disabled={loadingMore}
                onClick={() => void loadComments(nextCursor)}
              >
                {loadingMore ? (
                  <>
                    <LoaderCircle size={14} className="animate-spin" /> Loading...
                  </>
                ) : (
                  "Load more comments"
                )}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
