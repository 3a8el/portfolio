"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/decode";
import SectionHead from "@/components/SectionHead";

/*
 * Home — Process: "From sketch to code".
 * The signature moment: "I design with code" shown, not told.
 * The stage pins while a cream artboard evolves through five steps,
 * scrubbed by scroll: brief → wireframe → design → code → live.
 * Motion language: stepped reveals (snap) that land softly (settle).
 */

// ✏️ Step copy
const STEPS = [
  { title: "Brief", text: "We define the goal, the audience and what success looks like." },
  { title: "Structure", text: "Wireframes in the browser — layout and flow before any polish." },
  { title: "Design", text: "Type, colour, imagery and motion: the visual system takes shape." },
  { title: "Code", text: "I build it myself, so the details survive. No hand-off, no compromise." },
  { title: "Launch", text: "Tested, fast and live — then refined with real data." },
];

const BRIEF = [
  "> brief.md",
  "goal:      a site that converts",
  "audience:  founders & studios",
  "tone:      precise, crafted",
  "deadline:  6 weeks",
];

// Mock page blocks, shared by the wireframe and design layers (percent boxes)
const BLOCKS = {
  nav: { left: 5, top: 6, width: 90, height: 6, label: "NAV" },
  title: { left: 5, top: 20, width: 50, height: 24, label: "H1" },
  sub: { left: 5, top: 47, width: 36, height: 7, label: "P" },
  button: { left: 5, top: 58, width: 17, height: 7, label: "BUTTON" },
  image: { left: 61, top: 20, width: 34, height: 45, label: "IMG" },
  card1: { left: 5, top: 73, width: 28.3, height: 20, label: "CARD" },
  card2: { left: 35.85, top: 73, width: 28.3, height: 20, label: "CARD" },
  card3: { left: 66.7, top: 73, width: 28.3, height: 20, label: "CARD" },
};

const box = (b) => ({
  left: `${b.left}%`,
  top: `${b.top}%`,
  width: `${b.width}%`,
  height: `${b.height}%`,
});

