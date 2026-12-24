"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { site } from "@/config/site";

export type ContactState = {
  status: "idle" | "sent" | "invalid" | "failed";
  /** Names of the fields to correct. */
  fields?: string[];
  /** What was typed, so a page without JavaScript can show it again. */
  values?: Record<string, string>;
};

const LIMITS = { name: 100, email: 200, type: 150, message: 5000 };

/** Messages per visitor. Held in memory, so it slows a flood down rather than counting exactly. */
const recent = new Map<string, number[]>();
function tooMany(visitor: string) {
  const now = Date.now();
  const times = (recent.get(visitor) ?? []).filter((time) => now - time < 10 * 60_000);
  if (recent.size > 5000) recent.clear();
  recent.set(visitor, [...times, now]);
  return times.length >= 5;
}

/**
 * Sends the form through Resend. "sent" is returned only after Resend has
 * confirmed the message; everything else is reported as not sent.
 *
 * Needs RESEND_API_KEY. CONTACT_FROM is optional: Resend's own test address
 * works without a domain, but only delivers to the Resend account's owner.
 */
export async function sendMessage(_previous: ContactState, form: FormData): Promise<ContactState> {
  const read = (key: string) => String(form.get(key) ?? "").replace(/\r\n/g, "\n").trim();
  const values = { name: read("name"), email: read("email"), type: read("type"), message: read("message") };

  const fields = Object.entries(LIMITS).flatMap(([key, limit]) => (values[key as keyof typeof LIMITS].length > limit ? [key] : []));
  if (!values.name) fields.push("name");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fields.push("email");
  if (!values.message) fields.push("message");
  if (fields.length) return { status: "invalid", fields: [...new Set(fields)], values };

  const failed: ContactState = { status: "failed", values };
  // People never see this field; programs that fill in everything do.
  if (read("website")) return failed;
  const visitor = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (tooMany(visitor)) return failed;

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("Contact form: RESEND_API_KEY is not set, so the message was not sent.");
    return failed;
  }
  const line = (text: string) => text.replace(/\s+/g, " ");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        // The same message sent twice, for example after a lost connection, arrives once.
        "Idempotency-Key": createHash("sha256").update(JSON.stringify(values)).digest("hex"),
      },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || "Portfolio <onboarding@resend.dev>",
        to: [site.email],
        reply_to: values.email,
        subject: line(`${values.type || "New project"} from ${values.name}`),
        text: `${values.message}\n\n${line(values.name)}\n${values.email}`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = (await response.json().catch(() => null)) as { id?: string } | null;
    if (response.ok && result?.id) return { status: "sent" };
    console.error(`Contact form: Resend answered ${response.status}.`);
  } catch (error) {
    console.error("Contact form: Resend could not be reached.", error instanceof Error ? error.name : "");
  }
  return failed;
}
