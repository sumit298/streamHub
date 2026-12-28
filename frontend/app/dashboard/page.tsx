"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AxiosError } from "axios";
import { io, Socket } from "socket.io-client";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Bot,
  ChevronRight,
  Clock,
  Eye,
  MessageSquare,
  Square,
  Tv,
  Video,
  VideoOff,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { StatTile, type StatTileProps } from "@/components/StatTile";
import { Navbar } from "@/components/ui/Navbar";
import { useAuth, api } from "@/lib/AuthContext";
import { getAvatarUrl } from "@/lib/avatar";
import { getCategoryStyle } from "@/lib/categories";
import { getUserId } from "@/lib/notifications/hooks";
import { cn } from "@/lib/utils";

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const ACTIVE_AI_STREAMER_STORAGE_KEY = "activeAIStreamer";

interface Stream {
  id: string;
  _id: string;
  title: string;
  category?: string;
  isLive: boolean;
  status: string;
  createdAt: string;
  thumbnail?: string;
  // Either the owner's id, or the owner populated as an object
  userId?: string | { _id: string; username: string; avatar?: string };
  stats?: {
    viewers: number;
    peakViewers: number;
    duration: number;
    chatMessages: number;
  };
  streamer?: { username: string };
}

interface ActiveAIStreamer {
  streamerId: string;
  streamId: string;
}

