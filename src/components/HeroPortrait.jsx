"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

/*
 * Half-face ASCII portrait for the home hero.
 * Same story as the headline: every cell starts as an orange "code" cell
 * cycling the signature glyphs (snap), then settles into its final
 * character (settle). The sweep runs top → bottom across the face.
 */

const SRC = "/portrait.png";

// Crops in source-image pixels (portrait.png is 1600 × 2000), per screen size.
// cell = target character size in CSS px; black = tone that maps to the densest character.
const CROPS = {
  // Desktop: head + shoulders, ~2/3 of the face (cut just past the far eye)
  desktop: { x: 0, y: 100, w: 1040, h: 1550, cell: 7, black: 0.42 },
  // Mobile: lit half of the face only, face centre against the screen edge
  mobile: { x: 410, y: 170, w: 395, h: 1130, cell: 5, black: 0.3 },
};
const MOBILE_QUERY = "(max-width: 700px)";

// Light → dark. The densest characters are the signature "3a8el".
const RAMP = " .:-=lea38";
const GLYPHS = "3a8el";

const BG_THRESHOLD = 0.955; // brighter than this AND touching the edge = background
const LEVEL_WHITE = 0.97; // tones at/above this map to the lightest character
const INK = [15, 15, 15];
const ORANGE = "#ff6426";

const HOVER_RADIUS = 5;
const HOVER_LIFETIME = 420;

const easeSettle = gsap.parseEase("expo.out");

