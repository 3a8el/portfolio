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
  const [open, setOpen] = useState(null); // { index, key, rect } of the clicked tile
  const boardApi = useRef({}); // lets the viewer hide/freeze/find tiles on the board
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
      // big tiles, sized to the screen: ~3 columns on desktop (6–8 tiles in
      // view), ~1.4 on phones — a calmer board with fewer pieces at once
      TW = small ? Math.round(W * 0.7) : Math.round(Math.min(640, Math.max(380, W / 3.3)));
      TH = Math.round(TW / 1.5); // images are 3:2
      GAP = small ? 24 : 48;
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
    // which plate a tile shows; (5, 3) never repeats a plate within 2 tiles
    // in any direction (the old (7, 5) repeated along diagonals)
    const imageFor = (c, r) => (((c * 5 + r * 3) % 12) + 12) % 12;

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

    // ---------- viewer hand-off (the clicked frame grows out of its slot) ----------
    let hiddenKey = null; // tile whose frame is currently out in the viewer
    let frozen = false; // board holds still while a frame is open (its slot must stay put)

    const toScreen = (x, y) => {
      const r = board.getBoundingClientRect();
      return { x: x + r.left, y: y + r.top };
    };

    boardApi.current = {
      setFrozen: (v) => {
        frozen = v;
        vel.x = vel.y = 0;
        // fade the board's own headline + bar so they don't show through the viewer
        root.classList.toggle("is-viewing", v);
      },
      hide: (key) => {
        hiddenKey = key;
      },
      unhide: () => {
        // the returning frame lands in coarse blocks (its last flight step);
        // hand the slot back at a matching block size so there's no sharp flash
        const t = hiddenKey && tiles.get(hiddenKey);
        if (t) {
          t.level = REST - 1;
          t.lastStep = performance.now();
        }
        hiddenKey = null;
      },
      // nearest visible tile showing this image (where a closing frame can land)
      find: (index) => {
        let best = null;
        let bestD = Infinity;
        const cMin = Math.floor(-off.x / SX()) - 1, cMax = Math.ceil((W - off.x) / SX()) + 1;
        const rMin = Math.floor(-off.y / SY()) - 2, rMax = Math.ceil((H - off.y) / SY()) + 1;
        for (let c = cMin; c <= cMax; c++) {
          for (let r = rMin; r <= rMax; r++) {
            if (imageFor(c, r) !== index) continue;
            const { x, y } = tileXY(c, r);
            if (x < 0 || y < 0 || x + TW > W || y + TH > H) continue; // fully on screen only
            const d = Math.hypot(x + TW / 2 - W / 2, y + TH / 2 - H / 2);
            if (d < bestD) {
              bestD = d;
              const s = toScreen(x, y);
              best = { key: `${c},${r}`, rect: { x: s.x, y: s.y, w: TW, h: TH } };
            }
          }
        }
        return best;
      },
    };

    const frame = (now) => {
      // momentum
      if (!dragging && !frozen) {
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
          if (key === hiddenKey) continue; // its frame is out in the viewer: leave the slot empty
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
      if (frozen) return;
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
        if (hit) {
          openRef.current({
            index: imageFor(hit.c, hit.r),
            key: `${hit.c},${hit.r}`,
            rect: { x: hit.x + r.left, y: hit.y + r.top, w: TW, h: TH },
          });
        }
      }
    };
    const onLeave = () => { pointer.inside = false; };
    const onWheel = (e) => {
      e.preventDefault();
      if (frozen) return;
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
      if (frozen) return;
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

  openRef.current = (hit) => setOpen({ ...hit, id: Date.now() });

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

      <GrowViewer open={open} onClosed={() => setOpen(null)} boardApi={boardApi} />
    </section>
  );
}

/*
 * Shared-element viewer: the clicked frame grows out of its slot on the
 * board to the centre of the screen, and on close flies back into place.
 * While it grows, the resolution catches up in hard steps (16 → 8 → 4 →
 * 2px → sharp): a bigger frame needs more pixels, and they arrive in steps.
 * Prev / next swap the plate in place; closing returns the frame to the
 * nearest tile showing that plate (or fades out if none is on screen).
 */
