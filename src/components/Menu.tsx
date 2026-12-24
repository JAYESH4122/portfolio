"use client";

import Link from "next/link";
import { useRef } from "react";
import { navLinks, site } from "@/config/site";
import { Logo } from "./Logo";

export function Menu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Menu
      </button>
      <dialog ref={dialog} className="menu" aria-label="Menu">
        <div className="header">
          <span className="logo"><Logo /></span>
          <button type="button" className="menu-button is-open" onClick={close}>Close</button>
        </div>
        <nav className="menu-links" aria-label="Menu">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} onClick={close}>{link.label}</Link>
          ))}
        </nav>
        <p className="menu-foot">
          <a href={`mailto:${site.email}`}>{site.email}</a>
          <a href={site.github}>{site.github.replace("https://", "")}</a>
        </p>
      </dialog>
    </>
  );
}
