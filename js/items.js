// Items: create, read, update, delete, photo upload, reports.
import { supabase, must, fromRow, toRow, PHOTO_BUCKET } from "./supabase-client.js";

const ITEM_FIELDS = ["type", "title", "description", "category", "location", "date",
  "verificationQuestion", "atOffice", "ownerName", "status", "photoURL", "photoPath"];
const pick = (obj) => Object.fromEntries(Object.entries(obj).filter(([k]) => ITEM_FIELDS.includes(k)));

/** Shrinks a photo to at most `maxWidth` px wide and re-encodes it as JPEG. */
export async function compressImage(file, maxWidth = 1200, quality = 0.8) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't process that image."))), "image/jpeg", quality));
}

async function uploadPhoto(uid, file) {
  const blob = await compressImage(file);
  const photoPath = `${uid}/${Date.now()}.jpg`;
  must(await supabase.storage.from(PHOTO_BUCKET).upload(photoPath, blob, { contentType: "image/jpeg" }));
  const { data } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(photoPath);
  return { photoURL: data.publicUrl, photoPath };
}

const removePhoto = (path) => (path ? supabase.storage.from(PHOTO_BUCKET).remove([path]).catch(() => {}) : null);

export async function createItem(fields, file, uid) {
  const photo = file ? await uploadPhoto(uid, file) : { photoURL: "", photoPath: "" };
  try {
    const row = must(await supabase.from("items")
      .insert({ ...toRow(pick({ ...fields, ...photo })), owner_id: uid, status: "open" })
      .select("id").single());
    return row.id;
  } catch (err) {
    removePhoto(photo.photoPath); // don't leave an orphaned photo behind
    throw err;
  }
}

export async function updateItem(item, fields, file, uid) {
  const patch = { ...pick(fields) };
  if (file) Object.assign(patch, await uploadPhoto(uid, file));
  must(await supabase.from("items").update(toRow(patch)).eq("id", item.id).select("id").single());
  if (file) removePhoto(item.photoPath);
}

/** returned_at / updated_at are filled in by a database trigger. */
export async function setItemStatus(id, status) {
  must(await supabase.from("items").update({ status }).eq("id", id).select("id").single());
}

export async function getItem(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || "")) return null;
  return fromRow(must(await supabase.from("items").select("*").eq("id", id).maybeSingle()));
}

export async function deleteItem(item) {
  must(await supabase.from("items").delete().eq("id", item.id));
  await removePhoto(item.photoPath);
}

/** Open items of one type, newest first. Filtering and search happen in search.js. */
export async function listOpenItems(type) {
  const rows = must(await supabase.from("items").select("*")
    .eq("status", "open").eq("type", type)
    .order("created_at", { ascending: false }).limit(300));
  return rows.map(fromRow);
}

export async function listMyItems(uid) {
  const rows = must(await supabase.from("items").select("*")
    .eq("owner_id", uid).order("created_at", { ascending: false }));
  return rows.map(fromRow);
}

export async function reportItem(item, uid, reason, details = "") {
  const res = await supabase.from("reports").insert({
    item_id: item.id, item_title: item.title, reporter_id: uid, reason, details: details.slice(0, 500),
  });
  if (res.error?.code === "23505") throw new Error("You've already reported this post. An admin will review it.");
  must(res);
}
