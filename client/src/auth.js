import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Guest play works without Supabase. Only the public anon key belongs in a browser.
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

export async function getCurrentUser() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}

export async function signInWithEmail(email) {
  if (!supabase) throw new Error("Supabase is not configured. Guest play is available.");
  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) throw error;
}
