import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
export async function POST(req:NextRequest){try{
 const token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");if(!token)return NextResponse.json({error:"Please log in again."},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,service=process.env.SUPABASE_SERVICE_ROLE_KEY!,secret=process.env.PAYSTACK_SECRET_KEY!;
 if(!url||!anon||!service||!secret)return NextResponse.json({error:"Server payment settings are incomplete."},{status:500});
 const auth=createClient(url,anon);const {data:{user},error}=await auth.auth.getUser(token);if(error||!user)return NextResponse.json({error:"Invalid login session."},{status:401});
 const {programId,kind}=await req.json();if(!["tuition","certificate"].includes(kind))return NextResponse.json({error:"Invalid payment type."},{status:400});
 const db=createClient(url,service);const {data:program}=await db.from("programs").select("*").eq("id",programId).single();if(!program)return NextResponse.json({error:"Training option not found."},{status:404});
 const amount=kind==="tuition"?program.tuition_fee:program.certificate_fee;const {data:profile}=await db.from("profiles").select("email").eq("id",user.id).single();const reference=`PCI-${user.id.slice(0,8)}-${Date.now()}`;
 const {error:saveError}=await db.from("payments").insert({student_id:user.id,program_id:program.id,payment_type:kind,amount,status:"pending",reference});if(saveError)return NextResponse.json({error:"Could not create payment record."},{status:500});
 const origin=process.env.NEXT_PUBLIC_SITE_URL||req.nextUrl.origin;const response=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",headers:{Authorization:`Bearer ${secret}`,"Content-Type":"application/json"},body:JSON.stringify({email:profile?.email||user.email,amount:amount*100,reference,callback_url:`${origin}/payment/callback?reference=${reference}`})});const payload=await response.json();
 if(!response.ok||!payload.status){await db.from("payments").update({status:"failed"}).eq("reference",reference);return NextResponse.json({error:payload.message||"Paystack initialization failed."},{status:502})}return NextResponse.json({authorization_url:payload.data.authorization_url});
 }catch{return NextResponse.json({error:"Unexpected payment error."},{status:500})}}
