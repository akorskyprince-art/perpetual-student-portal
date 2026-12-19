
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

export async function POST(req: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const secret = process.env.PAYSTACK_SECRET_KEY;

    if (!url || !anonKey || !serviceKey || !secret) {
      return NextResponse.json(
        { error: "Payment configuration is incomplete." },
        { status: 500 }
      );
    }

    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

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
      .select("id, tuition_fee, certificate_fee, duration_months")
      .eq("id", programId)
      .single();

    if (programError || !program) {
      return NextResponse.json(
        { error: "Selected training programme was not found." },
        { status: 404 }
      );
    }

    const amount = Number(
      kind === "tuition"
        ? program.tuition_fee
        : program.certificate_fee
    );

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Invalid payment amount." },
        { status: 400 }
      );
    }

    const { data: existingEnrollment, error: enrollmentError } = await db
      .from("enrollments")
      .select("id")
      .eq("student_id", user.id)
      .eq("program_id", program.id)
      .eq("status", "pending")
      .maybeSingle();

    if (enrollmentError) {
      throw new Error(enrollmentError.message);
    }

    let enrollmentId = existingEnrollment?.id;

    if (!enrollmentId) {
      const startDate = new Date();
      const completionDate = new Date(startDate);

      completionDate.setMonth(
        completionDate.getMonth() + Number(program.duration_months)
      );

      const { data: enrollment, error } = await db
        .from("enrollments")
        .insert({
          student_id: user.id,
          program_id: program.id,
          start_date: startDate.toISOString().slice(0, 10),
          completion_date: completionDate.toISOString().slice(0, 10),
          status: "pending"
        })
        .select("id")
        .single();

      if (error || !enrollment) {
        throw new Error(
          error?.message || "Could not create enrollment."
        );
      }

      enrollmentId = enrollment.id;
    }

    const reference = randomUUID();

    const { error: saveError } = await db
      .from("payments")
      .insert({
        student_id: user.id,
        enrollment_id: enrollmentId,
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
      await db
        .from("payments")
        .update({ status: "failed" })
        .eq("reference", reference);

      return NextResponse.json(
        {
          error: result.message ||
            "Paystack could not initialize payment."
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      authorization_url: result.data.authorization_url
    });

  } catch (error: any) {
    return NextResponse.json(
      {
        error: error.message ||
          "An unexpected payment error occurred."
      },
      { status: 500 }
    );
  }
}