export default function HeroPortrait() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    const mobileMQ = window.matchMedia(MOBILE_QUERY);
    let crop = null; // set in resize() from the current screen size

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let cells = [];
    let cols = 0;
    let rows = 0;
    let cellSize = 0;
    let rafId = null;
    let destroyed = false;
    let animStart = 0;
    let animating = false;

    const img = new Image();
    img.src = SRC;

    // ---------- sampling ----------
    const buildGrid = () => {
      const aspect = crop.w / crop.h;
      cols = Math.round(rows * aspect);

      const sample = document.createElement("canvas");
      sample.width = cols;
      sample.height = rows;
      const sctx = sample.getContext("2d", { willReadFrequently: true });
      sctx.imageSmoothingQuality = "high";
      sctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, cols, rows);
      const data = sctx.getImageData(0, 0, cols, rows).data;

      const lum = new Float32Array(cols * rows);
      for (let i = 0; i < cols * rows; i++) {
        const o = i * 4;
        lum[i] =
          (data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114) / 255;
      }

      // Background = bright cells connected to the outer edge (flood fill),
      // so bright skin highlights inside the face are kept.
      const isBg = new Uint8Array(cols * rows);
      const stack = [];
      const pushIfBg = (c, r) => {
        if (c < 0 || r < 0 || c >= cols || r >= rows) return;
        const i = r * cols + c;
        if (isBg[i] || lum[i] < BG_THRESHOLD) return;
        isBg[i] = 1;
        stack.push(i);
      };
      for (let c = 0; c < cols; c++) {
        pushIfBg(c, 0);
        pushIfBg(c, rows - 1);
      }
      for (let r = 0; r < rows; r++) {
        pushIfBg(0, r);
        pushIfBg(cols - 1, r);
      }
      while (stack.length) {
        const i = stack.pop();
        const c = i % cols;
        const r = (i / cols) | 0;
        pushIfBg(c + 1, r);
        pushIfBg(c - 1, r);
        pushIfBg(c, r + 1);
        pushIfBg(c, r - 1);
      }

      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (isBg[i]) continue;
          // Levels + curve: stretch the lit skin tones so features read,
          // instead of fading into light dots.
          const level = Math.min(
            1,
            Math.max(0, (LEVEL_WHITE - lum[i]) / (LEVEL_WHITE - crop.black)),
          );
          const dark = Math.pow(level, 0.6);
          const idx = Math.min(
            RAMP.length - 1,
            Math.max(1, Math.round(dark * (RAMP.length - 1))),
          );
          cells.push({
            c,
            r,
            char: RAMP[idx],
            alpha: 0.5 + 0.5 * dark,
            // Sweep top → bottom with a little jitter
            start: (r / rows) * 1.5 + Math.random() * 0.25,
            glyph: GLYPHS[(Math.random() * GLYPHS.length) | 0],
            lastStep: -1,
            hoverUntil: 0,
          });
        }
      }
      cellMap = new Map(cells.map((cell) => [cell.r * cols + cell.c, cell]));
    };

    let cellMap = new Map();

    // ---------- sizing ----------
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const nextCrop = mobileMQ.matches ? CROPS.mobile : CROPS.desktop;
      const nextRows = Math.min(180, Math.max(80, Math.round(rect.height / nextCrop.cell)));
      if (nextRows !== rows || nextCrop !== crop || !cells.length) {
        rows = nextRows;
        crop = nextCrop;
        buildGrid();
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cellSize = rect.height / rows;
      const width = cellSize * cols;
      wrap.style.width = `${width}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `500 ${cellSize * 1.05}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      draw(performance.now());
    };

    // ---------- drawing ----------
    const SCRAMBLE = 0.35;
    const SETTLE = 0.7;
    const STEP = 0.07;

    const draw = (now) => {
      const t = animating ? (now - animStart) / 1000 : Infinity;
      const w = cellSize * cols;
      ctx.clearRect(0, 0, w, cellSize * rows);

      let pending = false;
      for (const cell of cells) {
        const local = t - cell.start;
        const x = cell.c * cellSize;
        const y = cell.r * cellSize;
        const cx = x + cellSize / 2;
        const cy = y + cellSize / 2 + cellSize * 0.04;

        if (local < 0) {
          pending = true;
          continue;
        }

        const hovered = cell.hoverUntil > now;

        if (local < SCRAMBLE || hovered) {
          // "Code" phase: orange cell, stepped signature glyph
          if (local < SCRAMBLE) {
            pending = true;
            const step = Math.floor(local / STEP);
            if (step !== cell.lastStep) {
              cell.lastStep = step;
              cell.glyph = GLYPHS[(Math.random() * GLYPHS.length) | 0];
            }
          }
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cellSize + 0.5, cellSize + 0.5);
          ctx.fillStyle = "#0f0f0f";
          ctx.fillText(hovered && local >= SCRAMBLE ? cell.char : cell.glyph, cx, cy);
          if (hovered) pending = true;
          continue;
        }

        // "Design" phase: settle from orange into ink
        const p = Math.min(1, (local - SCRAMBLE) / SETTLE);
        if (p < 1) pending = true;
        const e = easeSettle(p);
        const r = Math.round(255 + (INK[0] - 255) * e);
        const g = Math.round(100 + (INK[1] - 100) * e);
        const b = Math.round(38 + (INK[2] - 38) * e);
        ctx.fillStyle = `rgba(${r},${g},${b},${cell.alpha})`;
        ctx.fillText(cell.char, cx, cy);
      }
      return pending;
    };

    const loop = (now) => {
      if (destroyed) return;
      const pending = draw(now);
      rafId = pending ? requestAnimationFrame(loop) : null;
    };

    const kick = () => {
      if (rafId == null && !destroyed) rafId = requestAnimationFrame(loop);
    };

    // ---------- hover ----------
    const onMove = (e) => {
      if (!cells.length) return;
      const rect = canvas.getBoundingClientRect();
      const col = Math.floor((e.clientX - rect.left) / cellSize);
      const row = Math.floor((e.clientY - rect.top) / cellSize);
      if (col < -HOVER_RADIUS || col > cols + HOVER_RADIUS) return;
      if (row < -HOVER_RADIUS || row > rows + HOVER_RADIUS) return;

      const now = performance.now();
      // light a short random walk of cells near the pointer
      let c = col;
      let r = row;
      const steps = 4 + ((Math.random() * 8) | 0);
      for (let s = 0; s < steps; s++) {
        const cell = cellMap.get(r * cols + c);
        if (cell) cell.hoverUntil = now + HOVER_LIFETIME + s * 12;
        c += ((Math.random() * 3) | 0) - 1;
        r += ((Math.random() * 3) | 0) - 1;
      }
      kick();
    };

    // ---------- start ----------
    const start = () => {
      if (destroyed) return;
      resize();
      animStart = performance.now() + (reduceMotion ? -100000 : 700);
      animating = true;
      kick();
      window.addEventListener("resize", onResize);
      window.addEventListener("mousemove", onMove);
    };

    const onResize = () => resize();

    const fontsReady = Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
    const imgReady = img.decode ? img.decode().catch(() => {}) : new Promise((r) => (img.onload = r));
    Promise.all([fontsReady, imgReady]).then(start);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  return (
    <div ref={wrapRef} className="hc-portrait" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
