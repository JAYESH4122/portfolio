"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DM_Sans } from "next/font/google";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { DETAILS } from "./hero/config";
import DebugPanel from "./hero/DebugPanel";
import type { HeroScene } from "./hero/scene";

gsap.registerPlugin(ScrollTrigger);

const dmSans = DM_Sans({ subsets: ["latin"] });

const noSubscription = () => () => {};
const readDebug = () => new URLSearchParams(window.location.search).get("debug") === "1";

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const sceneRef = useRef<HeroScene | null>(null);
  const [scene, setScene] = useState<HeroScene | null>(null);
  const [ready, setReady] = useState(false);
  const debug = useSyncExternalStore(noSubscription, readDebug, () => false);

  useEffect(() => {
    const host = hostRef.current;
    const section = sectionRef.current;
    if (!host || !section) return;
    let cancelled = false;
    let created: HeroScene | null = null;

    const visibility = new IntersectionObserver(([entry]) => created?.setVisible(entry.isIntersecting));

    import("./hero/scene")
      .then(({ createHeroScene }) =>
        cancelled ? null : createHeroScene(host, { onReady: (on) => !cancelled && setReady(on) }),
      )
      .then((result) => {
        if (!result) return;
        if (cancelled) {
          result.dispose();
          return;
        }
        created = sceneRef.current = result;
        setScene(result);
        visibility.observe(section);
      })
      .catch((error) => {
        // No WebGL, or an asset failed: the still image is already in place.
        console.warn("Hero: showing the still image instead of the 3D scene.", error);
      });

    return () => {
      cancelled = true;
      visibility.disconnect();
      created?.dispose();
      sceneRef.current = null;
      setReady(false);
      setScene(null);
    };
  }, []);

  // The stage is pinned with position: sticky, so scrolling stays fully native.
  // ScrollTrigger only reads how far through the section we are.
  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: ({ progress }) => {
          sceneRef.current?.setProgress(progress);
          if (sliderRef.current) sliderRef.current.value = String(progress);
        },
      });
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      data-section="hero"
      className={`${dmSans.className} relative z-[60] h-[500vh] bg-[#141415] text-[#f2f2f0] portrait:h-[400vh]`}
    >
      <div className="sticky top-0 h-lvh overflow-hidden">
        {/* A still of this same scene: shown while loading and if WebGL is unavailable. */}
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/hero/still-portrait.webp" />
          <img
            src="/hero/still-landscape.webp"
            alt=""
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-bottom"
          />
        </picture>
        <div
          ref={hostRef}
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-500 [&>canvas]:block ${ready ? "opacity-100" : "opacity-0"}`}
        />

        <div className="absolute inset-x-0 top-0 z-10 flex h-svh flex-col justify-between p-5 [text-shadow:0_1px_12px_rgb(0_0_0/0.6)] sm:p-8 lg:px-[3.8vw] lg:py-[5vh]">
          <header className="flex items-start justify-between gap-6 text-[15px] leading-normal sm:text-base lg:text-[clamp(17px,1.17vw,24px)]">
            <div className="w-0 flex-1 whitespace-nowrap">
              <h1 className="font-bold">{DETAILS.name}</h1>
              <p>{DETAILS.role}</p>
            </div>
            <nav aria-label="Main">
              <ul className="-my-2 -mr-2 flex sm:gap-2">
                {DETAILS.menu.map(({ label, href }) => (
                  <li key={href}>
                    <a
                      href={href}
                      className="block rounded-sm p-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-current"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </header>

          <div className="flex items-end justify-between gap-6">
            <p className="max-w-[15em] text-xl [@media(max-height:600px)]:text-base! leading-tight text-balance sm:text-2xl lg:text-[clamp(1.6rem,1.72vw,2.2rem)]">
              {DETAILS.tagline}
            </p>
            <p className="text-[15px] font-bold sm:text-base lg:text-[clamp(17px,1.17vw,24px)]">Scroll</p>
          </div>
        </div>

        {debug && <DebugPanel scene={scene} sectionRef={sectionRef} sliderRef={sliderRef} />}
      </div>
    </section>
  );
}
