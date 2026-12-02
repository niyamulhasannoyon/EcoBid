import type { Prisma } from "@prisma/client";
import { haversineDistanceKm } from "@/lib/geo";
import type { WastePostItem } from "@/types/marketplace";

export const fullPostInclude = {
  seller: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      area: true,
      ratingAvg: true,
      ratingCount: true,
    },
  },
  bids: {
    include: {
      recycler: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          area: true,
          ratingAvg: true,
          ratingCount: true,
          recycler: {
            select: {
              businessName: true,
              verificationStatus: true,
            },
          },
        },
      },
    },
    orderBy: [
      { pricePerKg: "desc" },
      { recycler: { ratingAvg: "desc" } },
      { createdAt: "desc" },
    ],
  },
  acceptedBid: {
    include: {
      recycler: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          area: true,
          ratingAvg: true,
          ratingCount: true,
          recycler: {
            select: {
              businessName: true,
              verificationStatus: true,
            },
          },
        },
      },
    },
  },
  transaction: true,
  ratings: true,
  disputes: {
    orderBy: { createdAt: "desc" },
  },
} satisfies Prisma.WastePostInclude;

export type FullWastePost = Prisma.WastePostGetPayload<{
  include: typeof fullPostInclude;
}>;

export function serializeWastePost(
  post: FullWastePost,
  viewer: {
    userId: string;
    lat?: number | null;
    lng?: number | null;
  },
): WastePostItem {
  const isSeller = post.sellerId === viewer.userId;
  const isAcceptedRecycler = post.acceptedBid?.recyclerId === viewer.userId;

  const mapBid = (bid: FullWastePost["bids"][number]) => ({
    id: bid.id,
    postId: bid.postId,
    recyclerId: bid.recyclerId,
    pricePerKg: bid.pricePerKg,
    estimatedTotalBdt: bid.estimatedTotalBdt,
    note: bid.note,
    pickupEta: bid.pickupEta,
    status: bid.status,
    createdAt: bid.createdAt.toISOString(),
    updatedAt: bid.updatedAt.toISOString(),
    recycler: {
      id: bid.recycler.id,
      fullName: bid.recycler.fullName,
      phone: isSeller || isAcceptedRecycler ? bid.recycler.phone : "",
      area: bid.recycler.area,
      ratingAvg: bid.recycler.ratingAvg,
      ratingCount: bid.recycler.ratingCount,
      businessName: bid.recycler.recycler?.businessName ?? null,
      verificationStatus: bid.recycler.recycler?.verificationStatus ?? null,
    },
  });

  return {
    id: post.id,
    sellerId: post.sellerId,
    category: post.category,
    title: post.title,
    description: post.description,
    estimatedWeightKg: post.estimatedWeightKg,
    photos: post.photos,
    address: isSeller || isAcceptedRecycler ? post.address : post.area,
    area: post.area,
    lat: post.lat,
    lng: post.lng,
    pickupWindow: post.pickupWindow,
    status: post.status,
    acceptedBidId: post.acceptedBidId,
    // Only reveal the 4-digit pickup OTP to the household seller
    pickupOtp: isSeller ? post.pickupOtp : null,
    distanceKm: haversineDistanceKm(viewer.lat, viewer.lng, post.lat, post.lng),
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    seller: {
      id: post.seller.id,
      fullName: post.seller.fullName,
      phone: isSeller || isAcceptedRecycler ? post.seller.phone : "",
      area: post.seller.area,
      ratingAvg: post.seller.ratingAvg,
      ratingCount: post.seller.ratingCount,
    },
    bids: post.bids.map(mapBid),
    acceptedBid: post.acceptedBid ? mapBid(post.acceptedBid) : null,
    transaction: post.transaction
      ? {
          id: post.transaction.id,
          postId: post.transaction.postId,
          bidId: post.transaction.bidId,
          actualWeightKg: post.transaction.actualWeightKg,
          pricePerKg: post.transaction.pricePerKg,
          totalAmountBdt: post.transaction.totalAmountBdt,
          paymentMethod: post.transaction.paymentMethod,
          otpVerifiedAt: post.transaction.otpVerifiedAt.toISOString(),
          completedAt: post.transaction.completedAt.toISOString(),
        }
      : null,
    ratings: post.ratings.map((r) => ({
      id: r.id,
      postId: r.postId,
      fromUserId: r.fromUserId,
      toUserId: r.toUserId,
      score: r.score,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    disputes: post.disputes.map((d) => ({
      id: d.id,
      postId: d.postId,
      reporterId: d.reporterId,
      reason: d.reason,
      details: d.details,
      status: d.status,
      createdAt: d.createdAt.toISOString(),
    })),
  };
}
