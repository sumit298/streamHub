import type { AppNotification } from "./types";

// Where a click on a notification goes. null = nowhere to go.
export function getNotificationHref(notification: AppNotification): string | null {
  switch (notification.type) {
    case "stream-live":
    case "chat-mention":
      return notification.target.streamId ? `/watch/${notification.target.streamId}` : null;
    case "new-follower":
      return notification.target.userId ? `/profile/${notification.target.userId}` : null;
  }
}
