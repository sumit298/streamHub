const MAX_BADGE_COUNT = 99;

// The number on an unread badge: "5", or "99+" for anything above 99
export function formatBadgeCount(count: number): string {
  return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(count);
}