// "3h 25m", "25m", or "0m"
function formatDuration(milliseconds: number | undefined): string {
  const safeMilliseconds = milliseconds || 0;
  const hours = Math.floor(safeMilliseconds / 3600000);
  const minutes = Math.floor((safeMilliseconds % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getStreamOwnerId(stream: Stream): string | undefined {
  return typeof stream.userId === "string" ? stream.userId : stream.userId?._id;
}

const Dashboard = () => {
  const { user } = useAuth();
  const userId = getUserId(user);
  const [viewerCounts, setViewerCounts] = useState<Record<string, number>>({});
  const [socket, setSocket] = useState<Socket | null>(null);
  const [activeAIStreamer, setActiveAIStreamer] = useState<ActiveAIStreamer | null>(null);
  const [isStoppingAIStreamer, setIsStoppingAIStreamer] = useState(false);

  const streamsQuery = useQuery<Stream[]>({
    queryKey: ["dashboard-streams"],
    queryFn: () =>
      api
        .get("/api/streams?status=pending")
        .then((response) => response.data.streams || []),
    // Don't retry when the server says "too many requests"
    retry: (failureCount, error) =>
      (error as AxiosError)?.response?.status === 429 ? false : failureCount < 1,
  });

  const statsQuery = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () =>
      api.get("/api/auth/me/stats").then((response) => response.data.stats || {}),
  });

  const streams = streamsQuery.data || [];
  const stats = statsQuery.data;
  const isRateLimited =
    (streamsQuery.error as AxiosError | null)?.response?.status === 429;

  // An AI streamer started from this browser is remembered in localStorage
  useEffect(() => {
    const storedAIStreamer = localStorage.getItem(ACTIVE_AI_STREAMER_STORAGE_KEY);
    if (!storedAIStreamer) return;
    try {
      setActiveAIStreamer(JSON.parse(storedAIStreamer));
    } catch {
      localStorage.removeItem(ACTIVE_AI_STREAMER_STORAGE_KEY);
    }
  }, []);

  const stopAIStreamer = async () => {
    if (!activeAIStreamer) return;
    setIsStoppingAIStreamer(true);
    try {
      await api.post(`/api/ai-streamer/${activeAIStreamer.streamerId}/stop`);
      localStorage.removeItem(ACTIVE_AI_STREAMER_STORAGE_KEY);
      setActiveAIStreamer(null);
      toast.success("AI Streamer stopped");
    } catch (error: any) {
      // 404 / 403: it is already gone or not ours, so just forget it
      if (error.response?.status === 404 || error.response?.status === 403) {
        localStorage.removeItem(ACTIVE_AI_STREAMER_STORAGE_KEY);
        setActiveAIStreamer(null);
      } else {
        toast.error("Failed to stop AI streamer");
      }
    } finally {
      setIsStoppingAIStreamer(false);
    }
  };

  // One socket for live viewer counts, while the user is logged in
  useEffect(() => {
    if (!userId) return;

    const dashboardSocket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      // A function runs on every (re)connect, so it always sends the current token
      auth: (sendAuth) =>
        sendAuth({ token: sessionStorage.getItem("accessToken") }),
    });

    dashboardSocket.on(
      "viewer-count-update",
      ({ streamId, count }: { streamId: string; count: number }) => {
        setViewerCounts((previousCounts) => ({ ...previousCounts, [streamId]: count }));
      },
    );

    // Someone went live: reload the list so their stream shows up
    dashboardSocket.on("notification:new", (notification: { type: string }) => {
      if (notification.type === "stream-live") streamsQuery.refetch();
    });

    setSocket(dashboardSocket);
    return () => {
      dashboardSocket.close();
      setSocket(null);
    };
    // streamsQuery.refetch is stable; only a new user needs a new socket
  }, [userId]);

  // Ask for viewer count updates of the live streams on this page
  useEffect(() => {
    if (!socket) return;
    for (const stream of streams) {
      if (stream.isLive) {
        socket.emit("subscribe-viewer-count", { streamId: stream.id });
      }
    }
  }, [socket, streams]);

  const statTiles: StatTileProps[] = [
    {
      label: "Streams",
      value: stats ? (stats.totalStreams ?? 0).toLocaleString() : "—",
      icon: Video,
      color: "red",
    },
    {
      label: "Total views",
      value: stats ? (stats.totalViews ?? 0).toLocaleString() : "—",
      icon: Eye,
      color: "blue",
    },
    {
      label: "Time streamed",
      value: stats ? formatDuration(stats.totalStreamTime) : "—",
      icon: Clock,
      color: "green",
    },
    {
      label: "Chat messages",
      value: stats ? (stats.totalChatMessages ?? 0).toLocaleString() : "—",
      icon: MessageSquare,
      color: "amber",
    },
  ];

  return (
    <div className="flex h-screen flex-col bg-background">
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <div className="hidden lg:block">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {/* Header */}
            <div className="flex items-center gap-4">
              <img
                src={getAvatarUrl(user?.avatar, user?.username)}
                alt=""
                className="h-12 w-12 flex-shrink-0 rounded-full border-2 border-border bg-elevated object-cover sm:h-14 sm:w-14"
              />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-extrabold text-text-primary sm:text-3xl">
                  Welcome back, {user?.username || "User"}!
                </h1>
                <p className="text-sm text-text-tertiary sm:text-base">
                  Here&apos;s how your channel is doing
                </p>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {statTiles.map((statTile) => (
                <StatTile key={statTile.label} {...statTile} />
              ))}
            </div>

            {/* Active AI streamer */}
            {activeAIStreamer && (
              <div className="flex flex-col gap-4 rounded-xl border border-primary/30 bg-linear-to-r from-primary/10 to-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-primary/20 text-accent-blue">
                    <Bot className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="flex items-center gap-2 font-semibold text-text-primary">
                      <span className="live-dot h-2 w-2 rounded-full bg-accent-red" />
                      AI Streamer is live
                    </p>
                    <Link
                      href={`/watch/${activeAIStreamer.streamId}`}
                      className="mt-0.5 inline-flex items-center gap-0.5 text-sm text-accent-blue transition-colors hover:text-accent-hover"
                    >
                      Watch stream
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={stopAIStreamer}
                  disabled={isStoppingAIStreamer}
                  className="flex items-center justify-center gap-2 rounded-lg border border-accent-red/30 px-4 py-2 text-sm font-semibold text-accent-red transition-colors hover:bg-accent-red/10 disabled:opacity-50"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  {isStoppingAIStreamer ? "Stopping..." : "Stop AI streamer"}
                </button>
              </div>
            )}

            {/* Live and pending streams */}
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-xl font-bold text-text-primary">
                  Streams
                  {streams.length > 0 && (
                    <span className="rounded-full bg-elevated px-2 py-0.5 text-xs font-medium text-text-muted">
                      {streams.length}
                    </span>
                  )}
                </h2>
                <Link
                  href="/browse"
                  className="inline-flex items-center gap-0.5 text-sm font-semibold text-accent-blue transition-colors hover:text-accent-hover"
                >
                  Browse all
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>

              {streamsQuery.isError ? (
                <div className="py-10 text-center">
                  <p className="text-accent-red">
                    {isRateLimited
                      ? "Too many requests. Please wait a moment and retry."
                      : "Failed to load streams"}
                  </p>
                  <button
                    type="button"
                    onClick={() => streamsQuery.refetch()}
                    className="btn-primary mt-3 rounded-lg px-4 py-2 text-sm"
                  >
                    Retry
                  </button>
                </div>
              ) : streamsQuery.isLoading ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, skeletonIndex) => (
                    <div
                      key={skeletonIndex}
                      className="overflow-hidden rounded-xl border border-border bg-surface"
                    >
                      <div className="shimmer aspect-video" />
                      <div className="flex gap-3 p-4">
                        <div className="shimmer h-9 w-9 flex-shrink-0 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <div className="shimmer h-4 w-3/4 rounded" />
                          <div className="shimmer h-3 w-1/2 rounded" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : streams.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface py-14 text-center">
                  <VideoOff className="mb-1 h-10 w-10 text-text-muted" />
                  <p className="font-medium text-text-secondary">No streams right now</p>
                  <p className="px-4 text-sm text-text-muted">
                    Click &quot;Go Live&quot; in the navbar to start your first stream
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {streams.map((stream) => (
                    <DashboardStreamCard
                      key={stream._id}
                      stream={stream}
                      isMyStream={getStreamOwnerId(stream) === userId}
                      liveViewerCount={viewerCounts[stream.id]}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
};

// One stream on the dashboard. Your own stream opens the studio; others open the watch page.
function DashboardStreamCard({
  stream,
  isMyStream,
  liveViewerCount,
}: {
  stream: Stream;
  isMyStream: boolean;
  liveViewerCount: number | undefined;
}) {
  const streamerName = stream.streamer?.username || "Unknown";
  const streamHref = isMyStream ? `/stream/${stream.id}` : `/watch/${stream.id}`;

  return (
    <Link
      href={streamHref}
      className={cn(
        "group card-hover block overflow-hidden rounded-xl border bg-surface",
        isMyStream ? "border-primary/40" : "border-border",
      )}
    >
      <div className="relative aspect-video overflow-hidden bg-elevated">
        {stream.thumbnail ? (
          <>
            <img
              src={stream.thumbnail}
              alt={stream.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent" />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center text-text-muted">
            <Tv className="h-8 w-8" />
          </div>
        )}

        {stream.isLive ? (
          <span className="live-glow absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-accent-red px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
            Live
          </span>
        ) : (
          <span className="absolute left-3 top-3 rounded-full bg-amber-500/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
            Pending
          </span>
        )}

        {isMyStream && (
          <span className="absolute right-3 top-3 rounded-full bg-primary/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
            Yours
          </span>
        )}

        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs text-white backdrop-blur-md">
          {stream.isLive ? (
            <>
              <Eye className="h-3.5 w-3.5" />
              {liveViewerCount ?? stream.stats?.viewers ?? 0} watching
            </>
          ) : isMyStream ? (
            "Ready to start"
          ) : (
            "Starting soon"
          )}
        </span>
      </div>

      <div className="flex gap-3 p-4">
        <img
          src={getAvatarUrl(undefined, streamerName)}
          alt=""
          className="h-9 w-9 flex-shrink-0 rounded-full border border-border bg-elevated"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-text-primary">
            {stream.title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-text-tertiary">{streamerName}</p>
          {stream.category && (
            <span
              className={cn(
                "mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium capitalize",
                getCategoryStyle(stream.category),
              )}
            >
              {stream.category}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default Dashboard;
