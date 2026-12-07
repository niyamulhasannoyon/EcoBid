import { redirect } from "next/navigation";
import { WelcomeScreen } from "@/components/mobile/welcome-screen";
import { getLatestAppRelease } from "@/lib/app-release";
import { toApkReleaseSummary } from "@/lib/app-release-shared";
import { WASTE_CATEGORIES, WASTE_CATEGORY_META } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getDashboardPathForRole } from "@/lib/geo";
import { getAuthenticatedServerUser } from "@/lib/server-auth";
import type { AnonymizedTeaserItem } from "@/types/community";
import type { WasteCategory } from "@/types/marketplace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthenticatedServerUser();
  if (user) {
    redirect(getDashboardPathForRole(user.role));
  }

  let rates: Array<{
    category: WasteCategory;
    minPriceBdt: number;
    maxPriceBdt: number;
  }> = [];
  let teasers: AnonymizedTeaserItem[] = [];

  try {
    const [dbRates, rawPosts] = await Promise.all([
      prisma.marketRate.findMany(),
      prisma.wastePost.findMany({
        where: {
          status: "OPEN",
          isHidden: false,
          seller: { isSuspended: false },
        },
        select: {
          id: true,
          category: true,
          title: true,
          area: true,
          estimatedWeightKg: true,
          pickupWindow: true,
          likeCount: true,
          commentCount: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 3,
      }),
    ]);

    dbRates.sort(
      (a, b) =>
        WASTE_CATEGORIES.indexOf(a.category) - WASTE_CATEGORIES.indexOf(b.category),
    );
    rates = dbRates.map((r) => ({
      category: r.category,
      minPriceBdt: r.minPriceBdt,
      maxPriceBdt: r.maxPriceBdt,
    }));

    const rateByCat = new Map(
      dbRates.map((r) => [
        r.category,
        r.fixedRateBdt ?? Math.round((r.minPriceBdt + r.maxPriceBdt) / 2),
      ]),
    );

    teasers = rawPosts.map((p) => ({
      id: p.id,
      category: p.category,
      title: p.title,
      area: p.area,
      estimatedWeightKg: p.estimatedWeightKg,
      pickupWindow: p.pickupWindow,
      estimatedRateBdt:
        rateByCat.get(p.category) ??
        WASTE_CATEGORY_META[p.category].defaultFixed,
      likeCount: p.likeCount,
      commentCount: p.commentCount,
      createdAt: p.createdAt.toISOString(),
    }));
  } catch {
    rates = [];
    teasers = [];
  }

  if (rates.length === 0) {
    rates = WASTE_CATEGORIES.map((category) => ({
      category,
      minPriceBdt: WASTE_CATEGORY_META[category].defaultMin,
      maxPriceBdt: WASTE_CATEGORY_META[category].defaultMax,
    }));
  }

  const [latestRelease] = await Promise.all([
    getLatestAppRelease().catch(() => null),
  ]);

  const apkRelease = latestRelease ? toApkReleaseSummary(latestRelease) : null;

  return (
    <WelcomeScreen
      rates={rates}
      teasers={teasers}
      apkVersion={latestRelease?.available ? latestRelease.tagName : null}
      apkRelease={apkRelease}
    />
  );
}
