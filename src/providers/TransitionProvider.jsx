"use client";

import { useEffect, useRef } from "react";
import { TransitionRouter } from "next-transition-router";
import { GLYPHS, runDecode, prefersReducedMotion } from "@/lib/decode";

/*
 * Page transition — "the page is rewritten in code".
 *  out:  cells spread from where you clicked — orange code cells cycling
 *        the signature glyphs (snap) that settle into ink (settle)
 *  hold: the destination's name decodes in the centre of the ink
 *  in:   the ink breaks back into orange cells and clears from the same
 *        point, revealing the new page
 */

const ORANGE = [255, 100, 38];
const INK = [15, 15, 15];
const ORANGE_CSS = "#ff6426";
const INK_CSS = "#0f0f0f";

const COVER_MS = 750; // out
const HOLD_MS = 520; // name decodes
const REVEAL_MS = 750; // in
const SPREAD = 0.22; // raggedness of the wave front
const LIFE = 0.34; // portion of the wave each cell spends changing
const SNAP = 0.5; // of a cell's life: time as an orange code cell

const LABELS = { "/": "Home", "/about": "About", "/gallery": "Gallery", "/contact": "Contact" };
const labelFor = (path = "/") => {
  const clean = path.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  if (LABELS[clean]) return LABELS[clean];
  const seg = clean.split("/").filter(Boolean).pop() || "Home";
  return seg.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
};

const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

export default function TransitionProvider({ children }) {
  const canvasRef = useRef(null);
  const labelRef = useRef(null);
  const engine = useRef({});

  useEffect(() => {
    const canvas = canvasRef.current;
    const label = labelRef.current;
    const ctx = canvas.getContext("2d");
    const origin = { x: 0.5, y: 0.5 }; // last click, as a fraction of the screen

    // remember where the visitor clicked: the transition grows from there
    const onPointer = (e) => {
      origin.x = e.clientX / window.innerWidth;
      origin.y = e.clientY / window.innerHeight;
    };
    window.addEventListener("pointerdown", onPointer, true);

    let cells = [];
    let cell = 40, cols = 0, rows = 0, dpr = 1, W = 0, H = 0;
    let raf = null;

    const build = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cell = W < 700 ? 24 : 40;
      cols = Math.ceil(W / cell);
      rows = Math.ceil(H / cell);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const ox = origin.x * W, oy = origin.y * H;
      // farthest corner from the click = the end of the wave
      const maxD = Math.max(
        Math.hypot(ox, oy), Math.hypot(W - ox, oy), Math.hypot(ox, H - oy), Math.hypot(W - ox, H - oy),
      );
      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const d = Math.hypot(c * cell + cell / 2 - ox, r * cell + cell / 2 - oy) / maxD;
          cells.push({
            c, r,
            start: d * (1 - LIFE - SPREAD) + Math.random() * SPREAD,
            seed: (Math.random() * 97) | 0,
          });
        }
      }
    };

    // phase "cover": empty → orange code → ink. phase "reveal": ink → orange code → empty
    const draw = (p, phase) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = `500 ${Math.round(cell * 0.45)}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const k of cells) {
        const local = (p - k.start) / LIFE;
        const x = k.c * cell, y = k.r * cell;
        let fill = null, glyph = false;

        if (phase === "cover") {
          if (local <= 0) continue;
          if (local < SNAP) { fill = ORANGE_CSS; glyph = true; }
          else if (local < 1) fill = mix(ORANGE, INK, (local - SNAP) / (1 - SNAP));
          else fill = INK_CSS;
        } else {
          if (local <= 0) fill = INK_CSS;
          else if (local < SNAP) { fill = ORANGE_CSS; glyph = true; }
          else if (local < 1) {
            ctx.globalAlpha = 1 - (local - SNAP) / (1 - SNAP);
            fill = ORANGE_CSS;
          } else continue;
        }

        ctx.fillStyle = fill;
        ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        ctx.globalAlpha = 1;
        if (glyph) {
          ctx.fillStyle = INK_CSS;
          ctx.fillText(GLYPHS[(k.seed + Math.floor(local * 8)) % GLYPHS.length], x + cell / 2, y + cell / 2);
        }
      }
    };

    const animate = (ms, phase, done) => {
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, Math.max(0, (now - t0) / ms));
        draw(p, phase);
        if (p < 1) raf = requestAnimationFrame(tick);
        else done?.();
      };
      raf = requestAnimationFrame(tick);
    };

    // destination name, decoded with the site's decode effect
    let stopDecode = null;
    const showLabel = (text) => {
      label.innerHTML = "";
      text.split(" ").forEach((word, w, words) => {
        const ws = document.createElement("span");
        ws.className = "dc-word";
        [...word].forEach((ch) => {
          const cs = document.createElement("span");
          cs.className = "dc-char";
          cs.textContent = ch;
          const g = document.createElement("span");
          g.className = "dc-glyph";
          g.setAttribute("aria-hidden", "true");
          cs.appendChild(g);
          ws.appendChild(cs);
        });
        label.appendChild(ws);
        if (w < words.length - 1) label.appendChild(document.createTextNode(" "));
      });
      label.style.opacity = "1";
      stopDecode?.();
      stopDecode = runDecode([...label.querySelectorAll(".dc-char")], { stagger: 0.045, scramble: 0.28, step: 0.05 });
    };

    let timer = null;
    const reduce = prefersReducedMotion();

    engine.current.leave = (next, to) => {
      canvas.style.pointerEvents = "auto";
      build();
      if (reduce) {
        draw(1, "cover");
        next();
        return;
      }
      animate(COVER_MS, "cover", () => {
        showLabel(labelFor(to));
        timer = setTimeout(next, HOLD_MS);
      });
    };

    engine.current.enter = (next) => {
      if (!cells.length) build(); // first load: nothing to reveal from
      const finish = () => {
        canvas.style.pointerEvents = "none";
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        next();
      };
      label.style.opacity = "0";
      if (reduce) return finish();
      animate(REVEAL_MS, "reveal", finish);
    };

    engine.current.cancel = () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };

    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      engine.current.cancel();
      stopDecode?.();
    };
  }, []);

  return (
    <TransitionRouter
      auto
      leave={(next, from, to) => {
        engine.current.leave?.(next, to);
        return () => engine.current.cancel?.();
      }}
      enter={(next) => {
        engine.current.enter?.(next);
        return () => engine.current.cancel?.();
      }}
    >
      <canvas ref={canvasRef} className="pt-canvas" aria-hidden="true" />
      <p ref={labelRef} className="pt-label" aria-hidden="true" />

      {children}
    </TransitionRouter>
  );
}
