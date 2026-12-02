// Supabase setup shared by every page.
//
// Paste your project's values from the Supabase dashboard:
//   Project Settings → API → "Project URL" and the "anon" / "publishable" key.
// The anon key is meant to be public — your data is protected by the
// Row Level Security policies in supabase/schema.sql, not by hiding this key.
// Never put the "service_role" / secret key here.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://fgafnrufusmivbbiprwd.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_bqeiHqNXQvuTC6s92G9KlQ_2gkY9HS5";

export const IS_CONFIGURED = !SUPABASE_URL.includes("YOUR-PROJECT") && !SUPABASE_ANON_KEY.startsWith("YOUR-");

// Until the values above are filled in, every request fails straight away with a clear message.
const notConfigured = () => Promise.reject(new Error("Supabase isn't connected yet — see the README."));

export const supabase = createClient(
  IS_CONFIGURED ? SUPABASE_URL : "https://placeholder.supabase.co",
  IS_CONFIGURED ? SUPABASE_ANON_KEY : "placeholder-key",
  IS_CONFIGURED ? {} : { global: { fetch: notConfigured } },
);

export const PHOTO_BUCKET = "item-photos";

// ---------- Row <-> app object mapping ----------
// The database uses snake_case columns; the pages use camelCase fields.
const SPECIAL_TO_APP = { photo_url: "photoURL" };
const SPECIAL_TO_DB = { photoURL: "photo_url" };

export function fromRow(row) {
  if (!row) return null;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[SPECIAL_TO_APP[key] || key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return out;
}

export function toRow(obj) {
  const out = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    out[SPECIAL_TO_DB[key] || key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = value;
  }
  return out;
}

/** Throws the Supabase error (if any) and returns the data. */
export function must({ data, error }) {
  if (error) throw new Error(friendlyDbError(error));
  return data;
}

function friendlyDbError(error) {
  const msg = (error.message || String(error)).replace(/^(TypeError|Error):\s*/, "");
  if (error.code === "23505") return "You've already sent a claim for this item.";
  if (error.code === "42501" || /row-level security/i.test(msg)) return "You don't have permission to do that.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Network error. Check your connection and try again.";
  return msg;
}
