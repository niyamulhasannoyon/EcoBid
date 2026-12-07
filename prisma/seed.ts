import { PrismaClient, WasteCategory, BenefitType, BenefitTargetRole } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const INITIAL_MARKET_RATES: Array<{
  category: WasteCategory;
  minPriceBdt: number;
  maxPriceBdt: number;
  fixedRateBdt: number;
}> = [
  { category: "PLASTIC", minPriceBdt: 25, maxPriceBdt: 45, fixedRateBdt: 35 },
  { category: "PAPER_CARDBOARD", minPriceBdt: 12, maxPriceBdt: 25, fixedRateBdt: 18 },
  { category: "METAL_IRON", minPriceBdt: 35, maxPriceBdt: 80, fixedRateBdt: 55 },
  { category: "GLASS", minPriceBdt: 5, maxPriceBdt: 12, fixedRateBdt: 8 },
  { category: "E_WASTE", minPriceBdt: 80, maxPriceBdt: 450, fixedRateBdt: 180 },
];

const STARTER_BENEFITS: Array<{
  id: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  benefitType: BenefitType;
  pointsRequired: number;
  monetaryValueBdt: number | null;
  targetRole: BenefitTargetRole;
  stock: number | null;
}> = [
  {
    id: "benefit-mobile-recharge-50",
    titleEn: "৳50 Mobile Recharge",
    titleBn: "৳৫০ মোবাইল রিচার্জ",
    descriptionEn: "Instant mobile balance top-up for GP, Robi, Banglalink, or Teletalk.",
    descriptionBn: "জিপি, রবি, বাংলালিংক বা টেলিটক নম্বরে তাৎক্ষণিক মোবাইল রিচার্জ।",
    benefitType: "MOBILE_RECHARGE",
    pointsRequired: 50,
    monetaryValueBdt: 50,
    targetRole: "ALL",
    stock: null,
  },
  {
    id: "benefit-bkash-100",
    titleEn: "৳100 bKash Cashout",
    titleBn: "৳১০০ বিকাশ ক্যাশআউট",
    descriptionEn: "Redeem 100 points directly into your personal bKash wallet.",
    descriptionBn: "১০০ পয়েন্ট রিডিম করে সরাসরি আপনার বিকাশ অ্যাকাউন্টে ৳১০০ নিন।",
    benefitType: "CASH_BKASH",
    pointsRequired: 100,
    monetaryValueBdt: 100,
    targetRole: "ALL",
    stock: null,
  },
  {
    id: "benefit-nagad-250",
    titleEn: "৳250 Nagad Cashout",
    titleBn: "৳২৫০ নগদ ক্যাশআউট",
    descriptionEn: "Redeem 250 points directly into your personal Nagad wallet.",
    descriptionBn: "২৫০ পয়েন্ট রিডিম করে সরাসরি আপনার নগদ অ্যাকাউন্টে ৳২৫০ নিন।",
    benefitType: "CASH_NAGAD",
    pointsRequired: 250,
    monetaryValueBdt: 250,
    targetRole: "ALL",
    stock: null,
  },
  {
    id: "benefit-grocery-voucher-200",
    titleEn: "৳200 Eco Grocery Voucher",
    titleBn: "৳২০০ গ্রোসারি ভাউচার",
    descriptionEn: "Digital grocery discount voucher for partner supermarkets in Dhaka.",
    descriptionBn: "ঢাকার পার্টনার সুপারমার্কেটে ব্যবহারযোগ্য ৳২০০ গ্রোসারি ডিসকাউন্ট ভাউচার।",
    benefitType: "VOUCHER",
    pointsRequired: 180,
    monetaryValueBdt: 200,
    targetRole: "HOUSEHOLD",
    stock: 100,
  },
  {
    id: "benefit-utility-discount-300",
    titleEn: "৳300 Utility Bill Discount",
    titleBn: "৳৩০০ ইউটিলিটি বিল ছাড়",
    descriptionEn: "Credit toward electricity, gas, or water bill payments.",
    descriptionBn: "বিদ্যুৎ, গ্যাস বা পানির বিল পরিশোধে ৳৩০০ ছাড়।",
    benefitType: "BILL_DISCOUNT",
    pointsRequired: 280,
    monetaryValueBdt: 300,
    targetRole: "HOUSEHOLD",
    stock: 50,
  },
  {
    id: "benefit-collector-fuel-500",
    titleEn: "৳500 Collector Fuel & Gear Bonus",
    titleBn: "৳৫০০ কালেক্টর জ্বালানি ও গিয়ার বোনাস",
    descriptionEn: "Exclusive cash bonus for verified collectors toward transport and safety gear.",
    descriptionBn: "ভেরিফায়েড কালেক্টরদের পরিবহন ও সেফটি গিয়ারের জন্য বিশেষ ৳৫০০ বোনাস।",
    benefitType: "COLLECTOR_PERK",
    pointsRequired: 400,
    monetaryValueBdt: 500,
    targetRole: "COLLECTOR",
    stock: 40,
  },
];

