"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api, useAuth } from "@/lib/AuthContext";
import { getNotificationHref } from "./links";
import type {
  AppNotification,
  NotificationFilter,
  NotificationPage,
  UnreadCount,
} from "./types";

// The logged-in user's id, whichever field the user object carries
export function getUserId(user: { id?: string; _id?: string } | null | undefined): string | undefined {
  return user?.id ?? user?._id;
}

// Every notification query of one user starts with this key,
// so one invalidateQueries call refreshes the lists and the badge together.
export const notificationsQueryKey = (userId: string | undefined) =>
  ["notifications", userId] as const;

// The page size is part of the key: the bell (8 per page) and the activity
// page (20 per page) must not share one cached list.
export const notificationListQueryKey = (
  userId: string | undefined,
  filter: NotificationFilter,
  pageSize: number,
) => ["notifications", userId, "list", filter, pageSize] as const;

export const unreadCountQueryKey = (userId: string | undefined) =>
  ["notifications", userId, "count"] as const;

export function useNotificationList(filter: NotificationFilter, pageSize = 20) {
  const { user } = useAuth();
  const userId = getUserId(user);
  const isTypeFilter = filter !== "all" && filter !== "unread";

  return useInfiniteQuery({
    queryKey: notificationListQueryKey(userId, filter, pageSize),
    enabled: Boolean(userId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api
        .get<NotificationPage>("/api/notifications", {
          params: {
            limit: pageSize,
            cursor: pageParam ?? undefined,
            unread: filter === "unread" ? "true" : undefined,
            type: isTypeFilter ? filter : undefined,
          },
        })
        .then((response) => response.data),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useUnreadCount() {
  const { user } = useAuth();
  const userId = getUserId(user);

  return useQuery({
    queryKey: unreadCountQueryKey(userId),
    enabled: Boolean(userId),
    queryFn: () =>
      api.get<UnreadCount>("/api/notifications/unread-count").then((response) => response.data),
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = getUserId(user);

  return useMutation({
    mutationFn: (notificationIds: string[] | "all") =>
      api
        .patch<{ updated: number }>(
          "/api/notifications/read",
          notificationIds === "all" ? { all: true } : { ids: notificationIds },
        )
        .then((response) => response.data),
    // After it is saved, reload the lists and the badge
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationsQueryKey(userId) }),
  });
}

// What a click on a notification does: mark it read, then go to its page
export function useOpenNotification() {
  const router = useRouter();
  const markNotificationsReadMutation = useMarkNotificationsRead();

  return (notification: AppNotification) => {
    if (notification.readAt === null) {
      markNotificationsReadMutation.mutate([notification.id]);
    }

    const notificationHref = getNotificationHref(notification);
    if (notificationHref) router.push(notificationHref);
  };
}
