"use client";


import Link from "next/link";import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import HeroPortrait from "@/components/HeroPortrait";
import HeroWipe from "@/components/HeroWipe";
import { DecodeText, runDecode } from "@/lib/decode";

/*
 * Home hero — "I design with code".
 * Motion rule: snap, then settle.
 *  - snap:   each letter starts as an orange pixel cell cycling random
 *            characters in hard steps (the "code" / raw phase)
 *  - settle: it resolves into the real letter with a long soft ease
 *            (the "design" / crafted phase)
 * A caret travels with the resolve front, then blinks at the end.
 */

const TITLE_LINES = ["I design", "with code."];
const LABELS = [
  "Designer & Developer",
  "Web · Product · Motion",
  "Available for new projects",
];
export default function HeroCode() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const title = root.querySelector(".hc-title");
    const titleChars = [...title.querySelectorAll(".dc-char")];
    const labelChars = [...root.querySelectorAll(".hc-labels .dc-char")];
    const caret = root.querySelector(".hc-caret");
    const reveals = root.querySelectorAll(".hc-reveal");

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const placeCaretAfter = (el) => {
      const titleBox = title.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      gsap.set(caret, {
        x: box.right - titleBox.left,
        y: box.top - titleBox.top + box.height * 0.06,
        height: box.height * 0.8,
      });
    };

    const lastChar = titleChars[titleChars.length - 1];
    const finish = () => {
      placeCaretAfter(lastChar);
      caret.classList.add("is-blinking");
      gsap.to(reveals, {
        autoAlpha: 1,
        y: 0,
        duration: 1.2,
        ease: "expo.out",
        stagger: 0.08,
      });
    };

    if (reduceMotion) {
      [...titleChars, ...labelChars].forEach((c) => c.classList.add("is-resolved"));
      gsap.set(caret, { autoAlpha: 1 });
      gsap.set(reveals, { autoAlpha: 1, y: 0 });
      placeCaretAfter(lastChar);
      caret.classList.add("is-blinking");
      return;
    }

    gsap.set(reveals, { autoAlpha: 0, y: 24 });

    let cancelled = false;
    let stopLabels = () => {};
    let stopTitle = () => {};

    const start = () => {
      if (cancelled) return;
      // Start on a fresh frame so the first visible frame is the start state
      requestAnimationFrame(() => {
        if (cancelled) return;
        gsap.set(caret, { autoAlpha: 1 });
        placeCaretAfter(titleChars[0]);
        gsap.set(caret, { x: 0 });

        stopLabels = runDecode(labelChars, {
          delay: 0.2,
          stagger: 0.012,
          scramble: 0.25,
          step: 0.05,
        });

        stopTitle = runDecode(titleChars, {
          delay: 0.5,
          stagger: 0.07,
          scramble: 0.45,
          step: 0.065,
          onFront: placeCaretAfter,
          onDone: finish,
        });
      });
    };

    // Wait for the web fonts so letters don't change shape mid-animation
    // (capped, so a slow font server never blocks the hero).
    Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise((r) => setTimeout(r, 1500)),
    ]).then(start);

    const onResize = () => placeCaretAfter(lastChar);
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      stopLabels();
      stopTitle();
      window.removeEventListener("resize", onResize);
      gsap.killTweensOf(reveals);
    };
  }, []);

  return (
    <section ref={rootRef} className="hero-code" id="top">
      <HeroPortrait />
      <HeroWipe />

      <div className="hc-labels">
        {LABELS.map((label) => (
          <span key={label} className="hc-label">
            <span className="hc-bracket">[</span>
            <DecodeText text={label} />
            <span className="hc-bracket">]</span>
          </span>
        ))}
      </div>

      <h1 className="hc-title" aria-label={TITLE_LINES.join(" ")}>
        <span aria-hidden="true">
          {TITLE_LINES.map((line) => (
            <span key={line} className="hc-line">
              <DecodeText text={line} />
            </span>
          ))}
        </span>
        <span className="hc-caret" aria-hidden="true" />
      </h1>

      <div className="hc-bottom">
        <p className="hc-intro hc-reveal">
          Precise, crafted websites and digital products — designed and built
          by one person, from the first sketch to the final line of code.
        </p>

        <div className="hc-actions hc-reveal">
          <a className="hc-btn hc-btn-primary" href="#work">
            View selected work <span aria-hidden="true">↓</span>
          </a>
          <Link className="hc-btn hc-btn-ghost" href="/contact">
            Start a project <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
