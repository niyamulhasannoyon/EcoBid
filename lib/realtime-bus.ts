import { EventEmitter } from "node:events";
import type { CommunityCommentItem } from "@/types/community";

export type RealtimeEvent =
  | {
      type: "community:post_liked";
      payload: {
        postId: string;
        likeCount: number;
        actorId: string;
        liked: boolean;
      };
    }
  | {
      type: "community:post_commented";
      payload: {
        postId: string;
        commentCount: number;
        comment: CommunityCommentItem;
        parentId: string | null;
        actorId: string;
      };
    }
  | {
      type: "community:comment_updated";
      payload: {
        postId: string;
        comment: CommunityCommentItem;
      };
    }
  | {
      type: "community:comment_deleted";
      payload: {
        postId: string;
        commentId: string;
        commentCount: number;
      };
    }
  | {
      type: "community:comment_liked";
      payload: {
        postId: string;
        commentId: string;
        likeCount: number;
        actorId: string;
        liked: boolean;
      };
    }
  | {
      type: "community:post_created";
      payload: {
        postId: string;
        area: string;
        category: string;
      };
    }
  | {
      type: "community:post_updated";
      payload: {
        postId: string;
        status?: string;
      };
    }
  | {
      type: "community:post_deleted";
      payload: {
        postId: string;
      };
    }
  | {
      type: "marketplace:bid_created";
      payload: {
        postId: string;
        actorId: string;
      };
    }
  | {
      type: "marketplace:bid_accepted";
      payload: {
        postId: string;
        acceptedBidId: string;
        householdId: string;
        recyclerId: string;
      };
    }
  | {
      type: "marketplace:pickup_updated";
      payload: {
        postId: string;
        status: string;
      };
    }
  | {
      type: "notifications:new";
      payload: {
        userId: string;
      };
    }
  | {
      type: "admin:updated";
      payload: {
        scope:
          | "overview"
          | "posts"
          | "reports"
          | "recyclers"
          | "users"
          | "disputes"
          | "rates"
          | "comments"
          | "likes";
      };
    };

const BUS_CHANNEL = "ecobid:realtime";

const globalForRealtime = globalThis as unknown as {
  __ecobidRealtimeEmitter?: EventEmitter;
};

function getEmitter(): EventEmitter {
  if (!globalForRealtime.__ecobidRealtimeEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalForRealtime.__ecobidRealtimeEmitter = emitter;
  }
  return globalForRealtime.__ecobidRealtimeEmitter;
}

export function publishRealtimeEvent(event: RealtimeEvent): void {
  try {
    getEmitter().emit(BUS_CHANNEL, event);
  } catch {
    // Never let realtime broadcast failure break an API mutation
  }
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEvent) => void,
): () => void {
  const emitter = getEmitter();
  emitter.on(BUS_CHANNEL, listener);
  return () => {
    emitter.off(BUS_CHANNEL, listener);
  };
}
