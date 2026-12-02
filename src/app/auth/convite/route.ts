import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { siteOrigin } from "@/lib/public-data";
export async function GET(request: NextRequest) { const token = request.nextUrl.searchParams.get("token_hash"), type = request.nextUrl.searchParams.get("type"); if (token && token.length <= 2048 && type === "invite") {
    const supabase = await createClient({ requireCookieWrites: true });
    const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: "invite" });
    if (!error)
        return NextResponse.redirect(new URL("/auth/definir-senha", siteOrigin()));
} return NextResponse.redirect(new URL("/entrar?convite=invalido", siteOrigin())); }
