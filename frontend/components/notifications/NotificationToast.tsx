"use client";

import { X } from "lucide-react";
import { NotificationItem } from "./NotificationItem";
import type { AppNotification } from "@/lib/notifications/types";

interface NotificationToastProps {
  notification: AppNotification;
  onOpen: (notification: AppNotification) => void;
  onDismiss: () => void;
}

// The toast shown when a notification arrives. It is the same row as in the
// bell and the activity page, with a close button.
export function NotificationToast({
  notification,
  onOpen,
  onDismiss,
}: NotificationToastProps) {
  return (
    <div className="pointer-events-auto flex w-full max-w-sm overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div className="min-w-0 flex-1">
        <NotificationItem
          notification={notification}
          currentTime={Date.now()}
          onOpen={onOpen}
        />
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="flex items-center border-l border-border px-3 text-text-tertiary transition-colors hover:text-text-primary"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
