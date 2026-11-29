import { z } from "zod";

export const NOTIFICATION_TYPES = ["stream-live", "chat-mention", "new-follower"] as const;

export const AppNotificationSchema = z.object({
  id: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string(),
  message: z.string(),
  actor: z
    .object({
      id: z.string(),
      username: z.string(),
      avatar: z.string().nullable(),
    })
    .nullable(),
  target: z.object({
    streamId: z.string().optional(),
    userId: z.string().optional(),
    streamTitle: z.string().optional(),
    streamCategory: z.string().optional(),
  }),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});

export const UnreadCountSchema = z.object({
  unread: z.number(),
  unreadByType: z.object({
    "stream-live": z.number(),
    "chat-mention": z.number(),
    "new-follower": z.number(),
  }),
});

// Named AppNotification because the browser already has a global "Notification"
export type AppNotification = z.infer<typeof AppNotificationSchema>;
export type AppNotificationType = AppNotification["type"];
export type UnreadCount = z.infer<typeof UnreadCountSchema>;

export type NotificationFilter = "all" | "unread" | AppNotificationType;

export interface NotificationPage {
  items: AppNotification[];
  nextCursor: string | null;
  unreadCount: number;
}
