import http from "node:http";
import { sql } from "./src/db.mjs";

const PORT = Number(process.env.PORT || 8790);
const OWNER = "ansrkian-gif";
const REPO = "my-chit";
const BRANCH = "daybook-data";
const REPO_API = `https://api.github.com/repos/${OWNER}/${REPO}`;

function send(res, status, body) {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Bypass-Tunnel-Reminder",
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function expenseKey(expense) {
  if (expense?.id) return `id:${expense.id}`;
  return `fp:${expense?.date || ""}|${expense?.amount || ""}|${expense?.category || ""}|${expense?.note || ""}|${expense?.createdAt || ""}`;
}

function mergeExpenses(aList, bList) {
  const map = new Map();
  for (const expense of [...(aList || []), ...(bList || [])]) {
    if (!expense || typeof expense !== "object") continue;
    const key = expenseKey(expense);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, expense);
      continue;
    }
    const prevTime = Number(prev.createdAt || 0);
    const nextTime = Number(expense.createdAt || 0);
    const newer = nextTime >= prevTime ? expense : prev;
    const older = newer === expense ? prev : expense;
    map.set(key, {
      ...older,
      ...newer,
      payBy: newer.payBy || older.payBy || "cash",
      cardType:
        (newer.payBy || older.payBy) === "online"
          ? newer.cardType || older.cardType || "debit"
          : "",
    });
  }
  return [...map.values()].sort(
    (a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)
  );
}

function mergeBooks(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  const newer =
    Number(incoming.updatedAt || 0) >= Number(existing.updatedAt || 0)
      ? incoming
      : existing;
  const older = newer === incoming ? existing : incoming;
  return {
    ...older,
    ...newer,
    bookId: newer.bookId || older.bookId,
    name: newer.name || older.name || "",
    budget: Number(newer.budget || 0) > 0 ? newer.budget : older.budget,
    expenses: mergeExpenses(existing.expenses, incoming.expenses),
    updatedAt: Math.max(
      Number(existing.updatedAt || 0),
      Number(incoming.updatedAt || 0)
    ),
  };
}

async function mirrorToGithub(bookId, payload) {
  const token = (process.env.GITHUB_TOKEN || "").trim();
  if (!token) return false;
  const path = `daybook/cloud/${bookId}.json`;
  let sha;
  let existingBook = null;
  const existing = await fetch(`${REPO_API}/contents/${path}?ref=${BRANCH}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "daybook-cloud-api",
    },
  });
  if (existing.ok) {
    const body = await existing.json();
    sha = body.sha;
    try {
      existingBook = JSON.parse(
        Buffer.from(String(body.content || "").replace(/\n/g, ""), "base64").toString("utf8")
      );
    } catch {
      existingBook = null;
    }
  }
  const merged = mergeBooks(existingBook, payload);
  merged.bookId = bookId;
  const content = Buffer.from(JSON.stringify(merged, null, 2) + "\n").toString("base64");
  const write = await fetch(`${REPO_API}/contents/${path}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "daybook-cloud-api",
    },
    body: JSON.stringify({
      message: `chore(daybook): sync ${bookId}`,
      content,
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  return write.ok;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    send(res, 204, "");
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host}`);
  if (url.pathname === "/" || url.pathname === "/health") {
    send(res, 200, { ok: true, service: "daybook-cloud-api" });
    return;
  }

  const match = url.pathname.match(/^\/books\/([A-Za-z0-9_-]{6,64})$/);
  if (!match) {
    send(res, 404, { error: "not_found" });
    return;
  }
  const bookId = match[1];

  try {
    if (req.method === "GET") {
      const rows = await sql(
        "select payload from daybook_books where book_id = $1 limit 1",
        [bookId]
      );
      if (!rows.length) {
        send(res, 404, { error: "not_found" });
        return;
      }
      send(res, 200, rows[0].payload);
      return;
    }

    if (req.method === "PUT") {
      const raw = await readBody(req);
      const incoming = JSON.parse(raw.toString("utf8") || "{}");
      incoming.bookId = bookId;
      const existingRows = await sql(
        "select payload from daybook_books where book_id = $1 limit 1",
        [bookId]
      );
      const existing = existingRows[0]?.payload || null;
      const merged = mergeBooks(existing, incoming);
      merged.bookId = bookId;
      const dashboard = merged.dashboard === "inr" ? "inr" : "kwd";
      await sql(
        `insert into daybook_books (book_id, dashboard, payload, updated_at)
         values ($1, $2, $3::jsonb, now())
         on conflict (book_id) do update set
           dashboard = excluded.dashboard,
           payload = excluded.payload,
           updated_at = now()`,
        [bookId, dashboard, JSON.stringify(merged)]
      );
      mirrorToGithub(bookId, merged).catch(() => {});
      send(res, 200, { ok: true, bookId, expenses: (merged.expenses || []).length });
      return;
    }

    send(res, 405, { error: "method_not_allowed" });
  } catch (error) {
    send(res, 500, { error: String(error?.message || error) });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`daybook-cloud-api on http://0.0.0.0:${PORT}`);
});
