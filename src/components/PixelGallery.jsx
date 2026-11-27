"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "@/lib/gsap";
import { DecodeText, runDecode, prefersReducedMotion } from "@/lib/decode";

/*
 * Gallery — "Pixel canvas".
 * An endless, draggable board of image tiles. Every tile rests as coarse
 * pixel blocks; the tile in focus (under the cursor, or nearest the centre
 * on touch) sharpens in hard steps — 48 → 24 → 12 → 6 → 3 → sharp — with
 * scattered cells of the sharp image arriving early at each step (snap), the
 * last step fading in softly (settle). No overlay colour: every plate keeps
 * its own palette. Click a tile to open it full-screen, resolving again.
 */

// ✏️ Placeholder plates (titles/years)
const PLATES = Array.from({ length: 12 }, (_, i) => ({
  src: `/gallery/img${i + 1}.jpg`,
  title: `Study ${String(i + 1).padStart(2, "0")}`,
  year: i < 6 ? "2026" : "2025",
}));

const LEVELS = [1, 3, 6, 12, 24, 48]; // pixel block size per level (1 = sharp)
const REST = 4; // resting level index (24px blocks)
const BOOT = LEVELS.length - 1; // coarsest, used for the boot + viewer intro
const STEP_MS = 65; // time per level step (the "snap")
const SETTLE_MS = 280; // final fade into the sharp image (the "settle")

const INK = "#0f0f0f";
const ORANGE = "#ff6426";

