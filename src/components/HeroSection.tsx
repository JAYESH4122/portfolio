"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DM_Sans, League_Gothic } from "next/font/google";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { DETAILS } from "./hero/config";
import DebugPanel from "./hero/DebugPanel";
import { clamp01, ramp } from "./hero/motion";
import type { HeroScene } from "./hero/scene";
import { createSound } from "./hero/sound";

gsap.registerPlugin(ScrollTrigger);

const dmSans = DM_Sans({ subsets: ["latin"] });
const leagueGothic = League_Gothic({ subsets: ["latin"], preload: false });

const noSubscription = () => () => {};
const readFlag = (name: string) => new URLSearchParams(window.location.search).get(name);
const readDebug = () => readFlag("debug") === "1";

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** film: the full scene. fades: reduced motion. still: no WebGL. */
type Mode = "film" | "fades" | "still";

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const sceneRef = useRef<HeroScene | null>(null);
  const soundRef = useRef<ReturnType<typeof createSound> | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [scene, setScene] = useState<HeroScene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const debug = useSyncExternalStore(noSubscription, readDebug, () => false);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const mode: Mode = failed ? "still" : reduced ? "fades" : "film";

  useEffect(() => {
    const host = hostRef.current;
    const section = sectionRef.current;
    const overlay = overlayRef.current;
    if (!host || !section || !overlay || failed) return;
    let cancelled = false;
    let wanted = false;
    let current: HeroScene | null = null;

    const readProgress = () => {
      const distance = section.offsetHeight - window.innerHeight;
      return distance > 0 ? clamp01(-section.getBoundingClientRect().top / distance) : 0;
    };

    // The HTML follows the same value as the scene.
    const onProgress = (p: number) => {
      soundRef.current?.update(p);
      const set = (name: string, value: number) => overlay.style.setProperty(name, value.toFixed(3));
      set("--hint", 1 - ramp(p, 0.02, 0.1));
      set("--scrim", reduced ? 0 : ramp(p, 0.15, 0.3) * (1 - ramp(p, 0.86, 0.94)));
      set("--tagline", 1 - ramp(p, reduced ? 0.4 : 0.15, reduced ? 0.6 : 0.24));
      set("--work", ramp(p, reduced ? 0.7 : 0.93, 0.99));
    };

    const start = async () => {
      try {
        const { createHeroScene } = await import("./hero/scene");
        if (cancelled || !wanted || current) return;
        const created = await createHeroScene(host, {
          progress: readProgress(),
          reducedMotion: reduced,
          lockQuality: readFlag("quality") === "high",
          onProgress,
          onReady: (on) => !cancelled && setReady(on),
        });
        if (cancelled || !wanted) {
          created.dispose();
          return;
        }
        current = sceneRef.current = created;
        created.setVisible(onScreen);
        created.setProgress(readProgress());
        setScene(created);
      } catch (error) {
        // No WebGL, or an asset failed: the still image is already in place.
        console.warn("Hero: showing the still image instead of the 3D scene.", error);
        if (!cancelled) setFailed(true);
      }
    };
    const stop = () => {
      current?.dispose();
      current = sceneRef.current = null;
      if (!cancelled) {
        setReady(false);
        setScene(null);
      }
    };

    let onScreen = true;
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      current?.setVisible(onScreen);
    });
    // Far away, the GPU memory is handed back. It is rebuilt before it is needed.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting === wanted) return;
        wanted = entry.isIntersecting;
        if (wanted) start();
        else stop();
      },
      { rootMargin: "200% 0px" },
    );
    visibility.observe(section);
    nearby.observe(section);

    return () => {
      cancelled = true;
      visibility.disconnect();
      nearby.disconnect();
      stop();
    };
  }, [reduced, failed]);

  const toggleSound = () => {
    soundRef.current?.dispose();
    soundRef.current = soundOn ? null : createSound();
    setSoundOn(!soundOn);
  };
  useEffect(
    () => () => {
      soundRef.current?.dispose();
      soundRef.current = null;
    },
    [],
  );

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
      ScrollTrigger.refresh();
    },
    { scope: sectionRef, dependencies: [mode], revertOnUpdate: true },
  );

  const height = { film: "h-[500vh] portrait:h-[400vh]", fades: "h-[250vh]", still: "h-lvh" }[mode];

  return (
    <section
      ref={sectionRef}
      data-section="hero"
      className={`${dmSans.className} relative z-[60] ${height} bg-[#0a0a0a] text-[#f2f2f0]`}
    >
      <div ref={overlayRef} className="sticky top-0 h-lvh overflow-hidden">
        {/* A still of this same scene: shown while loading and if WebGL is unavailable. */}
        <picture className={scene ? "invisible" : "opacity-[calc(1-var(--work,0))]"}>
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

        {/* Keeps the name and menu readable while white letters pass behind them. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(8_8_9/0.88),transparent_24%,transparent_72%,rgb(8_8_9/0.8))] opacity-[var(--scrim,0)]"
        />

        {/* The end of the film: the red line has drawn this frame. */}
        {mode !== "still" && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-5 bottom-[124px] top-24 z-10 grid place-items-center opacity-[var(--work,0)] sm:inset-x-8 lg:inset-x-[3.8vw] landscape:bottom-[max(60px,8%)] landscape:top-[max(90px,15%)] ${mode === "fades" ? "border-2 border-[#d5181b]" : ""}`}
          >
            <span className={`${leagueGothic.className} text-[clamp(5rem,17vw,17rem)] uppercase leading-none`}>Work</span>
          </div>
        )}

        <div className="absolute inset-x-0 top-0 z-10 flex h-svh flex-col justify-between p-5 [@media(max-height:480px)]:pb-4! [text-shadow:0_1px_12px_rgb(0_0_0/0.6)] sm:p-8 lg:px-[3.8vw] lg:py-[5vh]">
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
            <p className="opacity-[var(--tagline,1)] max-w-[15em] text-xl [@media(max-height:600px)]:text-base! [@media(max-height:480px)]:max-w-[17em]! [@media(max-height:480px)]:text-sm! [@media(min-aspect-ratio:1/2)_and_(max-aspect-ratio:1/1)]:max-w-[19em]! [@media(min-aspect-ratio:1/2)_and_(max-aspect-ratio:1/1)]:text-base! [@media(min-aspect-ratio:1/2)_and_(max-aspect-ratio:1/1)_and_(max-width:399px)]:text-sm! sm:[@media(min-aspect-ratio:1/2)_and_(max-aspect-ratio:1/1)]:text-xl! leading-tight text-balance sm:text-2xl lg:text-[clamp(1.6rem,1.72vw,2.2rem)]">
              {DETAILS.tagline}
            </p>
            <div className="flex flex-col items-end text-[15px] sm:text-base lg:text-[clamp(17px,1.17vw,24px)]">
              <p className="opacity-[var(--hint,1)] font-bold">Scroll</p>
              {mode === "film" && scene && (
                <button
                  type="button"
                  aria-pressed={soundOn}
                  onClick={toggleSound}
                  className="-mx-2 -mb-2 whitespace-nowrap rounded-sm px-2 py-2 leading-none underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-current"
                >
                  Sound {soundOn ? "on" : "off"}
                </button>
              )}
            </div>
          </div>
        </div>

        {debug && <DebugPanel scene={scene} sectionRef={sectionRef} sliderRef={sliderRef} />}
      </div>
    </section>
  );
}
