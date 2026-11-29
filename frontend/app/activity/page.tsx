"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Bell,
  BellOff,
  CircleDot,
  Radio,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Navbar } from "@/components/ui/Navbar";
import { Sidebar } from "@/components/Sidebar";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";
import { formatBadgeCount } from "@/lib/notifications/badge";
import {
  useMarkNotificationsRead,
  useNotificationList,
  useOpenNotification,
  useUnreadCount,
} from "@/lib/notifications/hooks";
import {
  groupNotificationsByPeriod,
  useCurrentTime,
} from "@/lib/notifications/time";
import type {
  AppNotification,
  NotificationFilter,
  UnreadCount,
} from "@/lib/notifications/types";

interface FilterTab {
  filter: NotificationFilter;
  label: string;
  icon: LucideIcon;
  emptyMessage: string;
}

const FILTER_TABS: FilterTab[] = [
  { filter: "all", label: "All", icon: Bell, emptyMessage: "No notifications yet" },
  { filter: "unread", label: "Unread", icon: CircleDot, emptyMessage: "You're all caught up" },
  { filter: "stream-live", label: "Live", icon: Radio, emptyMessage: "No live alerts yet" },
  { filter: "chat-mention", label: "Mentions", icon: AtSign, emptyMessage: "No mentions yet" },
  { filter: "new-follower", label: "Follows", icon: UserPlus, emptyMessage: "No new followers yet" },
];

// The unread number shown on a tab. The "All" tab shows none.
function getTabUnreadCount(
  filter: NotificationFilter,
  unreadCount: UnreadCount | undefined,
): number {
  if (!unreadCount || filter === "all") return 0;
  if (filter === "unread") return unreadCount.unread;
  return unreadCount.unreadByType[filter];
}

