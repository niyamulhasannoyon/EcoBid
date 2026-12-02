import { Card } from "@/components/ui/card";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-ledger-recessed ${className}`}
    />
  );
}

export function ListingCardSkeleton() {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <SkeletonBlock className="h-3.5 w-16" />
            <SkeletonBlock className="h-3.5 w-12" />
          </div>
          <SkeletonBlock className="h-4 w-3/4" />
        </div>
        <SkeletonBlock className="h-5 w-16 rounded-md" />
      </div>
      <SkeletonBlock className="mt-3 h-3 w-full" />
      <SkeletonBlock className="mt-1.5 h-3 w-2/3" />
      <div className="mt-4 flex items-center justify-between border-t border-ledger-border pt-3">
        <SkeletonBlock className="h-3.5 w-28" />
        <SkeletonBlock className="h-9 w-24 rounded-xl" />
      </div>
    </Card>
  );
}

export function HeroLedgerSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse rounded-2xl border border-ledger-border bg-ledger-recessed p-5"
    >
      <SkeletonBlock className="h-3 w-28 bg-ledger-border/60" />
      <SkeletonBlock className="mt-3 h-8 w-36 bg-ledger-border/60" />
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-ledger-border/60 pt-3">
        <SkeletonBlock className="h-9 w-full bg-ledger-border/60" />
        <SkeletonBlock className="h-9 w-full bg-ledger-border/60" />
      </div>
    </div>
  );
}

export function PostDetailSkeleton() {
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-3.5 w-28" />
            <SkeletonBlock className="h-5 w-4/5" />
          </div>
          <SkeletonBlock className="h-5 w-16" />
        </div>
        <SkeletonBlock className="mt-3 h-3.5 w-full" />
        <SkeletonBlock className="mt-1.5 h-3.5 w-2/3" />
        <SkeletonBlock className="mt-4 h-16 w-full rounded-xl" />
      </Card>
      <ListingCardSkeleton />
    </div>
  );
}
