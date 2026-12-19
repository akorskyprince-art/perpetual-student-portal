"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
type Profile={id:string;full_name:string;email:string;phone:string|null;role:string};
export default function Home(){
 const [user,setUser]=useState<any>(null),[profile,setProfile]=useState<Profile|null>(null),[mode,setMode]=useState("login"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[name,setName]=useState(""),[phone,setPhone]=useState(""),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false),[programs,setPrograms]=useState<any[]>([]),[programId,setProgramId]=useState(""),[results,setResults]=useState<any[]>([]),[students,setStudents]=useState<any[]>([]),[target,setTarget]=useState(""),[course,setCourse]=useState(""),[score,setScore]=useState(""),[grade,setGrade]=useState(""),[remark,setRemark]=useState("");
 
async function load(u:any){
  setUser(u);
  setProfile(null);
  setMsg("Checking your account...");

  try {
    const {data:p,error:profileError}=await supabase
      .from("profiles")
      .select("*")
      .eq("id",u.id)
      .maybeSingle();

    if(profileError){
      setMsg("Profile error: "+profileError.message);
      return;
    }

    if(!p){
      setMsg("No profile found for this account. Please contact the administrator.");
      return;
    }

    setProfile(p);
    setMsg("");

    const {data:pr,error:programError}=await supabase
      .from("programs")
      .select("*")
      .order("duration_months");

    if(programError){
      setMsg("Programs error: "+programError.message);
    }

    setPrograms(pr||[]);

    if(p.role==="admin"){
      const {data:s}=await supabase
        .from("profiles")
        .select("id,full_name,email,phone")
        .eq("role","student")
        .order("full_name");

      setStudents(s||[]);
    }else{
      const {data:r}=await supabase
        .from("results")
        .select("*")
        .eq("student_id",u.id)
        .order("created_at",{ascending:false});

      setResults(r||[]);
    }
  } catch(error:any){
    setMsg("Account loading error: "+error.message);
  }
}

 useEffect(()=>{supabase.auth.getSession().then(({data})=>{if(data.session)load(data.session.user)});const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{if(s)load(s.user);else{setUser(null);setProfile(null)}});return()=>subscription.unsubscribe()},[]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMsg("");if(mode==="register"){const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name,phone}}});setMsg(error?.message||(data.session?"Account created.":"Account created. Check your email to confirm, then log in."))}else{const {error}=await supabase.auth.signInWithPassword({email,password});setMsg(error?.message||"Login successful.")}setBusy(false)}
 
async function pay(kind:string){
  if(!programId){
    setMsg("Select a training duration first.");
    return;
  }

  setBusy(true);
  setMsg("");

  try {
    const {data:{session}} = await supabase.auth.getSession();

    if(!session?.access_token){
      throw new Error("Please log in again.");
    }

    const r = await fetch("/api/payments/initialize",{
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        "Authorization":`Bearer ${session.access_token}`
      },
      body:JSON.stringify({programId,kind})
    });

    const d = await r.json();

    if(!r.ok){
      throw new Error(d.error || d.message || "Payment could not start.");
    }

    if(!d.authorization_url){
      throw new Error("Paystack did not return a checkout link.");
    }

    window.location.href = d.authorization_url;

  } catch(error:any) {
    setMsg(error.message || "Payment could not start.");
    setBusy(false);
  }
}

 async function publish(e:React.FormEvent){e.preventDefault();setBusy(true);const {error}=await supabase.from("results").insert({student_id:target,course_title:course,score:Number(score),grade,remark});setBusy(false);setMsg(error?.message||"Result published successfully.")}
 if(!user)return <main className="wrap"><section className="hero"><h1>Welcome to Perpetual Computer Institute</h1><p>Register, access your details, make payments and view examination results online.</p></section><section className="card" style={{maxWidth:520,margin:"auto"}}><h2>{mode==="login"?"Student / Admin Login":"Create Student Account"}</h2><form onSubmit={submit}>{mode==="register"&&<><label>Full name</label><input required value={name} onChange={e=>setName(e.target.value)}/><label>Phone number</label><input value={phone} onChange={e=>setPhone(e.target.value)}/></>}<label>Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label>Password (minimum 8 characters)</label><input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/><div className="actions"><button disabled={busy}>{busy?"Please wait…":mode==="login"?"Log in":"Register"}</button><button type="button" className="secondary" onClick={()=>setMode(mode==="login"?"register":"login")}>{mode==="login"?"Create account":"Back to login"}</button></div></form>{msg&&<div className="notice">{msg}</div>}</section></main>;
 if(!profile)return <main className="wrap"><section className="card"><h2>{msg || "Loading account…"}</h2><button onClick={()=>supabase.auth.signOut()}>Sign out</button></section></main>;
 return <main className="wrap"><section className="hero"><h1>{profile.role==="admin"?"Administrator Dashboard":`Welcome, ${profile.full_name}`}</h1><p>{profile.role==="admin"?"Manage student accounts and publish examination results.":"Your student details, training fees and results."}</p></section>
 <div className="grid"><section className="card"><h2>My details</h2><p><b>Name:</b> {profile.full_name}</p><p><b>Email:</b> {profile.email}</p><p><b>Phone:</b> {profile.phone||"Not supplied"}</p><p><b>Role:</b> {profile.role}</p><button className="secondary" onClick={()=>supabase.auth.signOut()}>Sign out</button></section>
 {profile.role==="student"&&<section className="card"><h2>Training & payments</h2><label>Training duration</label><select value={programId} onChange={e=>setProgramId(e.target.value)}><option value="">Select duration</option>{programs.map(p=><option key={p.id} value={p.id}>{p.duration_months} month(s) — ₦{Number(p.tuition_fee).toLocaleString()}</option>)}</select><div className="notice">Certificate fee: ₦2,000</div><div className="actions"><button disabled={busy} onClick={()=>pay("tuition")}>Pay tuition</button><button className="secondary" disabled={busy} onClick={()=>pay("certificate")}>Pay certificate fee</button></div></section>}</div>
 {profile.role==="student"&&<section className="card"><h2>My examination results</h2>{results.length===0?<p className="muted">No results have been published yet.</p>:<table><thead><tr><th>Course</th><th>Score</th><th>Grade</th><th>Remark</th></tr></thead><tbody>{results.map(r=><tr key={r.id}><td>{r.course_title}</td><td>{r.score}</td><td>{r.grade}</td><td>{r.remark}</td></tr>)}</tbody></table>}</section>}
 {profile.role==="admin"&&<><section className="card"><h2>Student accounts</h2>{students.map(s=><div className="row" key={s.id}><div><b>{s.full_name}</b><div className="muted">{s.email} · {s.phone||"No phone"}</div></div><button className="secondary" onClick={()=>setTarget(s.id)}>Select</button></div>)}</section><section className="card"><h2>Publish examination result</h2><form onSubmit={publish}><label>Student ID (select a student above)</label><input required value={target} onChange={e=>setTarget(e.target.value)}/><label>Course / subject</label><input required value={course} onChange={e=>setCourse(e.target.value)}/><div className="grid"><div><label>Score (0–100)</label><input type="number" min="0" max="100" required value={score} onChange={e=>setScore(e.target.value)}/></div><div><label>Grade</label><input required value={grade} onChange={e=>setGrade(e.target.value)}/></div></div><label>Remark</label><input value={remark} onChange={e=>setRemark(e.target.value)}/><div className="actions"><button disabled={busy}>Publish result</button></div></form></section></>}
 {msg&&<div className="notice">{msg}</div>}</main>;
}
