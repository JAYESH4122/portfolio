"use client";

import type { FormEvent } from "react";
import { site } from "@/config/site";
import { Arrow } from "./Icons";

/** Hands the message to the visitor's own email app. It never claims a message was sent. */
export function ContactForm() {
  function openEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const subject = `${value("type") || "New project"} from ${value("name")}`;
    const body = `${value("message")}\n\n${value("name")}\n${value("email")}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form className="form" onSubmit={openEmail}>
      <label className="field">
        <span>Name</span>
        <input name="name" autoComplete="name" required />
      </label>
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="field field-wide">
        <span>Project type</span>
        <input name="type" />
      </label>
      <label className="field field-wide field-message">
        <span>Tell me about your project</span>
        <textarea name="message" rows={2} required />
      </label>
      <div className="form-end">
        <button type="submit" className="text-link">Send message <Arrow /></button>
        <span className="form-note">Opens your email app</span>
      </div>
    </form>
  );
}
