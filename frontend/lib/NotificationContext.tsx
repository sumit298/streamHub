"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { api, useAuth } from "./AuthContext";
import { NotificationToast } from "@/components/notifications/NotificationToast";
import { getNotificationHref } from "./notifications/links";
import {
  AppNotificationSchema,
  UnreadCountSchema,
  type AppNotification,
} from "./notifications/types";
import {
  getUserId,
  notificationsQueryKey,
  unreadCountQueryKey,
} from "./notifications/hooks";

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const RECONNECT_DELAY_IN_MILLISECONDS = 3000;
const TOAST_DURATION_IN_MILLISECONDS = 6000;

// Owns the notification socket. This is the ONLY place that listens to
// notification socket events; components read the React Query hooks instead.
export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = getUserId(user);

  useEffect(() => {
    if (!userId) return;

    let isEffectActive = true;
    let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;

    const notificationSocket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      // A function runs on every (re)connect, so it always sends the current token
      auth: (sendAuth) =>
        sendAuth({ token: sessionStorage.getItem("accessToken") }),
    });

    // Reload the lists and the badge from the server
    const refreshNotifications = () =>
      queryClient.invalidateQueries({
        queryKey: notificationsQueryKey(userId),
      });

    // A click on a toast or a desktop notification: mark it read, then open its page.
    // The server answers with "notification:read", which refreshes the lists.
    const openNotification = (notification: AppNotification) => {
      if (notification.readAt === null) {
        api
          .patch("/api/notifications/read", { ids: [notification.id] })
          .catch(() => undefined);
      }

      const notificationHref = getNotificationHref(notification);
      if (notificationHref) router.push(notificationHref);
    };

    const showToast = (notification: AppNotification) => {
      toast.custom(
        (toastInstance) => (
          <NotificationToast
            notification={notification}
            onOpen={(openedNotification) => {
              toast.dismiss(toastInstance.id);
              openNotification(openedNotification);
            }}
            onDismiss={() => toast.dismiss(toastInstance.id)}
          />
        ),
        {
          // The notification id keeps two different notifications from sharing one toast
          id: notification.id,
          duration: TOAST_DURATION_IN_MILLISECONDS,
          position: "top-right",
        },
      );
    };

    // Desktop notification, only when this tab is in the background
    // and the user has allowed it (asked from the Activity page).
    const showDesktopNotification = (notification: AppNotification) => {
      if (document.visibilityState !== "hidden") return;
      if (!("Notification" in window)) return;
      if (Notification.permission !== "granted") return;

      const desktopNotification = new Notification(notification.title, {
        body: notification.message,
        icon: "/favicon.svg",
        tag: notification.id, // several tabs showing the same one collapse into one
      });

      desktopNotification.onclick = () => {
        window.focus();
        openNotification(notification);
        desktopNotification.close();
      };
    };

    // Runs on the first connect and on every reconnect: catches up on anything missed
    notificationSocket.on("connect", refreshNotifications);

    // The server rejects an expired token and socket.io does not retry that by itself.
    // An API call makes AuthContext refresh the token; then we connect again.
    notificationSocket.on("connect_error", (error) => {
      if (!/token|auth/i.test(error.message)) return;

      reconnectTimeout = setTimeout(async () => {
        await api.get("/api/notifications/unread-count").catch(() => undefined);
        if (isEffectActive) notificationSocket.connect();
      }, RECONNECT_DELAY_IN_MILLISECONDS);
    });

    notificationSocket.on("notification:new", (payload: unknown) => {
      refreshNotifications();

      // Ignore anything that does not have the expected shape
      const parsedNotification = AppNotificationSchema.safeParse(payload);
      if (!parsedNotification.success) return;

      showToast(parsedNotification.data);
      showDesktopNotification(parsedNotification.data);
    });

    notificationSocket.on("notification:count", (payload: unknown) => {
      const parsedUnreadCount = UnreadCountSchema.safeParse(payload);
      if (!parsedUnreadCount.success) return;
      queryClient.setQueryData(
        unreadCountQueryKey(userId),
        parsedUnreadCount.data,
      );
    });

    // Something was marked read, here or in another tab
    notificationSocket.on("notification:read", refreshNotifications);

    return () => {
      isEffectActive = false;
      clearTimeout(reconnectTimeout);
      notificationSocket.close();
    };
  }, [userId, queryClient, router]);

  return <>{children}</>;
}
