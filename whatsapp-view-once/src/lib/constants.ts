/** Workspace defaults. The business number is a setting, not an API credential. */
export const APP_NAME = "WhatsApp View Once Campaign Manager";
export const BUSINESS_NAME = "High Heaven";
export const DEFAULT_COUNTRY_CODE = "+237";
export const DEFAULT_REGION = "CM";
export const DEFAULT_BUSINESS_WHATSAPP = "+237682774178";
export const PREVIEW_USER_ID = "00000000-0000-4000-8000-000000000001";
export const PREVIEW_COOKIE = "hh_preview";
export const THEME_STORAGE_KEY = "hh-theme";
export const ACTIVITY_TIME_ZONE = "Africa/Douala";
export const CHAT_OPEN_WARNING_THRESHOLD = 20;
export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export const COMPLIANCE_SUMMARY =
  "A view-once video is sent only by a person in the WhatsApp Business app. Opening a chat does not send it, does not mark it sent, and does not verify delivery.";

export const SEND_INSTRUCTIONS = [
  "Open WhatsApp chat opens a wa.me link on your phone. This app does not attach a video and does not send a message.",
  "In the WhatsApp Business app, attach the video from your phone and turn on the native View once control.",
  "Send it yourself. Cloud API, unofficial clients, and browser automation cannot send a real view-once video.",
  "Return here and record your confirmation only after you sent it. That timestamp is your note. It is not a delivery receipt, read receipt, or WhatsApp verification.",
] as const;
