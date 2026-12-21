
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { curriculum } from "@/lib/curriculum";

type Progress = {
  day: number;
};

type Checkin = {
  checkin_date: string;
};

const milestones = [
  { days: 1, title: "First Step", description: "Your journey begins." },
  { days: 7, title: "7-Day Warrior", description: "One week of consistency." },
  { days: 15, title: "Consistency Builder", description: "15 days of dedication." },
  { days: 30, title: "30-Day Certificate", description: "Your first major milestone." },
  { days: 60, title: "Dedicated Learner", description: "60 days of commitment." },
  { days: 90, title: "Placement Champion", description: "90 days of discipline." },
];

function getLocalDateString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const date = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${date}`;
}

function getStreakStats(dates: string[]) {
  const sorted = [...new Set(dates)].sort();

  if (sorted.length === 0) {
    return { current: 0, best: 0 };
  }

  let currentRun = 1;
  let best = 1;

  for (let i = 1; i < sorted.length; i++) {
    const previous = new Date(`${sorted[i - 1]}T00:00:00Z`).getTime();
    const current = new Date(`${sorted[i]}T00:00:00Z`).getTime();

    if (current - previous === 86400000) {
      currentRun++;
    } else {
      currentRun = 1;
    }

    best = Math.max(best, currentRun);
  }

  const today = getLocalDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);

  const yesterday = [
    yesterdayDate.getFullYear(),
    String(yesterdayDate.getMonth() + 1).padStart(2, "0"),
    String(yesterdayDate.getDate()).padStart(2, "0"),
  ].join("-");

  const latest = sorted[sorted.length - 1];

  return {
    current: latest === today || latest === yesterday ? currentRun : 0,
    best,
  };
}

export default function Home() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState<number[]>([]);
  const [checkins, setCheckins] = useState<string[]>([]);
  const [day, setDay] = useState(1);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("today");

  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  useEffect(() => {
    async function loadProgress() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      setEmail(user?.email || "");

      if (!user) {
        router.push("/login");
        return;
      }

      const { data: progressData, error: progressError } = await supabase
        .from("daily_progress")
        .select("day")
        .eq("user_id", user.id)
        .eq("done", true);

      if (!progressError) {
        setDone((progressData || []).map((x: Progress) => x.day));
      }

      const { data: checkinData, error: checkinError } = await supabase
        .from("daily_checkins")
        .select("checkin_date")
        .eq("user_id", user.id)
        .order("checkin_date", { ascending: true });

      if (!checkinError) {
        setCheckins(
          (checkinData || []).map((x: Checkin) => x.checkin_date)
        );
      } else {
        console.error("Unable to load streak data:", checkinError.message);
      }
    }

    loadProgress();
  }, [supabase, router]);

  const plan = curriculum[day - 1];
  const percent = Math.round((done.length / 180) * 100);
  const streakStats = useMemo(() => getStreakStats(checkins), [checkins]);

  const nextMilestone =
    milestones.find((item) => item.days > streakStats.best) || null;

  async function toggle() {
    setSaving(true);

    const wasDone = done.includes(day);
    const next = wasDone
      ? done.filter((x) => x !== day)
      : [...done, day];

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("daily_progress").upsert(
      {
        user_id: user.id,
        day,
        done: !wasDone,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,day" }
    );

    if (error) {
      alert("Unable to save progress. Please try again.");
      setSaving(false);
      return;
    }

    setDone(next);

    // Record one check-in when a task is newly completed.
    // Undoing a task does not erase an already earned check-in.
    if (!wasDone) {
      const today = getLocalDateString();

      const { error: checkinError } = await supabase
        .from("daily_checkins")
        .insert({
          user_id: user.id,
          checkin_date: today,
        });

      if (!checkinError || checkinError.code === "23505") {
        setCheckins((previous) =>
          previous.includes(today) ? previous : [...previous, today]
        );
      } else {
        console.error("Unable to save streak check-in:", checkinError);
        alert(
          "Your task was saved, but today's streak check-in could not be saved. Please try again."
        );
      }
    }

    setSaving(false);
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setAnswer("");

    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, day }),
      });

      const data = await res.json();
      setAnswer(data.answer || data.error || "Something went wrong.");
    } catch {
      setAnswer("Unable to connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function signout() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  function openAchievements() {
    setTab("today");
    setTimeout(() => {
      document.getElementById("achievements")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  return (
    <main className="min-h-screen bg-[#f4f7fb] lg:pl-64">

      {/* DESKTOP SIDEBAR */}
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-64 flex-col border-r border-slate-800 bg-[#0b1426] px-5 py-7 text-white lg:flex">

        {/* LOGO */}
        <div className="mb-12 px-2">
          <h1 className="text-3xl font-black tracking-wider">
            P180<span className="text-teal-400">.</span>
          </h1>

          <p className="mt-2 text-[10px] font-semibold tracking-[.2em] text-slate-400">
            YOUR PREPARATION SPACE
          </p>
        </div>

        {/* NAVIGATION */}
        <div>
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">
            Workspace
          </p>

          <nav className="space-y-2">

            <button
              onClick={() => setTab("today")}
              className="flex w-full items-center gap-3 rounded-xl bg-teal-500/15 px-4 py-3 text-left text-sm font-semibold text-teal-300 transition hover:bg-teal-500/20"
            >
              <span className="text-lg">⌂</span>
              Dashboard
            </button>

            <button
              onClick={() => router.push("/profile")}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <span className="text-lg">◉</span>
              My Profile
            </button>

            <button
              onClick={() => router.push("/learning")}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <span className="text-lg">▤</span>
              Learning Library
            </button>

            <button
              onClick={openAchievements}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <span className="text-lg">♛</span>
              Achievements
            </button>

          </nav>
        </div>

        {/* ACCOUNT SECTION */}
        <div className="mt-auto border-t border-slate-800 pt-6">

          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-500/20 text-lg font-bold text-teal-300">
              {email ? email.charAt(0).toUpperCase() : "U"}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">
                Your Account
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-400">
                {email}
              </p>
            </div>
          </div>

          <button
            onClick={signout}
            className="w-full rounded-xl border border-slate-700 px-4 py-3 text-left text-sm font-medium text-slate-300 transition hover:border-red-400 hover:bg-red-500/10 hover:text-red-400"
          >
            <span className="mr-3">↪</span>
            Sign out
          </button>

          <p className="mt-6 text-center text-[10px] tracking-wider text-slate-600">
            PLACEMENT 180 · 2026
          </p>

        </div>
      </aside>

      {/* MOBILE NAVIGATION */}
      <div className="border-b border-slate-200 bg-[#0b1426] px-5 py-4 text-white lg:hidden">

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-wider">
              P180<span className="text-teal-400">.</span>
            </h1>
            <p className="text-[10px] tracking-widest text-slate-400">
              YOUR PREPARATION SPACE
            </p>
          </div>

          <button
            onClick={signout}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300"
          >
            Sign out
          </button>
        </div>

        <nav className="mt-5 flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setTab("today")}
            className="shrink-0 rounded-lg bg-teal-500/20 px-3 py-2 text-xs font-semibold text-teal-300"
          >
            Dashboard
          </button>

          <button
            onClick={() => router.push("/profile")}
            className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            My Profile
          </button>

          <button
            onClick={() => router.push("/learning")}
            className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Learning Library
          </button>

          <button
            onClick={openAchievements}
            className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Achievements
          </button>
        </nav>

        <p className="mt-3 truncate text-[11px] text-slate-400">
          {email}
        </p>
      </div>

      {/* MAIN DASHBOARD CONTENT */}
      <div className="mx-auto max-w-7xl px-5 py-8 md:px-8">

        {/* HERO */}
        <section
          className="rounded-3xl p-7 text-white shadow-soft md:p-9"
          style={{
            background:
              "linear-gradient(135deg, #0b1426 0%, #172554 65%, #0d9488 100%)",
          }}
        >
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[.2em] text-teal-200">
              180 DAYS • ONE DAY AT A TIME
            </p>

            <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">
              Build skills. Build proof. Get placement-ready.
            </h1>

            <p className="mt-3 text-sm leading-6 text-blue-100">
              A structured path through Java, DSA, aptitude, core IT,
              projects and interviews — with an AI coach when you get stuck.
            </p>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
              <div className="text-2xl font-extrabold">
                {done.length}/180
              </div>
              <div className="text-xs text-blue-100">Days completed</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
              <div className="text-2xl font-extrabold">{percent}%</div>
              <div className="text-xs text-blue-100">Plan progress</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
              <div className="text-2xl font-extrabold">
                🔥 {streakStats.current}
              </div>
              <div className="text-xs text-blue-100">Current day streak</div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
              <div className="text-2xl font-extrabold">
                🏆 {streakStats.best}
              </div>
              <div className="text-xs text-blue-100">Best day streak</div>
            </div>

          </div>

          <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-teal-300 transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>

          <p className="mt-3 text-xs text-blue-100">
            Complete a task each calendar day to maintain your streak.
          </p>
        </section>

        {/* MILESTONES */}
        <section
          id="achievements"
          className="mt-6 scroll-mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Your achievements
              </p>

              <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                Streak milestones
              </h2>
            </div>

            <span className="rounded-full bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800">
              Best streak: {streakStats.best} days
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {milestones.map((item) => {
              const earned = streakStats.best >= item.days;

              return (
                <div
                  key={item.days}
                  className={`rounded-2xl border p-4 ${
                    earned
                      ? "border-teal-200 bg-teal-50"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xl">
                      {earned ? "🏅" : "🔒"}
                    </span>

                    <span
                      className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                        earned
                          ? "bg-teal-100 text-teal-800"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {earned ? "UNLOCKED" : `${item.days} DAYS`}
                    </span>
                  </div>

                  <h3 className="mt-3 font-extrabold text-slate-900">
                    {item.title}
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>

          {nextMilestone && (
            <p className="mt-4 text-sm text-slate-500">
              Next milestone:{" "}
              <strong className="text-teal-800">
                {nextMilestone.title}
              </strong>{" "}
              — {Math.max(0, nextMilestone.days - streakStats.best)} more
              consecutive days to unlock.
            </p>
          )}

          {!nextMilestone && (
            <p className="mt-4 text-sm font-semibold text-teal-700">
              Amazing! You have unlocked every current streak milestone.
            </p>
          )}

          <p className="mt-3 text-xs leading-5 text-slate-400">
            These are personal learning achievements in Placement 180,
            not official college or industry certifications.
          </p>
        </section>

        {/* DASHBOARD TABS */}
        <nav className="mt-7 flex flex-wrap gap-2">
          {[
            ["today", "Today's plan"],
            ["roadmap", "180-day roadmap"],
            ["coach", "AI coach"],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                tab === id
                  ? "bg-[#0b1426] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:border-teal-400"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* TODAY */}
        {tab === "today" && plan && (
          <section className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Your daily mission
                  </p>

                  <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                    Day {day}: {plan.title}
                  </h2>
                </div>

                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
                  {plan.minutes} min
                </span>
              </div>

              <p className="mt-4 text-xs font-bold text-slate-400">
                {plan.category}
              </p>

              <div className="mt-5 rounded-2xl bg-blue-50 p-4">
                <p className="text-sm font-bold text-slate-900">Learn</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {plan.learn}
                </p>
              </div>

              <div className="mt-3 rounded-2xl bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">
                  Do this today
                </p>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {plan.task}
                </p>
              </div>

              <button
                onClick={toggle}
                disabled={saving}
                className={`mt-5 w-full rounded-xl py-3 text-sm font-bold transition ${
                  done.includes(day)
                    ? "border border-teal-200 bg-teal-50 text-teal-800"
                    : "bg-[#0b1426] text-white hover:bg-teal-700"
                }`}
              >
                {saving
                  ? "Saving..."
                  : done.includes(day)
                    ? "✓ Completed — undo"
                    : "Mark today complete"}
              </button>

              <div className="mt-5 flex items-center justify-between">
                <button
                  disabled={day === 1}
                  onClick={() => setDay((d) => d - 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-30"
                >
                  ← Previous
                </button>

                <span className="text-xs text-slate-400">
                  Day {day} of 180
                </span>

                <button
                  disabled={day === 180}
                  onClick={() => setDay((d) => d + 1)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-30"
                >
                  Next →
                </button>
              </div>
            </div>

            <aside className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Your daily rhythm
              </p>

              <h3 className="mt-1 text-xl font-extrabold text-slate-900">
                A realistic routine
              </h3>

              <ul className="mt-4 space-y-3 text-sm">
                {[
                  ["5:00–6:15 PM", "Java + DSA"],
                  ["6:30–7:15 PM", "Quantitative aptitude"],
                  ["8:15–8:45 PM", "Core IT / SQL"],
                  ["8:45–9:15 PM", "English communication"],
                  ["9:15–9:30 PM", "German / Japanese"],
                  ["9:30–9:45 PM", "Quick revision"],
                ].map(([t, n]) => (
                  <li
                    key={t}
                    className="flex justify-between gap-3 border-b border-slate-100 pb-2"
                  >
                    <span className="text-slate-400">{t}</span>
                    <b className="text-slate-800">{n}</b>
                  </li>
                ))}
              </ul>

              <p className="mt-4 text-xs leading-5 text-slate-400">
                Adjust the timing around college, travel, gym and rest.
                Consistency matters more than a perfect timetable.
              </p>
            </aside>

          </section>
        )}

        {/* ROADMAP */}
        {tab === "roadmap" && (
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="text-2xl font-extrabold text-slate-900">
              Your 180-day roadmap
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Choose any day to view its learning task. Mark completed days
              to track your progress.
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((m) => {
                const monthDone = done.filter(
                  (d) => d > m * 30 && d <= (m + 1) * 30
                ).length;

                return (
                  <div
                    key={m}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                      Month {m + 1} · Days {m * 30 + 1}–{m * 30 + 30}
                    </p>

                    <h3 className="mt-2 font-extrabold text-slate-900">
                      {
                        [
                          "Java foundations + aptitude",
                          "OOP, arrays, strings + problem solving",
                          "DSA foundations + SQL/DBMS",
                          "Trees, graphs + core IT",
                          "Projects, resume + interviews",
                          "Timed practice + mock interviews",
                        ][m]
                      }
                    </h3>

                    <div className="mt-3 h-1.5 rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${(monthDone / 30) * 100}%` }}
                      />
                    </div>

                    <p className="mt-2 text-xs text-slate-400">
                      {monthDone}/30 days done
                    </p>

                    <div className="mt-3 grid grid-cols-6 gap-1">
                      {Array.from(
                        { length: 30 },
                        (_, i) => m * 30 + i + 1
                      ).map((d) => (
                        <button
                          key={d}
                          title={`Day ${d}`}
                          onClick={() => {
                            setDay(d);
                            setTab("today");
                          }}
                          className={`aspect-square rounded-md text-[10px] font-bold transition ${
                            done.includes(d)
                              ? "bg-teal-700 text-white"
                              : day === d
                                ? "bg-teal-100 text-teal-900"
                                : "bg-slate-50 text-slate-500 hover:bg-teal-50"
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* AI COACH */}
        {tab === "coach" && (
          <section className="mt-6 grid gap-5 lg:grid-cols-2">

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Your AI study buddy
              </p>

              <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                Ask without hesitation.
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Ask for a beginner explanation, Java code walkthrough,
                aptitude solution, interview practice or a revision quiz.
                It knows which day of the plan you are on.
              </p>

              <form onSubmit={ask} className="mt-5">
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={5}
                  placeholder="Example: Explain Java for-loop from zero with a simple example..."
                  className="w-full rounded-2xl border border-slate-200 p-4 text-sm outline-none transition focus:border-teal-600"
                />

                <button
                  disabled={loading || !question.trim()}
                  className="mt-3 w-full rounded-xl bg-[#0b1426] py-3 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
                >
                  {loading ? "Thinking..." : "Ask Placement Coach"}
                </button>
              </form>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
              <h3 className="font-extrabold text-slate-900">
                Coach response
              </h3>

              {answer ? (
                <div className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {answer}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-blue-50 p-5 text-sm leading-6 text-slate-500">
                  Your explanation will appear here. Try asking:
                  "Teach me percentages with 3 easy questions."
                </div>
              )}

              <p className="mt-5 text-xs leading-5 text-slate-400">
                AI responses can make mistakes. Verify important technical
                details and practise the concepts yourself.
              </p>
            </div>

          </section>
        )}

        {/* FOOTER */}
        <footer className="py-8 text-center text-xs text-slate-400">
          PLACEMENT 180 · Progress is saved to your private account ·
          A plan, not a placement guarantee.
        </footer>

      </div>
    </main>
  );
}
