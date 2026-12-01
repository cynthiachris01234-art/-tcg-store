import { ACTIVITY_TIME_ZONE, CHAT_OPEN_WARNING_THRESHOLD } from "@/lib/constants";
import { startOfDoualaDay } from "@/lib/dates";
import type { ActivityLog, ActivitySnapshot } from "@/lib/types";

const HOUR_MS = 60 * 60 * 1000;

export function activitySnapshot(logs: ActivityLog[], now: Date): ActivitySnapshot {
  const nowMs = now.getTime();
  const hourAgo = nowMs - HOUR_MS;
  const dayStart = startOfDoualaDay(now);
  const owned = logs;

  const count = (action: string, since: number) =>
    owned.filter((log) => log.action === action && Date.parse(log.createdAt) >= since).length;

  const chatsOpenedLastHour = count("chat_opened", hourAgo);
  const warning =
    chatsOpenedLastHour >= CHAT_OPEN_WARNING_THRESHOLD
      ? `You opened ${chatsOpenedLastHour} chats in the last hour. Slow down and follow WhatsApp's own limits. This app will not delay, stagger, retry, or conceal activity.`
      : null;

  return {
    chatsOpenedLastHour,
    manualConfirmsLastHour: count("manual_confirm_sent", hourAgo),
    chatsOpenedToday: count("chat_opened", dayStart),
    manualConfirmsToday: count("manual_confirm_sent", dayStart),
    warning,
    timeZone: ACTIVITY_TIME_ZONE,
  };
}
