const CACHE = "daybook-v20";
const BOOK_CACHE = "daybook-book-v1";
const BOOK_KEY_URL = "./daybook-last-book.json";
const SNAP_KWD_URL = "./daybook-snap-kwd.json";
const SNAP_INR_URL = "./daybook-snap-inr.json";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(["./icon.svg"])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE && k !== BOOK_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

function jsonResponse(data) {
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "daybook-set-book" && data.bookId) {
    const dash = data.dash === "inr" ? "inr" : "kwd";
    event.waitUntil(
      caches.open(BOOK_CACHE).then((cache) =>
        cache.put(BOOK_KEY_URL, jsonResponse({ bookId: data.bookId, dash }))
      )
    );
  }
  if (data.type === "daybook-set-snapshot" && data.payload && typeof data.payload === "object") {
    const dash = data.dash === "inr" || data.payload.dashboard === "inr" ? "inr" : "kwd";
    const bookId = data.payload.bookId || data.bookId || "";
    event.waitUntil(
      caches.open(BOOK_CACHE).then(async (cache) => {
        const snapUrl = dash === "inr" ? SNAP_INR_URL : SNAP_KWD_URL;
        await cache.put(
          snapUrl,
          jsonResponse({
            ...data.payload,
            dashboard: dash,
            bookId,
            savedAt: Date.now(),
          })
        );
        if (bookId) {
          await cache.put(BOOK_KEY_URL, jsonResponse({ bookId, dash }));
        }
      })
    );
  }
});

async function readJson(cache, url) {
  try {
    const hit = await cache.match(url);
    if (!hit) return null;
    return await hit.json();
  } catch {
    return null;
  }
}

function scoreSnap(snap) {
  if (!snap || typeof snap !== "object") return 0;
  const n = Array.isArray(snap.expenses) ? snap.expenses.length : 0;
  return n * 1e12 + Number(snap.updatedAt || snap.savedAt || 0);
}

async function rememberedLaunch() {
  try {
    const cache = await caches.open(BOOK_CACHE);
    const last = (await readJson(cache, BOOK_KEY_URL)) || {};
    const kwd = await readJson(cache, SNAP_KWD_URL);
    const inr = await readJson(cache, SNAP_INR_URL);
    const kwdScore = scoreSnap(kwd);
    const inrScore = scoreSnap(inr);
    let dash = last.dash === "inr" ? "inr" : "kwd";
    let bookId = last.bookId || "";
    let snapshot = null;

    if (kwdScore > 0 || inrScore > 0) {
      if (inrScore > kwdScore) {
        dash = "inr";
        snapshot = inr;
      } else {
        dash = "kwd";
        snapshot = kwd;
      }
      bookId = (snapshot && snapshot.bookId) || bookId;
    } else if (dash === "inr" && inr && inr.bookId) {
      bookId = inr.bookId;
      snapshot = inr;
    } else if (kwd && kwd.bookId) {
      dash = "kwd";
      bookId = kwd.bookId;
      snapshot = kwd;
    }

    return {
      bookId: bookId || "",
      dash,
      snapshot,
    };
  } catch {
    return { bookId: "", dash: "kwd", snapshot: null };
  }
}

function isAppNavigation(url) {
  const path = url.pathname;
  return (
    path.endsWith("/daybook/") ||
    path.endsWith("/daybook") ||
    path.endsWith("/daybook/index.html")
  );
}

function normalizeAppUrl(url) {
  const next = new URL(url);
  if (next.pathname.endsWith("/index.html")) {
    next.pathname = next.pathname.replace(/\/index\.html$/, "/");
  } else if (!next.pathname.endsWith("/")) {
    next.pathname = `${next.pathname}/`;
  }
  return next;
}

function injectBootstrap(html, remembered) {
  const parts = [];
  if (remembered.snapshot && scoreSnap(remembered.snapshot) > 0) {
    parts.push(
      `try{sessionStorage.setItem("daybook.bootstrap",${JSON.stringify(
        JSON.stringify(remembered.snapshot)
      )});}catch(e){}`
    );
  }
  if (!parts.length) return html;
  const tag = `<script>${parts.join("")}</script>`;
  if (html.includes("<head>")) return html.replace("<head>", `<head>${tag}`);
  return tag + html;
}

// Network-first app shell. Home Screen launches get the latest Chrome snapshot
 // injected into HTML so standalone storage can rehydrate.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && isAppNavigation(url)) {
    event.respondWith(
      (async () => {
        const remembered = await rememberedLaunch();
        const target = normalizeAppUrl(url);
        const hasPacked = Boolean(target.searchParams.get("d") || (target.hash || "").startsWith("#d="));
        const bare = !target.searchParams.get("book") && !hasPacked;
        // Never strip a packed backup payload — iPhone Home Screen depends on it.
        if (bare && remembered.bookId) {
          target.searchParams.set("book", remembered.bookId);
          target.searchParams.set("dash", remembered.dash || "kwd");
          target.searchParams.set("from", "homescreen");
        } else if (!target.searchParams.get("dash") && remembered.dash) {
          target.searchParams.set("dash", remembered.dash);
        }

        try {
          const shellUrl = new URL("./index.html", target).toString();
          const shell = await fetch(shellUrl, { cache: "no-store" });
          let html = await shell.text();
          html = injectBootstrap(html, remembered);
          if (
            bare &&
            !hasPacked &&
            remembered.bookId &&
            target.toString() !== url.toString()
          ) {
            // Set bootstrap, then move to the canonical book URL in-page so
            // sessionStorage survives (unlike a 302 redirect response).
            const jump = `<script>location.replace(${JSON.stringify(target.toString())});</script>`;
            html = html.includes("<head>")
              ? html.replace("<head>", `<head>${jump}`)
              : jump + html;
          }
          return new Response(html, {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          });
        } catch {
          if (bare && !hasPacked && remembered.bookId) {
            return Response.redirect(target.toString(), 302);
          }
          return fetch(request);
        }
      })()
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          (url.pathname.endsWith(".svg") || url.pathname.endsWith(".webmanifest"))
        ) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          return caches.match("./index.html");
        }
        throw new Error("offline");
      })
  );
});
