"use client";

import {
  CheckCircle2,
  LoaderCircle,
  PackageCheck,
  Plus,
  ShoppingBag,
  Warehouse,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api-client";
import { WASTE_CATEGORIES } from "@/lib/constants";
import { getCategoryMeta } from "@/lib/i18n";
import type { WastePostItem } from "@/types/marketplace";
import type { BulkSaleBatchItem, HubDetailItem } from "@/types/rewards";

export function HubInventorySection({
  onChanged,
}: {
  onChanged: () => void;
}) {
  const { lang } = useLanguage();
  const { showToast } = useToast();

  const [hubs, setHubs] = useState<HubDetailItem[]>([]);
  const [pendingIntakes, setPendingIntakes] = useState<WastePostItem[]>([]);
  const [batches, setBatches] = useState<BulkSaleBatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [intakeWeights, setIntakeWeights] = useState<Record<string, string>>({});
  const [verifyingPostId, setVerifyingPostId] = useState<string | null>(null);

  // Create Hub form
  const [showNewHub, setShowNewHub] = useState(false);
  const [hubName, setHubName] = useState("");
  const [hubArea, setHubArea] = useState("");
  const [hubAddress, setHubAddress] = useState("");
  const [creatingHub, setCreatingHub] = useState(false);

  // Create Bulk Sale form
  const [saleHubId, setSaleHubId] = useState("");
  const [saleCategory, setSaleCategory] = useState<string>("PLASTIC");
  const [buyerName, setBuyerName] = useState("");
  const [buyerContact, setBuyerContact] = useState("");
  const [weightSoldKg, setWeightSoldKg] = useState("");
  const [pricePerKgBdt, setPricePerKgBdt] = useState("");
  const [saleNotes, setSaleNotes] = useState("");
  const [recordingSale, setRecordingSale] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [hubsRes, intakesRes, salesRes] = await Promise.all([
        apiFetch<{ hubs: HubDetailItem[] }>("/api/admin/hubs"),
        apiFetch<{ pendingIntakes: WastePostItem[] }>(
          "/api/admin/hubs/verify-intake",
        ),
        apiFetch<{ batches: BulkSaleBatchItem[] }>("/api/admin/bulk-sales"),
      ]);

      if (hubsRes.response.ok && hubsRes.result.success && hubsRes.result.data) {
        setHubs(hubsRes.result.data.hubs);
        if (!saleHubId && hubsRes.result.data.hubs[0]) {
          setSaleHubId(hubsRes.result.data.hubs[0].id);
        }
      }
      if (
        intakesRes.response.ok &&
        intakesRes.result.success &&
        intakesRes.result.data
      ) {
        setPendingIntakes(intakesRes.result.data.pendingIntakes);
        const initialWeights: Record<string, string> = {};
        for (const p of intakesRes.result.data.pendingIntakes) {
          initialWeights[p.id] = String(
            p.collectionRecord?.actualWeightKg ?? p.estimatedWeightKg,
          );
        }
        setIntakeWeights(initialWeights);
      }
      if (
        salesRes.response.ok &&
        salesRes.result.success &&
        salesRes.result.data
      ) {
        setBatches(salesRes.result.data.batches);
      }
    } finally {
      setLoading(false);
    }
  }, [saleHubId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleConfirmIntake = async (postId: string, hubId?: string | null) => {
    const weight = Number(intakeWeights[postId] ?? "0");
    if (!Number.isFinite(weight) || weight <= 0) {
      showToast({ title: "Enter a valid verified weight in kg.", tone: "danger" });
      return;
    }

    setVerifyingPostId(postId);
    const { response, result } = await apiFetch(
      "/api/admin/hubs/verify-intake",
      {
        method: "POST",
        body: JSON.stringify({
          postId,
          hubVerifiedWeightKg: weight,
          ...(hubId ? { hubId } : {}),
        }),
      },
    );
    setVerifyingPostId(null);

    if (!response.ok || !result.success) {
      showToast({ title: result.error?.message ?? "Failed to verify intake.", tone: "danger" });
      return;
    }

    showToast({ title: "Hub intake verified & collector points credited!", tone: "success" });
    await loadAll();
    onChanged();
  };

  const handleCreateHub = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingHub(true);
    const { response, result } = await apiFetch("/api/admin/hubs", {
      method: "POST",
      body: JSON.stringify({
        name: hubName,
        area: hubArea,
        address: hubAddress,
      }),
    });
    setCreatingHub(false);

    if (!response.ok || !result.success) {
      showToast({ title: result.error?.message ?? "Unable to create hub.", tone: "danger" });
      return;
    }

    showToast({ title: "Hub created!", tone: "success" });
    setHubName("");
    setHubArea("");
    setHubAddress("");
    setShowNewHub(false);
    await loadAll();
    onChanged();
  };

  const handleRecordBulkSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecordingSale(true);
    const { response, result } = await apiFetch("/api/admin/bulk-sales", {
      method: "POST",
      body: JSON.stringify({
        hubId: saleHubId,
        category: saleCategory,
        buyerName,
        buyerContact,
        weightSoldKg: Number(weightSoldKg),
        pricePerKgBdt: Number(pricePerKgBdt),
        notes: saleNotes,
      }),
    });
    setRecordingSale(false);

    if (!response.ok || !result.success) {
      showToast({
        title: result.error?.message ?? "Unable to record bulk sale.",
        tone: "danger",
      });
      return;
    }

    showToast({ title: "Bulk sale batch recorded & inventory updated!", tone: "success" });
    setBuyerName("");
    setBuyerContact("");
    setWeightSoldKg("");
    setPricePerKgBdt("");
    setSaleNotes("");
    await loadAll();
    onChanged();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-ledger-muted">
        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Loading Hub
        operations...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Hub Drop-Off Verification Queue */}
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-ledger-forest" />
            <h2 className="text-base font-extrabold text-ledger-ink">
              Hub Drop-Off Verification Queue ({pendingIntakes.length})
            </h2>
          </div>
        </div>

        {pendingIntakes.length === 0 ? (
          <p className="mt-3 text-xs text-ledger-muted">
            No collected pickups awaiting hub verification right now.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingIntakes.map((post) => (
              <div
                key={post.id}
                className="flex flex-col gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ledger-ink">
                    {post.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ledger-secondary">
                    {getCategoryMeta(post.category, lang).label} · Collector:{" "}
                    {post.assignedCollector?.businessName ??
                      post.assignedCollector?.fullName ??
                      "Collector"}{" "}
                    · Doorstep:{" "}
                    <span className="font-mono font-bold">
                      {post.collectionRecord?.actualWeightKg ??
                        post.estimatedWeightKg}{" "}
                      kg
                    </span>
                  </p>
                  {post.assignedHub ? (
                    <p className="mt-0.5 text-[11px] text-ledger-muted">
                      Hub: {post.assignedHub.name}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={intakeWeights[post.id] ?? ""}
                    onChange={(e) =>
                      setIntakeWeights((prev) => ({
                        ...prev,
                        [post.id]: e.target.value,
                      }))
                    }
                    className="h-10 w-24 rounded-xl border border-ledger-border bg-ledger-surface px-2.5 font-mono text-xs font-bold text-ledger-ink"
                    aria-label="Verified weight (kg)"
                  />
                  <span className="text-xs font-semibold text-ledger-muted">
                    kg
                  </span>
                  <Button
                    size="small"
                    disabled={verifyingPostId === post.id}
                    onClick={() =>
                      void handleConfirmIntake(post.id, post.assignedHubId)
                    }
                  >
                    <CheckCircle2 size={14} />
                    {verifyingPostId === post.id
                      ? "Verifying..."
                      : "Confirm Intake"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Hubs & Live Inventory */}
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Warehouse className="h-5 w-5 text-ledger-forest" />
            <h2 className="text-base font-extrabold text-ledger-ink">
              Hubs &amp; Category Stock ({hubs.length})
            </h2>
          </div>
          <Button
            size="small"
            variant="secondary"
            onClick={() => setShowNewHub((v) => !v)}
          >
            <Plus size={14} /> Add Hub
          </Button>
        </div>

        {showNewHub ? (
          <form
            onSubmit={handleCreateHub}
            className="mt-4 grid gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/50 p-4 sm:grid-cols-3"
          >
            <Field
              label="Hub Name"
              required
              value={hubName}
              onChange={(e) => setHubName(e.target.value)}
              placeholder="e.g. Mirpur Collection Hub"
            />
            <Field
              label="Area"
              required
              value={hubArea}
              onChange={(e) => setHubArea(e.target.value)}
              placeholder="e.g. Mirpur 10, Dhaka"
            />
            <Field
              label="Full Address"
              required
              value={hubAddress}
              onChange={(e) => setHubAddress(e.target.value)}
              placeholder="Plot 12, Road 4..."
            />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="small"
                onClick={() => setShowNewHub(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="small" disabled={creatingHub}>
                {creatingHub ? "Creating..." : "Create Hub"}
              </Button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 space-y-4">
          {hubs.map((hub) => (
            <div
              key={hub.id}
              className="rounded-2xl border border-ledger-border bg-ledger-recessed/30 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-ledger-ink">
                    {hub.name}
                  </h3>
                  <p className="text-xs text-ledger-secondary">
                    {hub.area} · {hub.address}
                  </p>
                </div>
                <span className="rounded-full bg-ledger-forest/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-ledger-forest">
                  {hub.collectorCount ?? 0} collectors
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {WASTE_CATEGORIES.map((cat) => {
                  const inv = hub.inventory.find((i) => i.category === cat);
                  return (
                    <div
                      key={cat}
                      className="rounded-xl border border-ledger-border bg-ledger-surface p-2.5"
                    >
                      <p className="text-[10px] font-bold text-ledger-muted">
                        {getCategoryMeta(cat, lang).short}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-extrabold text-ledger-ink tabular-nums">
                        {Math.round((inv?.availableWeightKg ?? 0) * 10) / 10} kg
                      </p>
                      <p className="text-[10px] text-ledger-muted">
                        Sold:{" "}
                        {Math.round((inv?.totalSoldKg ?? 0) * 10) / 10} kg
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Record Bulk Sale Batch & History */}
      <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-ledger-forest" />
          <h2 className="text-base font-extrabold text-ledger-ink">
            Bulk Resale Batches
          </h2>
        </div>

        <form
          onSubmit={handleRecordBulkSale}
          className="mt-4 grid gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/40 p-4 sm:grid-cols-3"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-ledger-secondary">
              Hub
            </label>
            <select
              value={saleHubId}
              onChange={(e) => setSaleHubId(e.target.value)}
              className="h-11 w-full rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink"
            >
              {hubs.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ledger-secondary">
              Category
            </label>
            <select
              value={saleCategory}
              onChange={(e) => setSaleCategory(e.target.value)}
              className="h-11 w-full rounded-xl border border-ledger-border bg-ledger-surface px-3 text-xs font-semibold text-ledger-ink"
            >
              {WASTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryMeta(cat, lang).label}
                </option>
              ))}
            </select>
          </div>
          <Field
            label="Buyer Name"
            required
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            placeholder="e.g. Bengal Recycling Mills"
          />
          <Field
            label="Buyer Contact"
            required
            value={buyerContact}
            onChange={(e) => setBuyerContact(e.target.value)}
            placeholder="017XXXXXXXX"
          />
          <Field
            label="Weight Sold (kg)"
            type="number"
            step="0.1"
            min="0.1"
            required
            value={weightSoldKg}
            onChange={(e) => setWeightSoldKg(e.target.value)}
            placeholder="e.g. 250"
          />
          <Field
            label="Price (৳/kg)"
            type="number"
            step="0.5"
            min="0.5"
            required
            value={pricePerKgBdt}
            onChange={(e) => setPricePerKgBdt(e.target.value)}
            placeholder="e.g. 42"
          />
          <div className="sm:col-span-2">
            <Field
              label="Notes (optional)"
              value={saleNotes}
              onChange={(e) => setSaleNotes(e.target.value)}
              placeholder="Invoice / truck details..."
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={recordingSale}>
              {recordingSale ? "Recording..." : "Record Bulk Sale"}
            </Button>
          </div>
        </form>

        <div className="mt-4 space-y-2">
          {batches.length === 0 ? (
            <p className="text-xs text-ledger-muted">
              No bulk sale batches recorded yet.
            </p>
          ) : (
            batches.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-ledger-border bg-ledger-surface px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-ledger-ink">
                    {b.buyerName} · {getCategoryMeta(b.category, lang).short}
                  </p>
                  <p className="text-ledger-muted">
                    {b.hub?.name} · {b.weightSoldKg} kg @ ৳{b.pricePerKgBdt}/kg
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                    ৳{b.totalRevenueBdt.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-ledger-muted">
                    {new Date(b.soldAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
