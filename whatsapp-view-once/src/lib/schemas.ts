import { z } from "zod";

export const contactFormSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required.").max(120, "Name is too long."),
  phone: z.string().trim().min(3, "Enter a phone number.").max(32, "Phone number is too long."),
  notes: z.string().trim().max(500, "Notes are too long."),
  consentSource: z.string().trim().max(160, "Consent source is too long."),
  consentDate: z.string().trim().max(40, "Consent date is too long."),
});

export const groupFormSchema = z.object({
  name: z.string().trim().min(1, "Group name is required.").max(80, "Group name is too long."),
  description: z.string().trim().max(240, "Description is too long."),
});

export const settingsFormSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required.").max(80),
  displayName: z.string().trim().min(1, "Your name is required.").max(80),
  defaultCountryCode: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}$/, "Use a calling code like +237."),
  businessWhatsapp: z.string().trim().min(8, "Enter the WhatsApp Business number.").max(32),
});

export const campaignFormSchema = z.object({
  name: z.string().trim().min(2, "Campaign name is required.").max(120),
  videoFilename: z.string().trim().min(1, "Choose a video to preview.").max(180),
  videoNote: z.string().trim().max(500, "Note is too long."),
  groupIds: z.array(z.string().uuid()).max(100),
  contactIds: z.array(z.string().uuid()).max(5000),
  acknowledged: z.boolean(),
});

export const confirmSentSchema = z.object({
  recipientId: z.string().uuid(),
  attestation: z.literal(true, {
    error: "Confirm only after you sent the view-once video yourself.",
  }),
});

export const noteActionSchema = z.object({
  recipientId: z.string().uuid(),
  note: z.string().trim().max(500),
});

export const authSchema = z.object({
  email: z.email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters.").max(72),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
export type GroupFormValues = z.infer<typeof groupFormSchema>;
export type SettingsFormValues = z.infer<typeof settingsFormSchema>;
export type CampaignFormValues = z.infer<typeof campaignFormSchema>;
export type AuthValues = z.infer<typeof authSchema>;

export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}
