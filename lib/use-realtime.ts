"use client";

import { useEffect, useRef, useState } from "react";
import { getSessionToken } from "@/lib/api-client";
import type { RealtimeEvent } from "@/lib/realtime-bus";

type EventListener = (event: RealtimeEvent) => void;
type ConnectionListener = (connected: boolean) => void;

const listeners = new Set<EventListener>();
const connectionListeners = new Set<ConnectionListener>();

let activeSource: EventSource | null = null;
let reconnectTimer: number | null = null;
let subscriberCount = 0;
let isConnected = false;
let broadcastChannel: BroadcastChannel | null = null;

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (configured) return configured.replace(/\/$/, "");
  }
  return "";
}

function setConnectionState(next: boolean) {
  if (isConnected === next) return;
  isConnected = next;
  for (const cb of connectionListeners) {
    cb(next);
  }
}

function dispatchRealtimeEvent(event: RealtimeEvent) {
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

async function openStream() {
  if (typeof window === "undefined" || activeSource || subscriberCount <= 0) {
    return;
  }
  if (typeof document !== "undefined" && document.visibilityState !== "visible") {
    return;
  }

  const token = await getSessionToken();
  if (subscriberCount <= 0 || activeSource) return;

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
    if (subscriberCount > 0 && reconnectTimer === null) {
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        void openStream();
      }, 2500);
    }
  };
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

function handleVisibilityOrOnline() {
  if (typeof document !== "undefined" && document.visibilityState === "visible") {
    if (!activeSource && subscriberCount > 0) {
      void openStream();
    }
  } else {
    closeStream();
  }
}

export function useRealtimeEvents(
  onEvent: (event: RealtimeEvent) => void,
  enabled = true,
): boolean {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;
  const [connected, setConnected] = useState(isConnected);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    ensureBroadcastChannel();

    const listener: EventListener = (evt) => handlerRef.current(evt);
    const connListener: ConnectionListener = (state) => setConnected(state);

    listeners.add(listener);
    connectionListeners.add(connListener);
    setConnected(isConnected);

    subscriberCount += 1;
    if (subscriberCount === 1) {
      document.addEventListener("visibilitychange", handleVisibilityOrOnline);
      window.addEventListener("online", handleVisibilityOrOnline);
      void openStream();
    }

    return () => {
      listeners.delete(listener);
      connectionListeners.delete(connListener);
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0) {
        document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
        window.removeEventListener("online", handleVisibilityOrOnline);
        closeStream();
      }
    };
  }, [enabled]);

  return connected;
}
