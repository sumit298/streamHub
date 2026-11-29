"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Film,
  PlayCircle,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { Navbar } from "@/components/ui/Navbar";
import { api } from "@/lib/AuthContext";
import { getAvatarUrl } from "@/lib/avatar";
import { getCategoryStyle } from "@/lib/categories";
import { cn } from "@/lib/utils";

const RECORDINGS_PER_PAGE = 8;

interface Vod {
  _id: string;
  title: string;
  thumbnail?: string;
  duration?: number; // seconds
  views?: number;
  createdAt: string;
  // null when the streamer's account was deleted
  userId: {
    _id: string;
    username: string;
    avatar?: string | null;
  } | null;
  category: string;
}

interface VodPage {
  vods: Vod[];
  total: number;
}

// "1:05:09", or "5:09" under an hour
function formatDuration(totalSeconds: number | undefined): string {
  const safeSeconds = totalSeconds || 0;
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const paddedSeconds = String(safeSeconds % 60).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
}

// "950", "1.2K", "3M"
function formatViewCount(viewCount: number): string {
  if (viewCount >= 1000000) return `${(viewCount / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  if (viewCount >= 1000) return `${(viewCount / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(viewCount);
}

// "Nov 28, 2025"
function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export default function VodsPage() {
  const [currentPage, setCurrentPage] = useState(1);
  const mainRef = useRef<HTMLElement | null>(null);

  const vodsQuery = useQuery<VodPage>({
    queryKey: ["vods", currentPage],
    queryFn: () =>
      api
        .get("/api/vods", {
          params: {
            limit: RECORDINGS_PER_PAGE,
            skip: (currentPage - 1) * RECORDINGS_PER_PAGE,
          },
        })
        .then((response) => ({
          vods: response.data.vods || [],
          total: response.data.total || 0,
        })),
  });

  const vods = vodsQuery.data?.vods || [];
  const totalRecordings = vodsQuery.data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(totalRecordings / RECORDINGS_PER_PAGE));

  const changePage = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <div className="hidden lg:block">
          <Sidebar />
        </div>
        <main ref={mainRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div className="mb-6">
              <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-text-primary sm:text-3xl">
                Recorded streams
                {totalRecordings > 0 && (
                  <span className="rounded-full bg-elevated px-2.5 py-0.5 text-sm font-medium text-text-muted">
                    {totalRecordings}
                  </span>
                )}
              </h1>
              <p className="mt-1 text-sm text-text-tertiary sm:text-base">
                Watch past streams whenever you like
              </p>
            </div>

            {vodsQuery.isError ? (
              <div className="py-12 text-center">
                <p className="text-lg text-accent-red">Failed to load recordings</p>
                <button
                  type="button"
                  onClick={() => vodsQuery.refetch()}
                  className="btn-primary mt-4 rounded-lg px-4 py-2"
                >
                  Retry
                </button>
              </div>
            ) : vodsQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: RECORDINGS_PER_PAGE }).map((_, skeletonIndex) => (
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
            ) : vods.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center">
                <Film className="mb-3 h-10 w-10 text-text-muted" />
                <p className="text-lg text-text-tertiary">No recorded streams yet</p>
                <p className="mt-1 text-sm text-text-muted">
                  Streams show up here after they end and finish processing
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {vods.map((vod) => (
                  <VodCard key={vod._id} vod={vod} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {!vodsQuery.isLoading && totalPages > 1 && (
              <nav
                className="mt-8 flex items-center justify-center gap-3"
                aria-label="Pagination"
              >
                <button
                  type="button"
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="flex h-9 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary transition hover:border-border-hover hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="text-sm text-text-tertiary">
                  Page <span className="font-semibold text-text-primary">{currentPage}</span> of{" "}
                  {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => changePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="flex h-9 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary transition hover:border-border-hover hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function VodCard({ vod }: { vod: Vod }) {
  const streamerName = vod.userId?.username || "Deleted user";

  return (
    <Link
      href={`/vods/${vod._id}`}
      className="group card-hover block overflow-hidden rounded-xl border border-border bg-surface"
    >
      <div className="relative aspect-video overflow-hidden bg-elevated">
        {vod.thumbnail ? (
          <img
            src={vod.thumbnail}
            alt={vod.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-text-muted">
            <Film className="h-10 w-10" />
          </div>
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-transparent" />

        {/* Play icon on hover */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          <PlayCircle className="h-12 w-12 text-white drop-shadow-lg" />
        </div>

        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs text-white backdrop-blur-md">
          <Eye className="h-3.5 w-3.5" />
          {formatViewCount(vod.views || 0)} views
        </span>
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-medium text-white backdrop-blur-md">
          <Clock className="h-3.5 w-3.5" />
          {formatDuration(vod.duration)}
        </span>
      </div>

      <div className="flex gap-3 p-4">
        <img
          src={getAvatarUrl(vod.userId?.avatar, streamerName)}
          alt=""
          className="h-9 w-9 flex-shrink-0 rounded-full border border-border bg-elevated object-cover"
        />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-text-primary">
            {vod.title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-text-tertiary">
            {streamerName} · {formatDate(vod.createdAt)}
          </p>
          {vod.category && (
            <span
              className={cn(
                "mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium capitalize",
                getCategoryStyle(vod.category),
              )}
            >
              {vod.category}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
