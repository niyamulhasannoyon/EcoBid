import { PrismaClient, WasteCategory } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const INITIAL_MARKET_RATES: Array<{
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
}> = [
  { category: "PLASTIC", minPriceBdt: 25, maxPriceBdt: 45 },
  { category: "PAPER_CARDBOARD", minPriceBdt: 12, maxPriceBdt: 25 },
  { category: "METAL_IRON", minPriceBdt: 35, maxPriceBdt: 80 },
  { category: "GLASS", minPriceBdt: 5, maxPriceBdt: 12 },
  { category: "E_WASTE", minPriceBdt: 80, maxPriceBdt: 450 },
];

async function main() {
  for (const rate of INITIAL_MARKET_RATES) {
    await prisma.marketRate.upsert({
      where: { category: rate.category },
      update: {
        minPriceBdt: rate.minPriceBdt,
        maxPriceBdt: rate.maxPriceBdt,
        unit: "kg",
      },
      create: {
        category: rate.category,
        minPriceBdt: rate.minPriceBdt,
        maxPriceBdt: rate.maxPriceBdt,
        unit: "kg",
      },
    });
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@ecobid.bd").toLowerCase();
  const adminPhone = process.env.SEED_ADMIN_PHONE ?? "01700000000";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "EcoBid@Admin2026";
  const passwordHash = await hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: "ADMIN",
      fullName: "EcoBid Admin",
      area: "Dhaka HQ",
    },
    create: {
      fullName: "EcoBid Admin",
      phone: adminPhone,
      email: adminEmail,
      area: "Dhaka HQ",
      lat: 23.7808,
      lng: 90.4071,
      passwordHash,
      role: "ADMIN",
    },
  });

  console.log("Seeded Bangladesh MarketRate rows and default Admin account.");
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
