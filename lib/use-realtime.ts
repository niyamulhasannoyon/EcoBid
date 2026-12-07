"use client";

import { useEffect, useRef, useState } from "react";
import { onValue, ref, type Database } from "firebase/database";
import { useAuth } from "@/components/auth/auth-provider";
import { getSessionToken } from "@/lib/api-client";
import { getFirebaseDatabase, isFirebaseRtdbEnabled } from "@/lib/firebase";
import { resolveRuntimeActivity } from "@/lib/mobile-perf";
import { registerAppStateChangeListener } from "@/lib/native";
import type { RealtimeEvent } from "@/lib/realtime-bus";

export type CommunitySignalEventType = Extract<
  RealtimeEvent,
  { type: `community:${string}` }
>["type"];

export type MarketplaceSignalEventType = Extract<
  RealtimeEvent,
  {
    type:
      | "marketplace:pickup_claimed"
      | "marketplace:hub_verified"
      | "marketplace:pickup_updated";
  }
>["type"];

export type ChatSignalEventType = Extract<
  RealtimeEvent,
  { type: "marketplace:pickup_message" | "marketplace:pickup_messages_read" }
>["type"];

export type AdminUpdatedScope = Extract<
  RealtimeEvent,
  { type: "admin:updated" }
>["payload"]["scope"];

export type RealtimeSignalOnlyEvent =
  | {
      type: CommunitySignalEventType | MarketplaceSignalEventType;
      payload: { postId: string };
      signalOnly: true;
    }
  | {
      type: ChatSignalEventType;
      payload: { postId: string };
      signalOnly: true;
    };

export type RealtimeClientEvent = RealtimeEvent | RealtimeSignalOnlyEvent;

export function isSignalOnlyEvent(
  event: RealtimeClientEvent,
): event is RealtimeSignalOnlyEvent {
  return "signalOnly" in event && event.signalOnly === true;
}

type EventListener = (event: RealtimeClientEvent) => void;
type ConnectionListener = (connected: boolean) => void;

const COMMUNITY_SIGNAL_TYPES = new Set<CommunitySignalEventType>([
  "community:post_liked",
  "community:post_commented",
  "community:comment_updated",
  "community:comment_deleted",
  "community:comment_liked",
  "community:post_created",
  "community:post_updated",
  "community:post_deleted",
]);

const MARKETPLACE_SIGNAL_TYPES = new Set<MarketplaceSignalEventType>([
  "marketplace:pickup_claimed",
  "marketplace:hub_verified",
  "marketplace:pickup_updated",
]);

const CHAT_SIGNAL_TYPES = new Set<ChatSignalEventType>([
  "marketplace:pickup_message",
  "marketplace:pickup_messages_read",
]);

const ADMIN_SCOPES = new Set<AdminUpdatedScope>([
  "overview",
  "posts",
  "reports",
  "collectors",
  "hubs",
  "rewards",
  "redemptions",
  "users",
  "disputes",
  "rates",
  "comments",
  "likes",
]);

interface RtdbChannelState {
  path: string | null;
  unsubscribe: (() => void) | null;
  hasBaseline: boolean;
  lastTs: number;
}

function createChannelState(): RtdbChannelState {
  return {
    path: null,
    unsubscribe: null,
    hasBaseline: false,
    lastTs: 0,
  };
}

const listeners = new Set<EventListener>();
const connectionListeners = new Set<ConnectionListener>();

let activeSource: EventSource | null = null;
let isOpeningStream = false;
let reconnectTimer: number | null = null;
let foregroundDebounceTimer: number | null = null;
let lastResolvedActive: boolean | null = null;
let subscriberCount = 0;
let isConnected = false;
let broadcastChannel: BroadcastChannel | null = null;
let isNativeAppActive = true;
let removeNativeAppStateListener: (() => void) | null = null;

let activeUserId: string | null = null;
let activeUserRole: string | null = null;

let rtdbConnectedUnsub: (() => void) | null = null;
let loggedRtdbError = false;
const rtdbChannels: Record<
  "community" | "marketplace" | "user" | "chat" | "admin",
  RtdbChannelState
