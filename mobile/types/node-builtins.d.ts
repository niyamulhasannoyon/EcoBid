declare module "node:http" {
  export interface IncomingMessage {
    statusCode?: number;
    statusMessage?: string;
    headers: Record<string, string | string[] | undefined>;
    on(event: "data", cb: (chunk: Uint8Array) => void): void;
    on(event: "end", cb: () => void): void;
  }

  export interface ClientRequest {
    on(event: "error", cb: (err: unknown) => void): void;
    write(chunk: Uint8Array): void;
    end(): void;
  }

  export function request(
    url: URL,
    options: { method: string; headers: Record<string, string> },
    cb: (res: IncomingMessage) => void,
  ): ClientRequest;
}

declare module "node:https" {
  import type { ClientRequest, IncomingMessage } from "node:http";

  export function request(
    url: URL,
    options: { method: string; headers: Record<string, string> },
    cb: (res: IncomingMessage) => void,
  ): ClientRequest;
}
