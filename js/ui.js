// Shared UI helpers: navbar, footer, icons, toasts, cards, badges, formatting.
import { getSession, logOut, resendVerification } from "./auth.js";
import { IS_CONFIGURED } from "./supabase-client.js";

export const CATEGORIES = [
  "Electronics", "ID Card", "Wallet", "Keys", "Books & Notes", "Bags",
  "Clothing", "Water Bottle", "Jewellery & Watches", "Stationery", "Other",
];

export const LOCATIONS = [
  "Library", "Main Block", "Canteen", "Hostel", "Auditorium", "Labs",
  "Sports Ground", "Gym", "Parking", "Bus Stop", "Admin Office", "Other",
];

const CATEGORY_EMOJI = {
  "Electronics": "💻", "ID Card": "🪪", "Wallet": "👛", "Keys": "🔑", "Books & Notes": "📚",
  "Bags": "🎒", "Clothing": "🧥", "Water Bottle": "🥤", "Jewellery & Watches": "⌚",
  "Stationery": "✏️", "Other": "📦",
};
export const categoryEmoji = (category) => CATEGORY_EMOJI[category] || "📦";

// ---------- Icons (inline SVG, stroke style) ----------
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-1.5-5-4-5.7"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  tag: '<path d="M20 12 12 20l-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-6z"/>',
  trending: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  plusSquare: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  bookmark: '<path d="M19 21 12 16 5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1z"/>',
};

export function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

export function avatar(name = "?", size = "") {
  const clean = String(name || "?").trim();
  const initials = clean.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  let hue = 0;
  for (const ch of clean) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return `<span class="avatar ${size}" style="background:hsl(${hue} 58% 40%)" aria-hidden="true">${escapeHtml(initials)}</span>`;
}

/** Avatar inside a gradient "story" ring. */
export const avatarRing = (name, size = "") => `<span class="ring">${avatar(name, size)}</span>`;

// ---------- Page shell ----------

/**
 * Call at the top of every page. Renders the navbar + footer and returns { user, profile }.
 * require: "user" sends signed-out visitors to login; "admin" also sends non-admins home.
 */
export async function initPage({ require, footer = true } = {}) {
  const session = await getSession();
  if (require && !session.user) {
    const here = location.pathname.split("/").pop() + location.search;
    location.replace(`login.html?next=${encodeURIComponent(here)}`);
    return new Promise(() => {}); // stop the page script while redirecting
  }
  if (require === "admin" && session.profile?.role !== "admin") {
    location.replace("index.html");
    return new Promise(() => {});
  }
  renderNavbar(session);
  if (footer) renderFooter();
  return session;
}

