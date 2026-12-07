import type { VehicleType } from "@/types/auth";
import type { WasteCategory } from "@/types/marketplace";
import type { BenefitType } from "@/types/rewards";

export const WASTE_CATEGORY_META: Record<
  WasteCategory,
  {
    label: string;
    shortLabel: string;
    examples: string;
    defaultMin: number;
    defaultMax: number;
    defaultFixed: number;
    swatchColor: string;
  }
> = {
  PLASTIC: {
    label: "Plastic & PET",
    shortLabel: "Plastic",
    examples: "PET bottles, HDPE jugs, clean containers",
    defaultMin: 25,
    defaultMax: 45,
    defaultFixed: 35,
    swatchColor: "#2F6B6B", // PET teal
  },
  PAPER_CARDBOARD: {
    label: "Paper & Cardboard",
    shortLabel: "Paper",
    examples: "Cartons, newspapers, old books, office paper",
    defaultMin: 12,
    defaultMax: 25,
    defaultFixed: 18,
    swatchColor: "#8C5E3C", // Kraft brown
  },
  METAL_IRON: {
    label: "Metal & Iron",
    shortLabel: "Metal",
    examples: "Iron rods, tin cans, aluminum, copper scrap",
    defaultMin: 35,
    defaultMax: 80,
    defaultFixed: 55,
    swatchColor: "#525C68", // Steel slate
  },
  GLASS: {
    label: "Glass",
    shortLabel: "Glass",
    examples: "Clear bottles, beverage jars, intact glass",
    defaultMin: 5,
    defaultMax: 12,
    defaultFixed: 8,
    swatchColor: "#5B7A62", // Glass sage
  },
  E_WASTE: {
    label: "E-Waste",
    shortLabel: "E-Waste",
    examples: "Old phones, PCBs, chargers, batteries, routers",
    defaultMin: 80,
    defaultMax: 450,
    defaultFixed: 180,
    swatchColor: "#A65332", // Copper circuit
  },
};

export const WASTE_CATEGORIES: WasteCategory[] = [
  "PLASTIC",
  "PAPER_CARDBOARD",
  "METAL_IRON",
  "GLASS",
  "E_WASTE",
];

export const PICKUP_WINDOWS = [
  "Morning (8 AM – 12 PM)",
  "Afternoon (12 PM – 4 PM)",
  "Evening (4 PM – 8 PM)",
  "Flexible Today",
];

export const SERVICE_RADII_KM = [5, 10, 15, 20, 30, 50];

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  VAN: "Pickup Van",
  RICKSHAW_VAN: "Rickshaw Van",
  PICKUP_TRUCK: "Pickup Truck",
  ON_FOOT: "On Foot / Cart",
};

export const BENEFIT_TYPE_LABELS: Record<BenefitType, string> = {
  CASH_BKASH: "bKash Cashout",
  CASH_NAGAD: "Nagad Cashout",
  MOBILE_RECHARGE: "Mobile Recharge",
  VOUCHER: "Shopping Voucher",
  BILL_DISCOUNT: "Utility Bill Discount",
  COLLECTOR_PERK: "Collector Perk",
};

export const DISPUTE_REASONS = [
  "Pickup cancellation / no-show",
  "Weight mismatch",
  "Points not credited / discrepancy",
  "Excessive delay",
  "Material quality / sorting mismatch",
  "Other issue",
];

export const DHAKA_AREA_PRESETS = [
  "Dhanmondi, Dhaka",
  "Mirpur, Dhaka",
  "Uttara, Dhaka",
  "Gulshan, Dhaka",
  "Banani, Dhaka",
  "Mohammadpur, Dhaka",
  "Badda, Dhaka",
  "Motijheel, Dhaka",
  "Khilgaon, Dhaka",
  "Jatrabari, Dhaka",
  "Bashundhara R/A, Dhaka",
  "Wari, Dhaka",
];