> = {
  community: createChannelState(),
  marketplace: createChannelState(),
  user: createChannelState(),
  chat: createChannelState(),
  admin: createChannelState(),
};

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (configured) return configured.replace(/\/$/, "");
  }
  return "";
}

function isForegroundActive(): boolean {
  const isDocumentHidden =
    typeof document !== "undefined" && document.visibilityState !== "visible";
  return resolveRuntimeActivity({
    isAppActive: isNativeAppActive,
    isDocumentHidden,
  }).isActive;
}

function setConnectionState(next: boolean) {
  if (isConnected === next) return;
  isConnected = next;
  for (const cb of connectionListeners) {
    cb(next);
  }
}

function dispatchRealtimeEvent(event: RealtimeClientEvent) {
  for (const cb of listeners) {
    try {
      cb(event);
    } catch {
      // Ignore individual subscriber error
    }
  }
}

function ensureBroadcastChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel("ecobid-realtime");
    broadcastChannel.onmessage = (msg) => {
      if (msg.data && typeof msg.data.type === "string") {
        dispatchRealtimeEvent(msg.data as RealtimeEvent);
      }
    };
  }
  return broadcastChannel;
}

export function broadcastRealtimeEvent(event: RealtimeEvent) {
  try {
    ensureBroadcastChannel()?.postMessage(event);
  } catch {
    // Ignore BroadcastChannel errors
  }
}

function detachChannel(state: RtdbChannelState, resetBaseline: boolean) {
  if (state.unsubscribe) {
    try {
      state.unsubscribe();
    } catch {
      // Ignore Firebase listener cleanup errors
    }
    state.unsubscribe = null;
  }
  if (resetBaseline) {
    state.path = null;
    state.hasBaseline = false;
    state.lastTs = 0;
  }
}

function subscribeRtdbChannel(
  db: Database,
  state: RtdbChannelState,
  path: string,
  onSignal: (value: Record<string, unknown>) => void,
) {
  if (state.path !== path) {
    detachChannel(state, true);
    state.path = path;
  } else if (state.unsubscribe) {
    return;
  }

  state.unsubscribe = onValue(
    ref(db, path),
    (snapshot) => {
      const val = snapshot.exists()
        ? (snapshot.val() as Record<string, unknown> | null)
        : null;
      const ts = val && typeof val.ts === "number" ? val.ts : 0;

      // Ignore the initial snapshot on mount to avoid redundant API refetches
      if (!state.hasBaseline) {
        state.hasBaseline = true;
        state.lastTs = ts;
        return;
      }

      if (!val || ts <= state.lastTs) {
        return;
      }

      state.lastTs = ts;
      onSignal(val);
    },
    (error) => {
      if (!loggedRtdbError) {
        loggedRtdbError = true;
        console.warn("[realtime] RTDB listener error:", error.message);
      }
      setConnectionState(false);
    },
  );
}

