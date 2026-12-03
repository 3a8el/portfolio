"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { GLYPHS, prefersReducedMotion } from "@/lib/decode";
import SectionHead from "@/components/SectionHead";

/*
 * Home — Selected work.
 * Desktop: project list on the left, sticky preview on the right.
 * Changing project swaps the image through the site's motion language:
 * cells snap to orange "code" (cycling the signature glyphs), then settle
 * into the new image in a diagonal wave.
 */

// ✏️ Edit your projects here. `href: null` = no case study page yet.
// Images: public/work/<name>.jpg, 4:5 portrait (phones crop them to 4:3 from
// the centre). Services and years are still placeholders.
const PROJECTS = [
  {
    name: "Mr. Home",
    services: "Brand identity · Website",
    year: "2026",
    image: "/work/mr-home.jpg",
    href: null,
  },
  {
    name: "Dinova",
    services: "Product design · Development",
    year: "2026",
    image: "/work/dinova.jpg",
    href: null,
  },
  {
    name: "Venture Investments",
    services: "Website · Motion",
    year: "2025",
    image: "/work/venture.jpg",
    href: null,
  },
  {
    name: "Layered",
    services: "Art direction · Web app",
    year: "2025",
    image: "/work/layered.jpg",
    href: null,
  },
];

const ORANGE = "#ff6426";
const INK = "#0f0f0f";

// Transition timing (seconds)
const CELL = 28; // cell size in CSS px
const WAVE = 0.5; // how long the diagonal wave takes to cross the frame
const JITTER = 0.18; // randomness added to each cell's start
const SNAP = 0.16; // time a cell spends as orange code
const SETTLE = 0.32; // time for the new image to settle into the cell
const STEP = 0.05; // glyph change interval while snapping

const easeSettle = gsap.parseEase("expo.out");

