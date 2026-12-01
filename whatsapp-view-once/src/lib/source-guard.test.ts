import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

async function files(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return files(full);
      return full.endsWith(".ts") || full.endsWith(".tsx") ? [full] : [];
    }),
  );
  return nested.flat();
}

describe("source guard", () => {
  it("does not automate WhatsApp or expose the service-role key to the browser", async () => {
    const sourceFiles = (await files(path.join(process.cwd(), "src"))).filter((file) => !file.endsWith(".test.ts"));
    const banned = ["whatsapp-web.js", "baileys", "@whiskeysockets", "venom-bot", "puppeteer", "qrcode-terminal"];
    for (const file of sourceFiles) {
      const text = await readFile(file, "utf8");
      const relative = path.relative(process.cwd(), file);
      for (const term of banned) {
        expect(text.toLowerCase(), relative).not.toContain(term);
      }
      expect(text, relative).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE");
      expect(text, relative).not.toContain("hh_preview");
      if (text.includes('"use client"') || text.includes("'use client'")) {
        expect(text, relative).not.toContain("SUPABASE_SERVICE_ROLE");
        expect(text, relative).not.toContain("service_role");
        expect(text, relative).not.toContain("@/lib/supabase/admin");
      }
    }
    const admin = await readFile(path.join(process.cwd(), "src/lib/supabase/admin.ts"), "utf8");
    expect(admin).toContain('import "server-only"');
    expect(admin).toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});
