
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("reference");

  if (!ref) {
    return NextResponse.json(
      { message: "Missing payment reference." },
      { status: 400 }
    );
  }

  const secret = process.env.PAYSTACK_SECRET_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!secret || !url || !service) {
    return NextResponse.json(
      { message: "Payment verification is not configured." },
      { status: 500 }
    );
  }

  const db = createClient(url, service);

  const check = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
    {
      headers: {
        Authorization: `Bearer ${secret}`
      }
    }
  );

  const result = await check.json();

  if (!check.ok || !result.status || result.data?.status !== "success") {
    await db.from("payments")
      .update({ status: "failed" })
      .eq("reference", ref);

    return NextResponse.json(
      { message: "Payment was not successful or is still pending." },
      { status: 400 }
    );
  }

  const { data: p } = await db
    .from("payments")
    .select("id,amount")
    .eq("reference", ref)
    .single();

  if (!p || Number(result.data.amount) !== Number(p.amount) * 100) {
    return NextResponse.json(
      { message: "Payment amount verification failed. Contact the institute." },
      { status: 400 }
    );
  }

  await db.from("payments")
    .update({
      status: "success",
      paid_at: new Date().toISOString()
    })
    .eq("reference", ref);

  return NextResponse.json({
    message: "Payment confirmed successfully. Thank you."
  });
}
