"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { GLYPHS, prefersReducedMotion } from "@/lib/decode";

/*
 * Dark → light section hand-off: "the code compiles back into design".
 * Place as the first child of a light section that follows a dark one.
 * The top of the section starts covered in ink (seamless with the dark
 * section above); as it scrolls in, cells snap to orange code cells
 * cycling the signature glyphs, then clear away to reveal the section.
 * Scrubbed: scrolling back up re-covers it.
 */

const ORANGE = "#ff6426";
const INK = "#0f0f0f"; // = --base-300

const SPREAD = 0.3; // raggedness of the clearing edge
const CELL_LIFE = 0.18; // portion of progress each cell spends changing
const SNAP_PART = 0.55; // of a cell's life: time as an orange code cell

// `cover`: the colour of the section ABOVE (what the top of this section
// starts disguised as). Ink by default (dark → light); pass the cream
// (#f0f0e6) for a light → dark hand-off.
export default function PixelReveal({ cover = INK }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (prefersReducedMotion()) {
      canvas.style.display = "none";
      return;
    }

    const section = canvas.parentElement;
    const ctx = canvas.getContext("2d");
    let cells = [];
    let cellSize = 32;
    let cols = 0;
    let rows = 0;
    let dpr = 1;
    let progress = 0;

    const build = () => {
      const w = section.clientWidth;
      const h = Math.min(section.clientHeight, window.innerHeight);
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
          // bottom rows clear first: the design surfaces from beneath the code,
          // and the straight seam with the dark section above is never exposed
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
        if (local >= 1) continue; // cleared: section shows through

        const x = cell.c * cellSize;
        const y = cell.r * cellSize;

        if (local <= 0) {
          ctx.fillStyle = cover;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          continue;
        }

        if (local < SNAP_PART) {
          // snap: orange code cell, glyph stepped by scroll position
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          ctx.fillStyle = INK;
          ctx.fillText(
            GLYPHS[(cell.seed + Math.floor(local * 8)) % GLYPHS.length],
            x + cellSize / 2,
            y + cellSize / 2,
          );
        } else {
          // settle: the orange cell fades out, revealing the section
          const t = (local - SNAP_PART) / (1 - SNAP_PART);
          ctx.globalAlpha = 1 - (1 - Math.pow(1 - t, 3));
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          ctx.globalAlpha = 1;
        }
      }
    };

    build();

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top bottom", // section top enters the screen
      end: "top 15%", // section top near the top of the screen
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
  }, [cover]);

  return <canvas ref={canvasRef} className="px-reveal" aria-hidden="true" />;
}
