
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

export async function POST(req: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const secret = process.env.PAYSTACK_SECRET_KEY!;

    if (!url || !anonKey || !serviceKey || !secret) {
      return NextResponse.json(
        { error: "Payment configuration is incomplete." },
        { status: 500 }
      );
    }

    const token = req.headers.get("authorization")?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json(
        { error: "Please log in again." },
        { status: 401 }
      );
    }

    const authClient = createClient(url, anonKey);
    const { data: { user }, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: "Your login session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const { programId, kind } = await req.json();

    if (!programId || !["tuition", "certificate"].includes(kind)) {
      return NextResponse.json(
        { error: "Invalid payment details." },
        { status: 400 }
      );
    }

    const db = createClient(url, serviceKey);

    const { data: program, error: programError } = await db
      .from("programs")
      .select("id, tuition_fee, certificate_fee, active")
      .eq("id", programId)
      .eq("active", true)
      .single();

    if (programError || !program) {
      return NextResponse.json(
        { error: "Selected training programme was not found." },
        { status: 404 }
      );
    }

    const amount = kind === "tuition"
      ? program.tuition_fee
      : program.certificate_fee;

    const reference = randomUUID();

    const { error: saveError } = await db
      .from("payments")
      .insert({
        student_id: user.id,
        program_id: program.id,
        payment_type: kind,
        amount,
        reference,
        status: "pending"
      });

    if (saveError) {
      return NextResponse.json(
        { error: "Could not create payment record: " + saveError.message },
        { status: 500 }
      );
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;

    const response = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: user.email,
          amount: amount * 100,
          reference,
          callback_url: `${siteUrl}/api/payments/verify`
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.status) {
      await db.from("payments")
        .update({ status: "failed" })
        .eq("reference", reference);

      return NextResponse.json(
        { error: result.message || "Paystack could not initialize payment." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      authorization_url: result.data.authorization_url
    });

  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "An unexpected payment error occurred." },
      { status: 500 }
    );
  }
}
