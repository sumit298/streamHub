"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { NotificationItem } from "./NotificationItem";
import {
  useMarkNotificationsRead,
  useNotificationList,
  useOpenNotification,
  useUnreadCount,
} from "@/lib/notifications/hooks";
import { formatBadgeCount } from "@/lib/notifications/badge";
import { useCurrentTime } from "@/lib/notifications/time";
import type { AppNotification } from "@/lib/notifications/types";

const DROPDOWN_NOTIFICATION_COUNT = 8;

export const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCountQuery = useUnreadCount();
  const notificationListQuery = useNotificationList(
    "all",
    DROPDOWN_NOTIFICATION_COUNT,
  );
  const markNotificationsReadMutation = useMarkNotificationsRead();
  const openNotification = useOpenNotification();
  const currentTime = useCurrentTime();

  // The badge always uses the server's count, never a count of the loaded list
  const unreadCount = unreadCountQuery.data?.unread ?? 0;
  const notifications = notificationListQuery.data?.pages[0]?.items ?? [];

  // Close on a click outside the bell, or on Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleOpenNotification = (notification: AppNotification) => {
    setIsOpen(false);
    openNotification(notification);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        className="group relative rounded-lg p-2 transition-colors hover:bg-surface"
      >
        <Bell className="h-5 w-5 text-text-secondary transition-colors group-hover:text-text-primary" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-red px-1 text-xs text-white">
            {formatBadgeCount(unreadCount)}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-2 top-16 z-50 overflow-hidden rounded-xl border border-border bg-surface shadow-card sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-semibold text-text-primary">Notifications</h2>
            <button
              type="button"
              onClick={() => markNotificationsReadMutation.mutate("all")}
              disabled={
                unreadCount === 0 || markNotificationsReadMutation.isPending
              }
              className="text-sm text-accent-blue transition-colors hover:text-accent-hover disabled:cursor-default disabled:text-text-muted"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-[60vh] divide-y divide-border overflow-y-auto">
            {notificationListQuery.isPending ? (
              <p className="px-4 py-8 text-center text-sm text-text-tertiary">
                Loading...
              </p>
            ) : notificationListQuery.isError && !notificationListQuery.data ? (
              <div className="px-4 py-8 text-center text-sm text-text-tertiary">
                <p>Could not load notifications.</p>
                <button
                  type="button"
                  onClick={() => notificationListQuery.refetch()}
                  className="mt-2 text-accent-blue transition-colors hover:text-accent-hover"
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-text-tertiary">
                No notifications yet
              </p>
            ) : (
              notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  currentTime={currentTime}
                  onOpen={handleOpenNotification}
                />
              ))
            )}
          </div>

          <Link
            href="/activity"
            onClick={() => setIsOpen(false)}
            className="block border-t border-border px-4 py-3 text-center text-sm text-accent-blue transition-colors hover:bg-elevated"
          >
            View all activity
          </Link>
        </div>
      )}
    </div>
  );
};
