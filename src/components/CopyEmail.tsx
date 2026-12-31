"use client";

import { useEffect, useState } from "react";

const SAYS = { idle: "Copy address", copied: "Copied", failed: "Could not copy" };

/** For everyone whose computer opens the wrong program on an email link. */
export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<keyof typeof SAYS>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2200);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <>
      <button type="button" className="contact-copy" onClick={copy}>{SAYS[state]}</button>
      <span className="sr-only" role="status">{state === "idle" ? "" : SAYS[state]}</span>
    </>
  );
}
