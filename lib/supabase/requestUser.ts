import { createClient as createSupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient as createCookieClient } from "./server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Returns the signed-in Supabase user for an API request, or null.
 * The mobile app sends `Authorization: Bearer <access token>`; the website uses its session cookies.
 * Both are verified with Supabase, so a forged or expired token is rejected.
 */
export async function getRequestUser(request: Request): Promise<User | null> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (token) {
    const supabase = createSupabaseClient(supabaseUrl!, supabaseKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(token);
    return error ? null : data.user;
  }

  const supabase = createCookieClient(await cookies());
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
}