function syncRtdbSubscriptions() {
  if (
    typeof window === "undefined" ||
    subscriberCount <= 0 ||
    !isForegroundActive()
  ) {
    return;
  }

  const db = getFirebaseDatabase();
  if (!db) return;

  if (!rtdbConnectedUnsub) {
    rtdbConnectedUnsub = onValue(ref(db, ".info/connected"), (snapshot) => {
      setConnectionState(snapshot.val() === true);
    });
  }

  subscribeRtdbChannel(db, rtdbChannels.community, "signals/community", (val) => {
    const type = typeof val.type === "string" ? val.type : "";
    const postId = typeof val.postId === "string" ? val.postId : "";
    if (
      postId &&
      COMMUNITY_SIGNAL_TYPES.has(type as CommunitySignalEventType)
    ) {
      dispatchRealtimeEvent({
        type: type as CommunitySignalEventType,
        payload: { postId },
        signalOnly: true,
      });
    }
  });

  subscribeRtdbChannel(
    db,
    rtdbChannels.marketplace,
    "signals/marketplace",
    (val) => {
      const type = typeof val.type === "string" ? val.type : "";
      const postId = typeof val.postId === "string" ? val.postId : "";
      if (
        postId &&
        MARKETPLACE_SIGNAL_TYPES.has(type as MarketplaceSignalEventType)
      ) {
        dispatchRealtimeEvent({
          type: type as MarketplaceSignalEventType,
          payload: { postId },
          signalOnly: true,
        });
      }
    },
  );

  if (activeUserId) {
    const userId = activeUserId;
    const userPath = `signals/users/${encodeURIComponent(userId)}`;
    subscribeRtdbChannel(db, rtdbChannels.user, userPath, (val) => {
      if (val.type === "notifications:new") {
        dispatchRealtimeEvent({
          type: "notifications:new",
          payload: { userId },
        });
      }
    });

    const chatPath = `signals/chats/${encodeURIComponent(userId)}`;
    subscribeRtdbChannel(db, rtdbChannels.chat, chatPath, (val) => {
      const type = typeof val.type === "string" ? val.type : "";
      const postId = typeof val.postId === "string" ? val.postId : "";
      if (postId && CHAT_SIGNAL_TYPES.has(type as ChatSignalEventType)) {
        dispatchRealtimeEvent({
          type: type as ChatSignalEventType,
          payload: { postId },
          signalOnly: true,
        });
      }
    });
  } else {
    detachChannel(rtdbChannels.user, true);
    detachChannel(rtdbChannels.chat, true);
  }

  if (activeUserRole === "ADMIN") {
    subscribeRtdbChannel(db, rtdbChannels.admin, "signals/admin", (val) => {
      const scope = typeof val.scope === "string" ? val.scope : "";
      if (ADMIN_SCOPES.has(scope as AdminUpdatedScope)) {
        dispatchRealtimeEvent({
          type: "admin:updated",
          payload: { scope: scope as AdminUpdatedScope },
        });
      }
    });
  } else {
    detachChannel(rtdbChannels.admin, true);
  }
}

function pauseRtdbSubscriptions(resetBaselines: boolean) {
  if (rtdbConnectedUnsub) {
    try {
      rtdbConnectedUnsub();
    } catch {
      // Ignore cleanup error
    }
    rtdbConnectedUnsub = null;
  }
  detachChannel(rtdbChannels.community, resetBaselines);
  detachChannel(rtdbChannels.marketplace, resetBaselines);
  detachChannel(rtdbChannels.user, resetBaselines);
  detachChannel(rtdbChannels.chat, resetBaselines);
  detachChannel(rtdbChannels.admin, resetBaselines);
  setConnectionState(false);
}

async function openStream() {
  if (
    typeof window === "undefined" ||
    activeSource ||
    isOpeningStream ||
    subscriberCount <= 0 ||
    !isForegroundActive()
  ) {
    return;
  }

  isOpeningStream = true;
  try {
    const token = await getSessionToken();
    if (subscriberCount <= 0 || activeSource || !isForegroundActive()) return;

    const base = getApiBaseUrl();
    const url = token
      ? `${base}/api/realtime/stream?token=${encodeURIComponent(token)}`
      : `${base}/api/realtime/stream`;

    const source = new EventSource(url, { withCredentials: true });
    activeSource = source;

    source.addEventListener("connected", () => {
      setConnectionState(true);
    });

    source.addEventListener("message", (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as RealtimeEvent;
        if (parsed && typeof parsed.type === "string") {
          dispatchRealtimeEvent(parsed);
        }
      } catch {
        // Ignore malformed payload
      }
    });

    source.onerror = () => {
      setConnectionState(false);
      source.close();
      if (activeSource === source) {
        activeSource = null;
      }
      if (subscriberCount > 0 && isForegroundActive() && reconnectTimer === null) {
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          void openStream();
        }, 2500);
      }
    };
  } finally {
    isOpeningStream = false;
  }
}

function closeStream() {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (activeSource) {
    activeSource.close();
    activeSource = null;
  }
  setConnectionState(false);
}

