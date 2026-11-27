"use client";


import Link from "next/link";import { useRef } from "react";
import { DecodeText } from "@/lib/decode";
import { useReveal } from "@/lib/useReveal";
import SectionHead from "@/components/SectionHead";
import PixelReveal from "@/components/PixelReveal";

/*
 * About page sections after the portrait. All copy is placeholder (✏️).
 * Rhythm: Story (cream) → Principles + Toolkit (dark) → Changelog + CTA (cream)
 */

// ---------------------------------------------------------------- Story
const FACTS = [
  ["Based in", "Egypt"],
  ["Experience", "X+ years"],
  ["Focus", "Web · Product · Motion"],
  ["Languages", "Arabic · English"],
  ["Availability", "Open for new projects"],
];

export function AboutStory() {
  const ref = useRef(null);
  useReveal(ref);

  return (
    <section ref={ref} className="ab-story">
      <SectionHead label="Story" title="Designer first, builder by necessity" />

      <div className="ab-story-grid">
        <div className="ab-story-text">
          <p className="ab-story-lead" data-reveal>
            I started as a designer who kept losing details in hand-off —
            so I learned to build them myself.
          </p>
          <p data-reveal data-delay="0.08">
            Placeholder paragraph: where you come from, what got you into
            design and code, and the kind of work that excites you now.
          </p>
          <p data-reveal data-delay="0.16">
            Placeholder paragraph: who you work with today, how you like to
            collaborate, and what clients can expect from working with you.
          </p>
        </div>

        <dl className="ab-facts">
          {FACTS.map(([k, v]) => (
            <div key={k} className="ab-fact">
              <span className="ab-fact-rule" data-rule />
              <dt>{k}</dt>
              <dd data-decode>
                <DecodeText text={v} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Principles
const PRINCIPLES = [
  {
    title: "Design in the browser",
    text: "Real type, real motion, real screens — decisions are made where people will actually see them.",
  },
  {
    title: "Details survive",
    text: "Because I build what I design, nothing gets lost between the mock-up and the live site.",
  },
  {
    title: "Motion with a reason",
    text: "Every animation explains something: where you are, what changed, what to do next.",
  },
  {
    title: "Fewer, better things",
    text: "One clear idea per page, executed precisely, beats ten features done halfway.",
  },
];

// ---------------------------------------------------------------- Toolkit
const TOOLKIT = [
  { group: "Design", tools: ["Figma", "Art direction", "Design systems", "Prototyping"] },
  { group: "Development", tools: ["Next.js", "React", "TypeScript", "Node"] },
  { group: "Motion", tools: ["GSAP", "Lenis", "Canvas", "WebGL"] },
  { group: "Ship", tools: ["Git", "Vercel", "Headless CMS", "Analytics"] },
];

export function AboutPrinciples() {
  const ref = useRef(null);
  useReveal(ref);

  return (
    <section ref={ref} className="ab-dark">
      {/* cream → dark: the story section breaks up into code */}
      <PixelReveal cover="#f0f0e6" />

      <SectionHead label="Principles" title="How I work" count={PRINCIPLES.length} start="top 45%" />

      <ol className="ab-principles">
        {PRINCIPLES.map((p, i) => (
          <li key={p.title} className="ab-principle">
            <span className="ab-principle-rule" data-rule />
            <span className="ab-principle-num">{String(i + 1).padStart(2, "0")}</span>
            <h3 data-reveal>{p.title}</h3>
            <p data-reveal data-delay="0.08">{p.text}</p>
          </li>
        ))}
      </ol>

      <div className="ab-toolkit">
        <SectionHead label="Toolkit" title="What I build with" />
        <div className="ab-toolkit-grid">
          {TOOLKIT.map((g) => (
            <div key={g.group} className="ab-tool-group">
              <span className="ab-tool-rule" data-rule />
              <h4 data-reveal>{g.group}</h4>
              <ul>
                {g.tools.map((t) => (
                  <li key={t} className="ab-tool" data-decode data-stagger="0.015">
                    <DecodeText text={t} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Changelog
const CHANGELOG = [
  {
    version: "v2026",
    title: "Independent",
    role: "Designer & developer",
    text: "Designing and building sites and products for founders across Egypt, the Gulf and West Africa.",
  },
  {
    version: "v2024",
    title: "Studio name",
    role: "Senior designer",
    text: "Led web and motion work for brand launches; started prototyping everything in code.",
  },
  {
    version: "v2021",
    title: "Company name",
    role: "UI / UX designer",
    text: "Product design for web and mobile apps; built the first design system.",
  },
  {
    version: "v2019",
    title: "Hello, world",
    role: "First client site",
    text: "The first project designed and built end to end — and the start of everything above.",
  },
];

export function AboutChangelog() {
  const ref = useRef(null);
  useReveal(ref);

  return (
    <section ref={ref} className="ab-changelog">
      {/* dark → cream: the code compiles back into design */}
      <PixelReveal />

      <SectionHead label="Experience" title="Changelog" count={CHANGELOG.length} start="top 45%" />

      <ol className="ab-log">
        {CHANGELOG.map((e) => (
          <li key={e.version} className="ab-log-entry">
            <span className="ab-log-rule" data-rule />
            <span className="ab-log-version" data-decode>
              <DecodeText text={e.version} />
            </span>
            <div className="ab-log-body">
              <h3 data-reveal>
                {e.title}
                <span className="sv-caret" aria-hidden="true" />
              </h3>
              <p className="ab-log-role" data-reveal data-delay="0.05">{e.role}</p>
              <p className="ab-log-text" data-reveal data-delay="0.1">{e.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="sv-cta ab-cta" data-reveal>
        <p className="sv-cta-text">Want to work together?</p>
        <Link className="hc-btn hc-btn-primary" href="/contact">
          Start a project <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