export default function SelectedWork() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const reduceMotion = prefersReducedMotion();
    const items = [...root.querySelectorAll(".sw-item")];
    const frame = root.querySelector(".sw-frame");
    const canvas = root.querySelector(".sw-canvas");
    const ctx = canvas.getContext("2d");
    const caption = root.querySelector(".sw-caption");
    const cleanups = [];

    // ---------- list reveal ----------
    gsap.set(items, { autoAlpha: 0, y: 30 });
    const listST = ScrollTrigger.create({
      trigger: root.querySelector(".sw-list"),
      start: "top 85%",
      once: true,
      onEnter: () =>
        gsap.to(items, {
          autoAlpha: 1,
          y: 0,
          duration: 1.1,
          ease: "expo.out",
          stagger: 0.08,
        }),
    });
    cleanups.push(() => listST.kill());

    // ---------- preview canvas ----------
    const images = PROJECTS.map((p) => {
      const img = new Image();
      img.src = p.image;
      return img;
    });

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let cells = [];
    const layers = PROJECTS.map(() => document.createElement("canvas"));
    const from = document.createElement("canvas"); // snapshot of what's on screen
    let active = -1;
    let transition = null;
    let rafId = null;

    // Render an image "cover"-fitted into an offscreen canvas at frame size
    const renderLayer = (i) => {
      const img = images[i];
      const layer = layers[i];
      layer.width = canvas.width;
      layer.height = canvas.height;
      if (!img.naturalWidth) return;
      const lctx = layer.getContext("2d");
      const scale = Math.max(
        layer.width / img.naturalWidth,
        layer.height / img.naturalHeight,
      );
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      lctx.drawImage(img, (layer.width - w) / 2, (layer.height - h) / 2, w, h);
    };

    const resize = () => {
      const rect = frame.getBoundingClientRect();
      if (!rect.width) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      from.width = canvas.width;
      from.height = canvas.height;
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      layers.forEach((_, i) => renderLayer(i));
      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          cells.push({ c, r, diag: (c / cols + r / rows) / 2, rand: Math.random() });
        }
      }
      // redraw current state
      if (active >= 0 && !transition) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(layers[active], 0, 0);
      }
    };

    const drawFrame = (now) => {
      const t = (now - transition.start) / 1000;
      const to = layers[transition.to];
      const cw = CELL * dpr;
      const fontPx = Math.round(CELL * 0.5 * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = `500 ${fontPx}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let done = true;
      for (const cell of cells) {
        const x = cell.c * cw;
        const y = cell.r * cw;
        const local = t - (cell.diag * WAVE + cell.rand * JITTER);

        if (local < 0) {
          // still showing the previous image
          ctx.drawImage(from, x, y, cw, cw, x, y, cw, cw);
          done = false;
        } else if (local < SNAP) {
          // snap: orange code cell
          ctx.fillStyle = ORANGE;
          ctx.fillRect(x, y, cw, cw);
          const step = Math.floor(local / STEP);
          const glyph = GLYPHS[(step * 7 + cell.c * 3 + cell.r) % GLYPHS.length];
          ctx.fillStyle = INK;
          ctx.fillText(glyph, x + cw / 2, y + cw / 2);
          done = false;
        } else {
          // settle: new image fades into the cell
          const p = Math.min(1, (local - SNAP) / SETTLE);
          if (p < 1) {
            ctx.fillStyle = ORANGE;
            ctx.fillRect(x, y, cw, cw);
            ctx.globalAlpha = easeSettle(p);
            done = false;
          }
          ctx.drawImage(to, x, y, cw, cw, x, y, cw, cw);
          ctx.globalAlpha = 1;
        }
      }
      return done;
    };

    const loop = (now) => {
      if (!transition) return;
      const done = drawFrame(now);
      if (done) {
        transition = null;
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    const setActive = (i) => {
      if (i === active) return;
      const first = active === -1;
      active = i;

      items.forEach((item, k) => item.classList.toggle("is-active", k === i));
      caption.textContent = `${String(i + 1).padStart(2, "0")} / ${String(PROJECTS.length).padStart(2, "0")} — ${PROJECTS[i].services}`;

      if (!width) return;
      if (reduceMotion) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(layers[i], 0, 0);
        return;
      }

      // snapshot whatever is on screen (even mid-transition) as the "from"
      const fctx = from.getContext("2d");
      fctx.clearRect(0, 0, from.width, from.height);
      if (first) {
        fctx.fillStyle = INK;
        fctx.fillRect(0, 0, from.width, from.height);
      } else {
        fctx.drawImage(canvas, 0, 0);
      }

      transition = { to: i, start: performance.now() };
      if (!rafId) rafId = requestAnimationFrame(loop);
    };

    // ---------- triggers ----------
    const isDesktop = () => window.matchMedia("(min-width: 901px)").matches;

    // Scroll: the item crossing the middle of the screen becomes active
    items.forEach((item, i) => {
      const st = ScrollTrigger.create({
        trigger: item,
        start: "top 55%",
        end: "bottom 55%",
        onToggle: (self) => self.isActive && isDesktop() && setActive(i),
      });
      cleanups.push(() => st.kill());
    });

    // Hover: instant preview
    items.forEach((item, i) => {
      const onEnter = () => isDesktop() && setActive(i);
      item.addEventListener("mouseenter", onEnter);
      cleanups.push(() => item.removeEventListener("mouseenter", onEnter));
    });

    // First reveal when the preview frame comes into view
    const frameST = ScrollTrigger.create({
      trigger: frame,
      start: "top 75%",
      once: true,
      onEnter: () => active === -1 && setActive(0),
    });
    cleanups.push(() => frameST.kill());

    // ---------- boot ----------
    Promise.all(
      images.map((img) => (img.decode ? img.decode().catch(() => {}) : null)),
    ).then(() => {
      resize();
      if (active >= 0 && !transition) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(layers[active], 0, 0);
      }
      ScrollTrigger.refresh();
    });

    const ro = new ResizeObserver(() => resize());
    ro.observe(frame);
    cleanups.push(() => ro.disconnect());

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      cleanups.forEach((fn) => fn());
      gsap.killTweensOf(items);
    };
  }, []);

  return (
    <section ref={rootRef} className="sw" id="work">
      <SectionHead label="Selected work" title="Selected work" count={PROJECTS.length} />

      <div className="sw-body">
        <ol className="sw-list">
          {PROJECTS.map((p, i) => {
            const Tag = p.href ? "a" : "div";
            return (
              <li key={p.name} className="sw-item">
                <Tag className="sw-link" {...(p.href ? { href: p.href } : {})}>
                  <span className="sw-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="sw-name">{p.name}</span>
                  <span className="sw-meta">
                    <span>{p.services}</span>
                    <span>{p.year}</span>
                  </span>
                  {/* Mobile only: inline image */}
                  <span className="sw-thumb">
                    <img src={p.image} alt="" loading="lazy" />
                  </span>
                </Tag>
              </li>
            );
          })}
        </ol>

        <div className="sw-preview" aria-hidden="true">
          <div className="sw-frame">
            <canvas className="sw-canvas" />
          </div>
          <p className="sw-caption" />
        </div>
      </div>

      {/* div, not <footer>: globals.css styles bare `footer` as the fixed site footer */}
      <div className="sw-foot">
        <a className="hc-btn sw-all" href="/gallery">
          View all work <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
