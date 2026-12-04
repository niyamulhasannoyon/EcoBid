import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  mapEventToRtdbSignal,
  publishRealtimeEvent,
  subscribeRealtimeEvents,
  type RealtimeEvent,
} from "@/lib/realtime-bus";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const originalEnv = { ...process.env };

function clearRtdbEnv() {
  delete process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
  delete process.env.FIREBASE_PROJECT_ID;
  delete process.env.FIREBASE_CLIENT_EMAIL;
  delete process.env.FIREBASE_PRIVATE_KEY;
}

describe("mapEventToRtdbSignal", () => {
  it("maps community events to /signals/community.json without PII", () => {
    const signal = mapEventToRtdbSignal(
      {
        type: "community:post_created",
        payload: {
          postId: "post-123",
          area: "Dhanmondi, Dhaka",
          category: "PLASTIC",
        },
      },
      1700000000000,
    );

    expect(signal).toEqual({
      path: "/signals/community.json",
      body: {
        type: "community:post_created",
        postId: "post-123",
        ts: 1700000000000,
      },
    });
    expect(JSON.stringify(signal)).not.toContain("Dhanmondi");
    expect(JSON.stringify(signal)).not.toContain("PLASTIC");
  });

  it("maps marketplace events to /signals/marketplace.json without PII", () => {
    const signal = mapEventToRtdbSignal(
      {
        type: "marketplace:bid_accepted",
        payload: {
          postId: "post-456",
          acceptedBidId: "bid-secret",
          householdId: "hh-secret",
          recyclerId: "rec-secret",
        },
      },
      1700000001000,
    );

    expect(signal).toEqual({
      path: "/signals/marketplace.json",
      body: {
        type: "marketplace:bid_accepted",
        postId: "post-456",
        ts: 1700000001000,
      },
    });
    const raw = JSON.stringify(signal);
    expect(raw).not.toContain("bid-secret");
    expect(raw).not.toContain("hh-secret");
    expect(raw).not.toContain("rec-secret");
  });

  it("maps notifications:new to /signals/users/{userId}.json", () => {
    const signal = mapEventToRtdbSignal(
      {
        type: "notifications:new",
        payload: { userId: "user-789" },
      },
      1700000002000,
    );

    expect(signal).toEqual({
      path: "/signals/users/user-789.json",
      body: {
        type: "notifications:new",
        ts: 1700000002000,
      },
    });
  });

  it("maps bid chat signals to /signals/chats/{recipientId}.json without PII", () => {
    const signal = mapEventToRtdbSignal(
      {
        type: "marketplace:bid_message",
        payload: {
          bidId: "bid-1",
          postId: "post-1",
          senderId: "sender-secret",
          recipientId: "recipient-123",
          messageId: "msg-secret",
        },
      },
      1700000002500,
    );

    expect(signal).toEqual({
      path: "/signals/chats/recipient-123.json",
      body: {
        type: "marketplace:bid_message",
        bidId: "bid-1",
        postId: "post-1",
        ts: 1700000002500,
      },
    });
    const raw = JSON.stringify(signal);
    expect(raw).not.toContain("sender-secret");
    expect(raw).not.toContain("msg-secret");
  });

  it("maps admin:updated to /signals/admin.json", () => {
    const signal = mapEventToRtdbSignal(
      {
        type: "admin:updated",
        payload: { scope: "recyclers" },
      },
      1700000003000,
    );

    expect(signal).toEqual({
      path: "/signals/admin.json",
      body: {
        scope: "recyclers",
        ts: 1700000003000,
      },
    });
  });
});

describe("publishRealtimeEvent", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearRtdbEnv();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("dispatches to local listeners without calling fetch when RTDB env vars are unset", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const received: RealtimeEvent[] = [];
    const unsubscribe = subscribeRealtimeEvents((event) => {
      received.push(event);
    });

    publishRealtimeEvent({
      type: "community:post_updated",
      payload: { postId: "post-1", status: "OPEN" },
    });

    unsubscribe();
    expect(received).toHaveLength(1);
    expect(received[0]).toEqual({
      type: "community:post_updated",
      payload: { postId: "post-1", status: "OPEN" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("publishes RTDB PUT signals with cached OAuth2 Bearer token when configured", async () => {
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL =
      "https://example-rtdb.firebaseio.com/";
    process.env.FIREBASE_PROJECT_ID = "example-project";
    process.env.FIREBASE_CLIENT_EMAIL =
      "firebase-adminsdk@example-project.iam.gserviceaccount.com";
    process.env.FIREBASE_PRIVATE_KEY = privateKey.replace(/\n/g, "\\n");

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "https://oauth2.googleapis.com/token") {
        return new Response(
          JSON.stringify({ access_token: "oauth-token-123", expires_in: 3600 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    publishRealtimeEvent({
      type: "marketplace:bid_created",
      payload: { postId: "post-99", actorId: "recycler-1" },
    });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const putCall = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(putCall[0]).toBe(
      "https://example-rtdb.firebaseio.com/signals/marketplace.json",
    );
    expect(putCall[1].method).toBe("PUT");
    expect(putCall[1].headers).toEqual({
      Authorization: "Bearer oauth-token-123",
      "Content-Type": "application/json",
    });

    const putBody = JSON.parse(String(putCall[1].body)) as {
      type: string;
      postId: string;
      ts: number;
    };
    expect(putBody.type).toBe("marketplace:bid_created");
    expect(putBody.postId).toBe("post-99");
    expect(typeof putBody.ts).toBe("number");

    // Second event reuses the cached OAuth token (only 1 more fetch call for PUT)
    publishRealtimeEvent({
      type: "admin:updated",
      payload: { scope: "overview" },
    });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const secondPut = fetchMock.mock.calls[2] as unknown as [string, RequestInit];
    expect(secondPut[0]).toBe(
      "https://example-rtdb.firebaseio.com/signals/admin.json",
    );
  });

  it("swallows RTDB network errors cleanly without throwing", async () => {
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL =
      "https://example-rtdb.firebaseio.com";
    process.env.FIREBASE_PROJECT_ID = "example-project-err";
    process.env.FIREBASE_CLIENT_EMAIL =
      "err@example-project.iam.gserviceaccount.com";
    process.env.FIREBASE_PRIVATE_KEY = privateKey;

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn().mockRejectedValue(new Error("Network down"));
    vi.stubGlobal("fetch", fetchMock);

    expect(() =>
      publishRealtimeEvent({
        type: "notifications:new",
        payload: { userId: "user-1" },
      }),
    ).not.toThrow();

    await vi.waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });
  });
});
