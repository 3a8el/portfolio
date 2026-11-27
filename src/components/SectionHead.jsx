"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { DecodeText, runDecode, prefersReducedMotion } from "@/lib/decode";

/*
 * Shared section header: [ label ]  /  Big title  /  (count)
 * Label and title decode when the header scrolls into view.
 * Colours follow the section (uses currentColor), so it works on light and dark.
 */
// `start`: when the decode fires (ScrollTrigger start). Later values suit
// sections whose header is briefly covered by a PixelReveal.
export default function SectionHead({ label, title, count, start = "top 80%" }) {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    const labelChars = [...root.querySelectorAll(".sh-label .dc-char")];
    const titleChars = [...root.querySelectorAll(".sh-title .dc-char")];

    if (prefersReducedMotion()) {
      [...labelChars, ...titleChars].forEach((c) => c.classList.add("is-resolved"));
      return;
    }

    const stops = [];
    const st = ScrollTrigger.create({
      trigger: root,
      start,
      once: true,
      onEnter: () => {
        stops.push(
          runDecode(labelChars, { stagger: 0.015, scramble: 0.25, step: 0.05 }),
          runDecode(titleChars, { delay: 0.15, stagger: 0.05, scramble: 0.35, step: 0.06 }),
        );
      },
    });

    return () => {
      st.kill();
      stops.forEach((fn) => fn());
    };
  }, []);

  return (
    <header ref={ref} className="sh">
      <span className="sh-label">
        <span className="hc-bracket">[</span>
        <DecodeText text={label} />
        <span className="hc-bracket">]</span>
      </span>
      <h2 className="sh-title" aria-label={title}>
        <span aria-hidden="true">
          <DecodeText text={title} />
        </span>
      </h2>
      {count != null && (
        <span className="sh-count">({String(count).padStart(2, "0")})</span>
      )}
    </header>
  );
}