function startTransport() {
  if (subscriberCount <= 0 || !isForegroundActive()) return;
  if (isFirebaseRtdbEnabled()) {
    syncRtdbSubscriptions();
  } else {
    void openStream();
  }
}

function pauseTransport(resetRtdbBaselines = false) {
  if (isFirebaseRtdbEnabled()) {
    pauseRtdbSubscriptions(resetRtdbBaselines);
  } else {
    closeStream();
  }
}

function handleForegroundChange() {
  const isDocumentHidden =
    typeof document !== "undefined" && document.visibilityState !== "visible";
  const activity = resolveRuntimeActivity({
    isAppActive: isNativeAppActive,
    isDocumentHidden,
  });

  if (typeof document !== "undefined") {
    document.documentElement.dataset.tabHidden = activity.shouldPauseAnimations
      ? "true"
      : "false";
  }

  if (foregroundDebounceTimer !== null) {
    window.clearTimeout(foregroundDebounceTimer);
    foregroundDebounceTimer = null;
  }

  if (activity.shouldPauseRealtime) {
    if (lastResolvedActive === false) return;
    lastResolvedActive = false;
    // Preserve last seen timestamps across background/foreground transitions so missed signals catch up on resume
    pauseTransport(false);
    return;
  }

  if (lastResolvedActive === true && (activeSource || isOpeningStream)) {
    return;
  }

  foregroundDebounceTimer = window.setTimeout(() => {
    foregroundDebounceTimer = null;
    if (subscriberCount <= 0 || !isForegroundActive()) return;
    lastResolvedActive = true;
    startTransport();
  }, 120);
}

function handleNativeAppStateChange(isActive: boolean) {
  isNativeAppActive = isActive;
  handleForegroundChange();
}

function syncAuthContext(nextUserId: string | null, nextUserRole: string | null) {
  if (activeUserId === nextUserId && activeUserRole === nextUserRole) {
    return;
  }
  activeUserId = nextUserId;
  activeUserRole = nextUserRole;

  if (subscriberCount <= 0 || !isForegroundActive()) return;

  if (isFirebaseRtdbEnabled()) {
    syncRtdbSubscriptions();
  } else {
    closeStream();
    void openStream();
  }
}

export function useRealtimeEvents(
  onEvent: (event: RealtimeClientEvent) => void,
  enabled = true,
): boolean {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const userRole = user?.role ?? null;

  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;
  const [connected, setConnected] = useState(isConnected);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    ensureBroadcastChannel();
    activeUserId = userId;
    activeUserRole = userRole;

    const listener: EventListener = (evt) => handlerRef.current(evt);
    const connListener: ConnectionListener = (state) => setConnected(state);

    listeners.add(listener);
    connectionListeners.add(connListener);
    setConnected(isConnected);

    subscriberCount += 1;
    if (subscriberCount === 1) {
      isNativeAppActive = true;
      document.addEventListener("visibilitychange", handleForegroundChange);
      window.addEventListener("online", handleForegroundChange);
      removeNativeAppStateListener = registerAppStateChangeListener(
        handleNativeAppStateChange,
      );
      startTransport();
    } else if (isFirebaseRtdbEnabled() && isForegroundActive()) {
      syncRtdbSubscriptions();
    }

    return () => {
      listeners.delete(listener);
      connectionListeners.delete(connListener);
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0) {
        if (foregroundDebounceTimer !== null) {
          window.clearTimeout(foregroundDebounceTimer);
          foregroundDebounceTimer = null;
        }
        lastResolvedActive = null;
        document.removeEventListener("visibilitychange", handleForegroundChange);
        window.removeEventListener("online", handleForegroundChange);
        removeNativeAppStateListener?.();
        removeNativeAppStateListener = null;
        pauseTransport(true);
      }
    };
    // Auth updates are synced separately below without tearing down shared listeners
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    syncAuthContext(userId, userRole);
  }, [enabled, userId, userRole]);

  return connected;
}
