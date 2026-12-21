
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Video = {
  id: number;
  title: string;
  video_url: string;
  category: string;
  progress: number;
};

export default function LearningPage() {
  const supabase = createClient();
  const router = useRouter();

  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [category, setCategory] = useState("Java");

  useEffect(() => {
    loadVideos();
  }, []);

  async function loadVideos() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    const { data, error } = await supabase
      .from("youtube_resources")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      alert("Unable to load videos: " + error.message);
    } else {
      setVideos(data || []);
    }

    setLoading(false);
  }

  async function addVideo(e: React.FormEvent) {
    e.preventDefault();

    if (!title.trim() || !videoUrl.trim()) {
      alert("Enter video title and YouTube link.");
      return;
    }

    if (
      !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(videoUrl)
    ) {
      alert("Please enter a valid YouTube link.");
      return;
    }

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
      .from("youtube_resources")
      .insert({
        user_id: user.id,
        title: title.trim(),
        video_url: videoUrl.trim(),
        category,
        progress: 0,
      });

    if (error) {
      alert("Unable to add video: " + error.message);
    } else {
      setTitle("");
      setVideoUrl("");
      setCategory("Java");
      await loadVideos();
    }

    setSaving(false);
  }

  async function updateProgress(id: number, progress: number) {
    const { error } = await supabase
      .from("youtube_resources")
      .update({ progress })
      .eq("id", id);

    if (error) {
      alert("Unable to update progress: " + error.message);
      return;
    }

    setVideos((previous) =>
      previous.map((video) =>
        video.id === id ? { ...video, progress } : video
      )
    );
  }

  async function deleteVideo(id: number) {
    if (!confirm("Delete this video?")) return;

    const { error } = await supabase
      .from("youtube_resources")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Unable to delete video: " + error.message);
      return;
    }

    setVideos((previous) =>
      previous.filter((video) => video.id !== id)
    );
  }

  const overallProgress =
    videos.length > 0
      ? Math.round(
          videos.reduce((total, video) => total + video.progress, 0) /
            videos.length
        )
      : 0;

  const completedVideos = videos.filter(
    (video) => video.progress === 100
  ).length;

  if (loading) {
    return <main className="p-10 text-center">Loading library...</main>;
  }

  return (
    <main className="min-h-screen p-5 md:p-10">
      <div className="max-w-5xl mx-auto">
        <button
          onClick={() => router.push("/")}
          className="btn-secondary mb-6"
        >
          ← Dashboard
        </button>

        <section
          className="rounded-3xl p-8 text-white mb-7"
          style={{
            background:
              "linear-gradient(135deg, #172554, #1e3a8a, #0d9488)",
          }}
        >
          <p className="text-sm opacity-80">PLACEMENT 180</p>
          <h1 className="text-3xl font-bold mt-2">
            My YouTube Library
          </h1>
          <p className="mt-2 opacity-90">
            Save your learning videos and track your progress.
          </p>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
          <div className="card">
            <p className="text-sm text-slate-500">Videos Added</p>
            <h2 className="text-3xl font-bold">{videos.length}</h2>
          </div>

          <div className="card">
            <p className="text-sm text-slate-500">Completed Videos</p>
            <h2 className="text-3xl font-bold text-teal-700">
              {completedVideos}
            </h2>
          </div>

          <div className="card">
            <p className="text-sm text-slate-500">Overall Progress</p>
            <h2 className="text-3xl font-bold">{overallProgress}%</h2>
          </div>
        </div>

        <form onSubmit={addVideo} className="card space-y-4 mb-7">
          <h2 className="text-xl font-bold">Add a YouTube Video</h2>

          <div>
            <label className="block font-semibold mb-2">
              Video Title
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Example: Complete Java Course"
              required
            />
          </div>

          <div>
            <label className="block font-semibold mb-2">
              YouTube Link
            </label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              required
            />
          </div>

          <div>
            <label className="block font-semibold mb-2">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option>Java</option>
              <option>DSA</option>
              <option>Aptitude</option>
              <option>SQL</option>
              <option>DBMS</option>
              <option>Operating Systems</option>
              <option>Computer Networks</option>
              <option>Communication</option>
              <option>Interview Preparation</option>
              <option>Other</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary w-full"
          >
            {saving ? "Adding..." : "+ Add Video"}
          </button>
        </form>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">My Saved Videos</h2>

          {videos.length === 0 ? (
            <div className="card text-center text-slate-500">
              No videos added yet. Add your first learning video above!
            </div>
          ) : (
            videos.map((video) => (
              <div key={video.id} className="card space-y-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">
                      {video.title}
                    </h3>
                    <p className="text-sm text-slate-500">
                      {video.category}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteVideo(video.id)}
                    className="text-red-600 text-sm font-semibold"
                  >
                    Delete
                  </button>
                </div>

                <a
                  href={video.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 underline text-sm"
                >
                  Watch on YouTube ↗
                </a>

                <div>
                  <div className="flex justify-between mb-2">
                    <span className="font-semibold text-sm">
                      Learning Progress
                    </span>
                    <span className="font-bold text-teal-700">
                      {video.progress}%
                    </span>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${video.progress}%` }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">
                    Update Progress
                  </label>

                  <select
                    value={video.progress}
                    onChange={(e) =>
                      updateProgress(video.id, Number(e.target.value))
                    }
                  >
                    <option value={0}>0% - Not started</option>
                    <option value={25}>25% - Started</option>
                    <option value={50}>50% - Halfway</option>
                    <option value={75}>75% - Almost done</option>
                    <option value={100}>100% - Completed</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
