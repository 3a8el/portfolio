"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { GLYPHS, prefersReducedMotion } from "@/lib/decode";

/*
 * Last section → fixed footer: "the page dissolves into code".
 * Place as the LAST child of <main>. It overlaps the footer-revealer
 * (negative margin), painting the page's cream over the footer; as it
 * scrolls up, cells break from the bottom edge upwards — cream → orange
 * code cell cycling the signature glyphs → gone — revealing the dark
 * footer beneath. Scrubbed: scrolling back rebuilds the page.
 */

const CREAM = "#f0f0e6"; // = --base-100 (the globe section background)
const ORANGE = "#ff6426";
const INK = "#0f0f0f";

const SPREAD = 0.3;
const CELL_LIFE = 0.18;
const SNAP_PART = 0.55;

export default function PixelExit() {
  const ref = useRef(null);

  useEffect(() => {
    const wrap = ref.current;
    const canvas = wrap.querySelector("canvas");
    if (prefersReducedMotion()) {
      wrap.style.display = "none";
      return;
    }

    const ctx = canvas.getContext("2d");
    let cells = [];
    let cellSize = 32;
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    let progress = 0;

    const build = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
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
          // the bottom edge breaks first and the dissolve eats upwards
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
      if (progress >= 1) return;

      ctx.font = `500 ${Math.round(cellSize * 0.5)}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const cell of cells) {
        const local = (progress - cell.start) / CELL_LIFE;
        if (local >= 1) continue; // gone: the footer shows through

        const x = cell.c * cellSize;
        const y = cell.r * cellSize;

        if (local <= 0) {
          ctx.fillStyle = CREAM;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
        } else if (local < SNAP_PART) {
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          ctx.fillStyle = INK;
          ctx.fillText(
            GLYPHS[(cell.seed + Math.floor(local * 8)) % GLYPHS.length],
            x + cellSize / 2,
            y + cellSize / 2,
          );
        } else {
          const t = (local - SNAP_PART) / (1 - SNAP_PART);
          ctx.globalAlpha = Math.pow(1 - t, 3);
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          ctx.globalAlpha = 1;
        }
      }
    };

    build();

    const st = ScrollTrigger.create({
      trigger: wrap,
      start: "top bottom", // starts as soon as the page's end enters
      end: "top top", // fully dissolved when the footer is fully revealed
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progress = self.progress;
        draw();
      },
      onRefresh: (self) => {
        progress = self.progress;
        build();
      },
    });

    return () => st.kill();
  }, []);

  return (
    <div ref={ref} className="px-exit" aria-hidden="true">
      <canvas />
    </div>
  );
}
