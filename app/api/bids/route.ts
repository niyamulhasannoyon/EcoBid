import { NextRequest } from "next/server";
import { errorResponse, getErrorMessage, successResponse } from "@/lib/api-response";
import { getUnreadChatCountsByBidIds } from "@/lib/chat-service";
import { prisma } from "@/lib/db";
import { authenticateRequest } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request, ["RECYCLER"]);
  if (auth.error) return auth.error;

  try {
    const bids = await prisma.bid.findMany({
      where: { recyclerId: auth.user.id },
      include: {
        post: {
          include: {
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
            transaction: true,
            ratings: true,
            disputes: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const unreadChatMap = await getUnreadChatCountsByBidIds(
      bids.map((b) => b.id),
      auth.user.id,
    );

    const formatted = bids.map((bid) => ({
      id: bid.id,
      postId: bid.postId,
      recyclerId: bid.recyclerId,
      pricePerKg: bid.pricePerKg,
      estimatedTotalBdt: bid.estimatedTotalBdt,
      note: bid.note,
      pickupEta: bid.pickupEta,
      status: bid.status,
      unreadChatCount: unreadChatMap.get(bid.id) ?? 0,
      createdAt: bid.createdAt.toISOString(),
      updatedAt: bid.updatedAt.toISOString(),
      post: {
        id: bid.post.id,
        category: bid.post.category,
        title: bid.post.title,
        estimatedWeightKg: bid.post.estimatedWeightKg,
        area: bid.post.area,
        address: bid.status === "ACCEPTED" ? bid.post.address : bid.post.area,
        pickupWindow: bid.post.pickupWindow,
        status: bid.post.status,
        seller: {
          ...bid.post.seller,
          phone: bid.status === "ACCEPTED" ? bid.post.seller.phone : "",
        },
        transaction: bid.post.transaction
          ? {
              ...bid.post.transaction,
              otpVerifiedAt: bid.post.transaction.otpVerifiedAt.toISOString(),
              completedAt: bid.post.transaction.completedAt.toISOString(),
            }
          : null,
        ratings: bid.post.ratings.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        })),
      },
    }));

    return successResponse({ bids: formatted });
  } catch (error) {
    console.error("Failed to fetch bids:", getErrorMessage(error));
    return errorResponse("BIDS_FETCH_FAILED", "Unable to load your bids.", 500);
  }
}
