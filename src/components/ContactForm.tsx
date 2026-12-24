"use client";

import { useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import { sendMessage, type ContactState } from "@/app/actions/contact";
import { site } from "@/config/site";
import { Arrow } from "./Icons";

const LABELS: Record<string, string> = { name: "name", email: "email", type: "project type", message: "message" };

/** The same message, ready in the visitor's own email app. */
function emailLink(values: Record<string, string> = {}) {
  const subject = `${values.type || "New project"} from ${values.name || "your website"}`;
  const body = `${values.message ?? ""}\n\n${values.name ?? ""}\n${values.email ?? ""}`;
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function ContactForm() {
  // Without JavaScript the browser posts the form itself and the answer comes back in `posted`.
  const [posted, post] = useActionState(sendMessage, { status: "idle" });
  const [answer, setAnswer] = useState<ContactState | null>(null);
  const [pending, startSending] = useTransition();
  const state = answer ?? posted;
  /** Set at once, unlike `pending`, so a double click cannot send twice. */
  const busy = useRef(false);

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    startSending(async () => {
      const values = Object.fromEntries([...data].map(([key, value]) => [key, String(value)]));
      const result = await sendMessage({ status: "idle" }, data).catch((): ContactState => ({ status: "failed", values }));
      busy.current = false;
      setAnswer(result);
      if (result.status === "sent") form.reset();
    });
  };

  const field = (name: string) => ({
    name,
    defaultValue: posted.values?.[name],
    "aria-invalid": state.fields?.includes(name) || undefined,
  });

  return (
    <form className="form" action={post} onSubmit={send} aria-busy={pending}>
      <label className="field">
        <span>Name</span>
        <input className="slot" {...field("name")} autoComplete="name" maxLength={100} required />
      </label>
      <label className="field">
        <span>Email</span>
        <input className="slot" {...field("email")} type="email" autoComplete="email" maxLength={200} required />
      </label>
      <label className="field field-wide">
        <span>Project type</span>
        <input className="slot" {...field("type")} maxLength={150} />
      </label>
      <label className="field field-wide field-message">
        <span>Tell me about your project</span>
        <textarea className="slot" {...field("message")} rows={2} maxLength={5000} required />
      </label>
      <label className="trap" aria-hidden="true">
        Leave this empty
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <div className="form-end">
        <button type="submit" className="send" aria-disabled={pending}>
          {pending ? "Sending…" : <>Send message <Arrow /></>}
        </button>
        <p className="form-note" role="status">
          {!pending && state.status === "sent" && "Sent. Thank you, I’ll reply by email."}
          {!pending && state.status === "invalid" && (
            <span className="form-problem">Please check: {state.fields?.map((name) => LABELS[name]).join(", ")}.</span>
          )}
          {!pending && state.status === "failed" && (
            <span className="form-problem">
              Not sent. Please try again or <a href={emailLink(state.values)}>send it by email</a>.
            </span>
          )}
        </p>
      </div>
    </form>
  );
}
