-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."BidStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "public"."DisputeStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateEnum
CREATE TYPE "public"."PasswordResetStatus" AS ENUM ('PENDING', 'HANDLED');

-- CreateEnum
CREATE TYPE "public"."PaymentMethod" AS ENUM ('CASH', 'BKASH', 'NAGAD');

-- CreateEnum
CREATE TYPE "public"."PostStatus" AS ENUM ('OPEN', 'BID_ACCEPTED', 'PICKUP_IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."UserRole" AS ENUM ('HOUSEHOLD', 'RECYCLER', 'ADMIN');

-- CreateEnum
CREATE TYPE "public"."VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "public"."WasteCategory" AS ENUM ('PLASTIC', 'PAPER_CARDBOARD', 'METAL_IRON', 'GLASS', 'E_WASTE');

-- CreateTable
CREATE TABLE "public"."Bid" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "recyclerId" TEXT NOT NULL,
    "pricePerKg" DOUBLE PRECISION NOT NULL,
    "estimatedTotalBdt" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "pickupEta" TEXT,
    "status" "public"."BidStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Dispute" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "status" "public"."DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."MarketRate" (
    "id" TEXT NOT NULL,
    "category" "public"."WasteCategory" NOT NULL,
    "minPriceBdt" DOUBLE PRECISION NOT NULL,
    "maxPriceBdt" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'kg',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PasswordResetRequest" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "status" "public"."PasswordResetStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PasswordResetRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PickupTransaction" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "bidId" TEXT NOT NULL,
    "actualWeightKg" DOUBLE PRECISION NOT NULL,
    "pricePerKg" DOUBLE PRECISION NOT NULL,
    "totalAmountBdt" DOUBLE PRECISION NOT NULL,
    "paymentMethod" "public"."PaymentMethod" NOT NULL,
    "otpVerifiedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PickupTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Rating" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."RecyclerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "nidNumber" TEXT NOT NULL,
    "serviceRadiusKm" INTEGER NOT NULL,
    "verificationStatus" "public"."VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "nidPhotoUrl" TEXT,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "RecyclerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "public"."UserRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "ratingAvg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."WastePost" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "category" "public"."WasteCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "estimatedWeightKg" DOUBLE PRECISION NOT NULL,
    "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "address" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "pickupWindow" TEXT NOT NULL,
    "status" "public"."PostStatus" NOT NULL DEFAULT 'OPEN',
    "acceptedBidId" TEXT,
    "pickupOtp" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "otpFailedAttempts" INTEGER NOT NULL DEFAULT 0,
    "otpLockedUntil" TIMESTAMP(3),

    CONSTRAINT "WastePost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Bid_postId_recyclerId_key" ON "public"."Bid"("postId" ASC, "recyclerId" ASC);

-- CreateIndex
CREATE INDEX "Bid_postId_status_idx" ON "public"."Bid"("postId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "Bid_recyclerId_status_idx" ON "public"."Bid"("recyclerId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "Dispute_postId_idx" ON "public"."Dispute"("postId" ASC);

-- CreateIndex
CREATE INDEX "Dispute_status_createdAt_idx" ON "public"."Dispute"("status" ASC, "createdAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "MarketRate_category_key" ON "public"."MarketRate"("category" ASC);

-- CreateIndex
CREATE INDEX "PasswordResetRequest_status_createdAt_idx" ON "public"."PasswordResetRequest"("status" ASC, "createdAt" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "PickupTransaction_bidId_key" ON "public"."PickupTransaction"("bidId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "PickupTransaction_postId_key" ON "public"."PickupTransaction"("postId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "Rating_postId_fromUserId_key" ON "public"."Rating"("postId" ASC, "fromUserId" ASC);

-- CreateIndex
CREATE INDEX "Rating_toUserId_idx" ON "public"."Rating"("toUserId" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "RecyclerProfile_nidNumber_key" ON "public"."RecyclerProfile"("nidNumber" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "RecyclerProfile_userId_key" ON "public"."RecyclerProfile"("userId" ASC);

-- CreateIndex
CREATE INDEX "RecyclerProfile_verificationStatus_idx" ON "public"."RecyclerProfile"("verificationStatus" ASC);

-- CreateIndex
CREATE INDEX "User_area_idx" ON "public"."User"("area" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "public"."User"("phone" ASC);

-- CreateIndex
CREATE INDEX "User_role_idx" ON "public"."User"("role" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "WastePost_acceptedBidId_key" ON "public"."WastePost"("acceptedBidId" ASC);

-- CreateIndex
CREATE INDEX "WastePost_createdAt_idx" ON "public"."WastePost"("createdAt" ASC);

-- CreateIndex
CREATE INDEX "WastePost_sellerId_status_idx" ON "public"."WastePost"("sellerId" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "WastePost_status_category_idx" ON "public"."WastePost"("status" ASC, "category" ASC);

-- AddForeignKey
ALTER TABLE "public"."Bid" ADD CONSTRAINT "Bid_postId_fkey" FOREIGN KEY ("postId") REFERENCES "public"."WastePost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Bid" ADD CONSTRAINT "Bid_recyclerId_fkey" FOREIGN KEY ("recyclerId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Dispute" ADD CONSTRAINT "Dispute_postId_fkey" FOREIGN KEY ("postId") REFERENCES "public"."WastePost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Dispute" ADD CONSTRAINT "Dispute_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PickupTransaction" ADD CONSTRAINT "PickupTransaction_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "public"."Bid"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PickupTransaction" ADD CONSTRAINT "PickupTransaction_postId_fkey" FOREIGN KEY ("postId") REFERENCES "public"."WastePost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Rating" ADD CONSTRAINT "Rating_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Rating" ADD CONSTRAINT "Rating_postId_fkey" FOREIGN KEY ("postId") REFERENCES "public"."WastePost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Rating" ADD CONSTRAINT "Rating_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RecyclerProfile" ADD CONSTRAINT "RecyclerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WastePost" ADD CONSTRAINT "WastePost_acceptedBidId_fkey" FOREIGN KEY ("acceptedBidId") REFERENCES "public"."Bid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."WastePost" ADD CONSTRAINT "WastePost_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