export default function PixelGallery() {
  const rootRef = useRef(null);
  const [viewer, setViewer] = useState(-1); // plate index open in the viewer
  const openRef = useRef(() => {});

  useEffect(() => {
    const root = rootRef.current;
    const board = root.querySelector(".pg-board");
    const canvas = root.querySelector(".pg-canvas");
    const plateLabel = root.querySelector(".pg-plate");
    const ctx = canvas.getContext("2d");
    const reduce = prefersReducedMotion();

    // ---------- images + per-level pixel caches ----------
    const images = PLATES.map((p) => {
      const img = new Image();
      img.src = p.src;
      return img;
    });
    let caches = []; // caches[image][level] = small canvas (or the image for level 0)

    let W = 0, H = 0, dpr = 1;
    let TW = 320, TH = 213, GAP = 32;

    const buildCaches = () => {
      caches = images.map((img) =>
        LEVELS.map((px, li) => {
          if (li === 0 || !img.naturalWidth) return img;
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.ceil((TW * dpr) / (px * dpr)));
          c.height = Math.max(1, Math.ceil((TH * dpr) / (px * dpr)));
          const cx = c.getContext("2d");
          cx.imageSmoothingQuality = "high";
          cx.drawImage(img, 0, 0, c.width, c.height);
          return c;
        }),
      );
    };

    const resize = () => {
      const r = board.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const small = W < 700;
      TW = small ? 200 : 320;
      TH = Math.round(TW / 1.5); // images are 3:2
      GAP = small ? 20 : 32;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      buildCaches();
    };

    // ---------- layout: staggered infinite grid ----------
    const SX = () => TW + GAP;
    const SY = () => TH + GAP;
    const tileXY = (c, r) => ({
      x: c * SX() + off.x,
      y: r * SY() + (Math.abs(c) % 2 ? SY() / 2 : 0) + off.y,
    });
    const imageFor = (c, r) => (((c * 7 + r * 5) % 12) + 12) % 12;

    // camera offset (+ velocity for momentum)
    const off = { x: 0, y: 0 };
    const vel = { x: 0, y: 0 };

    // per-tile state: { level (float index), target, lastStep, flash, settleFrom }
    const tiles = new Map();
    const tileState = (key, boot) => {
      let t = tiles.get(key);
      if (!t) {
        t = { level: boot ? BOOT : REST, lastStep: 0, flash: 0, sharpAt: 0, bootDelay: 0 };
        tiles.set(key, t);
      }
      return t;
    };

    // ---------- focus ----------
    const pointer = { x: -1, y: -1, inside: false };
    let focusKey = null;

    const tileAt = (px, py) => {
      // test the few columns/rows around the point
      const c0 = Math.floor((px - off.x) / SX());
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        const shift = Math.abs(c) % 2 ? SY() / 2 : 0;
        const r0 = Math.floor((py - off.y - shift) / SY());
        for (let r = r0 - 1; r <= r0 + 1; r++) {
          const { x, y } = tileXY(c, r);
          if (px >= x && px <= x + TW && py >= y && py <= y + TH) return { c, r, x, y };
        }
      }
      return null;
    };

    const nearestCentre = () => {
      const cx = W / 2, cy = H / 2;
      let best = null, bestD = Infinity;
      const c0 = Math.floor((cx - off.x) / SX());
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        const shift = Math.abs(c) % 2 ? SY() / 2 : 0;
        const r0 = Math.floor((cy - off.y - shift) / SY());
        for (let r = r0 - 1; r <= r0 + 1; r++) {
          const { x, y } = tileXY(c, r);
          const d = Math.hypot(x + TW / 2 - cx, y + TH / 2 - cy);
          if (d < bestD) { bestD = d; best = { c, r, x, y }; }
        }
      }
      return best;
    };

    // ---------- drawing ----------
    // set when drawing actually starts (after the images have loaded), so the
    // boot animation isn't over before the first frame
    let startTime = 0;
    let booted = reduce;

    const drawTile = (t, img, x, y, now, focused) => {
      const li = Math.round(t.level);
      const cache = caches[img]?.[li];
      if (!cache) return;

      ctx.globalAlpha = focused ? 1 : 0.55;
      if (li === 0) {
        // settle: crossfade from the 3px level into the sharp image
        const k = Math.min(1, (now - t.sharpAt) / SETTLE_MS);
        ctx.imageSmoothingEnabled = false;
        if (k < 1) ctx.drawImage(caches[img][1], x, y, TW, TH);
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = (focused ? 1 : 0.55) * (1 - Math.pow(1 - k, 3));
        ctx.drawImage(cache, x, y, TW, TH);
      } else {
        ctx.imageSmoothingEnabled = false; // crisp pixel blocks
        ctx.drawImage(cache, x, y, TW, TH);
      }
      ctx.globalAlpha = 1;

      // snap: right after each step, scattered cells show the SHARP image a
      // moment early — the resolution arrives cell by cell, in the image's own
      // colours (no overlay colour: every plate keeps its palette)
      const since = now - t.flash;
      if (since < 160 && li > 0) {
        const src = images[img];
        const px = LEVELS[li];
        const cols = Math.ceil(TW / px), rows = Math.ceil(TH / px);
        const n = Math.round(cols * rows * 0.18 * (1 - since / 160));
        const kx = src.naturalWidth / TW, ky = src.naturalHeight / TH;
        ctx.globalAlpha = focused ? 1 : 0.55;
        ctx.imageSmoothingEnabled = true;
        let seed = (t.flash | 0) % 9973;
        for (let i = 0; i < n; i++) {
          seed = (seed * 9301 + 49297) % 233280;
          const cc = (seed >> 4) % cols;
          seed = (seed * 9301 + 49297) % 233280;
          const rr = (seed >> 4) % rows;
          const cx = cc * px, cy = rr * px;
          const w = Math.min(px, TW - cx), h = Math.min(px, TH - cy);
          ctx.drawImage(src, cx * kx, cy * ky, w * kx, h * ky, x + cx, y + cy, w, h);
        }
        ctx.globalAlpha = 1;
      }
    };

    const frame = (now) => {
      // momentum
      if (!dragging) {
        off.x += vel.x;
        off.y += vel.y;
        vel.x *= 0.92;
        vel.y *= 0.92;
        if (Math.abs(vel.x) < 0.05) vel.x = 0;
        if (Math.abs(vel.y) < 0.05) vel.y = 0;
      }

      // focus: hovered tile on pointer devices, centre tile otherwise
      const f = pointer.inside && !dragging ? tileAt(pointer.x, pointer.y) : nearestCentre();
      const newKey = f ? `${f.c},${f.r}` : null;
      if (newKey !== focusKey) {
        focusKey = newKey;
        if (f) plateLabel.textContent = `Plate ${String(imageFor(f.c, f.r) + 1).padStart(2, "0")} / ${PLATES.length}`;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, W, H);

      const cMin = Math.floor(-off.x / SX()) - 1;
      const cMax = Math.ceil((W - off.x) / SX()) + 1;
      const rMin = Math.floor(-off.y / SY()) - 2;
      const rMax = Math.ceil((H - off.y) / SY()) + 1;
      const bootT = now - startTime;

      for (let c = cMin; c <= cMax; c++) {
        for (let r = rMin; r <= rMax; r++) {
          const { x, y } = tileXY(c, r);
          if (x > W || y > H || x + TW < 0 || y + TH < 0) continue;
          const key = `${c},${r}`;
          const t = tileState(key, !booted);
          if (!booted && !t.bootDelay) {
            // boot spreads outward from the centre
            t.bootDelay = 250 + Math.hypot(x + TW / 2 - W / 2, y + TH / 2 - H / 2) * 0.9;
          }

          const focused = key === focusKey;
          let target = focused ? 0 : REST;
          if (!booted && bootT < t.bootDelay) target = BOOT;

          // step one level at a time (hard steps = the snap)
          if (Math.round(t.level) !== target && now - t.lastStep > STEP_MS) {
            t.level += target < t.level ? -1 : 1;
            t.lastStep = now;
            t.flash = now;
            if (Math.round(t.level) === 0) t.sharpAt = now;
          }

          drawTile(t, imageFor(c, r), x, y, now, focused);

          // focused tile: thin orange frame + mono tag
          if (focused) {
            ctx.strokeStyle = ORANGE;
            ctx.lineWidth = 1;
            ctx.strokeRect(x - 6.5, y - 6.5, TW + 13, TH + 13);
            ctx.fillStyle = ORANGE;
            ctx.font = `500 11px "DM Mono", monospace`;
            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";
            const p = PLATES[imageFor(c, r)];
            ctx.fillText(`${p.title.toUpperCase()} — ${p.year}`, x - 6, y + TH + 22);
          }
        }
      }
      if (!booted && bootT > 2500) booted = true;

      rafId = requestAnimationFrame(frame);
    };

    // ---------- input: drag, momentum, wheel ----------
    let dragging = false;
    let moved = 0;
    let last = { x: 0, y: 0, t: 0 };

    const onDown = (e) => {
      dragging = true;
      moved = 0;
      vel.x = vel.y = 0;
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
      board.setPointerCapture(e.pointerId);
      board.classList.add("is-dragging");
    };
    const onMove = (e) => {
      const r = board.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.inside = e.pointerType === "mouse";
      if (!dragging) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      off.x += dx;
      off.y += dy;
      moved += Math.abs(dx) + Math.abs(dy);
      vel.x = dx;
      vel.y = dy;
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      board.classList.remove("is-dragging");
      if (performance.now() - last.t > 80) vel.x = vel.y = 0; // paused before release
      if (moved < 6) {
        // a click, not a drag: open the tile under the pointer
        const r = board.getBoundingClientRect();
        const hit = tileAt(e.clientX - r.left, e.clientY - r.top);
        if (hit) openRef.current(imageFor(hit.c, hit.r));
      }
    };
    const onLeave = () => { pointer.inside = false; };
    const onWheel = (e) => {
      e.preventDefault();
      vel.x = 0;
      vel.y = 0;
      off.x -= e.shiftKey ? e.deltaY : e.deltaX;
      off.y -= e.shiftKey ? 0 : e.deltaY;
    };

    board.addEventListener("pointerdown", onDown);
    board.addEventListener("pointermove", onMove);
    board.addEventListener("pointerup", onUp);
    board.addEventListener("pointercancel", onUp);
    board.addEventListener("pointerleave", onLeave);
    board.addEventListener("wheel", onWheel, { passive: false });

    // keyboard: arrow keys pan the board
    const onKey = (e) => {
      if (document.querySelector(".pv.is-open")) return;
      const step = 120;
      if (e.key === "ArrowLeft") vel.x = 0, (off.x += step);
      if (e.key === "ArrowRight") vel.x = 0, (off.x -= step);
      if (e.key === "ArrowUp") vel.y = 0, (off.y += step);
      if (e.key === "ArrowDown") vel.y = 0, (off.y -= step);
    };
    window.addEventListener("keydown", onKey);

    // centre the board on a tile at start
    let rafId = null;
    const ro = new ResizeObserver(() => resize());
    ro.observe(board);
    resize();
    off.x = W / 2 - TW / 2;
    off.y = H / 2 - TH / 2;
    Promise.all(images.map((i) => (i.decode ? i.decode().catch(() => {}) : null))).then(() => {
      buildCaches();
      startTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(frame);
    });

    // intro copy
    const introChars = [...root.querySelectorAll(".pg-intro .dc-char")];
    const stops = [];
    if (reduce) introChars.forEach((c) => c.classList.add("is-resolved"));
    else stops.push(runDecode(introChars, { delay: 0.3, stagger: 0.02, scramble: 0.3, step: 0.05 }));

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      stops.forEach((fn) => fn());
      window.removeEventListener("keydown", onKey);
      board.removeEventListener("pointerdown", onDown);
      board.removeEventListener("pointermove", onMove);
      board.removeEventListener("pointerup", onUp);
      board.removeEventListener("pointercancel", onUp);
      board.removeEventListener("pointerleave", onLeave);
      board.removeEventListener("wheel", onWheel);
    };
  }, []);

  openRef.current = (i) => setViewer(i);

  return (
    <section ref={rootRef} className="pg">
      {/* data-lenis-prevent: the wheel pans the board instead of scrolling the page */}
      <div className="pg-board" data-lenis-prevent>
        <canvas className="pg-canvas" />
      </div>

      <div className="pg-intro">
        <span className="pg-label">
          <span className="hc-bracket">[</span>
          <DecodeText text="Gallery" />
          <span className="hc-bracket">]</span>
        </span>
        <p className="pg-title">
          <DecodeText text="Experiments, rendered on demand." />
        </p>
      </div>

      <div className="pg-bar">
        <span>Drag to explore — click to open</span>
        <span className="pg-plate">Plate 01 / 12</span>
        <a href="#contact">Contact ↓</a>
      </div>

      <PixelViewer index={viewer} onClose={() => setViewer(-1)} onChange={setViewer} />
    </section>
  );
}

