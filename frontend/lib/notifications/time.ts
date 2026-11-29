"use client";

import { useEffect, useState } from "react";
import type { AppNotification } from "./types";

const ONE_MINUTE_IN_MILLISECONDS = 60 * 1000;
const ONE_HOUR_IN_MILLISECONDS = 60 * ONE_MINUTE_IN_MILLISECONDS;
const ONE_DAY_IN_MILLISECONDS = 24 * ONE_HOUR_IN_MILLISECONDS;

// The current time, updated every minute, so "5m ago" labels stay correct
export function useCurrentTime(
  updateIntervalInMilliseconds = ONE_MINUTE_IN_MILLISECONDS,
): number {
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(
      () => setCurrentTime(Date.now()),
      updateIntervalInMilliseconds,
    );
    return () => clearInterval(interval);
  }, [updateIntervalInMilliseconds]);

  return currentTime;
}

// "just now", "5m ago", "3h ago", "2d ago", then a plain date
export function formatRelativeTime(isoDate: string, currentTime: number): string {
  const elapsedMilliseconds = currentTime - new Date(isoDate).getTime();

  if (elapsedMilliseconds < ONE_MINUTE_IN_MILLISECONDS) return "just now";
  if (elapsedMilliseconds < ONE_HOUR_IN_MILLISECONDS) {
    return `${Math.floor(elapsedMilliseconds / ONE_MINUTE_IN_MILLISECONDS)}m ago`;
  }
  if (elapsedMilliseconds < ONE_DAY_IN_MILLISECONDS) {
    return `${Math.floor(elapsedMilliseconds / ONE_HOUR_IN_MILLISECONDS)}h ago`;
  }
  if (elapsedMilliseconds < 7 * ONE_DAY_IN_MILLISECONDS) {
    return `${Math.floor(elapsedMilliseconds / ONE_DAY_IN_MILLISECONDS)}d ago`;
  }
  return new Date(isoDate).toLocaleDateString();
}

// "Nov 28, 2026, 2:15 PM" in the user's locale
export function formatFullDateTime(isoDate: string): string {
  return new Date(isoDate).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export interface NotificationGroup {
  label: "Today" | "This week" | "This month" | "Earlier";
  notifications: AppNotification[];
}

// Splits a newest-first list into Today / This week / This month / Earlier.
// Groups with no notifications are left out.
export function groupNotificationsByPeriod(
  notifications: AppNotification[],
  currentTime: number,
): NotificationGroup[] {
  const startOfToday = new Date(currentTime);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTodayTime = startOfToday.getTime();
  const startOfThisWeekTime = startOfTodayTime - 6 * ONE_DAY_IN_MILLISECONDS;
  const startOfThisMonthTime = startOfTodayTime - 29 * ONE_DAY_IN_MILLISECONDS;

  const groups: NotificationGroup[] = [
    { label: "Today", notifications: [] },
    { label: "This week", notifications: [] },
    { label: "This month", notifications: [] },
    { label: "Earlier", notifications: [] },
  ];

  for (const notification of notifications) {
    const createdTime = new Date(notification.createdAt).getTime();

    if (createdTime >= startOfTodayTime) groups[0].notifications.push(notification);
    else if (createdTime >= startOfThisWeekTime) groups[1].notifications.push(notification);
    else if (createdTime >= startOfThisMonthTime) groups[2].notifications.push(notification);
    else groups[3].notifications.push(notification);
  }

  return groups.filter((group) => group.notifications.length > 0);
}
