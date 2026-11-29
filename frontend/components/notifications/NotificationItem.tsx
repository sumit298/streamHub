"use client";

import {
  AtSign,
  Check,
  ChevronRight,
  Radio,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { getAvatarUrl } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { getNotificationHref } from "@/lib/notifications/links";
import {
  formatFullDateTime,
  formatRelativeTime,
} from "@/lib/notifications/time";
import type {
  AppNotification,
  AppNotificationType,
} from "@/lib/notifications/types";

const TYPE_ICONS: Record<AppNotificationType, LucideIcon> = {
  "stream-live": Radio,
  "chat-mention": AtSign,
  "new-follower": UserPlus,
};

const TYPE_ICON_BACKGROUNDS: Record<AppNotificationType, string> = {
  "stream-live": "bg-accent-red",
  "chat-mention": "bg-accent-blue",
  "new-follower": "bg-accent-green",
};

const TYPE_LABELS: Record<AppNotificationType, string> = {
  "stream-live": "Live",
  "chat-mention": "Mention",
  "new-follower": "Follow",
};

const TYPE_LABEL_STYLES: Record<AppNotificationType, string> = {
  "stream-live": "bg-accent-red/10 text-accent-red",
  "chat-mention": "bg-accent-blue/10 text-accent-blue",
  "new-follower": "bg-accent-green/10 text-accent-green",
};

const ACTION_LABELS: Record<AppNotificationType, string> = {
  "stream-live": "Watch stream",
  "chat-mention": "Go to chat",
  "new-follower": "View profile",
};

interface NotificationItemProps {
  notification: AppNotification;
  currentTime: number;
  onOpen: (notification: AppNotification) => void;
  // The activity page shows more: type label, stream details, exact time, action
  isDetailed?: boolean;
  // When given, unread detailed rows get a "Mark as read" button
  onMarkRead?: (notification: AppNotification) => void;
}

// One notification row. Shared by the bell, the activity page and the toast,
// so they always look and behave the same.
export function NotificationItem({
  notification,
  currentTime,
  onOpen,
  isDetailed = false,
  onMarkRead,
}: NotificationItemProps) {
  const isUnread = notification.readAt === null;
  const TypeIcon = TYPE_ICONS[notification.type];
  const hasLink = getNotificationHref(notification) !== null;

  return (
    <div
      className={cn(
        "relative flex items-start transition-colors hover:bg-elevated",
        isUnread && "bg-elevated/50",
      )}
    >
      {isDetailed && isUnread && (
        <span
          className="absolute inset-y-0 left-0 w-0.5 bg-accent-blue"
          aria-hidden="true"
        />
      )}

      <button
        type="button"
        onClick={() => onOpen(notification)}
        className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left"
      >
        <span className="relative flex-shrink-0">
          <img
            src={getAvatarUrl(
              notification.actor?.avatar,
              notification.actor?.username,
            )}
            alt=""
            className={cn(
              "rounded-full border border-border object-cover",
              isDetailed ? "h-12 w-12" : "h-10 w-10",
            )}
          />
          <span
            className={cn(
              "absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-white ring-2 ring-surface",
              TYPE_ICON_BACKGROUNDS[notification.type],
            )}
          >
            <TypeIcon className="h-3 w-3" />
          </span>
        </span>

        {isDetailed ? (
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "text-sm",
                  isUnread
                    ? "font-semibold text-text-primary"
                    : "font-medium text-text-secondary",
                )}
              >
                {notification.title}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  TYPE_LABEL_STYLES[notification.type],
                )}
              >
                {TYPE_LABELS[notification.type]}
              </span>
            </span>

            <NotificationDetails notification={notification} />

            <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              <time dateTime={notification.createdAt}>
                {formatRelativeTime(notification.createdAt, currentTime)}
              </time>
              {/* The exact date only fits from tablet width up */}
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">
                {formatFullDateTime(notification.createdAt)}
              </span>
              {hasLink && (
                <span className="ml-auto flex items-center gap-0.5 text-accent-blue">
                  {ACTION_LABELS[notification.type]}
                  <ChevronRight className="h-3 w-3" />
                </span>
              )}
            </span>
          </span>
        ) : (
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block truncate text-sm",
                isUnread
                  ? "font-semibold text-text-primary"
                  : "text-text-secondary",
              )}
            >
              {notification.title}
            </span>
            <span className="block break-words text-sm text-text-tertiary line-clamp-2">
              {notification.message}
            </span>
            <span className="mt-1 block text-xs text-text-muted">
              {formatRelativeTime(notification.createdAt, currentTime)}
            </span>
          </span>
        )}

        {isUnread && !isDetailed && (
          <span className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-accent-blue">
            <span className="sr-only">Unread</span>
          </span>
        )}
      </button>

      {isDetailed && isUnread && onMarkRead && (
        <button
          type="button"
          onClick={() => onMarkRead(notification)}
          aria-label="Mark as read"
          title="Mark as read"
          className="mr-3 mt-3 rounded-lg p-2 text-text-tertiary transition-colors hover:bg-surface hover:text-accent-blue"
        >
          <Check className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// The body of a detailed row; it differs per notification type.
// Only <span>s here, because it sits inside a <button>.
function NotificationDetails({
  notification,
}: {
  notification: AppNotification;
}) {
  if (notification.type === "stream-live") {
    return (
      <span className="mt-2 block rounded-lg border border-border bg-background/40 px-3 py-2">
        <span className="block break-words text-sm text-text-primary line-clamp-2">
          {notification.target.streamTitle ?? notification.message}
        </span>
        {notification.target.streamCategory && (
          <span className="mt-1.5 inline-block rounded bg-elevated px-1.5 py-0.5 text-xs text-text-tertiary">
            {notification.target.streamCategory}
          </span>
        )}
      </span>
    );
  }

  if (notification.type === "chat-mention") {
    return (
      <span className="mt-2 block break-words border-l-2 border-accent-blue/50 pl-3 text-sm italic text-text-secondary">
        &ldquo;{notification.message}&rdquo;
      </span>
    );
  }

  return (
    <span className="mt-1 block break-words text-sm text-text-tertiary">
      {notification.message}
    </span>
  );
}
