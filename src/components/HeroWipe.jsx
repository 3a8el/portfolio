"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { GLYPHS, prefersReducedMotion } from "@/lib/decode";

/*
 * Hero → Selected work transition: "the page gets rewritten in code".
 * The hero pins for one screen of scroll while a pixel grid takes over
 * from the bottom up. Leading edge = orange code cells cycling the
 * signature glyphs (snap); behind it, cells settle into ink — the exact
 * background of the next section, so the hand-off is seamless.
 * Fully scrubbed: scroll back and it rewinds.
 */

const ORANGE = [255, 100, 38];
const INK = [15, 15, 15];
const ORANGE_CSS = "#ff6426";
const INK_CSS = "#0f0f0f"; // = --base-300, the Selected work background

const PIN_LENGTH = 0.5; // screens of scroll the hero holds still
const WIPE_LENGTH = 1.5; // screens of scroll the takeover lasts (= hold + hero scrolling out, so the front stays on screen)
const SPREAD = 0.22; // how "ragged" the front edge is (0 = straight line)
const CELL_LIFE = 0.16; // portion of the progress each cell spends changing
const SNAP_PART = 0.55; // of a cell's life: time spent as an orange code cell

const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

export default function HeroWipe() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;

    const canvas = canvasRef.current;
    const hero = canvas.closest(".hero-code");
    const content = hero.querySelectorAll(
      ".hc-labels, .hc-title, .hc-bottom, .hc-portrait",
    );
    const ctx = canvas.getContext("2d");

    let cells = [];
    let cellSize = 32;
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    let progress = 0;

    const build = () => {
      const w = hero.clientWidth;
      const h = hero.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cellSize = w < 700 ? 24 : 32;
      cols = Math.ceil(w / cellSize);
      rows = Math.ceil(h / cellSize);
      canvas.width = Math.round(cols * cellSize * dpr);
      canvas.height = Math.round(rows * cellSize * dpr);
      canvas.style.width = `${cols * cellSize}px`;
      canvas.style.height = `${rows * cellSize}px`;

      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // bottom rows start first; random spread makes a ragged, pixel front
          const fromBottom = 1 - r / Math.max(1, rows - 1);
          const start = fromBottom * (1 - CELL_LIFE - SPREAD) + Math.random() * SPREAD;
          cells.push({ c, r, start, seed: (Math.random() * 97) | 0 });
        }
      }
      draw();
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cols * cellSize, rows * cellSize);
      if (progress <= 0) return;

      ctx.font = `500 ${Math.round(cellSize * 0.5)}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const cell of cells) {
        const local = (progress - cell.start) / CELL_LIFE;
        if (local <= 0) continue;

        const x = cell.c * cellSize;
        const y = cell.r * cellSize;

        if (local >= 1) {
          ctx.fillStyle = INK_CSS;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          continue;
        }

        if (local < SNAP_PART) {
          // snap: orange code cell, glyph stepped by scroll position
          ctx.fillStyle = ORANGE_CSS;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          const step = Math.floor(local * 8);
          ctx.fillStyle = INK_CSS;
          ctx.fillText(
            GLYPHS[(cell.seed + step) % GLYPHS.length],
            x + cellSize / 2,
            y + cellSize / 2,
          );
        } else {
          // settle: orange cools into ink
          const t = (local - SNAP_PART) / (1 - SNAP_PART);
          ctx.fillStyle = mix(ORANGE, INK, 1 - Math.pow(1 - t, 3));
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
        }
      }
    };

    build();

    // 1) Hold the hero still for a moment
    const pin = ScrollTrigger.create({
      trigger: hero,
      start: "top top",
      end: () => `+=${window.innerHeight * PIN_LENGTH}`,
      pin: true,
      invalidateOnRefresh: true,
      onRefresh: build,
    });

    // 2) The takeover runs through the hold and finishes as the hero leaves,
    //    so the ink merges straight into the dark Selected work section.
    const tl = gsap.timeline({
      scrollTrigger: {
        // Absolute scroll positions: the hero is always at the top of the page,
        // and measuring from the (pinned) hero would start this after the hold.
        start: 0,
        end: () => window.innerHeight * WIPE_LENGTH,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          progress = self.progress;
          draw();
        },
      },
    });

    // Hero content sinks back slightly, as if it's being overwritten
    tl.to(content, { scale: 0.94, yPercent: -4, ease: "none", duration: 1 }, 0);

    return () => {
      pin.kill();
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set(content, { clearProps: "transform" });
    };
  }, []);

  return <canvas ref={canvasRef} className="hc-wipe" aria-hidden="true" />;
}
