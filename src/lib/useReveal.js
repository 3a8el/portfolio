"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { runDecode, prefersReducedMotion } from "@/lib/decode";

/*
 * Shared scroll reveals in the site's motion language (snap, then settle).
 * Mark elements inside `ref` with:
 *   data-reveal         → settles up into place (expo.out)
 *   data-rule           → a divider line that draws in hard steps (snap)
 *   data-decode         → its <DecodeText> characters decode
 * Each element animates once, when it enters the screen.
 */
export function useReveal(ref) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const reveals = [...root.querySelectorAll("[data-reveal]")];
    const rules = [...root.querySelectorAll("[data-rule]")];
    const decodes = [...root.querySelectorAll("[data-decode]")];

    if (prefersReducedMotion()) {
      decodes.forEach((el) =>
        el.querySelectorAll(".dc-char").forEach((c) => c.classList.add("is-resolved")),
      );
      return;
    }

    const cleanups = [];
    const once = (el, onEnter, start = "top 85%") => {
      const st = ScrollTrigger.create({ trigger: el, start, once: true, onEnter });
      cleanups.push(() => st.kill());
    };

    gsap.set(reveals, { autoAlpha: 0, y: 28 });
    reveals.forEach((el) =>
      once(el, () =>
        gsap.to(el, { autoAlpha: 1, y: 0, duration: 1.1, ease: "expo.out", delay: Number(el.dataset.delay || 0) }),
      ),
    );

    gsap.set(rules, { scaleX: 0, transformOrigin: "left center" });
    rules.forEach((el) =>
      once(el, () => gsap.to(el, { scaleX: 1, duration: 0.5, ease: "steps(14)" }), "top 90%"),
    );

    decodes.forEach((el) =>
      once(el, () =>
        cleanups.push(
          runDecode([...el.querySelectorAll(".dc-char")], {
            delay: Number(el.dataset.delay || 0),
            stagger: Number(el.dataset.stagger || 0.02),
            scramble: 0.25,
            step: 0.05,
          }),
        ),
      ),
    );

    return () => {
      cleanups.forEach((fn) => fn());
      gsap.killTweensOf([...reveals, ...rules]);
    };
  }, [ref]);
}