function renderNavbar({ user, profile }) {
  const el = document.getElementById("navbar");
  if (!el) return;
  const page = location.pathname.split("/").pop() || "index.html";
  const name = profile?.name || user?.email || "";
  const links = [["index.html", "Home", icon("home", 24)], ["index.html#q", "Search", icon("search", 24)]];
  if (user) links.push(["messages.html", "Messages", icon("chat", 24)]);
  links.push(["post.html", "Create", icon("plusSquare", 24)]);
  if (profile?.role === "admin") links.push(["admin.html", "Admin", icon("shield", 24)]);
  if (user) links.push(["my-items.html", "Profile", avatar(name)]);

  el.innerHTML = `
    <nav class="side-nav" aria-label="Main">
      <a class="brand" href="index.html" aria-label="Campus Lost &amp; Found home">
        <span class="wordmark">Campus Lost &amp; Found</span>
        <span class="brand-icon">${icon("search", 18)}</span>
      </a>
      <ul class="nav-links">
        ${links.map(([href, text, ic]) => `
          <li><a href="${href}" ${page === href ? 'aria-current="page"' : ""} title="${text}">${ic}<span class="nav-label">${text}</span></a></li>`).join("")}
      </ul>
      ${user
        ? `<button class="nav-item" id="logout-btn" aria-label="Log out" title="Log out (${escapeHtml(user.email)})">${icon("logout", 24)}<span class="nav-label">Log out</span></button>`
        : `<a class="nav-item" href="login.html" title="Log in">${icon("user", 24)}<span class="nav-label">Log in</span></a>`}
    </nav>
    ${!IS_CONFIGURED ? `
      <div class="banner">${icon("alert", 16)} Supabase isn't connected yet — add your project URL and anon key to js/supabase-client.js (see README).</div>` : ""}
    ${user && !user.emailVerified ? `
      <div class="banner">${icon("mail", 16)} Please verify your email address — check your inbox.
        <button class="btn-link" id="resend-btn">Resend email</button></div>` : ""}`;

  // "Search" jumps to the search box on the home page.
  el.querySelector('a[href="index.html#q"]').addEventListener("click", (e) => {
    const q = document.getElementById("q");
    if (!q) return;
    e.preventDefault();
    q.focus();
    q.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  if (location.hash === "#q") setTimeout(() => document.getElementById("q")?.focus(), 50);

  el.querySelector("#logout-btn")?.addEventListener("click", async () => {
    await logOut();
    location.href = "index.html";
  });
  el.querySelector("#resend-btn")?.addEventListener("click", async () => {
    try {
      await resendVerification(user.email);
      toast("Verification email sent.", "success");
    } catch (err) {
      toast(err.message, "error");
    }
  });
}

function renderFooter() {
  if (document.querySelector(".site-footer")) return;
  document.body.insertAdjacentHTML("beforeend", `
    <footer class="site-footer">
      <nav aria-label="Footer">
        <a href="index.html">Browse</a><a href="post.html">Report item</a><a href="my-items.html">My items</a><a href="messages.html">Messages</a>
      </nav>
      <p>© ${new Date().getFullYear()} Campus Lost &amp; Found · Can't meet the owner? Hand found items to the Security Office.</p>
    </footer>`);
}

export function toast(message, type = "info") {
  let wrap = document.querySelector(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");
    document.body.appendChild(wrap);
  }
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.innerHTML = `${icon(type === "error" ? "alert" : type === "success" ? "check" : "info")}<span>${escapeHtml(message)}</span>`;
  wrap.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

// ---------- Formatting ----------

export function escapeHtml(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

/** Accepts an ISO timestamp, a Date or a "YYYY-MM-DD" date string. */
export function formatDate(value) {
  if (!value) return "";
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`) // plain dates are local, not UTC
    : new Date(value);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Milliseconds for an ISO timestamp string or Date (0 when missing/invalid). */
export const toMillis = (ts) => (ts ? new Date(ts).getTime() || 0 : 0);
export const newestFirst = (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt);

