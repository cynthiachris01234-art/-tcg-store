import { SEND_INSTRUCTIONS } from "@/lib/constants";

/** Opens a chat with the recipient. It never attaches media and never reports delivery. */
export function whatsAppChatLink(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}

export function sendInstructions(): readonly string[] {
  return SEND_INSTRUCTIONS;
}
