import { gsap } from "@/lib/gsap";

/*
 * Shared "decode" effect — the site's core motion: snap, then settle.
 *  - snap:   a letter starts as a code cell cycling signature glyphs in hard steps
 *  - settle: it resolves into the real letter (CSS transition on .is-resolved)
 * Styles live in globals.css under .dc-word / .dc-char / .dc-glyph.
 */

// Signature character set used while things are "decoding"
export const GLYPHS = "3a8el";

export const randomGlyph = () =>
  GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

// Renders text as words > chars so lines only break between words.
export function DecodeText({ text, className = "" }) {
  return text.split(" ").map((word, w, words) => (
    <span key={w} className="dc-word">
      {[...word].map((ch, c) => (
        <span key={c} className={`dc-char ${className}`}>
          {ch}
          <span className="dc-glyph" aria-hidden="true" />
        </span>
      ))}
      {w < words.length - 1 ? " " : null}
    </span>
  ));
}

/*
 * Drives the decode on a set of .dc-char elements using the GSAP ticker.
 * Returns a cleanup function.
 */
export function runDecode(
  chars,
  { delay = 0, stagger = 0.045, scramble = 0.4, step = 0.06, onFront, onDone } = {},
) {
  const startTime = gsap.ticker.time + delay;
  const state = chars.map((el, i) => ({
    el,
    glyph: el.querySelector(".dc-glyph"),
    start: startTime + i * stagger,
    lastStep: -1,
    phase: "wait",
  }));

  const tick = (time) => {
    let front = null;
    let resolvedCount = 0;

    for (const s of state) {
      if (s.phase === "done") {
        resolvedCount++;
        continue;
      }
      const t = time - s.start;
      if (t < 0) continue;

      if (t < scramble) {
        if (s.phase === "wait") {
          s.phase = "scramble";
          s.el.classList.add("is-scrambling");
        }
        // Hard-stepped character swaps: the "snap".
        const stepIndex = Math.floor(t / step);
        if (stepIndex !== s.lastStep) {
          s.lastStep = stepIndex;
          s.glyph.textContent = randomGlyph();
        }
        front = s.el;
      } else {
        s.phase = "done";
        s.el.classList.remove("is-scrambling");
        s.el.classList.add("is-resolved"); // CSS transition does the "settle"
        resolvedCount++;
        front = s.el;
      }
    }

    if (front && onFront) onFront(front);
    if (resolvedCount === state.length) {
      gsap.ticker.remove(tick);
      onDone?.();
    }
  };

  gsap.ticker.add(tick);
  return () => gsap.ticker.remove(tick);
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