const ActivityPage = () => {
  const router = useRouter();
  const { user, loading: isAuthLoading } = useAuth();
  const [activeFilter, setActiveFilter] = useState<NotificationFilter>("all");
  const [desktopAlertPermission, setDesktopAlertPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");

  const notificationListQuery = useNotificationList(activeFilter);
  const unreadCountQuery = useUnreadCount();
  const markNotificationsReadMutation = useMarkNotificationsRead();
  const openNotification = useOpenNotification();
  const currentTime = useCurrentTime();

  useEffect(() => {
    if (!isAuthLoading && !user) router.replace("/login");
  }, [isAuthLoading, user, router]);

  // Read the browser's desktop-notification permission after the page loads
  useEffect(() => {
    if ("Notification" in window) {
      setDesktopAlertPermission(Notification.permission);
    }
  }, []);

  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = notificationListQuery;

  const loadNextPage = useCallback(() => {
    if (!isFetchingNextPage) fetchNextPage();
  }, [fetchNextPage, isFetchingNextPage]);

  const sentinelRef = useInfiniteScroll(
    loadNextPage,
    Boolean(hasNextPage) && !isFetchNextPageError,
  );

  const notifications =
    notificationListQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const notificationGroups = groupNotificationsByPeriod(
    notifications,
    currentTime,
  );
  const activeTab = FILTER_TABS.find((tab) => tab.filter === activeFilter);
  const totalUnreadCount = unreadCountQuery.data?.unread ?? 0;

  const enableDesktopAlerts = async () => {
    const permission = await Notification.requestPermission();
    setDesktopAlertPermission(permission);
  };

  const markOneRead = (notification: AppNotification) => {
    markNotificationsReadMutation.mutate([notification.id]);
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <div className="hidden lg:block">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-3xl font-extrabold text-text-primary">
                  Activity
                </h1>
                <p className="mt-1 text-sm text-text-tertiary">
                  {totalUnreadCount > 0
                    ? `${totalUnreadCount} unread · `
                    : "You're all caught up · "}
                  Live alerts, mentions and new followers
                </p>
              </div>
              <div className="flex items-center gap-3">
                {desktopAlertPermission === "default" && (
                  <button
                    type="button"
                    onClick={enableDesktopAlerts}
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm text-text-secondary transition-colors hover:bg-surface"
                  >
                    <Bell className="h-4 w-4" />
                    Enable desktop alerts
                  </button>
                )}
                {desktopAlertPermission === "denied" && (
                  <span className="flex items-center gap-2 text-xs text-text-muted">
                    <BellOff className="h-4 w-4 flex-shrink-0" />
                    <span className="sm:hidden">Desktop alerts blocked</span>
                    <span className="hidden sm:inline">
                      Desktop alerts are blocked in your browser settings
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => markNotificationsReadMutation.mutate("all")}
                  disabled={
                    totalUnreadCount === 0 ||
                    markNotificationsReadMutation.isPending
                  }
                  className="text-sm text-accent-blue transition-colors hover:text-accent-hover disabled:cursor-default disabled:text-text-muted"
                >
                  Mark all read
                </button>
              </div>
            </div>

            {/* One row that scrolls sideways on phones, wraps on wider screens */}
            <div
              className="scrollbar-hidden mb-6 flex gap-2 overflow-x-auto sm:flex-wrap"
              role="tablist"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = tab.filter === activeFilter;
                const TabIcon = tab.icon;
                const tabUnreadCount = getTabUnreadCount(
                  tab.filter,
                  unreadCountQuery.data,
                );
                return (
                  <button
                    key={tab.filter}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(tab.filter)}
                    className={cn(
                      "flex items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-sm transition-colors",
                      isActive
                        ? "border-accent-blue/40 bg-elevated font-semibold text-text-primary"
                        : "border-transparent text-text-secondary hover:bg-surface",
                    )}
                  >
                    <TabIcon
                      className={cn(
                        "h-4 w-4",
                        isActive ? "text-accent-blue" : "text-text-tertiary",
                      )}
                    />
                    {tab.label}
                    {tabUnreadCount > 0 && (
                      <span className="rounded-full bg-accent-red px-1.5 text-xs text-white">
                        {formatBadgeCount(tabUnreadCount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* isPending also covers the moment before the user is known, so the empty text never flashes */}
            {notificationListQuery.isPending ? (
              <div className="overflow-hidden rounded-xl border border-border bg-surface">
                {Array.from({ length: 6 }).map((_, skeletonIndex) => (
                  <div
                    key={skeletonIndex}
                    className="flex items-center gap-3 border-b border-border px-4 py-4 last:border-b-0"
                  >
                    <div className="shimmer h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <div className="shimmer h-3 w-1/3 rounded" />
                      <div className="shimmer h-3 w-3/4 rounded" />
                      <div className="shimmer h-3 w-1/4 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notificationListQuery.isError && !notificationListQuery.data ? (
              // Only when nothing loaded at all; a failed later page keeps the list on screen
              <div className="py-12 text-center text-text-tertiary">
                <p>Could not load notifications.</p>
                <button
                  type="button"
                  onClick={() => notificationListQuery.refetch()}
                  className="mt-2 text-sm text-accent-blue transition-colors hover:text-accent-hover"
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center">
                {activeTab && (
                  <activeTab.icon className="mb-3 h-10 w-10 text-text-muted" />
                )}
                <p className="text-lg text-text-tertiary">
                  {activeTab?.emptyMessage}
                </p>
              </div>
            ) : (
              <>
                {notificationGroups.map((notificationGroup) => (
                  <section key={notificationGroup.label} className="mb-6">
                    <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-text-tertiary">
                      {notificationGroup.label}
                      <span className="rounded-full bg-elevated px-2 text-xs font-normal normal-case text-text-muted">
                        {notificationGroup.notifications.length}
                      </span>
                    </h2>
                    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                      {notificationGroup.notifications.map((notification) => (
                        <NotificationItem
                          key={notification.id}
                          notification={notification}
                          currentTime={currentTime}
                          onOpen={openNotification}
                          onMarkRead={markOneRead}
                          isDetailed
                        />
                      ))}
                    </div>
                  </section>
                ))}

                <div ref={sentinelRef} />

                <div className="py-4 text-center text-sm text-text-muted">
                  {isFetchingNextPage ? (
                    "Loading more..."
                  ) : isFetchNextPageError ? (
                    <>
                      Couldn&apos;t load more.{" "}
                      <button
                        type="button"
                        onClick={loadNextPage}
                        className="text-accent-blue transition-colors hover:text-accent-hover"
                      >
                        Try again
                      </button>
                    </>
                  ) : hasNextPage ? null : (
                    "No older notifications"
                  )}
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default ActivityPage;
