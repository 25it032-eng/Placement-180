
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { curriculum } from "@/lib/curriculum";

type Profile = {
  full_name: string;
  college: string;
  department: string;
  study_year: string;
  career_goal: string;
  target_package: string;
  bio: string;
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
};

type Checkin = {
  checkin_date: string;
};

const emptyProfile: Profile = {
  full_name: "",
  college: "",
  department: "IT",
  study_year: "2nd Year",
  career_goal: "",
  target_package: "",
  bio: "",
  linkedin_url: "",
  github_url: "",
  portfolio_url: "",
};

const milestones = [
  { days: 1, title: "First Step", icon: "🌱" },
  { days: 7, title: "7-Day Warrior", icon: "⚡" },
  { days: 15, title: "Consistency Builder", icon: "🔥" },
  { days: 30, title: "30-Day Certificate", icon: "🏅" },
  { days: 60, title: "Dedicated Learner", icon: "💎" },
  { days: 90, title: "Placement Champion", icon: "🏆" },
];

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getStreakStats(dates: string[]) {
  const sorted = [...new Set(dates)].sort();

  if (sorted.length === 0) {
    return { current: 0, best: 0 };
  }

  let run = 1;
  let best = 1;

  for (let i = 1; i < sorted.length; i++) {
    const previous = new Date(`${sorted[i - 1]}T00:00:00Z`).getTime();
    const current = new Date(`${sorted[i]}T00:00:00Z`).getTime();

    if (current - previous === 86400000) {
      run++;
    } else {
      run = 1;
    }

    best = Math.max(best, run);
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  const todayString = localDateString(new Date());
  const yesterdayString = localDateString(yesterday);
  const latest = sorted[sorted.length - 1];

  return {
    current:
      latest === todayString || latest === yesterdayString ? run : 0,
    best,
  };
}

export default function ProfilePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);

  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const [checkins, setCheckins] = useState<string[]>([]);

  useEffect(() => {
    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setEmail(user.email || "");

      const [profileResult, progressResult, checkinResult] =
        await Promise.all([
          supabase
            .from("user_profiles")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle(),

          supabase
            .from("daily_progress")
            .select("day")
            .eq("user_id", user.id)
            .eq("done", true),

          supabase
            .from("daily_checkins")
            .select("checkin_date")
            .eq("user_id", user.id)
            .order("checkin_date", { ascending: true }),
        ]);

      if (profileResult.error) {
        alert("Unable to load profile: " + profileResult.error.message);
      } else if (profileResult.data) {
        const data = profileResult.data;

        setHasProfile(true);
        setProfile({
          full_name: data.full_name || "",
          college: data.college || "",
          department: data.department || "IT",
          study_year: data.study_year || "2nd Year",
          career_goal: data.career_goal || "",
          target_package: data.target_package || "",
          bio: data.bio || "",
          linkedin_url: data.linkedin_url || "",
          github_url: data.github_url || "",
          portfolio_url: data.portfolio_url || "",
        });
      } else {
        setEditing(true);
      }

      if (progressResult.error) {
        console.error("Progress loading error:", progressResult.error);
      } else {
        setCompletedDays((progressResult.data || []).map((item) => item.day));
      }

      if (checkinResult.error) {
        console.error("Check-in loading error:", checkinResult.error);
      } else {
        setCheckins(
          (checkinResult.data || []).map(
            (item: Checkin) => item.checkin_date
          )
        );
      }

      setLoading(false);
    }

    loadProfile();
  }, [supabase, router]);

  function updateField(field: keyof Profile, value: string) {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      alert("Please sign in again.");
      setSaving(false);
      return;
    }

    const { error } = await supabase
      .from("user_profiles")
      .upsert(
        {
          user_id: user.id,
          ...profile,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (error) {
      alert("Unable to save profile: " + error.message);
    } else {
      setHasProfile(true);
      setEditing(false);
    }

    setSaving(false);
  }

  const stats = useMemo(
    () => getStreakStats(checkins),
    [checkins]
  );

  const percent = Math.round((completedDays.length / 180) * 100);

  const activityDates = useMemo(() => {
    const dates: string[] = [];
    const today = new Date();

    for (let i = 181; i >= 0; i--) {
      const date = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - i
      );

      dates.push(localDateString(date));
    }

    return dates;
  }, []);

  const earnedBadges = milestones.filter(
    (item) => stats.best >= item.days
  );

  const recentTasks = [...completedDays]
    .sort((a, b) => b - a)
    .slice(0, 6);

  const initials = profile.full_name
    ? profile.full_name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("")
    : "U";

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 p-10 text-center text-white">
        Loading your profile...
      </main>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition focus:border-blue-400";

  const fields: {
    label: string;
    key: keyof Profile;
    placeholder: string;
  }[] = [
    { label: "Full Name", key: "full_name", placeholder: "Enter your full name" },
    { label: "College", key: "college", placeholder: "Enter your college name" },
    { label: "Department", key: "department", placeholder: "Enter your department" },
    { label: "Study Year", key: "study_year", placeholder: "Enter your current year" },
    { label: "Career Goal", key: "career_goal", placeholder: "Enter your career goal" },
    { label: "Target Package", key: "target_package", placeholder: "Enter your target package" },
    { label: "LinkedIn URL", key: "linkedin_url", placeholder: "Paste your LinkedIn profile URL" },
    { label: "GitHub URL", key: "github_url", placeholder: "Paste your GitHub profile URL" },
    { label: "Portfolio URL", key: "portfolio_url", placeholder: "Paste your portfolio URL" },
  ];

  return (
    <main className="min-h-screen bg-[#080f20] text-slate-100">
      {/* TOP BAR */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-[#080f20]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-lg font-black tracking-[.2em] text-white">
              PLACEMENT <span className="text-teal-400">180</span>
            </p>
            <p className="text-xs text-slate-400">
              Your learning identity
            </p>
          </div>

          <button
            onClick={() => router.push("/")}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            ← Dashboard
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8">
        {editing ? (
          /* EDIT PROFILE */
          <section className="mx-auto max-w-3xl">
            <div className="mb-6">
              <p className="text-xs font-bold tracking-[.2em] text-teal-400">
                PLACEMENT 180
              </p>
              <h1 className="mt-2 text-3xl font-black">
                {hasProfile ? "Edit your profile" : "Create your profile"}
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Add your details to build your learner identity.
              </p>
            </div>

            <form
              onSubmit={saveProfile}
              className="space-y-6 rounded-3xl border border-slate-800 bg-[#101a30] p-6 md:p-8"
            >
              <div className="grid gap-5 md:grid-cols-2">
                {fields.map((field) => (
                  <div key={field.key}>
                    <label className="mb-2 block text-sm font-semibold text-slate-300">
                      {field.label}
                    </label>
                    <input
                      className={inputClass}
                      value={profile[field.key]}
                      onChange={(e) =>
                        updateField(field.key, e.target.value)
                      }
                      placeholder={field.placeholder}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  About Me
                </label>
                <textarea
                  rows={5}
                  className={inputClass}
                  value={profile.bio}
                  onChange={(e) => updateField("bio", e.target.value)}
                  placeholder="Introduce yourself, your interests and what you are learning..."
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Profile"}
                </button>

                {hasProfile && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl border border-slate-700 px-6 py-3 text-sm font-bold text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>
        ) : (
          /* PROFILE DASHBOARD */
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-[.2em] text-teal-400">
                  LEARNER PROFILE
                </p>
                <h1 className="mt-2 text-3xl font-black">
                  My Profile
                </h1>
              </div>

              <button
                onClick={() => setEditing(true)}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-500"
              >
                ✎ Edit Profile
              </button>
            </div>

            <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
              {/* LEFT PROFILE PANEL */}
              <aside className="space-y-5">
                <section className="rounded-3xl border border-slate-800 bg-[#101a30] p-6">
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-teal-500 text-3xl font-black text-white">
                    {initials}
                  </div>

                  <h2 className="mt-5 text-2xl font-extrabold">
                    {profile.full_name || "Your Name"}
                  </h2>

                  <p className="mt-1 break-all text-sm text-slate-400">
                    {email}
                  </p>

                  <div className="mt-5 space-y-3 border-t border-slate-800 pt-5 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">College</p>
                      <p className="mt-1 font-semibold">
                        {profile.college || "Add your college"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Department</p>
                      <p className="mt-1 font-semibold">
                        {profile.department} · {profile.study_year}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Career Goal</p>
                      <p className="mt-1 font-semibold">
                        {profile.career_goal || "Add your career goal"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Target Package</p>
                      <p className="mt-1 font-semibold text-teal-400">
                        {profile.target_package || "Not set"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {profile.linkedin_url && (
                      <a
                        href={profile.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-blue-300 hover:bg-slate-800"
                      >
                        LinkedIn ↗
                      </a>
                    )}

                    {profile.github_url && (
                      <a
                        href={profile.github_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        GitHub ↗
                      </a>
                    )}

                    {profile.portfolio_url && (
                      <a
                        href={profile.portfolio_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-teal-300 hover:bg-slate-800"
                      >
                        Portfolio ↗
                      </a>
                    )}
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-800 bg-[#101a30] p-6">
                  <h3 className="font-bold">About Me</h3>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                    {profile.bio || "Add a short introduction about yourself using Edit Profile."}
                  </p>
                </section>

                <section className="rounded-3xl border border-slate-800 bg-[#101a30] p-6">
                  <h3 className="font-bold">Achievements</h3>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {milestones.map((item) => {
                      const earned = stats.best >= item.days;

                      return (
                        <div
                          key={item.days}
                          className={`rounded-xl border p-3 ${
                            earned
                              ? "border-teal-800 bg-teal-950/40"
                              : "border-slate-800 bg-slate-900/60 opacity-50"
                          }`}
                        >
                          <p className="text-2xl">{earned ? item.icon : "🔒"}</p>
                          <p className="mt-2 text-xs font-bold">
                            {item.title}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {item.days} days
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </aside>

              {/* RIGHT PROFILE CONTENT */}
              <div className="space-y-5">
                {/* STATS */}
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: "Days Completed",
                      value: `${completedDays.length}/180`,
                      icon: "📚",
                    },
                    {
                      label: "Plan Progress",
                      value: `${percent}%`,
                      icon: "📈",
                    },
                    {
                      label: "Current Streak",
                      value: `${stats.current} days`,
                      icon: "🔥",
                    },
                    {
                      label: "Best Streak",
                      value: `${stats.best} days`,
                      icon: "🏆",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-slate-800 bg-[#101a30] p-5"
                    >
                      <p className="text-2xl">{item.icon}</p>
                      <p className="mt-4 text-2xl font-black text-white">
                        {item.value}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </section>

                {/* PROGRESS */}
                <section className="rounded-3xl border border-slate-800 bg-[#101a30] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">
                        Placement 180 Progress
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Your completed learning roadmap
                      </p>
                    </div>
                    <p className="text-xl font-black text-teal-400">
                      {percent}%
                    </p>
                  </div>

                  <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-teal-400 transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <p className="mt-3 text-xs text-slate-400">
                    {completedDays.length} out of 180 learning days completed
                  </p>
                </section>

                {/* ACTIVITY CALENDAR */}
                <section className="rounded-3xl border border-slate-800 bg-[#101a30] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">
                        Learning Activity
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Your daily check-in history · Last 182 days
                      </p>
                    </div>

                    <p className="text-sm font-bold text-teal-400">
                      {checkins.length} active days
                    </p>
                  </div>

                  <div className="mt-6 overflow-x-auto pb-2">
                    <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
                      {activityDates.map((date) => {
                        const active = checkins.includes(date);

                        return (
                          <div
                            key={date}
                            title={`${date}: ${active ? "Learning activity recorded" : "No check-in"}`}
                            className={`h-3 w-3 rounded-[3px] ${
                              active
                                ? "bg-teal-400"
                                : "bg-slate-800"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 text-[10px] text-slate-500">
                    Less
                    <span className="h-3 w-3 rounded-sm bg-slate-800" />
                    <span className="h-3 w-3 rounded-sm bg-teal-400" />
                    More
                  </div>
                </section>

                {/* RECENT TASKS */}
                <section className="rounded-3xl border border-slate-800 bg-[#101a30] p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">
                        Recently Completed
                      </h2>
                      <p className="mt-1 text-xs text-slate-400">
                        Your latest completed roadmap tasks
                      </p>
                    </div>

                    <button
                      onClick={() => router.push("/")}
                      className="text-xs font-bold text-teal-400 hover:text-teal-300"
                    >
                      View roadmap →
                    </button>
                  </div>

                  {recentTasks.length > 0 ? (
                    <div className="mt-5 space-y-3">
                      {recentTasks.map((completedDay) => {
                        const task = curriculum[completedDay - 1];

                        return (
                          <div
                            key={completedDay}
                            className="flex items-center gap-3 rounded-xl bg-slate-900/70 p-4"
                          >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-950 text-teal-400">
                              ✓
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold">
                                Day {completedDay}
                              </p>
                              <p className="truncate text-xs text-slate-400">
                                {task?.title || "Completed learning task"}
                              </p>
                            </div>

                            <span className="text-xs font-bold text-teal-400">
                              Done
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl bg-slate-900/70 p-6 text-center">
                      <p className="text-2xl">📖</p>
                      <p className="mt-3 text-sm font-bold">
                        Your journey starts here
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Complete your first task to see it here.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            </div>

            <p className="py-8 text-center text-xs text-slate-600">
              PLACEMENT 180 · Your effort. Your progress. Your journey.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
