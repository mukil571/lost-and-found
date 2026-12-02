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
    counter("reports"),
  ]);
  return { lost, found, returned, reports };
}

export async function listAllItems() {
  const rows = must(await supabase.from("items").select("*").order("created_at", { ascending: false }).limit(500));
  return rows.map(fromRow);
}

export async function listReports() {
  const rows = must(await supabase.from("reports").select("*").order("created_at", { ascending: false }));
  return rows.map(fromRow);
}

export async function dismissReport(id) {
  must(await supabase.from("reports").delete().eq("id", id));
}

export async function listUsers() {
  const rows = must(await supabase.from("profiles").select("*").order("created_at", { ascending: false }));
  return rows.map(fromRow);
}

export async function setUserRole(uid, role) {
  must(await supabase.from("profiles").update({ role }).eq("id", uid).select("id").single());
}
