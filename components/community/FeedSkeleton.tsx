import { SkeletonBlock } from "@/components/ui/skeleton";

export function FeedPostCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-ledger-border bg-ledger-surface px-3 py-2 shadow-ledger"
    >
      <div className="flex h-7 items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SkeletonBlock className="h-7 w-7 rounded-full" />
          <SkeletonBlock className="h-3.5 w-24" />
          <SkeletonBlock className="h-3 w-16" />
        </div>
        <SkeletonBlock className="h-5 w-14 rounded-full" />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-5 w-28 rounded-full" />
        </div>
        <SkeletonBlock className="h-[88px] w-[88px] shrink-0 rounded-xl" />
      </div>
      <div className="mt-1.5 flex h-[34px] items-center justify-between border-t border-ledger-border/70 pt-1">
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-5 w-10 rounded-lg" />
          <SkeletonBlock className="h-5 w-10 rounded-lg" />
          <SkeletonBlock className="h-5 w-8 rounded-lg" />
        </div>
        <SkeletonBlock className="h-5 w-14 rounded-lg" />
      </div>
    </div>
  );
}

export function FeedSkeleton() {
  return (
    <div className="space-y-2.5">
      <FeedPostCardSkeleton />
      <FeedPostCardSkeleton />
      <FeedPostCardSkeleton />
    </div>
  );
}
