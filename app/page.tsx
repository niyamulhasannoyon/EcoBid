import { redirect } from "next/navigation";
import { WelcomeScreen } from "@/components/mobile/welcome-screen";
import { WASTE_CATEGORIES, WASTE_CATEGORY_META } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getDashboardPathForRole } from "@/lib/geo";
import { getAuthenticatedServerUser } from "@/lib/server-auth";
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

  try {
    const dbRates = await prisma.marketRate.findMany();
    dbRates.sort(
      (a, b) =>
        WASTE_CATEGORIES.indexOf(a.category) - WASTE_CATEGORIES.indexOf(b.category),
    );
    rates = dbRates.map((r) => ({
      category: r.category,
      minPriceBdt: r.minPriceBdt,
      maxPriceBdt: r.maxPriceBdt,
    }));
  } catch {
    rates = [];
  }

  if (rates.length === 0) {
    rates = WASTE_CATEGORIES.map((category) => ({
      category,
      minPriceBdt: WASTE_CATEGORY_META[category].defaultMin,
      maxPriceBdt: WASTE_CATEGORY_META[category].defaultMax,
    }));
  }

  return <WelcomeScreen rates={rates} />;
}
