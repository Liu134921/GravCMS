// Cloudflare Pages 入口：静态资源由 Pages 直接托管；/api/* 与 /.well-known/* 通过服务绑定转发到 Pages CMS Worker。
// 可缓存的 GET /api/* 先走 Rust/WASM L1 缓存（缓存状态、LRU 淘汰、过期清理都在 Rust 里），
// 未命中再查 Cloudflare Cache API 的 L2，避免不同 Worker isolate 之间各缓存各的。
import cmsFastModule from "./cms_fast.wasm";

const WORKER = "https://YOUR-WORKER.workers.dev";
const LOCAL_USERNAME = "admin";
const LOCAL_EMAIL = "admin@example.com";
const LOCAL_EMAIL_DOMAIN = "users.gravlens.local";
const USERNAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/;

function localEmailForUsername(username) {
  if (username === LOCAL_USERNAME) return LOCAL_EMAIL;
  const bytes = new TextEncoder().encode(username);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `u_${encoded}@${LOCAL_EMAIL_DOMAIN}`;
}
const EDGE_CACHE_PREFIX = "/__cms-edge-cache";
const textEncoder = new TextEncoder();
let fastPromise;

async function getFast() {
  if (!fastPromise) {
    fastPromise = Promise.resolve()
      .then(() => new WebAssembly.Instance(cmsFastModule, {}).exports)
      .catch((error) => {
        console.error("cms_fast wasm failed to load", error);
        return null;
      });
  }
  return fastPromise;
}

function writeBytes(fast, bytes) {
  const pointer = fast.alloc(bytes.length);
  new Uint8Array(fast.memory.buffer, pointer, bytes.length).set(bytes);
  return pointer;
}

function rustCacheGet(fast, key) {
  const keyBytes = textEncoder.encode(key);
  const keyPointer = writeBytes(fast, keyBytes);
  let hit = 0;
  try {
    hit = fast.cache_get(keyPointer, keyBytes.length, Date.now());
  } finally {
    fast.dealloc(keyPointer, keyBytes.length);
  }
  if (!hit) return null;
  const pointer = fast.result_ptr();
  const length = fast.result_len();
  return new Uint8Array(fast.memory.buffer, pointer, length).slice();
}

function rustCachePut(fast, key, value, ttlMs) {
  const keyBytes = textEncoder.encode(key);
  const keyPointer = writeBytes(fast, keyBytes);
  const valuePointer = writeBytes(fast, value);
  try {
    fast.cache_put(
      keyPointer,
      keyBytes.length,
      valuePointer,
      value.length,
      ttlMs,
      Date.now(),
    );
  } finally {
    fast.dealloc(keyPointer, keyBytes.length);
    fast.dealloc(valuePointer, value.length);
  }
}

function rustKeyHash(fast, key) {
  const keyBytes = textEncoder.encode(key);
  const keyPointer = writeBytes(fast, keyBytes);
  try {
    return fast.key_hash(keyPointer, keyBytes.length).toString(16);
  } finally {
    fast.dealloc(keyPointer, keyBytes.length);
  }
}

function edgeCache() {
  try {
    return typeof caches !== "undefined" && caches.default ? caches.default : null;
  } catch {
    return null;
  }
}

let generationCache = { origin: "", value: "0", expiresAt: 0, pending: null };

async function readCacheGeneration(origin) {
  const cache = edgeCache();
  if (!cache) return "0";
  const now = Date.now();
  if (generationCache.origin === origin && now < generationCache.expiresAt) {
    return generationCache.value;
  }
  if (generationCache.origin === origin && generationCache.pending) {
    return generationCache.pending;
  }
  generationCache.origin = origin;
  const pending = (async () => {
    try {
      const response = await cache.match(
        new URL(`${EDGE_CACHE_PREFIX}/gen`, origin).toString(),
      );
      return response ? (await response.text()) || "0" : "0";
    } catch {
      return "0";
    }
  })();
  generationCache.pending = pending;
  try {
    const value = await pending;
    generationCache.value = value;
    generationCache.expiresAt = Date.now() + 750;
    return value;
  } finally {
    if (generationCache.pending === pending) generationCache.pending = null;
  }
}

