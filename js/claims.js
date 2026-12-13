// Claims ("this is mine" / "I found this") and the chat attached to each claim.
import { supabase, must, fromRow } from "./supabase-client.js";
import { setItemStatus } from "./items.js";

export async function findMyClaim(itemId, uid) {
  return fromRow(must(await supabase.from("claims").select("*")
    .eq("item_id", itemId).eq("claimant_id", uid).maybeSingle()));
}

export async function createClaim(item, { user, profile }, answer) {
  must(await supabase.from("claims").insert({
    item_id: item.id,
    item_title: item.title,
    item_type: item.type,
    question: item.type === "found" ? item.verificationQuestion || "" : "",
    answer,
    claimant_id: user.uid,
    claimant_name: profile?.name || user.email,
    poster_id: item.ownerId,
    poster_name: item.ownerName,
  }));
}

export async function getClaim(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || "")) return null;
  return fromRow(must(await supabase.from("claims").select("*").eq("id", id).maybeSingle()));
}

export async function listClaimsReceived(uid) {
  const rows = must(await supabase.from("claims").select("*")
    .eq("poster_id", uid).order("created_at", { ascending: false }));
  return rows.map(fromRow);
}

export async function listClaimsSent(uid) {
  const rows = must(await supabase.from("claims").select("*")
    .eq("claimant_id", uid).order("created_at", { ascending: false }));
  return rows.map(fromRow);
}

/** Poster accepts or rejects a claim. Accepting hides the item from browse while it's handed over. */
export async function respondToClaim(claim, status) {
  must(await supabase.from("claims").update({ status }).eq("id", claim.id).select("id").single());
  if (status === "accepted") await setItemStatus(claim.itemId, "claimed");
}

export async function withdrawClaim(claimId) {
  must(await supabase.from("claims").delete().eq("id", claimId));
}

export async function sendMessage(claimId, { user, profile }, text) {
  must(await supabase.from("messages").insert({
    claim_id: claimId,
    sender_id: user.uid,
    sender_name: profile?.name || user.email,
    text,
  }));
}

/** Loads the chat, then live-updates it. Returns an unsubscribe function. */
export function watchMessages(claimId, callback, onError) {
  let messages = [];
  let loadedOnce = false;
  const seen = new Set();
  const add = (rows) => {
    let changed = !loadedOnce;
    loadedOnce = true;
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      messages.push(fromRow(row));
      changed = true;
    }
    if (!changed) return; // don't re-render (and re-scroll) when nothing is new
    messages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    callback([...messages]);
  };

  const channel = supabase.channel(`messages:${claimId}`)
    .on("postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `claim_id=eq.${claimId}` },
      (payload) => add([payload.new]))
    .subscribe((status, err) => {
      // Re-load once live updates are connected, so nothing sent while connecting is missed.
      if (status === "SUBSCRIBED") load();
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onError?.(err || new Error("Live chat disconnected"));
    });

  function load() {
    supabase.from("messages").select("*").eq("claim_id", claimId).order("created_at")
      .then(({ data, error }) => (error ? onError?.(error) : add(data)));
  }
  load();

  // Safety net: live updates occasionally miss a message right after connecting,
  // so quietly re-check every few seconds while the chat is open and visible.
  const poll = setInterval(() => { if (!document.hidden) load(); }, 5000);

  return () => { clearInterval(poll); supabase.removeChannel(channel); };
}
