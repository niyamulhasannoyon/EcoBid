export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-lg bg-ledger-recessed ${className}`}
    />
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="border-b border-ledger-border py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-3.5 w-24" />
          <SkeletonBlock className="h-4 w-3/4" />
        </div>
        <SkeletonBlock className="h-4 w-16" />
      </div>
      <SkeletonBlock className="mt-3 h-3 w-full" />
      <div className="mt-3 flex items-center justify-between">
        <SkeletonBlock className="h-3.5 w-28" />
        <SkeletonBlock className="h-9 w-24 rounded-xl" />
      </div>
    </div>
  );
}

export function HeroLedgerSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-xl bg-ledger-recessed p-4"
    >
      <SkeletonBlock className="h-3 w-24 bg-ledger-border" />
      <SkeletonBlock className="mt-3 h-7 w-32 bg-ledger-border" />
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-ledger-border pt-3">
        <SkeletonBlock className="h-8 w-full bg-ledger-border" />
        <SkeletonBlock className="h-8 w-full bg-ledger-border" />
      </div>
    </div>
  );
}

export function PostDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b border-ledger-border pb-4">
        <SkeletonBlock className="h-3.5 w-28" />
        <SkeletonBlock className="h-5 w-4/5" />
        <SkeletonBlock className="h-3.5 w-full" />
        <SkeletonBlock className="h-14 w-full rounded-xl" />
      </div>
      <ListingCardSkeleton />
    </div>
  );
}
