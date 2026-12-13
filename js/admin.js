// Admin-only data access. Row Level Security enforces that only admins can do these.
import { supabase, must, fromRow } from "./supabase-client.js";

/** Row count for a table, optionally filtered by `build(query)`. */
async function counter(table, build = (q) => q) {
  const { count, error } = await build(supabase.from(table).select("*", { count: "exact", head: true }));
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getStats() {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [lost, found, returned, reports] = await Promise.all([
    counter("items", (q) => q.eq("status", "open").eq("type", "lost")),
    counter("items", (q) => q.eq("status", "open").eq("type", "found")),
    counter("items", (q) => q.eq("status", "returned").gte("returned_at", monthStart.toISOString())),
    counter("reports", (q) => q.eq("status", "open")),
  ]);
  return { lost, found, returned, reports };
}

export async function listAllItems() {
  const rows = must(await supabase.from("items").select("*").order("created_at", { ascending: false }).limit(500));
  return rows.map(fromRow);
}

/**
 * Open reports grouped by post:
 * [{ itemId, itemTitle, item: {status, ownerId, ownerName} | null, reports: [{reason, details, reporterName, createdAt}] }]
 */
export async function listReportQueue() {
  const rows = must(await supabase.from("reports")
    .select("*, item:items(id, title, status, owner_id, owner_name), reporter:profiles!reports_reporter_id_fkey(name, email)")
    .eq("status", "open")
    .order("created_at", { ascending: false }));
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r.item_id)) {
      groups.set(r.item_id, { itemId: r.item_id, itemTitle: r.item?.title || r.item_title, item: fromRow(r.item), reports: [] });
    }
    groups.get(r.item_id).reports.push({
      id: r.id, reason: r.reason, details: r.details || "", createdAt: r.created_at,
      reporterName: r.reporter?.name || r.reporter?.email || "A user",
    });
  }
  return [...groups.values()].sort((a, b) => b.reports.length - a.reports.length);
}

/** Close every open report on a post. status: "actioned" | "dismissed". */
export async function resolveReports(itemId, status, action, adminId) {
  must(await supabase.from("reports")
    .update({ status, action, resolved_at: new Date().toISOString(), resolved_by: adminId })
    .eq("item_id", itemId).eq("status", "open"));
}

export async function setUserBan(uid, banned, reason = "") {
  must(await supabase.from("profiles")
    .update({ banned, ban_reason: banned ? reason.slice(0, 300) : null })
    .eq("id", uid).select("id").single());
}

export async function listUsers() {
  const rows = must(await supabase.from("profiles").select("*").order("created_at", { ascending: false }));
  return rows.map(fromRow);
}

export async function setUserRole(uid, role) {
  must(await supabase.from("profiles").update({ role }).eq("id", uid).select("id").single());
}
