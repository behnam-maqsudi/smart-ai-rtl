const MAX_BODY = 1_200_000;
const MAX_PHOTO = 900_000;

// Best-effort per-isolate rate limiter as a free baseline fallback
const recentRequests = new Map();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

function isRateLimitedInMemory(ip) {
  const now = Date.now();
  const entries = (recentRequests.get(ip) || []).filter((ts) => now - ts < WINDOW_MS);
  if (entries.length >= MAX_PER_WINDOW) {
    recentRequests.set(ip, entries);
    return true;
  }
  entries.push(now);
  recentRequests.set(ip, entries);
  // Prevent unbounded map growth
  if (recentRequests.size > 500) {
    const oldestKey = recentRequests.keys().next().value;
    if (oldestKey) recentRequests.delete(oldestKey);
  }
  return false;
}

function isAllowedOrigin(origin, env) {
  if (!origin) return false;
  if (origin.startsWith("moz-extension://")) return true;
  if (!origin.startsWith("chrome-extension://")) return false;

  const allowlist = String(env.ALLOWED_CHROME_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowlist.length === 0) return true;
  return allowlist.includes(origin);
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonReply(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...(origin ? corsHeaders(origin) : {}),
    },
  });
}

function cleanText(value, maxLen) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

async function readBoundedBody(req, maxBytes) {
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function detectImageType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }
  return null;
}

async function callTelegram(env, method, form) {
  const res = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, {
    method: "POST",
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(`telegram_${method}_${res.status}`);
  }
  return data;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";

    if (req.method === "GET" && url.pathname === "/health") {
      return jsonReply(
        {
          ok: true,
          configured: Boolean(env.TG_TOKEN && env.TG_CHAT_ID),
        },
        200,
        isAllowedOrigin(origin, env) ? origin : ""
      );
    }

    if (!isAllowedOrigin(origin, env)) {
      return new Response("Forbidden", { status: 403 });
    }

    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (req.method !== "POST" || url.pathname !== "/v1/report") {
      return jsonReply({ ok: false, error: "not_found" }, 404, origin);
    }

    if (!env.TG_TOKEN || !env.TG_CHAT_ID) {
      return jsonReply({ ok: false, error: "server_not_configured" }, 500, origin);
    }

    const contentLengthHeader = req.headers.get("Content-Length");
    if (contentLengthHeader !== null) {
      const declared = Number(contentLengthHeader);
      if (!Number.isFinite(declared) || declared > MAX_BODY) {
        return jsonReply({ ok: false, error: "too_large" }, 413, origin);
      }
    }

    const ip = req.headers.get("CF-Connecting-IP") || "unknown";
    if (env.RL) {
      const { success } = await env.RL.limit({ key: ip });
      if (!success) {
        return jsonReply({ ok: false, error: "rate_limited" }, 429, origin);
      }
    } else if (isRateLimitedInMemory(ip)) {
      return jsonReply({ ok: false, error: "rate_limited" }, 429, origin);
    }

    const rawBody = await readBoundedBody(req, MAX_BODY);
    if (!rawBody) {
      return jsonReply({ ok: false, error: "too_large" }, 413, origin);
    }

    let formData;
    try {
      const contentType = req.headers.get("Content-Type") || "";
      formData = await new Response(rawBody, { headers: { "Content-Type": contentType } }).formData();
    } catch {
      return jsonReply({ ok: false, error: "bad_request" }, 400, origin);
    }

    // Honeypot field for bots
    if (formData.get("website")) {
      return jsonReply({ ok: true, id: "RF-0000" }, 200, origin);
    }

    const note = cleanText(formData.get("note"), 1000);
    const diagnostics = cleanText(formData.get("diagnostics"), 2500);
    const contact = cleanText(formData.get("contact"), 120);
    const category = cleanText(formData.get("category"), 40) || "other";
    const lang = cleanText(formData.get("lang"), 8) || "en";
    const version = cleanText(formData.get("version"), 20) || "unknown";

    if (note.length < 3 && !diagnostics) {
      return jsonReply({ ok: false, error: "empty" }, 400, origin);
    }

    const id = "RF-" + crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();

    const textLines = [
      `🐞 ${id}`,
      `Category: ${category} | UI: ${lang} | v${version}`,
      "",
      note ? `Note:\n${note}` : "Note: (none)",
    ];
    if (contact) {
      textLines.push("", `Contact: ${contact}`);
    }
    textLines.push("", "— Diagnostics —", diagnostics || "(none)");

    const text = textLines.join("\n").slice(0, 4000);

    try {
      const msg = new FormData();
      msg.set("chat_id", env.TG_CHAT_ID);
      if (env.TG_THREAD_ID) msg.set("message_thread_id", env.TG_THREAD_ID);
      msg.set("text", text);
      msg.set("disable_web_page_preview", "true");
      await callTelegram(env, "sendMessage", msg);
    } catch {
      return jsonReply({ ok: false, error: "upstream" }, 502, origin);
    }

    let photoSent = false;
    const photo = formData.get("screenshot");
    if (photo && typeof photo === "object" && photo.size > 0) {
      if (photo.size > MAX_PHOTO) {
        return jsonReply({ ok: true, id, photo: false, warn: "photo_too_large" }, 200, origin);
      }

      const magic = new Uint8Array(await photo.slice(0, 4).arrayBuffer());
      const imgType = detectImageType(magic);
      if (!imgType) {
        return jsonReply({ ok: true, id, photo: false, warn: "photo_invalid" }, 200, origin);
      }

      try {
        const photoForm = new FormData();
        photoForm.set("chat_id", env.TG_CHAT_ID);
        if (env.TG_THREAD_ID) photoForm.set("message_thread_id", env.TG_THREAD_ID);
        photoForm.set("caption", `#${id}`);
        photoForm.set(
          "photo",
          new File([photo], `${id}.${imgType.ext}`, { type: imgType.mime })
        );
        await callTelegram(env, "sendPhoto", photoForm);
        photoSent = true;
      } catch {
        // Text report already delivered
      }
    }

    return jsonReply({ ok: true, id, photo: photoSent }, 200, origin);
  },
};
