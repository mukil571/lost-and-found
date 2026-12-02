// Sign up / sign in / sign out and the current user's profile.
import { supabase, must, fromRow } from "./supabase-client.js";

let sessionPromise = null;

/**
 * Resolves once with { user, profile } (both null when signed out).
 * `user` keeps the shape the pages use: { uid, email, emailVerified }.
 */
export function getSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const { data } = await supabase.auth.getSession();
      const authUser = data.session?.user;
      if (!authUser) return { user: null, profile: null };
      const user = {
        uid: authUser.id,
        email: authUser.email,
        emailVerified: !!authUser.email_confirmed_at,
      };
      let profile = null;
      try {
        profile = fromRow(must(await supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle()));
      } catch (err) {
        console.error("Could not load profile", err);
      }
      if (!profile) profile = { id: authUser.id, name: authUser.user_metadata?.name || authUser.email, role: "student" };
      return { user, profile };
    })();
  }
  return sessionPromise;
}

/** Returns { needsConfirmation } — true when Supabase emailed a confirmation link first. */
export async function signUp(name, email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name }, emailRedirectTo: pageUrl("login.html") },
  });
  if (error) throw error;
  // With "Confirm email" on, Supabase returns a user with no session and no identities
  // for an address that is already registered.
  if (data.user && data.user.identities?.length === 0) {
    throw Object.assign(new Error("exists"), { code: "user_already_exists" });
  }
  return { needsConfirmation: !data.session };
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export const logOut = () => supabase.auth.signOut();

export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: pageUrl("login.html") });
  if (error) throw error;
}

export async function updatePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function resendVerification(email) {
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: pageUrl("login.html") } });
  if (error) throw error;
}

/** Calls back when the user arrives from a password-reset email link. */
export function onPasswordRecovery(callback) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") callback();
  });
}

function pageUrl(page) {
  return new URL(page, location.href).href.split("?")[0].split("#")[0];
}

const AUTH_ERRORS = {
  invalid_credentials: "Wrong email or password.",
  email_not_confirmed: "Please confirm your email first — check your inbox for the link.",
  user_already_exists: "An account with this email already exists. Try logging in.",
  weak_password: "Password must be at least 6 characters.",
  over_email_send_rate_limit: "Too many emails sent. Wait a minute and try again.",
  over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
  email_address_invalid: "That email address isn't valid.",
  same_password: "Choose a password different from your old one.",
};
export function authErrorMessage(err) {
  if (AUTH_ERRORS[err?.code]) return AUTH_ERRORS[err.code];
  const msg = err?.message || "";
  if (/Invalid login credentials/i.test(msg)) return AUTH_ERRORS.invalid_credentials;
  if (/Email not confirmed/i.test(msg)) return AUTH_ERRORS.email_not_confirmed;
  if (/already registered/i.test(msg)) return AUTH_ERRORS.user_already_exists;
  if (/Failed to fetch/i.test(msg)) return "Network error. Check your connection and try again.";
  return msg || "Something went wrong.";
}