async function main() {
  for (const rate of INITIAL_MARKET_RATES) {
    await prisma.marketRate.upsert({
      where: { category: rate.category },
      update: {
        minPriceBdt: rate.minPriceBdt,
        maxPriceBdt: rate.maxPriceBdt,
        fixedRateBdt: rate.fixedRateBdt,
        unit: "kg",
      },
      create: {
        category: rate.category,
        minPriceBdt: rate.minPriceBdt,
        maxPriceBdt: rate.maxPriceBdt,
        fixedRateBdt: rate.fixedRateBdt,
        unit: "kg",
      },
    });
  }

  const defaultHub = await prisma.hub.upsert({
    where: { id: "dhaka-central-hub" },
    update: {
      name: "Dhaka Central Hub",
      area: "Tejgaon, Dhaka",
      address: "Tejgaon Industrial Area, Dhaka 1208",
      lat: 23.7606,
      lng: 90.3995,
      isActive: true,
    },
    create: {
      id: "dhaka-central-hub",
      name: "Dhaka Central Hub",
      area: "Tejgaon, Dhaka",
      address: "Tejgaon Industrial Area, Dhaka 1208",
      lat: 23.7606,
      lng: 90.3995,
      isActive: true,
    },
  });

  for (const rate of INITIAL_MARKET_RATES) {
    await prisma.hubInventory.upsert({
      where: {
        hubId_category: {
          hubId: defaultHub.id,
          category: rate.category,
        },
      },
      update: {},
      create: {
        hubId: defaultHub.id,
        category: rate.category,
        availableWeightKg: 0,
        totalCollectedKg: 0,
        totalSoldKg: 0,
      },
    });
  }

  await prisma.rewardConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      householdPointsPerBdt: 1,
      collectorPointsPerKg: 5,
      collectorBasePickupPoints: 20,
    },
  });

  for (const benefit of STARTER_BENEFITS) {
    await prisma.rewardBenefit.upsert({
      where: { id: benefit.id },
      update: {
        titleEn: benefit.titleEn,
        titleBn: benefit.titleBn,
        descriptionEn: benefit.descriptionEn,
        descriptionBn: benefit.descriptionBn,
        benefitType: benefit.benefitType,
        pointsRequired: benefit.pointsRequired,
        monetaryValueBdt: benefit.monetaryValueBdt,
        targetRole: benefit.targetRole,
        stock: benefit.stock,
        isActive: true,
      },
      create: {
        id: benefit.id,
        titleEn: benefit.titleEn,
        titleBn: benefit.titleBn,
        descriptionEn: benefit.descriptionEn,
        descriptionBn: benefit.descriptionBn,
        benefitType: benefit.benefitType,
        pointsRequired: benefit.pointsRequired,
        monetaryValueBdt: benefit.monetaryValueBdt,
        targetRole: benefit.targetRole,
        stock: benefit.stock,
        isActive: true,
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

  console.log("Seeded MarketRate, Dhaka Central Hub, RewardConfig, RewardBenefits, and Admin account.");
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
