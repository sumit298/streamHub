"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  CircleAlert,
  Clock,
  Columns2,
  Eye,
  Maximize,
  Minimize,
  Pause,
  Play,
  RectangleHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Navbar } from "@/components/ui/Navbar";
import { api } from "@/lib/AuthContext";
import { getAvatarUrl } from "@/lib/avatar";
import { getCategoryStyle } from "@/lib/categories";
import { cn } from "@/lib/utils";

const KEYBOARD_SEEK_SECONDS = 5;

interface Vod {
  _id: string;
  title: string;
  playbackUrl: string;
  thumbnail?: string;
  duration?: number;
  views?: number;
  createdAt: string;
  recordedAt?: string;
  userId?: { _id: string; username: string; avatar?: string } | null;
  description?: string;
  category?: string;
}

// "1:05:09", or "5:09" under an hour
function formatTime(totalSeconds: number): string {
  const safeSeconds = Math.floor(totalSeconds || 0);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const paddedSeconds = String(safeSeconds % 60).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
}

// "November 28, 2025"
function formatLongDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// The blue-filled part of a range slider, e.g. how much of the video has played
function getSliderBackground(filledPercent: number): string {
  return `linear-gradient(to right, #0284C7 0%, #0284C7 ${filledPercent}%, #4b5563 ${filledPercent}%, #4b5563 100%)`;
}