/*
 * Full-screen viewer: the plate resolves from coarse blocks to sharp,
 * with an orange code flicker per step, and a decoding caption.
 */
function PixelViewer({ index, onClose, onChange }) {
  const ref = useRef(null);
  const open = index >= 0;

  useEffect(() => {
    const root = ref.current;
    if (!open) return;
    const canvas = root.querySelector(".pv-canvas");
    const ctx = canvas.getContext("2d");
    const plate = PLATES[index];
    const img = new Image();
    img.src = plate.src;
    let raf = null;
    let cancelled = false;
    const stops = [];

    const run = () => {
      if (cancelled) return;
      const box = root.querySelector(".pv-frame").getBoundingClientRect();
      // just after opening, the viewer may not be laid out yet (0 × 0):
      // drawing into a 0-size canvas throws, so wait a frame and retry
      if (!box.width || !box.height || !img.naturalWidth) {
        raf = requestAnimationFrame(run);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const levels = prefersReducedMotion() ? [1] : [64, 32, 16, 8, 4, 2, 1];
      const t0 = performance.now();
      const draw = (now) => {
        // rAF timestamps can be slightly earlier than t0 → clamp at 0
        // (a negative step gave NaN sizes and a 0-size canvas, which throws)
        const step = Math.min(levels.length - 1, Math.max(0, Math.floor((now - t0) / 90)));
        const px = levels[step] * dpr;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (px <= dpr) {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return; // resolved
        }
        const sw = Math.max(1, Math.ceil(canvas.width / px));
        const sh = Math.max(1, Math.ceil(canvas.height / px));
        const tmp = document.createElement("canvas");
        tmp.width = sw;
        tmp.height = sh;
        tmp.getContext("2d").drawImage(img, 0, 0, sw, sh);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
        // scattered cells show the sharp image early, in its own colours
        if (levels[step] >= 4) {
          const kx = img.naturalWidth / canvas.width, ky = img.naturalHeight / canvas.height;
          ctx.imageSmoothingEnabled = true;
          for (let i = 0; i < sw * sh * 0.15; i++) {
            const cx = ((Math.random() * sw) | 0) * px, cy = ((Math.random() * sh) | 0) * px;
            ctx.drawImage(img, cx * kx, cy * ky, px * kx, px * ky, cx, cy, px, px);
          }
        }
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);

      const chars = [...root.querySelectorAll(".pv-caption .dc-char")];
      chars.forEach((c) => c.classList.remove("is-resolved"));
      stops.push(runDecode(chars, { delay: 0.25, stagger: 0.02, scramble: 0.25, step: 0.05 }));
    };

    (img.decode ? img.decode().catch(() => {}) : new Promise((r) => (img.onload = r))).then(run);
    gsap.fromTo(root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: "power2.out" });

    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onChange((index + 1) % PLATES.length);
      if (e.key === "ArrowLeft") onChange((index - 1 + PLATES.length) % PLATES.length);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      stops.forEach((fn) => fn());
      window.removeEventListener("keydown", onKey);
    };
  }, [index, open, onClose, onChange]);

  if (!open) return <div ref={ref} className="pv" aria-hidden="true" />;
  const plate = PLATES[index];

  // Portal to <body>: inside <main> (its own stacking layer) the viewer could
  // never rise above the fixed nav, whose "MENU" bled through the Close button
  return createPortal(
    <div ref={ref} className="pv is-open" role="dialog" aria-modal="true" aria-label={plate.title}>
      <button className="pv-close" onClick={onClose}>Close [esc]</button>
      <div className="pv-frame" onClick={onClose}>
        <canvas className="pv-canvas" onClick={(e) => e.stopPropagation()} />
      </div>
      <div className="pv-caption" key={index}>
        <span>
          <DecodeText text={`Plate ${String(index + 1).padStart(2, "0")} / ${PLATES.length}`} />
        </span>
        <span className="pv-title">
          <DecodeText text={`${plate.title} — ${plate.year}`} />
        </span>
        <span className="pv-nav">
          <button onClick={() => onChange((index - 1 + PLATES.length) % PLATES.length)}>← Prev</button>
          <button onClick={() => onChange((index + 1) % PLATES.length)}>Next →</button>
        </span>
      </div>
    </div>,
    document.body,
  );
}
