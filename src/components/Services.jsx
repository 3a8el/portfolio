"use client";


import Link from "next/link";import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { DecodeText, runDecode, prefersReducedMotion } from "@/lib/decode";
import SectionHead from "@/components/SectionHead";
import PixelReveal from "@/components/PixelReveal";

/*
 * Home — Services. Quiet by design: content does the work.
 * Each row: divider draws in stepped (snap) → text settles up (settle)
 * → deliverable tags decode. Hover puts a blinking caret after the title.
 */

// ✏️ Edit your services here.
const SERVICES = [
  {
    title: "Web design & development",
    text: "Marketing sites and portfolios, designed and built end to end — one person from first sketch to launch.",
    tags: ["Art direction", "UI design", "Next.js", "CMS"],
  },
  {
    title: "Product & interface design",
    text: "Clear, usable interfaces for apps and dashboards, prototyped in real code so nothing gets lost in handoff.",
    tags: ["UX flows", "Design systems", "Prototyping"],
  },
  {
    title: "Motion & interaction",
    text: "Scroll stories, page transitions and micro-interactions that make an interface feel considered.",
    tags: ["GSAP", "Scroll", "Transitions", "WebGL"],
  },
  {
    title: "Digital brand systems",
    text: "Identities designed for screens first — type, colour and motion rules that hold up across every touchpoint.",
    tags: ["Identity", "Guidelines", "Templates"],
  },
];

export default function Services() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const rows = [...root.querySelectorAll(".sv-row")];
    const cta = root.querySelector(".sv-cta");
    const reduce = prefersReducedMotion();
    const cleanups = [];

    rows.forEach((row) => {
      const rule = row.querySelector(".sv-rule");
      const content = row.querySelectorAll(".sv-num, .sv-title, .sv-text");
      const tagChars = [...row.querySelectorAll(".sv-tags .dc-char")];

      if (reduce) {
        tagChars.forEach((c) => c.classList.add("is-resolved"));
        return;
      }

      gsap.set(rule, { scaleX: 0 });
      gsap.set(content, { autoAlpha: 0, y: 28 });

      const st = ScrollTrigger.create({
        trigger: row,
        start: "top 82%",
        once: true,
        onEnter: () => {
          const tl = gsap.timeline();
          // snap: the line draws in hard steps, like a progress bar
          tl.to(rule, { scaleX: 1, duration: 0.5, ease: "steps(14)" });
          // settle: text eases up softly
          tl.to(
            content,
            { autoAlpha: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.06 },
            0.25,
          );
          tl.call(
            () => cleanups.push(runDecode(tagChars, { stagger: 0.012, scramble: 0.22, step: 0.05 })),
            null,
            0.45,
          );
        },
      });
      cleanups.push(() => st.kill());
    });

    if (!reduce) {
      gsap.set(cta, { autoAlpha: 0, y: 28 });
      const st = ScrollTrigger.create({
        trigger: cta,
        start: "top 85%",
        once: true,
        onEnter: () =>
          gsap.to(cta, { autoAlpha: 1, y: 0, duration: 1.2, ease: "expo.out" }),
      });
      cleanups.push(() => st.kill());
    }

    return () => {
      cleanups.forEach((fn) => fn());
      gsap.killTweensOf(root.querySelectorAll("*"));
    };
  }, []);

  return (
    <section ref={rootRef} className="sv" id="services">
      <PixelReveal />
      <SectionHead
        label="Services"
        title="What I do"
        count={SERVICES.length}
        start="top 45%" /* decode once the pixel reveal has uncovered it */
      />

      <ol className="sv-list">
        {SERVICES.map((s, i) => (
          <li key={s.title} className="sv-row">
            <span className="sv-rule" aria-hidden="true" />
            <span className="sv-num">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="sv-title">
              {s.title}
              <span className="sv-caret" aria-hidden="true" />
            </h3>
            <p className="sv-text">{s.text}</p>
            <ul className="sv-tags">
              {s.tags.map((tag) => (
                <li key={tag} className="sv-tag">
                  <DecodeText text={tag} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <div className="sv-cta">
        <p className="sv-cta-text">Have a project in mind?</p>
        <Link className="hc-btn hc-btn-primary" href="/contact">
          Start a project <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