export default function VodPlayerPage() {
  const params = useParams();
  const vodId = String(params.id);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const isViewCounted = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);

  const vodQuery = useQuery<Vod>({
    queryKey: ["vod", vodId],
    queryFn: () =>
      api.get(`/api/vods/${vodId}`).then((response) => response.data.vod),
  });
  const vod = vodQuery.data;

  // Count one view per page visit
  useEffect(() => {
    if (!vod || isViewCounted.current) return;
    isViewCounted.current = true;
    api.post(`/api/vods/${vodId}/view`).catch(() => undefined);
  }, [vod, vodId]);

  // Keep the icon right when fullscreen is left with Esc, not only with our button
  useEffect(() => {
    const handleFullscreenChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    // Unmuting at volume 0 would still be silent, so bring the volume back up
    if (!video.muted && video.volume === 0) video.volume = 1;
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      playerContainerRef.current?.requestFullscreen();
    }
  };

  const seekBy = (seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(
      Math.max(0, video.currentTime + seconds),
      video.duration || 0,
    );
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (videoRef.current) {
      videoRef.current.currentTime = parseFloat(event.target.value);
    }
  };

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const newVolume = parseFloat(event.target.value);
    video.volume = newVolume;
    video.muted = newVolume === 0;
  };

  // The video tells us its volume and mute state; we just copy them
  const handleVideoVolumeChange = () => {
    const video = videoRef.current;
    if (!video) return;
    setVolume(video.volume);
    setIsMuted(video.muted || video.volume === 0);
  };

  // Keyboard: space / k play, arrows seek, m mute, f fullscreen
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      // Sliders and text fields handle their own keys
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;

      if (event.key === " " || event.key === "k") {
        // Space on a focused button already clicks that button
        if (event.key === " " && target.tagName === "BUTTON") return;
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowRight") {
        seekBy(KEYBOARD_SEEK_SECONDS);
      } else if (event.key === "ArrowLeft") {
        seekBy(-KEYBOARD_SEEK_SECONDS);
      } else if (event.key === "m") {
        toggleMute();
      } else if (event.key === "f") {
        toggleFullscreen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const progressPercent = videoDuration > 0 ? (currentTime / videoDuration) * 100 : 0;
  const volumePercent = isMuted ? 0 : volume * 100;

  return (
    <div className="flex h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 sm:py-6">
          <Link
            href="/vods"
            className="group mb-4 inline-flex items-center gap-2 text-sm text-text-tertiary transition-colors hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Back to recordings
          </Link>

          {vodQuery.isLoading ? (
            <div className="flex flex-col gap-4 lg:grid lg:grid-cols-3 lg:gap-6">
              <div className="shimmer aspect-video rounded-2xl lg:col-span-2" />
              <div className="space-y-3">
                <div className="shimmer h-6 w-3/4 rounded" />
                <div className="shimmer h-4 w-1/2 rounded" />
                <div className="shimmer h-24 rounded-xl" />
              </div>
            </div>
          ) : !vod ? (
            <div className="flex flex-col items-center py-20 text-center">
              <CircleAlert className="mb-3 h-12 w-12 text-accent-red" />
              <p className="text-xl font-semibold text-text-primary">
                Recording not found
              </p>
              <p className="mt-1 text-sm text-text-tertiary">
                It may have been deleted, or the link is wrong.
              </p>
              <Link
                href="/vods"
                className="btn-primary mt-5 rounded-lg px-4 py-2 text-sm font-semibold"
              >
                Browse recordings
              </Link>
            </div>
          ) : (
            <div
              className={cn(
                "flex flex-col gap-4 sm:gap-6",
                !isTheaterMode && "lg:grid lg:grid-cols-3",
              )}
            >
              {/* Player */}
              <div className={cn(!isTheaterMode && "lg:col-span-2")}>
                <div
                  ref={playerContainerRef}
                  className="group relative overflow-hidden rounded-xl bg-black shadow-card sm:rounded-2xl"
                >
                  <video
                    ref={videoRef}
                    src={vod.playbackUrl}
                    poster={vod.thumbnail}
                    className={cn(
                      "w-full object-contain",
                      isFullscreen
                        ? "h-screen"
                        : isTheaterMode
                          ? "max-h-[75vh]"
                          : "aspect-video",
                    )}
                    playsInline
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
                    onLoadedMetadata={() => setVideoDuration(videoRef.current?.duration ?? 0)}
                    onVolumeChange={handleVideoVolumeChange}
                    onClick={togglePlay}
                  />

                  {/* Big play button while paused */}
                  {!isPlaying && (
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label="Play"
                      className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/90 text-white shadow-glow-blue transition hover:scale-105 sm:h-20 sm:w-20"
                    >
                      <Play className="ml-1 h-8 w-8 fill-current sm:h-9 sm:w-9" />
                    </button>
                  )}

                  {/* Controls: always shown on touch screens and while paused; on hover otherwise */}
                  <div
                    className={cn(
                      "absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-3 pb-3 pt-8 transition-opacity sm:px-4",
                      isPlaying &&
                        "lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100",
                    )}
                  >
                    <input
                      type="range"
                      min={0}
                      max={videoDuration || 0}
                      step="any"
                      value={currentTime}
                      onChange={handleSeek}
                      aria-label="Seek"
                      className="mb-2 h-1 w-full cursor-pointer appearance-none rounded-lg"
                      style={{ background: getSliderBackground(progressPercent) }}
                    />

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={togglePlay}
                          aria-label={isPlaying ? "Pause" : "Play"}
                          className="text-white transition-colors hover:text-accent-blue"
                        >
                          {isPlaying ? (
                            <Pause className="h-6 w-6 fill-current" />
                          ) : (
                            <Play className="h-6 w-6 fill-current" />
                          )}
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={toggleMute}
                            aria-label={isMuted ? "Unmute" : "Mute"}
                            className="text-white transition-colors hover:text-accent-blue"
                          >
                            {isMuted ? (
                              <VolumeX className="h-5 w-5" />
                            ) : (
                              <Volume2 className="h-5 w-5" />
                            )}
                          </button>
                          {/* Phones use their hardware volume buttons */}
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={isMuted ? 0 : volume}
                            onChange={handleVolumeChange}
                            aria-label="Volume"
                            className="hidden h-1 w-20 cursor-pointer appearance-none rounded-lg sm:block"
                            style={{ background: getSliderBackground(volumePercent) }}
                          />
                        </div>

                        <span className="text-xs tabular-nums text-white sm:text-sm">
                          {formatTime(currentTime)} / {formatTime(videoDuration)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setIsTheaterMode(!isTheaterMode)}
                          aria-label={isTheaterMode ? "Default view" : "Theater mode"}
                          title={isTheaterMode ? "Default view" : "Theater mode"}
                          className="hidden text-white transition-colors hover:text-accent-blue lg:block"
                        >
                          {isTheaterMode ? (
                            <Columns2 className="h-5 w-5" />
                          ) : (
                            <RectangleHorizontal className="h-5 w-5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                          title={isFullscreen ? "Exit fullscreen (f)" : "Fullscreen (f)"}
                          className="text-white transition-colors hover:text-accent-blue"
                        >
                          {isFullscreen ? (
                            <Minimize className="h-5 w-5" />
                          ) : (
                            <Maximize className="h-5 w-5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-2 hidden text-xs text-text-muted lg:block">
                  Shortcuts: Space play/pause · ← → seek 5s · M mute · F fullscreen
                </p>
              </div>

              {/* Details */}
              <div className={cn("space-y-4", isTheaterMode && "lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0")}>
                <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
                  <h1 className="text-lg font-bold leading-tight text-text-primary sm:text-xl">
                    {vod.title}
                  </h1>

                  {vod.userId && (
                    <Link
                      href={`/profile/${vod.userId._id}`}
                      className="group mt-4 flex items-center gap-3"
                    >
                      <img
                        src={getAvatarUrl(vod.userId.avatar, vod.userId.username)}
                        alt=""
                        className="h-10 w-10 rounded-full border border-border bg-elevated object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-primary transition-colors group-hover:text-accent-blue">
                          {vod.userId.username}
                        </p>
                        <p className="text-xs text-text-muted">Streamer</p>
                      </div>
                    </Link>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-text-secondary">
                      <Eye className="h-3.5 w-3.5" />
                      {(vod.views || 0).toLocaleString()} views
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-text-secondary">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatLongDate(vod.recordedAt || vod.createdAt)}
                    </span>
                    {!!vod.duration && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-text-secondary">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTime(vod.duration)}
                      </span>
                    )}
                    {vod.category && (
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 font-medium capitalize",
                          getCategoryStyle(vod.category),
                        )}
                      >
                        {vod.category}
                      </span>
                    )}
                  </div>
                </section>

                {vod.description && (
                  <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
                    <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-tertiary">
                      Description
                    </h2>
                    <p className="whitespace-pre-line break-words text-sm leading-relaxed text-text-secondary">
                      {vod.description}
                    </p>
                  </section>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
