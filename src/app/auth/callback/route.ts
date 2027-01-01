import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

// Two ways in. The browser comes back from the email link with ?code=, which
// only works where the link was asked for. The phone app passes the link's own
// token instead (?token_hash=&type=), which works anywhere, once.
const TYPES = ["magiclink", "email", "signup"] as const;

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token = searchParams.get("token_hash");
  const type = TYPES.find((t) => t === searchParams.get("type"));
  let failed = "link";

  if (token && type) {
    const { error } = await (await createClient()).auth.verifyOtp({ token_hash: token, type });
    if (!error) return NextResponse.redirect(`${origin}/`);
    console.error("sign-in link", error.code, error.message);
  } else if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
    console.error("sign-in code", error.code, error.message);
    failed = "browser";
  }
  return NextResponse.redirect(`${origin}/login?failed=${failed}`);
}