export function timeAgo(ts) {
  const ms = toMillis(ts);
  if (!ms) return "just now";
  const mins = (Date.now() - ms) / 60000;
  if (mins < 1) return "just now";
  if (mins < 60) return `${Math.floor(mins)}m ago`;
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h ago`;
  if (mins < 60 * 24 * 7) return `${Math.floor(mins / 1440)}d ago`;
  return formatDate(ts);
}

export function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function fillSelect(select, options) {
  select.insertAdjacentHTML("beforeend",
    options.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join(""));
}

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

// ---------- Item pieces ----------

const STATUS_BADGE = {
  claimed: ["badge-warn", "Claim in progress"],
  returned: ["badge-grey", "Returned"],
  removed: ["badge-grey", "Removed"],
};

export function badges(item) {
  const parts = [`<span class="badge badge-${item.type}">${item.type === "lost" ? "Lost" : "Found"}</span>`];
  if (STATUS_BADGE[item.status]) {
    const [cls, text] = STATUS_BADGE[item.status];
    parts.push(`<span class="badge ${cls}">${text}</span>`);
  }
  if (item.atOffice) parts.push(`<span class="badge badge-info">At security office</span>`);
  return parts.join("");
}

export function claimBadge(status) {
  const map = { pending: ["badge-warn", "Pending"], accepted: ["badge-found", "Accepted"], rejected: ["badge-grey", "Rejected"] };
  const [cls, text] = map[status] || ["badge-grey", status];
  return `<span class="badge ${cls}">${text}</span>`;
}

export function photoHtml(item) {
  return item.photoURL
    ? `<img src="${escapeHtml(item.photoURL)}" alt="Photo of ${escapeHtml(item.title)}" loading="lazy">`
    : `<div class="placeholder ${item.type}" aria-hidden="true"><span>${categoryEmoji(item.category)}</span></div>`;
}

export function itemCard(item) {
  const href = `item.html?id=${encodeURIComponent(item.id)}`;
  const lost = item.type === "lost";
  return `
    <article class="post">
      <header class="post-head">
        ${avatarRing(item.ownerName)}
        <div class="grow">
          <div class="post-user"><strong class="trunc">${escapeHtml(item.ownerName)}</strong><span class="sep">•</span><time>${timeAgo(item.createdAt)}</time></div>
          <div class="post-loc trunc">${escapeHtml(item.location)}</div>
        </div>
        <span class="type-tag ${item.type}">${lost ? "Lost" : "Found"}</span>
      </header>
      <a class="post-media" href="${href}" aria-label="Open ${escapeHtml(item.title)}">
        ${photoHtml(item)}
        ${item.atOffice ? `<span class="office-pill">${icon("shield", 13)} At security office</span>` : ""}
      </a>
      <div class="post-actions">
        <a href="${href}" title="${lost ? "I've seen this" : "Claim this item"}" aria-label="${lost ? "I've seen this" : "Claim this item"}">${icon("chat", 24)}</a>
        <a href="${href}" title="View details" aria-label="View details">${icon("send", 24)}</a>
        <span class="post-cat">${categoryEmoji(item.category)} ${escapeHtml(item.category)}</span>
      </div>
      <div class="post-body">
        <p class="caption"><strong>${escapeHtml(item.ownerName)}</strong>${escapeHtml(item.title)}</p>
        ${item.description ? `<p class="caption-desc">${escapeHtml(item.description)}</p>` : ""}
        <p class="post-date">${lost ? "Lost" : "Found"} on ${formatDate(item.date)}</p>
        <a class="post-more" href="${href}">${lost ? "Seen it? Tell the owner" : "Is this yours? Claim it"}</a>
      </div>
    </article>`;
}

export function skeletonCards(n = 3) {
  return Array.from({ length: n }, () => `
    <div class="post skeleton" aria-hidden="true">
      <div class="post-head"><span class="avatar sk"></span><div class="grow"><div class="sk" style="width:40%;height:12px"></div><div class="sk" style="width:25%;height:10px;margin-top:6px"></div></div></div>
      <div class="post-media sk" style="border:none"></div>
      <div class="post-body" style="margin-top:12px"><div class="sk" style="width:70%;height:12px"></div><div class="sk" style="width:45%;height:10px;margin-top:6px"></div></div>
    </div>`).join("");
}

/** Reported → Claim in progress → Returned */
export function statusTimeline(item) {
  const steps = ["Reported", "Claim in progress", "Returned"];
  const current = { open: 0, claimed: 1, returned: 2 }[item.status] ?? 0;
  return `
    <div class="timeline" aria-label="Status: ${steps[current]}">
      ${steps.map((label, i) => `
        <div class="tl-step ${i <= current ? "done" : ""} ${i === current ? "current" : ""}">
          <span class="dot">${i <= current ? icon("check", 14) : i + 1}</span>${label}
        </div>`).join("")}
    </div>`;
}

export function emptyState(emoji, title, text = "", action = "") {
  return `<div class="empty"><div class="emoji">${emoji}</div><h3>${title}</h3>${text ? `<p>${text}</p>` : ""}${action}</div>`;
}
