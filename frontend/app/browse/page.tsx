"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { io, Socket } from "socket.io-client";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Cpu,
  Eye,
  Gamepad2,
  GraduationCap,
  LayoutGrid,
  Music,
  Palette,
  Search,
  SearchX,
  Trophy,
  Tv,
  X,
  type LucideIcon,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { Navbar } from "@/components/ui/Navbar";
import { api, useAuth } from "@/lib/AuthContext";
import { getAvatarUrl } from "@/lib/avatar";
import { getCategoryStyle } from "@/lib/categories";
import { getUserId } from "@/lib/notifications/hooks";
import { cn } from "@/lib/utils";

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const STREAMS_PER_PAGE = 8;
const SEARCH_DEBOUNCE_IN_MILLISECONDS = 400;

type StreamFilter = "all" | "my" | "community";

interface CategoryOption {
  value: string;
  label: string;
  icon: LucideIcon;
}

const CATEGORY_OPTIONS: CategoryOption[] = [
  { value: "", label: "All", icon: LayoutGrid },
  { value: "gaming", label: "Gaming", icon: Gamepad2 },
  { value: "music", label: "Music", icon: Music },
  { value: "art", label: "Art", icon: Palette },
  { value: "technology", label: "Technology", icon: Cpu },
  { value: "education", label: "Education", icon: GraduationCap },
  { value: "entertainment", label: "Entertainment", icon: Clapperboard },
  { value: "sports", label: "Sports", icon: Trophy },
  { value: "general", label: "General", icon: Tv },
];

// "1:05:09", or "5:09" under an hour
function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const paddedSeconds = seconds.toString().padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
}

// The page buttons to show: first, last, and the ones next to the current page.
// "gap" marks skipped pages, e.g. [1, "gap", 4, 5, 6, "gap", 12]
function getPageButtons(currentPage: number, totalPages: number): (number | "gap")[] {
  const pageButtons: (number | "gap")[] = [];
  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
    const isEdgePage = pageNumber === 1 || pageNumber === totalPages;
    const isNearCurrentPage = Math.abs(pageNumber - currentPage) <= 1;
    if (!isEdgePage && !isNearCurrentPage) continue;

    const previousButton = pageButtons[pageButtons.length - 1];
    if (typeof previousButton === "number" && pageNumber - previousButton > 1) {
      pageButtons.push("gap");
    }
    pageButtons.push(pageNumber);
  }
  return pageButtons;
}