async function invalidateCache(origin) {
  try {
    const fast = await getFast();
    if (fast) fast.cache_clear();
  } catch {
    // The gateway must keep working even if wasm is unavailable.
  }
  const cache = edgeCache();
  if (!cache) return;
  try {
    const keyUrl = new URL(`${EDGE_CACHE_PREFIX}/gen`, origin).toString();
    const current = Number(await (async () => {
      const response = await cache.match(keyUrl);
      return response ? response.text() : "0";
    })()) || 0;
    const next = String(current + 1);
    await cache.put(
      keyUrl,
      new Response(next, {
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "public, max-age=31536000",
        },
      }),
    );
    generationCache = {
      origin,
      value: next,
      expiresAt: Date.now() + 750,
      pending: null,
    };
  } catch {
    // Cache invalidation is best effort; misses still fall through to upstream.
  }
}

function cachedResponse(bytes, source) {
  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-cms-cache": source,
    },
  });
}

const CACHEABLE_READS = [
  // Every successful write bumps the cache generation, so longer read TTLs are
  // safe for CMS edits and stop navigation from waiting on GitHub/D1 again.
  ["/api/repository", 300000],
  ["/api/branches", 300000],
  ["/api/collections", 300000],
  ["/api/entries", 180000],
  ["/api/files", 180000],
  ["/api/configuration", 180000],
  ["/api/activity", 60000],
  ["/api/dashboard", 120000],
  // Session stays short-lived and is keyed by cookie, so a reload/login
  // hand-off can reuse it without crossing users.
  ["/api/session", 30000],
];

function readCacheTtl(pathname) {
  if (pathname.startsWith("/api/auth") || pathname.startsWith("/api/account"))
    return 0;
  for (const [prefix, ttl] of CACHEABLE_READS) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) return ttl;
  }
  return 0;
}

function isBackend(pathname) {
  return (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/.well-known" ||
    pathname.startsWith("/.well-known/")
  );
}

