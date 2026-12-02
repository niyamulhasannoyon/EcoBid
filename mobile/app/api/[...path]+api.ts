import * as http from "node:http";
import * as https from "node:https";

const BACKEND_ORIGIN = (
  process.env.ECOBID_BACKEND_URL || "http://127.0.0.1:3000"
).replace(/\/+$/, "");

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "set-cookie",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function forwardWithNodeHttp(
  targetUrl: URL,
  method: string,
  headers: Record<string, string>,
  body?: Uint8Array,
): Promise<{
  status: number;
  statusText: string;
  headers: Record<string, string | string[] | undefined>;
  body: Uint8Array;
}> {
  const client = targetUrl.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const req = client.request(
      targetUrl,
      {
        method,
        headers: body
          ? { ...headers, "content-length": String(body.byteLength) }
          : headers,
      },
      (res) => {
        const chunks: Uint8Array[] = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 500,
            statusText: res.statusMessage ?? "",
            headers: res.headers,
            body: concatUint8Arrays(chunks),
          });
        });
      },
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function proxyToBackend(request: Request): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const targetUrl = new URL(
    `${BACKEND_ORIGIN}${incomingUrl.pathname}${incomingUrl.search}`,
  );

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(lower)) {
      headers[lower] = value;
    }
  });

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? new Uint8Array(await request.arrayBuffer()) : undefined;

  let upstream: Awaited<ReturnType<typeof forwardWithNodeHttp>>;
  try {
    upstream = await forwardWithNodeHttp(targetUrl, request.method, headers, body);
  } catch {
    return Response.json(
      {
        success: false,
        error: {
          code: "BACKEND_UNREACHABLE",
          message: `Could not reach the EcoBid backend at ${BACKEND_ORIGIN}. Make sure the web server is running on port 3000.`,
        },
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  for (const [key, value] of Object.entries(upstream.headers)) {
    if (!value || HOP_BY_HOP_RESPONSE_HEADERS.has(key.toLowerCase())) continue;
    if (Array.isArray(value)) {
      for (const item of value) responseHeaders.append(key, item);
    } else {
      responseHeaders.set(key, value);
    }
  }

  const setCookies = upstream.headers["set-cookie"];
  if (Array.isArray(setCookies)) {
    for (const cookie of setCookies) {
      responseHeaders.append("set-cookie", cookie);
    }
  } else if (typeof setCookies === "string") {
    responseHeaders.append("set-cookie", setCookies);
  }

  return new Response(new Uint8Array(upstream.body), {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PUT = proxyToBackend;
export const PATCH = proxyToBackend;
export const DELETE = proxyToBackend;
export const OPTIONS = proxyToBackend;
