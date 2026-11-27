"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { DecodeText, GLYPHS, runDecode, prefersReducedMotion } from "@/lib/decode";

/*
 * About — opening moment: "the person behind the code".
 * On the home page you are drawn in code. Here the code resolves into the
 * real photograph, cell by cell, as you scroll:
 *   ASCII character → orange code cell cycling "3a8el" (snap) → photo (settle)
 * The stage pins while it happens; scrolling back turns you into code again.
 */

const SRC = "/portrait.png"; // 1600 × 2000, white background
const CROP = { x: 80, y: 90, w: 1440, h: 1910 }; // head + shoulders, full face

const RAMP = " .:-=lea38";
const BG_THRESHOLD = 0.955;
const LEVEL_WHITE = 0.97;
const LEVEL_BLACK = 0.42;

const CREAM = "#f0f0e6";
const INK = "#0f0f0f";
const ORANGE = "#ff6426";

const SPREAD = 0.25;
const CELL_LIFE = 0.2;
const SNAP_PART = 0.45;

export default function AboutPortrait() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const stage = root.querySelector(".ap-stage");
    const wrap = root.querySelector(".ap-figure");
    const canvas = root.querySelector(".ap-canvas");
    const caption = root.querySelector(".ap-caption-state");
    const ctx = canvas.getContext("2d");
    const reduce = prefersReducedMotion();

    // ---- headline decode on load ----
    const titleChars = [...root.querySelectorAll(".ap-title .dc-char")];
    const labelChars = [...root.querySelectorAll(".ap-label .dc-char")];
    const leads = root.querySelectorAll(".ap-lead");
    const stops = [];
    if (reduce) {
      [...titleChars, ...labelChars].forEach((c) => c.classList.add("is-resolved"));
    } else {
      gsap.set(leads, { autoAlpha: 0, y: 24 });
      const fonts = Promise.race([
        document.fonts?.ready ?? Promise.resolve(),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      fonts.then(() => {
        stops.push(
          runDecode(labelChars, { delay: 0.2, stagger: 0.015, scramble: 0.25, step: 0.05 }),
          runDecode(titleChars, {
            delay: 0.4,
            stagger: 0.04,
            scramble: 0.35,
            step: 0.06,
            onDone: () =>
              gsap.to(leads, { autoAlpha: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.08 }),
          }),
        );
      });
    }

    // ---- portrait ----
    const img = new Image();
    img.src = SRC;
    const photo = document.createElement("canvas"); // cream-backed photo at canvas size

    let W = 0, H = 0, dpr = 1, cell = 8, cols = 0, rows = 0;
    let cells = [];
    let progress = 0;

    const build = () => {
      // available height = the figure's container minus the caption (which is
      // in the flow on mobile); measured from the container, not the canvas
      // box, so a resize can grow the portrait again
      const figureWrap = wrap.parentElement;
      const capEl = figureWrap.querySelector(".ap-caption");
      const inFlowCaption = getComputedStyle(capEl).position === "static" ? capEl.offsetHeight : 0;
      const rect = { height: figureWrap.clientHeight - inFlowCaption };
      if (!rect.height || !img.naturalWidth) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const narrow = window.innerWidth < 900;
      cell = narrow ? 6 : 8;
      // size from the available height, but never wider than the screen
      // (on tall, narrow phones the height-based width would overflow)
      const maxW = window.innerWidth - (narrow ? 32 : 64);
      H = rect.height;
      rows = Math.floor(H / cell);
      cols = Math.round(rows * (CROP.w / CROP.h));
      if (cols * cell > maxW) {
        cols = Math.floor(maxW / cell);
        rows = Math.round(cols / (CROP.w / CROP.h));
      }
      W = cols * cell;
      H = rows * cell;
      wrap.style.width = `${W}px`;
      wrap.style.height = `${H}px`;
      wrap.style.flex = "none";
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      // Photo layer: multiply onto cream so the white studio background
      // becomes the page colour (no white box around you)
      photo.width = canvas.width;
      photo.height = canvas.height;
      const pc = photo.getContext("2d");
      pc.fillStyle = CREAM;
      pc.fillRect(0, 0, photo.width, photo.height);
      pc.globalCompositeOperation = "multiply";
      pc.imageSmoothingQuality = "high";
      pc.drawImage(img, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, photo.width, photo.height);
      pc.globalCompositeOperation = "source-over";

      // ASCII layer: sample brightness per cell
      const s = document.createElement("canvas");
      s.width = cols;
      s.height = rows;
      const sc = s.getContext("2d", { willReadFrequently: true });
      sc.drawImage(img, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, cols, rows);
      const data = sc.getImageData(0, 0, cols, rows).data;
      const lum = new Float32Array(cols * rows);
      for (let i = 0; i < lum.length; i++) {
        lum[i] = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255;
      }
      // background = bright cells connected to the edge
      const isBg = new Uint8Array(cols * rows);
      const stack = [];
      const push = (c, r) => {
        if (c < 0 || r < 0 || c >= cols || r >= rows) return;
        const i = r * cols + c;
        if (isBg[i] || lum[i] < BG_THRESHOLD) return;
        isBg[i] = 1;
        stack.push(i);
      };
      for (let c = 0; c < cols; c++) { push(c, 0); push(c, rows - 1); }
      for (let r = 0; r < rows; r++) { push(0, r); push(cols - 1, r); }
      while (stack.length) {
        const i = stack.pop();
        const c = i % cols, r = (i / cols) | 0;
        push(c + 1, r); push(c - 1, r); push(c, r + 1); push(c, r - 1);
      }

      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const bg = !!isBg[i];
          const level = Math.min(1, Math.max(0, (LEVEL_WHITE - lum[i]) / (LEVEL_WHITE - LEVEL_BLACK)));
          const dark = Math.pow(level, 0.6);
          cells.push({
            c, r, bg,
            char: RAMP[Math.min(RAMP.length - 1, Math.max(1, Math.round(dark * (RAMP.length - 1))))],
            alpha: 0.5 + 0.5 * dark,
            // resolve sweeps top → bottom with a ragged front
            start: (r / Math.max(1, rows - 1)) * (1 - CELL_LIFE - SPREAD) + Math.random() * SPREAD,
            seed: (Math.random() * 97) | 0,
          });
        }
      }
      draw();
    };

    const draw = () => {
      if (!cells.length) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (progress >= 1) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(photo, 0, 0);
        return;
      }

      ctx.font = `500 ${Math.round(cell * 1.05)}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const pd = dpr * cell; // cell size in photo pixels

      for (const k of cells) {
        const x = k.c * cell, y = k.r * cell;
        const local = (progress - k.start) / CELL_LIFE;

        if (local <= 0) {
          if (k.bg) continue; // background: empty cream
          ctx.globalAlpha = k.alpha;
          ctx.fillStyle = INK;
          ctx.fillText(k.char, x + cell / 2, y + cell / 2 + cell * 0.04);
          ctx.globalAlpha = 1;
          continue;
        }

        if (local < SNAP_PART && !k.bg) {
          // snap: orange code cell
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
          ctx.fillStyle = INK;
          ctx.fillText(GLYPHS[(k.seed + Math.floor(local * 10)) % GLYPHS.length], x + cell / 2, y + cell / 2);
          continue;
        }

        // settle: the photo fades into the cell
        const t = k.bg ? 1 : Math.min(1, (local - SNAP_PART) / (1 - SNAP_PART));
        const e = 1 - Math.pow(1 - t, 3);
        if (e < 1) {
          ctx.globalAlpha = 1 - e;
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        }
        ctx.globalAlpha = e;
        ctx.drawImage(photo, k.c * pd, k.r * pd, pd, pd, x, y, cell + 0.5, cell + 0.5);
        ctx.globalAlpha = 1;
      }
    };

    const setCaption = () => {
      caption.textContent =
        progress <= 0.02 ? "rendered in code" : progress >= 0.98 ? "resolved" : "resolving…";
    };

    // Create the pin immediately (not after the photo loads): ScrollTriggers
    // further down the page measure their positions in creation order, so a
    // late pin would leave every transition below it starting too early.
    let st = null;
    if (reduce) {
      progress = 1;
    } else {
      st = ScrollTrigger.create({
        trigger: stage,
        start: "top top",
        end: () => `+=${window.innerHeight * 1.5}`,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          // hold a moment at the start and end of the pin
          progress = Math.min(1, Math.max(0, (self.progress - 0.08) / 0.84));
          draw();
          setCaption();
        },
        onRefresh: build,
      });
    }

    // Draw once the photo is ready
    (img.decode ? img.decode().catch(() => {}) : new Promise((r) => (img.onload = r))).then(() => {
      build();
      setCaption();
    });

    return () => {
      st?.kill();
      stops.forEach((fn) => fn());
    };
  }, []);

  return (
    <section ref={rootRef} className="ap" id="top">
      <div className="ap-stage">
        <div className="ap-copy">
          <span className="ap-label">
            <span className="hc-bracket">[</span>
            <DecodeText text="About" />
            <span className="hc-bracket">]</span>
          </span>
          <h1 className="ap-title" aria-label="The person behind the code.">
            <span aria-hidden="true">
              <DecodeText text="The person behind the code." />
            </span>
          </h1>
          <p className="ap-lead">
            On the home page I&apos;m drawn in characters. Scroll, and the code
            resolves into the real thing.
          </p>
          <p className="ap-lead ap-scroll">Scroll ↓</p>
        </div>

        <figure className="ap-figure-wrap">
          <div className="ap-figure">
            <canvas className="ap-canvas" />
          </div>
          <figcaption className="ap-caption">
            fig. 01 — <span className="ap-caption-state">rendered in code</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
