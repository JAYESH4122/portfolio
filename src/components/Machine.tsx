import type { CSSProperties } from "react";
import { services, type Service } from "@/data/services";

type Art = { body: string; fill: string; dark?: string; light?: string; red?: string; textY: number; text: string };

/** What stands behind the glass. Every thing stands on 0,0. */
const ART: Record<Service["code"], Art> = {
  A1: {
    body: "M-46-166H46L56-148V-16L46 0H-46L-56-16V-148Z", fill: "var(--red)",
    light: "M0-150Q6-112 42-106Q6-100 0-62Q-6-100-42-106Q-6-112 0-150Z", textY: -23, text: "var(--paper)",
  },
  A2: {
    body: "M-46-160Q-46-170-36-170H36Q46-170 46-160V-10Q46 0 36 0H-36Q-46 0-46-10Z", fill: "#fff",
    dark: "M-14-156H14V-148H-14Z", red: "M-32-136H32V-82H-32ZM-32-72H-4V-62H-32Z", textY: -21, text: "var(--ink)",
  },
  B1: {
    body: "M-72-150H72V0H-72Z", fill: "#fff",
    dark: "M-72-150H72V-122H-72ZM-54-110H6V-68H-54Z", red: "M20-108H54V-96H20ZM20-86H54V-62H20Z", textY: -20, text: "var(--ink)",
  },
  B2: {
    body: "M-30-106V-136H30V-106H78V0H-78V-106ZM-14-106H14V-120H-14Z", fill: "#d3bd92",
    dark: "M-78-74H78V-60H-78Z", red: "M-14-84H14V-54H-14Z", textY: -17, text: "var(--ink)",
  },
  C1: { body: "M-128 0A40 40 0 0 1-134-78A52 52 0 0 1-62-112A70 70 0 0 1 58-124A56 56 0 0 1 132-76A39 39 0 0 1 128 0Z", fill: "#fff", textY: -34, text: "var(--red)" },
};

/** Where each thing stands, and how many turns its coil has. The last one has a shelf to itself. */
const SLOTS: [x: number, y: number, turns: number][] = [[182, 222, 6], [394, 222, 6], [182, 390, 6], [394, 390, 6], [286, 556, 12]];
/** The buttons: the last one is as wide as two. */
const PADS: [x: number, y: number, width: number][] = [[536, 172, 68], [620, 172, 68], [536, 248, 68], [620, 248, 68], [536, 324, 152]];

function Thing({ service: { code, mark } }: { service: Service }) {
  const { body, fill, dark, light, red, textY, text } = ART[code];
  return (
    <>
      <path d={body} fill={fill} stroke="var(--ink)" strokeWidth="6" strokeLinejoin="round" />
      {dark && <path d={dark} fill="var(--ink)" />}
      {light && <path d={light} fill="var(--paper)" />}
      {red && <path d={red} fill="var(--red)" />}
      <text y={textY} fontSize="38" fill={text}>{mark}</text>
    </>
  );
}

/** The vending machine, with service number `on` in its tray. Only for the mouse: the list beside it has the real buttons. */
export function Machine({ on, pick }: { on: number; pick: (index: number) => void }) {
  const place = (i: number) => ({ "--x": `${SLOTS[i][0]}px`, "--y": `${SLOTS[i][1]}px` }) as CSSProperties;
  return (
    <svg className="machine" viewBox="36 24 688 800" aria-hidden="true">
      <path d="M72 70H500V590H72Z" fill="var(--paper)" />
      <path d="M90 600H480V790H90Z" fill="#2b2926" />
      {services.map((service, i) => i !== on && (
        <g key={service.code} className="thing" style={place(i)} onClick={() => pick(i)}><g className="thing-in"><Thing service={service} /></g></g>
      ))}
      <path d={SLOTS.map(([x, y, turns]) => `M${x - turns * 11} ${y + 1}${"q11-20 22 0".repeat(turns)}`).join("")} fill="none" stroke="var(--ink)" strokeWidth="4" />
      <path d="M72 222H500V246H72ZM72 390H500V414H72ZM72 556H500V590H72Z" fill="var(--ink)" />
      <g fontSize="20" fill="var(--paper)">{services.map(({ code }, i) => <text key={code} x={SLOTS[i][0]} y={SLOTS[i][1] + 20}>{code}</text>)}</g>
      <g key={on} className="thing dropped" style={place(on)}><Thing service={services[on]} /></g>
      <path d="M100 96H210L134 222H100ZM240 96H268L190 222H158Z" fill="#fff" opacity="0.28" />
      <path fillRule="evenodd" d="M36 46Q36 24 58 24H702Q724 24 724 46V810H692V824H632V810H128V824H68V810H36ZM72 70V578H500V70ZM96 612V776H476V612Z" fill="var(--ink)" />
      <path d="M96 612H476V632H96Z" opacity="0.55" />
      <path d="M536 70H688V154H536Z" fill="#2b2926" />
      <g fontSize="52" fill="#ff5a4f"><text className="display" x="612" y="131">{services[on].code}</text><path className="display-empty" d="M572 108H602V116H572ZM622 108H652V116H622Z" /></g>
      {services.map(({ code }, i) => (
        <g key={code} className="pad" transform={`translate(${PADS[i][0]} ${PADS[i][1]})`} data-on={i === on || undefined} onClick={() => pick(i)}>
          <path d={`M0 0H${PADS[i][2]}V68H0Z`} /><text x={PADS[i][2] / 2} y="46" fontSize="32">{code}</text>
        </g>
      ))}
      {/* The card reader. The flying card goes down it. */}
      <path d="M536 416H688V526H536Z" fill="none" stroke="var(--paper)" strokeWidth="5" />
      <path d="M606 438H618V504H606Z" fill="var(--paper)" />
      <path d="M536 554H688M536 576H688M536 598H688" stroke="var(--paper)" strokeWidth="5" />
    </svg>
  );
}
