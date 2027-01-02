"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { services } from "@/data/services";
import { Machine } from "./Machine";

/**
 * A vending machine. Press a button and that service drops into the tray, and a slip says what
 * is in it and what I have done of it. The card pays for the first one: until it has gone down the card reader
 * story/page-path.ts keeps `data-waiting` on the section, unless a visitor was quicker.
 */
export function Services() {
  const [on, setOn] = useState(0);
  const [used, setUsed] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);

  const pick = (index: number) => {
    setOn(index);
    setUsed(true);
  };
  const step = (event: KeyboardEvent) => {
    const next = { ArrowDown: on + 1, ArrowUp: on - 1, Home: 0, End: services.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = (next + services.length) % services.length;
    pick(index);
    (tabs.current!.children[index] as HTMLElement).focus();
  };

  return (
    <section className="services" id="services" aria-labelledby="services-title" data-used={used || undefined}>
      <span className="trail" aria-hidden="true" />
      <h2 id="services-title">Services</h2>
      <Machine on={on} pick={pick} />
      <div className="order">
        <div ref={tabs} className="codes" role="tablist" aria-orientation="vertical" aria-labelledby="services-title" onKeyDown={step}>
          {services.map(({ code, name }, i) => (
            <button key={code} type="button" role="tab" id={`service-${code}`} aria-controls={`slip-${code}`} aria-selected={i === on} tabIndex={i === on ? 0 : -1} onClick={() => pick(i)}>
              <span aria-hidden="true">{code}</span>{name}
            </button>
          ))}
        </div>
        <div className="slips">
          {services.map(({ code, line, text, done }, i) => (
            <div key={code} className="slip" role="tabpanel" id={`slip-${code}`} aria-labelledby={`service-${code}`} data-on={i === on || undefined}>
              <h3>{line}</h3>
              <p>{text}</p>
              <h4>Done so far</h4>
              <ul>
                {done.map(({ text, link }) => (
                  <li key={text}>{link && <><Link href={link.href}>{link.label}</Link>: </>}{text}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
