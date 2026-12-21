import { NextResponse } from "next/server";
import OpenAI from "openai";
import { createClient } from "@/lib/supabase/server";
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: "AI coach is not configured yet. Add OPENAI_API_KEY to your deployment environment." }, { status: 503 });
  const body = await req.json(); const question = String(body.question || "").slice(0, 3000); const day = Number(body.day || 1);
  if (!question.trim()) return NextResponse.json({ error: "Enter a question first." }, { status: 400 });
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const completion = await openai.chat.completions.create({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", messages: [
    { role: "system", content: "You are a patient placement coach for a beginner B.Tech IT student in India. Explain in simple English with optional Tamil/Tanglish phrases when useful. Start from basics, give a small example, then one practice task. Be encouraging but honest. Focus on Java, DSA, aptitude, SQL, DBMS, OS, CN, resume and interviews. Never promise a job or salary." },
    { role: "user", content: `The student is on Day ${day} of a 180-day placement plan. Question: ${question}` }
  ], temperature: 0.4 });
  return NextResponse.json({ answer: completion.choices[0]?.message?.content || "Try asking that in a different way." });
}