const FLIGHT_PX = [16, 8, 4, 2]; // block size during each quarter of the flight

function GrowViewer({ open, onClosed, boardApi }) {
  const ref = useRef(null);
  const api = useRef({});
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const [mounted, setMounted] = useState(false);
  const [plate, setPlate] = useState(0);

  useEffect(() => setMounted(true), []);

  // ---------- canvas engine (set up once the portal exists) ----------
  useEffect(() => {
    if (!mounted) return;
    const root = ref.current;
    const canvas = root.querySelector(".gv-canvas");
    const ctx = canvas.getContext("2d");
    const tmp = document.createElement("canvas");
    const tctx = tmp.getContext("2d");
    const reduce = prefersReducedMotion();
    const images = PLATES.map((p) => {
      const img = new Image();
      img.src = p.src;
      return img;
    });

    // V = the flying frame: rect, flight progress p (0 = in its slot, 1 = open),
    // backdrop opacity, alpha (for the fade-out fallback)
    const V = { index: 0, x: 0, y: 0, w: 0, h: 0, p: 0, back: 0, alpha: 1, active: false, closing: false };
    let W = 0, H = 0, dpr = 1;
    let raf = null;
    let tl = null;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (V.active && !V.closing && !(tl && tl.isActive())) Object.assign(V, fit(images[V.index]));
      draw();
    };

    // where an open frame sits: centred, leaving room for the caption bar
    const fit = (img) => {
      const small = W < 700;
      const padX = small ? 16 : 64;
      const top = small ? 64 : 72;
      const bottom = small ? 120 : 84;
      const aw = W - padX * 2;
      const ah = H - top - bottom;
      const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.5;
      let w = aw;
      let h = w / ratio;
      if (h > ah) {
        h = ah;
        w = h * ratio;
      }
      return { x: (W - w) / 2, y: top + (ah - h) / 2, w, h };
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!V.active) return;

      ctx.fillStyle = `rgba(15, 15, 15, ${V.back})`;
      ctx.fillRect(0, 0, W, H);

      const img = images[V.index];
      if (!img.naturalWidth || V.w < 1 || V.h < 1) return;
      ctx.globalAlpha = V.alpha;

      // sharp when fully open; stepped blocks in flight. A closing frame keeps
      // its coarsest blocks right down to the slot, matching the board's mosaic.
      const inFlight = V.p < 0.999 && (V.p > 0.001 || V.closing);
      const px = inFlight ? FLIGHT_PX[Math.min(FLIGHT_PX.length - 1, Math.floor(V.p * FLIGHT_PX.length))] : 1;
      if (px === 1) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, V.x, V.y, V.w, V.h);
      } else {
        tmp.width = Math.max(1, Math.ceil(V.w / px));
        tmp.height = Math.max(1, Math.ceil(V.h / px));
        tctx.imageSmoothingQuality = "high";
        tctx.drawImage(img, 0, 0, tmp.width, tmp.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, V.x, V.y, V.w, V.h);
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      draw();
      raf = V.active ? requestAnimationFrame(loop) : null;
    };
    const startLoop = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const D = (s) => (reduce ? 0 : s); // durations collapse with reduced motion

    // ---------- open: grow out of the slot ----------
    api.current.open = ({ index, rect, key }) => {
      if (V.active) return;
      tl?.kill();
      Object.assign(V, { index, ...rect, p: 0, back: 0, alpha: 1, active: true, closing: false });
      boardApi.current.hide(key);
      boardApi.current.setFrozen(true);
      root.classList.add("is-open");
      root.classList.remove("ui-on");
      setPlate(index);
      startLoop();

      const to = fit(images[index]);
      tl = gsap.timeline();
      tl.to(V, { ...to, duration: D(0.9), ease: "expo.inOut" }, 0);
      tl.to(V, { p: 1, duration: D(0.9), ease: "none" }, 0);
      tl.to(V, { back: 0.94, duration: D(0.55), ease: "power2.out" }, 0);
      tl.call(() => root.classList.add("ui-on"), null, D(0.6));
    };

    // ---------- close: fly back into a slot ----------
    const finish = () => {
      V.active = false;
      V.closing = false;
      draw();
      boardApi.current.unhide();
      boardApi.current.setFrozen(false);
      root.classList.remove("is-open");
      onClosedRef.current();
    };

    api.current.close = () => {
      if (!V.active || V.closing) return;
      V.closing = true;
      root.classList.remove("ui-on");
      tl?.kill();

      const target = boardApi.current.find(V.index);
      tl = gsap.timeline({ onComplete: finish });
      if (target) {
        boardApi.current.hide(target.key); // land in this slot
        tl.to(V, { ...target.rect, duration: D(0.8), ease: "expo.inOut" }, 0);
        tl.to(V, { p: 0, duration: D(0.8), ease: "none" }, 0);
        tl.to(V, { back: 0, duration: D(0.6), ease: "power2.inOut" }, D(0.15));
      } else {
        // no tile with this plate on screen: dissolve instead
        tl.to(V, { alpha: 0, back: 0, duration: D(0.45), ease: "power2.inOut" }, 0);
      }
    };

    // ---------- prev / next: swap in place, re-resolve ----------
    api.current.go = (dir) => {
      if (!V.active || V.closing) return;
      V.index = (V.index + dir + PLATES.length) % PLATES.length;
      setPlate(V.index);
      const to = fit(images[V.index]);
      gsap.to(V, { ...to, duration: D(0.5), ease: "expo.out", overwrite: "auto" });
      gsap.fromTo(V, { p: 0.26 }, { p: 1, duration: D(0.45), ease: "none" });
    };

    const onKey = (e) => {
      if (!V.active) return;
      if (e.key === "Escape") api.current.close();
      if (e.key === "ArrowRight") api.current.go(1);
      if (e.key === "ArrowLeft") api.current.go(-1);
    };
    // clicking the backdrop (outside the frame) closes
    const onCanvasClick = (e) => {
      const inside = e.clientX >= V.x && e.clientX <= V.x + V.w && e.clientY >= V.y && e.clientY <= V.y + V.h;
      if (!inside) api.current.close();
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", resize);
    canvas.addEventListener("click", onCanvasClick);
    resize();

    return () => {
      tl?.kill();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("click", onCanvasClick);
    };
  }, [mounted, boardApi]);

  // a click on the board opens the viewer
  useEffect(() => {
    if (open && api.current.open) api.current.open(open);
  }, [open]);

  // caption decodes each time the plate changes
  useEffect(() => {
    if (!mounted) return;
    const chars = [...ref.current.querySelectorAll(".gv-caption .dc-char")];
    if (prefersReducedMotion()) {
      chars.forEach((c) => c.classList.add("is-resolved"));
      return;
    }
    return runDecode(chars, { delay: 0.15, stagger: 0.02, scramble: 0.25, step: 0.05 });
  }, [plate, mounted]);

  if (!mounted) return null;
  const p = PLATES[plate];

  // Portal to <body>: inside <main> (its own stacking layer) the viewer
  // could never rise above the fixed nav
  return createPortal(
    <div ref={ref} className="gv" role="dialog" aria-modal="true" aria-label={p.title}>
      <canvas className="gv-canvas" />
      <button className="gv-close" onClick={() => api.current.close?.()}>
        Close [esc]
      </button>
      <div className="gv-caption" key={plate}>
        <span>
          <DecodeText text={`Plate ${String(plate + 1).padStart(2, "0")} / ${PLATES.length}`} />
        </span>
        <span className="gv-title">
          <DecodeText text={`${p.title} — ${p.year}`} />
        </span>
        <span className="gv-nav">
          <button onClick={() => api.current.go?.(-1)}>← Prev</button>
          <button onClick={() => api.current.go?.(1)}>Next →</button>
        </span>
      </div>
    </div>,
    document.body,
  );
}
