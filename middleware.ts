import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          res.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: any) {
          res.cookies.set({ name, value: "", ...options });
        },
      },
    }
  );

  const { data: { session } } = await supabase.auth.getSession();
  const path = req.nextUrl.pathname;

  // Public paths - allow through
  if (path.startsWith("/auth") || path.startsWith("/api")) return res;

  // Protected paths - require authentication only
  // Role verification is handled by StudentGate/TeacherGate components
  if (!session) {
    return NextResponse.redirect(new URL("/auth", req.url));
  }

  // Authenticated - allow through and let page components handle role checks
  return res;
}

export const config = {
  matcher: ["/teacher/:path*", "/student/:path*", "/logout"],
};