const BrowsePage = () => {
  const { user } = useAuth();
  const userId = getUserId(user);
  const mainRef = useRef<HTMLElement | null>(null);

  const [viewerCounts, setViewerCounts] = useState<Record<string, number>>({});
  const [socket, setSocket] = useState<Socket | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<StreamFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  // Search after the user stops typing
  useEffect(() => {
    const debounceTimeout = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, SEARCH_DEBOUNCE_IN_MILLISECONDS);
    return () => clearTimeout(debounceTimeout);
  }, [searchQuery]);

  const streamsQuery = useQuery({
    queryKey: ["streams", filter, currentPage, debouncedSearch, selectedCategory],
    queryFn: () =>
      api
        .get("/api/streams", {
          params: {
            limit: STREAMS_PER_PAGE,
            offset: (currentPage - 1) * STREAMS_PER_PAGE,
            filter: filter !== "all" ? filter : undefined,
            search: debouncedSearch || undefined,
            category: selectedCategory || undefined,
          },
        })
        .then((response) => response.data),
  });

  const streamCountsQuery = useQuery({
    queryKey: ["stream-counts"],
    queryFn: () =>
      Promise.all([
        api.get("/api/streams?limit=1"),
        api.get("/api/streams?limit=1&filter=my"),
        api.get("/api/streams?limit=1&filter=community"),
      ]).then(([allResponse, myResponse, communityResponse]) => ({
        all: allResponse.data.total || 0,
        my: myResponse.data.total || 0,
        community: communityResponse.data.total || 0,
      })),
  });

  const streams = streamsQuery.data?.streams || [];
  const totalPages = streamsQuery.data?.pagination?.totalPages || 1;
  const hasActiveSearchOrCategory = Boolean(debouncedSearch || selectedCategory);

  const filterTabs: { filter: StreamFilter; label: string; count: number }[] = [
    { filter: "all", label: "All streams", count: streamCountsQuery.data?.all ?? 0 },
    { filter: "my", label: "My streams", count: streamCountsQuery.data?.my ?? 0 },
    { filter: "community", label: "Community", count: streamCountsQuery.data?.community ?? 0 },
  ];

  const changeFilter = (newFilter: StreamFilter) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const changeCategory = (category: string) => {
    setSelectedCategory(category);
    setCurrentPage(1);
  };

  const changePage = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const clearSearchAndCategory = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setSelectedCategory("");
    setCurrentPage(1);
  };

  // One socket for live viewer counts, while the user is logged in
  useEffect(() => {
    if (!userId) return;

    const viewerCountSocket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      // A function runs on every (re)connect, so it always sends the current token
      auth: (sendAuth) =>
        sendAuth({ token: sessionStorage.getItem("accessToken") }),
    });

    viewerCountSocket.on(
      "viewer-count-update",
      ({ streamId, count }: { streamId: string; count: number }) => {
        setViewerCounts((previousCounts) => ({ ...previousCounts, [streamId]: count }));
      },
    );

    setSocket(viewerCountSocket);
    return () => {
      viewerCountSocket.close();
      setSocket(null);
    };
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
              <h1 className="text-2xl font-extrabold tracking-tight text-text-primary sm:text-3xl">
                Browse streams
              </h1>
              <p className="mt-1 text-sm text-text-tertiary sm:text-base">
                Discover live and past streams from the community
              </p>
            </div>

            {/* Search */}
            <form
              onSubmit={(event) => event.preventDefault()}
              className="relative mb-4 max-w-2xl"
              role="search"
            >
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by title, category or streamer"
                aria-label="Search streams"
                className="w-full rounded-xl border border-border bg-surface py-3 pl-12 pr-12 text-text-primary placeholder-text-muted transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-text-muted transition hover:bg-elevated hover:text-text-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </form>

            {/* Categories: one row that scrolls sideways on phones, wraps on wider screens */}
            <div className="scrollbar-hidden mb-6 flex gap-2 overflow-x-auto sm:flex-wrap">
              {CATEGORY_OPTIONS.map((categoryOption) => {
                const CategoryIcon = categoryOption.icon;
                const isSelected = selectedCategory === categoryOption.value;
                return (
                  <button
                    key={categoryOption.value || "all"}
                    type="button"
                    onClick={() => changeCategory(categoryOption.value)}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex items-center gap-2 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors",
                      isSelected
                        ? "border-accent-blue/50 bg-accent-blue/10 font-medium text-accent-blue"
                        : "border-border bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary",
                    )}
                  >
                    <CategoryIcon className="h-4 w-4" />
                    {categoryOption.label}
                  </button>
                );
              })}
            </div>

            {/* All / My / Community */}
            <div
              className="scrollbar-hidden mb-6 flex gap-1 overflow-x-auto border-b border-border"
              role="tablist"
            >
              {filterTabs.map((filterTab) => {
                const isActive = filter === filterTab.filter;
                return (
                  <button
                    key={filterTab.filter}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => changeFilter(filterTab.filter)}
                    className={cn(
                      "flex items-center gap-2 whitespace-nowrap border-b-2 px-4 pb-3 text-sm font-semibold transition-colors",
                      isActive
                        ? "border-primary text-text-primary"
                        : "border-transparent text-text-tertiary hover:text-text-primary",
                    )}
                  >
                    {filterTab.label}
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium",
                        isActive
                          ? "bg-primary/20 text-accent-blue"
                          : "bg-elevated text-text-muted",
                      )}
                    >
                      {filterTab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Streams */}
            {streamsQuery.isError ? (
              <div className="py-12 text-center">
                <p className="text-lg text-accent-red">
                  Failed to load streams. Please try again.
                </p>
                <button
                  type="button"
                  onClick={() => streamsQuery.refetch()}
                  className="btn-primary mt-4 rounded-lg px-4 py-2"
                >
                  Retry
                </button>
              </div>
            ) : streamsQuery.isLoading ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: STREAMS_PER_PAGE }).map((_, skeletonIndex) => (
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
              <div className="flex flex-col items-center py-16 text-center">
                <SearchX className="mb-3 h-10 w-10 text-text-muted" />
                <p className="text-lg text-text-tertiary">No streams found</p>
                {hasActiveSearchOrCategory && (
                  <button
                    type="button"
                    onClick={clearSearchAndCategory}
                    className="mt-3 text-sm text-accent-blue transition-colors hover:text-accent-hover"
                  >
                    Clear search and category
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {streams.map((stream: any) => (
                  <StreamCard
                    key={stream._id}
                    stream={stream}
                    liveViewerCount={viewerCounts[stream.id]}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {!streamsQuery.isLoading && totalPages > 1 && (
              <nav
                className="mt-8 flex items-center justify-center gap-2"
                aria-label="Pagination"
              >
                <button
                  type="button"
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  className="flex h-9 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary transition hover:border-border-hover hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Prev</span>
                </button>

                {getPageButtons(currentPage, totalPages).map((pageButton, buttonIndex) =>
                  pageButton === "gap" ? (
                    <span key={`gap-${buttonIndex}`} className="px-1 text-sm text-text-muted">
                      …
                    </span>
                  ) : (
                    <button
                      key={pageButton}
                      type="button"
                      onClick={() => changePage(pageButton)}
                      aria-current={currentPage === pageButton ? "page" : undefined}
                      className={cn(
                        "h-9 w-9 rounded-lg text-sm font-medium transition",
                        currentPage === pageButton
                          ? "bg-primary text-white"
                          : "border border-border bg-surface text-text-tertiary hover:border-border-hover hover:bg-elevated hover:text-text-primary",
                      )}
                    >
                      {pageButton}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  onClick={() => changePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="Next page"
                  className="flex h-9 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm text-text-primary transition hover:border-border-hover hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

// One stream in the grid. Live streams link to the watch page; ended ones are not clickable.
function StreamCard({
  stream,
  liveViewerCount,
}: {
  stream: any;
  liveViewerCount: number | undefined;
}) {
  const streamerName = stream.streamer?.username || "Unknown";
  const viewerLabel = stream.isLive
    ? `${liveViewerCount ?? stream.stats?.viewers ?? 0} watching`
    : `${stream.stats?.maxViewers ?? 0} views`;

  const cardContent = (
    <>
      <div className="relative aspect-video overflow-hidden bg-elevated">
        {stream.thumbnail ? (
          <>
            <img
              src={stream.thumbnail}
              alt={stream.title}
              className={cn(
                "h-full w-full object-cover transition-transform duration-300",
                stream.isLive && "group-hover:scale-105",
              )}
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
          <span className="absolute left-3 top-3 rounded-full border border-border bg-elevated/80 px-2.5 py-1 text-xs font-medium text-text-secondary backdrop-blur-md">
            Ended
          </span>
        )}

        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs text-white backdrop-blur-md">
          <Eye className="h-3.5 w-3.5" />
          {viewerLabel}
        </span>

        {!!stream.duration && !stream.isLive && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs text-white backdrop-blur-md">
            <Clock className="h-3.5 w-3.5" />
            {formatDuration(stream.duration)}
          </span>
        )}
      </div>

      <div className="flex gap-3 p-4">
        <img
          src={getAvatarUrl(undefined, streamerName)}
          alt=""
          className="h-9 w-9 flex-shrink-0 rounded-full border border-border bg-elevated"
        />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-text-primary">
            {stream.title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-text-tertiary">{streamerName}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {stream.category && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium capitalize",
                  getCategoryStyle(stream.category),
                )}
              >
                {stream.category}
              </span>
            )}
            {(stream.tags || []).slice(0, 2).map((tag: string) => (
              <span
                key={tag}
                className="rounded-full bg-elevated px-2 py-0.5 text-[11px] text-text-tertiary"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );

  const cardClassName =
    "group block overflow-hidden rounded-xl border border-border bg-surface";

  if (stream.isLive) {
    return (
      <Link href={`/watch/${stream.id}`} className={cn(cardClassName, "card-hover")}>
        {cardContent}
      </Link>
    );
  }

  return <div className={cn(cardClassName, "opacity-80")}>{cardContent}</div>;
}

export default BrowsePage;