export default function Process() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const stage = root.querySelector(".pr-stage");
    const steps = [...root.querySelectorAll(".pr-step")];
    const bar = root.querySelector(".pr-progress-fill");
    const q = (s) => root.querySelectorAll(s);

    const setActive = (i) =>
      steps.forEach((s, k) => s.classList.toggle("is-active", k === i));

    if (prefersReducedMotion()) {
      // Show the finished, launched state; no pin.
      gsap.set(q(".pr-brief, .pr-wire, .pr-code"), { autoAlpha: 0 });
      gsap.set(q(".pr-chrome, .pr-live"), { autoAlpha: 1 });
      setActive(STEPS.length - 1);
      return;
    }

    setActive(0);

    // ---------- initial states ----------
    const hidden = "inset(0% 100% 0% 0%)"; // clipped from the right
    const shown = "inset(0% 0% 0% 0%)";
    gsap.set(q(".pr-brief-line"), { clipPath: hidden });
    gsap.set(q(".pr-wire-block"), { clipPath: hidden });
    gsap.set(q(".pr-design-block"), { clipPath: hidden });
    gsap.set(q(".pr-code"), { xPercent: -101 });
    gsap.set(q(".pr-code-line"), { clipPath: hidden });
    // chrome takes no space until launch, then grows in and pushes the page down
    gsap.set(q(".pr-chrome"), { height: 0, autoAlpha: 0 });
    gsap.set(q(".pr-live"), { autoAlpha: 0, scale: 0.8 });

    // Each step occupies 1 unit of the timeline
    const tl = gsap.timeline({ defaults: { ease: "none" } });

    // 01 Brief — lines type out in hard steps
    q(".pr-brief-line").forEach((line, i) => {
      tl.to(line, { clipPath: shown, ease: `steps(${line.textContent.length})`, duration: 0.14 }, 0.05 + i * 0.13);
    });

    // 02 Structure — brief fades, wireframe draws in
    tl.to(q(".pr-brief"), { autoAlpha: 0, duration: 0.2 }, 1.0);
    tl.to(q(".pr-wire-block"), { clipPath: shown, ease: "steps(6)", duration: 0.18, stagger: 0.07 }, 1.1);

    // 03 Design — blocks fill in with stepped wipes, wireframe recedes
    tl.to(q(".pr-design-block"), { clipPath: shown, ease: "steps(8)", duration: 0.22, stagger: 0.07 }, 2.05);
    tl.to(q(".pr-wire"), { autoAlpha: 0, duration: 0.25 }, 2.6);

    // 04 Code — panel slides over, JSX types out
    tl.to(q(".pr-code"), { xPercent: 0, ease: "expo.out", duration: 0.35 }, 3.0);
    q(".pr-code-line").forEach((line, i) => {
      tl.to(line, { clipPath: shown, ease: `steps(${Math.max(4, line.textContent.length)})`, duration: 0.1 }, 3.15 + i * 0.08);
    });

    // 05 Launch — code slides away, browser chrome drops in, goes live
    tl.to(q(".pr-code"), { xPercent: -101, ease: "expo.in", duration: 0.3 }, 4.0);
    tl.to(q(".pr-chrome"), { height: "2.4rem", autoAlpha: 1, ease: "expo.out", duration: 0.35 }, 4.15);
    tl.to(q(".pr-live"), { autoAlpha: 1, scale: 1, ease: "back.out(2)", duration: 0.2 }, 4.45);
    tl.to({}, { duration: 0.35 }, 4.65); // hold the finished state a moment

    const st = ScrollTrigger.create({
      trigger: stage,
      start: "top top",
      end: () => `+=${window.innerHeight * 3.5}`,
      pin: true,
      scrub: 0.6,
      animation: tl,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const t = self.progress * tl.duration();
        setActive(Math.min(STEPS.length - 1, Math.floor(t)));
        // stepped progress bar: snaps per step
        bar.style.transform = `scaleY(${Math.min(STEPS.length, Math.floor(t) + 1) / STEPS.length})`;
      },
    });

    return () => {
      st.kill();
      tl.kill();
    };
  }, []);

  return (
    <section ref={rootRef} className="pr" id="process">
      <SectionHead label="Process" title="From sketch to code" count={STEPS.length} />

      <div className="pr-stage">
        <div className="pr-steps-wrap">
        <span className="pr-progress" aria-hidden="true">
          <span className="pr-progress-fill" />
        </span>
        <ol className="pr-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="pr-step">
              <span className="pr-step-num">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="pr-step-title">{s.title}</h3>
                <p className="pr-step-text">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        </div>

        <div className="pr-artboard" aria-hidden="true">
          {/* 05 browser chrome */}
          <div className="pr-chrome">
            <span className="pr-dots">
              <i /><i /><i />
            </span>
            <span className="pr-url">yourproject.com</span>
            <span className="pr-live">● Live</span>
          </div>

          <div className="pr-page">
            {/* 03 design */}
            <div className="pr-design">
              <div className="pr-design-block pr-d-nav" style={box(BLOCKS.nav)}>
                <span>Studio</span>
                <span className="pr-d-links">
                  <i /><i /><i />
                </span>
              </div>
              <div className="pr-design-block pr-d-title" style={box(BLOCKS.title)}>
                Make it feel effortless.
              </div>
              <div className="pr-design-block pr-d-sub" style={box(BLOCKS.sub)}>
                <i /><i />
              </div>
              <div className="pr-design-block pr-d-button" style={box(BLOCKS.button)}>
                Get started →
              </div>
              <div className="pr-design-block pr-d-image" style={box(BLOCKS.image)}>
                <img src="/gallery/img6.jpg" alt="" />
              </div>
              <div className="pr-design-block pr-d-card pr-d-card--ink" style={box(BLOCKS.card1)} />
              <div className="pr-design-block pr-d-card pr-d-card--orange" style={box(BLOCKS.card2)} />
              <div className="pr-design-block pr-d-card pr-d-card--line" style={box(BLOCKS.card3)} />
            </div>

            {/* 02 wireframe */}
            <div className="pr-wire">
              {Object.entries(BLOCKS).map(([key, b]) => (
                <div key={key} className="pr-wire-block" style={box(b)}>
                  <span>{b.label}</span>
                </div>
              ))}
            </div>

            {/* 01 brief */}
            <div className="pr-brief">
              {BRIEF.map((line) => (
                <p key={line} className="pr-brief-line">{line}</p>
              ))}
            </div>

            {/* 04 code */}
            <div className="pr-code">
              <p className="pr-code-line"><b>{"<Hero>"}</b></p>
              <p className="pr-code-line">{"  "}<b>{"<h1>"}</b>Make it feel effortless.<b>{"</h1>"}</b></p>
              <p className="pr-code-line">{"  "}<b>{"<Button"}</b> <em>variant</em>=<s>&quot;primary&quot;</s> <b>{"/>"}</b></p>
              <p className="pr-code-line">{"  "}<b>{"<Image"}</b> <em>src</em>=<s>{"{cover}"}</s> <b>{"/>"}</b></p>
              <p className="pr-code-line"><b>{"</Hero>"}</b></p>
              <p className="pr-code-line">&nbsp;</p>
              <p className="pr-code-line"><b>{"<Grid"}</b> <em>cols</em>=<s>{"{3}"}</s><b>{">"}</b></p>
              <p className="pr-code-line">{"  "}{"{cards.map(Card)}"}</p>
              <p className="pr-code-line"><b>{"</Grid>"}</b></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