function forwardResponse(upstream, origin) {
  const outHeaders = new Headers();
  for (const [k, v] of upstream.headers) {
    const lk = k.toLowerCase();
    if (["content-encoding", "content-length", "transfer-encoding", "connection"].includes(lk)) continue;
    if (lk === "set-cookie") continue;
    outHeaders.set(k, v);
  }
  const cookies = upstream.headers.getSetCookie ? upstream.headers.getSetCookie() : [];
  for (const c of cookies) outHeaders.append("set-cookie", c);
  const loc = outHeaders.get("location");
  if (loc && loc.startsWith(WORKER)) outHeaders.set("location", loc.replace(WORKER, origin));
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/__login" || url.pathname === "/__register") {
      const isRegister = url.pathname === "/__register";
      if (request.method !== "POST") {
        return Response.json({ message: "Method Not Allowed" }, { status: 405 });
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ message: "Bad Request" }, { status: 400 });
      }
      if (
        !body ||
        typeof body.username !== "string" ||
        typeof body.password !== "string"
      ) {
        return Response.json({ message: "Bad Request" }, { status: 400 });
      }
      const username = body.username.trim();
      if (!USERNAME_RE.test(username)) {
        return Response.json(
          {
            message: isRegister
              ? "账号需为 3-32 位字母、数字、_ . -"
              : "账号或密码不正确",
          },
          { status: isRegister ? 400 : 401 },
        );
      }
      if (isRegister) {
        if (username.toLowerCase() === LOCAL_USERNAME.toLowerCase()) {
          return Response.json({ message: "账号已存在" }, { status: 409 });
        }
        if (
          typeof body.confirmPassword !== "string" ||
          body.password !== body.confirmPassword
        ) {
          return Response.json(
            { message: "两次输入的密码不一致" },
            { status: 400 },
          );
        }
        if (body.password.length < 8) {
          return Response.json({ message: "密码至少 8 位" }, { status: 400 });
        }
        if (body.password.length > 128) {
          return Response.json({ message: "密码不能超过 128 位" }, { status: 400 });
        }
      }
      const email = localEmailForUsername(username);
      const headers = new Headers({
        "content-type": "application/json",
        accept: "application/json",
        origin: url.origin,
        referer: url.origin + "/sign-in",
      });
      const userAgent = request.headers.get("user-agent");
      if (userAgent) headers.set("user-agent", userAgent);
      const ip = request.headers.get("cf-connecting-ip");
      if (ip) headers.set("x-forwarded-for", ip);
      const init = {
        method: "POST",
        headers,
        body: JSON.stringify(
          isRegister
            ? {
                name: username,
                email,
                password: body.password,
                rememberMe: true,
              }
            : {
                email,
                password: body.password,
                rememberMe: true,
              },
        ),
      };
      const path = isRegister
        ? "/api/auth/sign-up/email"
        : "/api/auth/sign-in/email";
      const upstream = env.PAGESCMS
        ? await env.PAGESCMS.fetch(WORKER + path, init)
        : await fetch(WORKER + path, init);
      // Login/register only rotates the cookie; cache entries are cookie-keyed
      // and repository content did not change, so don't cold-start the cache.
      if (isRegister && upstream.status === 422) {
        return Response.json({ message: "账号已存在" }, { status: 409 });
      }
      return forwardResponse(upstream, url.origin);
    }

    if (isBackend(url.pathname)) {
      const target = WORKER + url.pathname + url.search;
      const method = request.method;
      const ttl = method === "GET" ? readCacheTtl(url.pathname) : 0;
      let fast = null;
      let cacheKey = "";
      let edgeKey = "";
      let cacheReady = false;

      if (ttl > 0) {
        fast = await getFast();
        if (fast) {
          try {
            const generation = await readCacheGeneration(url.origin);
            cacheKey = `${url.pathname}${url.search}\n${generation}\n${request.headers.get("cookie") || ""}\n${request.headers.get("authorization") || ""}`;
            cacheReady = true;

            const cached = rustCacheGet(fast, cacheKey);
            if (cached) return cachedResponse(cached, "rust-hit");

            const cache = edgeCache();
            if (cache) {
              edgeKey = new URL(
                `${EDGE_CACHE_PREFIX}/data/${rustKeyHash(fast, cacheKey)}`,
                url.origin,
              ).toString();
              const edgeResponse = await cache.match(edgeKey);
              if (edgeResponse) {
                const bytes = new Uint8Array(await edgeResponse.arrayBuffer());
                if (bytes.length > 0 && bytes.length <= 2_000_000) {
                  try {
                    rustCachePut(fast, cacheKey, bytes, ttl);
                  } catch {
                    // L1 is only an optimization; an edge hit can still be served.
                  }
                  return cachedResponse(bytes, "edge-hit");
                }
              }
            }
          } catch (error) {
            console.error("cms_fast cache read failed", error);
          }
        }
      }

      const headers = new Headers(request.headers);
      headers.delete("host");
      headers.delete("accept-encoding");
      const init = { method, headers, redirect: "manual" };
      if (!["GET", "HEAD"].includes(method)) init.body = request.body;
      const upstream = env.PAGESCMS
        ? await env.PAGESCMS.fetch(target, init)
        : await fetch(target, init);

      const response = forwardResponse(upstream, url.origin);
      if (ttl > 0) {
        response.headers.set("x-cms-cache", fast ? "rust-miss" : "rust-unavailable");
      }
      if (fast && cacheReady && response.ok) {
        const contentType = response.headers.get("content-type") || "";
        const declaredLength = Number(response.headers.get("content-length") || 0);
        if (
          contentType.includes("application/json") &&
          (!declaredLength || declaredLength <= 2_000_000)
        ) {
          const copy = response.clone();
          const fillCache = async () => {
            try {
              const bytes = new Uint8Array(await copy.arrayBuffer());
              if (bytes.length > 0 && bytes.length <= 2_000_000) {
                rustCachePut(fast, cacheKey, bytes, ttl);
                const cache = edgeCache();
                if (cache && edgeKey) {
                  await cache.put(
                    edgeKey,
                    new Response(bytes, {
                      headers: {
                        "content-type": "application/json; charset=utf-8",
                        "cache-control": `public, max-age=${Math.max(1, Math.ceil(ttl / 1000))}`,
                      },
                    }),
                  );
                }
              }
            } catch (error) {
              console.error("cms_fast cache write failed", error);
            }
          };
          if (ctx && typeof ctx.waitUntil === "function") {
            ctx.waitUntil(fillCache());
          } else {
            await fillCache();
          }
        }
      }
      if (!["GET", "HEAD"].includes(method) && upstream.ok) {
        await invalidateCache(url.origin);
      }
      return response;
    }

    let response = await env.ASSETS.fetch(request);
    const acceptsHtml = (request.headers.get("accept") || "").includes("text/html");
    if (response.status === 404 && acceptsHtml && (request.method === "GET" || request.method === "HEAD")) {
      const indexRequest = new Request(new URL("/index.html", url).toString(), {
        method: request.method,
        headers: request.headers,
      });
      response = await env.ASSETS.fetch(indexRequest);
    }
    return response;
  },
};