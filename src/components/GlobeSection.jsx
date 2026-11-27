"use client";

import { useEffect, useRef } from "react";
import { geoEquirectangular, geoPath, geoInterpolate } from "d3-geo";
import { feature } from "topojson-client";
import countriesTopo from "world-atlas/countries-110m.json";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { GLYPHS, prefersReducedMotion } from "@/lib/decode";
import SectionHead from "@/components/SectionHead";

/*
 * Home — About + clients + testimonials, told on an ASCII globe.
 * "I'm from here → I've worked with people there → here's what they say."
 * The globe is drawn in the same characters as the hero portrait.
 * Pinned + scrubbed: rotate to Egypt → client testimonials, each country
 * reached by an orange pixel arc → pull back to the full network.
 */

const HOME = { name: "Egypt", code: "EG", lon: 31.24, lat: 30.04 }; // Cairo

// ✏️ Placeholder testimonials (one per client country)
const CLIENTS = [
  {
    country: "Egypt", code: "EG", lon: 31.24, lat: 30.04,
    quote: "He took our idea from a napkin sketch to a live product — and every detail on screen was exactly what we'd designed together.",
    name: "Client Name", role: "Founder, Company",
  },
  {
    country: "Saudi Arabia", code: "SA", lon: 46.68, lat: 24.71,
    quote: "Rare to find one person who designs this well and ships production code. Our launch was faster than with any agency.",
    name: "Client Name", role: "Head of Marketing, Company",
  },
  {
    country: "United Arab Emirates", code: "AE", lon: 55.27, lat: 25.2,
    quote: "The motion work made our site feel premium without slowing it down. Clients mention it in every first call.",
    name: "Client Name", role: "Creative Director, Studio",
  },
  {
    country: "Nigeria", code: "NG", lon: 3.38, lat: 6.52,
    quote: "Clear process, honest timelines and a result that still feels fresh a year later. We'd hire him again tomorrow.",
    name: "Client Name", role: "CEO, Startup",
  },
];

const RAMP = " .:-=lea38"; // light → dense (same as the portrait)
const INK = "#0f0f0f";
const ORANGE = "#ff6426";
const MASK_W = 1024;
const MASK_H = 512;
const DEG = Math.PI / 180;

// ---------- static data: land mask + country id mask (built once) ----------
function buildMasks() {
  const world = feature(countriesTopo, countriesTopo.objects.countries);
  const projection = geoEquirectangular()
    .scale(MASK_W / (2 * Math.PI))
    .translate([MASK_W / 2, MASK_H / 2]);

  const canvas = document.createElement("canvas");
  canvas.width = MASK_W;
  canvas.height = MASK_H;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const path = geoPath(projection, c);

  // One clean pass per shape, read back by alpha > 50%. (Encoding several
  // countries as colours in one pass breaks at anti-aliased edges, where
  // blended colours get misread as a different country.)
  const rasterize = (geo) => {
    c.clearRect(0, 0, MASK_W, MASK_H);
    c.fillStyle = "#fff";
    c.beginPath();
    path(geo);
    c.fill();
    return c.getImageData(0, 0, MASK_W, MASK_H).data;
  };

  const land = new Uint8Array(MASK_W * MASK_H);
  const landData = rasterize(world);
  for (let i = 0; i < MASK_W * MASK_H; i++) land[i] = landData[i * 4 + 3] > 128 ? 1 : 0;

  const country = new Int8Array(MASK_W * MASK_H).fill(-1);
  CLIENTS.forEach((client, ci) => {
    const f = world.features.find((x) => x.properties.name === client.country);
    if (!f) return;
    const d = rasterize(f);
    for (let i = 0; i < MASK_W * MASK_H; i++) if (d[i * 4 + 3] > 128) country[i] = ci;
  });

  return { land, country };
}

const lookup = (mask, lon, lat) => {
  let x = Math.floor(((lon + 180) / 360) * MASK_W) % MASK_W;
  if (x < 0) x += MASK_W;
  const y = Math.min(MASK_H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * MASK_H)));
  return mask[y * MASK_W + x];
};

export default function GlobeSection() {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const stage = root.querySelector(".gl-stage");
    const wrap = root.querySelector(".gl-globe");
    const canvas = root.querySelector(".gl-canvas");
    const ctx = canvas.getContext("2d");
    const panels = [...root.querySelectorAll(".gl-panel")];
    const chips = [...root.querySelectorAll(".gl-chip")];
    const reduce = prefersReducedMotion();

    const { land, country } = buildMasks();

    // View state, animated by the scroll timeline
    const view = {
      lon: -10, // centre longitude
      lat: 18, // centre latitude
      scale: 1, // globe radius multiplier
      home: 0, // home highlight 0..1
      // arc draw progress per client index (0 = Egypt = home, no arc).
      // A plain object, not an array: GSAP treats arrays as lists of targets.
      arcs: { 0: 0, 1: 0, 2: 0, 3: 0 },
      active: -1, // client index currently in focus
      visited: -1, // highest client index reached
    };

    let W = 0;
    let H = 0;
    let dpr = 1;
    let cell = 10;
    let rafId = null;
    let inView = false;
    let idleSpin = 0;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cell = W < 500 ? 7 : 10;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      draw(performance.now());
    };

    // forward orthographic projection → {x, y, z} in globe-radius units
    const project = (lon, lat, lon0, lat0) => {
      const l = lon * DEG, p = lat * DEG, l0 = lon0 * DEG, p0 = lat0 * DEG;
      const cosp = Math.cos(p);
      return {
        x: cosp * Math.sin(l - l0),
        y: Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cosp * Math.cos(l - l0),
        z: Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cosp * Math.cos(l - l0),
      };
    };

    const draw = (now) => {
      if (!W) return;
      const lon0 = view.lon + idleSpin;
      const lat0 = view.lat;
      const R = Math.min(W, H) * 0.44 * view.scale;
      const cx = W / 2;
      const cy = H / 2;
      const p0 = lat0 * DEG;
      const sinP0 = Math.sin(p0);
      const cosP0 = Math.cos(p0);
      const step = Math.floor(now / 90); // glyph cycling for "code" cells

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = `500 ${Math.round(cell * 1.05)}px "DM Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const cols = Math.ceil(W / cell);
      const rows = Math.ceil(H / cell);

      for (let r = 0; r < rows; r++) {
        const py = r * cell + cell / 2;
        const y = (cy - py) / R;
        if (y < -1 || y > 1) continue;
        for (let c = 0; c < cols; c++) {
          const px = c * cell + cell / 2;
          const x = (px - cx) / R;
          const d2 = x * x + y * y;
          if (d2 > 1) continue;
          const z = Math.sqrt(1 - d2);

          // inverse orthographic → lon/lat
          const lat = Math.asin(y * cosP0 + z * sinP0) / DEG;
          const lon = lon0 + Math.atan2(x, z * cosP0 - y * sinP0) / DEG;

          const isLand = lookup(land, lon, lat);
          const ci = isLand ? lookup(country, lon, lat) : -1;
          const shade = 0.35 + 0.65 * z; // lit from the front

          if (ci >= 0 && ci === view.active) {
            // focus country: orange code cells cycling the signature glyphs
            ctx.fillStyle = ORANGE;
            ctx.fillRect(c * cell, r * cell, cell + 0.5, cell + 0.5);
            ctx.fillStyle = INK;
            ctx.fillText(GLYPHS[(step + c * 3 + r * 7) % GLYPHS.length], px, py);
            continue;
          }

          if (ci >= 0 && (ci <= view.visited || (ci === 0 && view.home > 0.5))) {
            // home + reached countries stay orange
            ctx.fillStyle = ORANGE;
            ctx.fillText(RAMP[RAMP.length - 1 - ((c + r) % 3)], px, py);
            continue;
          }

          if (isLand) {
            // mid-weight characters (- = l e) so orange countries stand out
            const idx = 3 + Math.round(shade * 3);
            ctx.globalAlpha = 0.3 + 0.4 * shade;
            ctx.fillStyle = INK;
            ctx.fillText(RAMP[idx], px, py);
            ctx.globalAlpha = 1;
          } else if ((c + r) % 2 === 0) {
            // ocean: a quiet dot field that still shows the sphere
            ctx.globalAlpha = 0.12 + 0.2 * z;
            ctx.fillStyle = INK;
            ctx.fillText(".", px, py);
            ctx.globalAlpha = 1;
          }
        }
      }

      // ---- arcs: home → client, drawn as orange pixel cells ----
      const toScreen = (pt, lift) => ({
        x: cx + pt.x * R * (1 + lift),
        y: cy - pt.y * R * (1 + lift),
        z: pt.z,
      });
      CLIENTS.forEach((client, i) => {
        const a = view.arcs[i];
        if (i === 0 || a <= 0) return;
        const interp = geoInterpolate([HOME.lon, HOME.lat], [client.lon, client.lat]);
        const samples = 48;
        const seen = new Set();
        ctx.fillStyle = ORANGE;
        for (let s = 0; s <= samples * a; s++) {
          const t = s / samples;
          const [lon, lat] = interp(t);
          const pt = project(lon, lat, lon0, lat0);
          if (pt.z < 0) continue;
          const sp = toScreen(pt, 0.18 * Math.sin(Math.PI * t));
          const gx = Math.floor(sp.x / cell);
          const gy = Math.floor(sp.y / cell);
          const key = gx * 10000 + gy;
          if (seen.has(key)) continue; // one pixel per grid cell
          seen.add(key);
          ctx.fillRect(gx * cell + 1, gy * cell + 1, cell - 2, cell - 2);
        }
      });

      // ---- labels for home + reached countries ----
      ctx.font = `500 ${W < 500 ? 9 : 11}px "DM Mono", monospace`;
      ctx.textAlign = "left";
      const label = (lon, lat, text, color) => {
        const pt = project(lon, lat, lon0, lat0);
        if (pt.z < 0.15) return;
        const sp = toScreen(pt, 0);
        // cream tag behind the text so it reads over the characters
        const tw = ctx.measureText(text).width;
        const th = W < 500 ? 13 : 16;
        ctx.fillStyle = "#f0f0e6";
        ctx.fillRect(sp.x + 6, sp.y - th / 2, tw + 8, th);
        ctx.fillStyle = color;
        ctx.fillRect(sp.x - 3, sp.y - 3, 6, 6);
        ctx.fillStyle = INK;
        ctx.fillText(text, sp.x + 10, sp.y + 0.5);
      };
      if (view.home > 0.5) label(HOME.lon, HOME.lat, `${HOME.code} — HOME`, ORANGE);
      CLIENTS.forEach((client, i) => {
        if (i > 0 && i <= view.visited && view.arcs[i] > 0.95) {
          label(client.lon, client.lat, client.code, ORANGE);
        }
      });
    };

    const loop = (now) => {
      if (!inView) {
        rafId = null;
        return;
      }
      draw(now);
      rafId = requestAnimationFrame(loop);
    };

    // ---------- panels + chips ----------
    let shownPanel = -1;
    const showPanel = (i) => {
      if (i === shownPanel) return;
      shownPanel = i;
      panels.forEach((p, k) => {
        gsap.to(p, {
          autoAlpha: k === i ? 1 : 0,
          y: k === i ? 0 : 16,
          duration: k === i ? 0.7 : 0.25,
          ease: k === i ? "expo.out" : "power2.in",
          overwrite: true,
        });
      });
    };
    const setChip = (i) => chips.forEach((ch, k) => {
      ch.classList.toggle("is-active", k === i);
      ch.classList.toggle("is-reached", k <= view.visited);
    });

    gsap.set(panels, { autoAlpha: 0, y: 16 });
    showPanel(0);

    // Panel index: 0 = about, 1..4 = clients, 5 = summary
    const timelinePanels = []; // [time, panelIndex, activeClient]

    // ---------- the story timeline ----------
    const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });

    // 0–1: rotate to the region, zoom in, home lights up
    tl.to(view, { lon: 34, lat: 24, scale: 1.75, duration: 1 }, 0);
    tl.to(view, { home: 1, duration: 0.2 }, 0.8);
    timelinePanels.push([0, 0, -1]);

    // 1–2: Egypt client (home)
    timelinePanels.push([1.1, 1, 0]);

    // 2–3, 3–4: Saudi Arabia, UAE (arcs east)
    tl.to(view, { lon: 40, lat: 24, duration: 0.5 }, 2.0);
    tl.to(view.arcs, { 1: 1, duration: 0.5, ease: "none" }, 2.0);
    timelinePanels.push([2.3, 2, 1]);
    tl.to(view, { lon: 43, duration: 0.5 }, 3.0);
    tl.to(view.arcs, { 2: 1, duration: 0.5, ease: "none" }, 3.0);
    timelinePanels.push([3.3, 3, 2]);

    // 4–5: Nigeria (arc south-west)
    tl.to(view, { lon: 22, lat: 18, scale: 1.55, duration: 0.6 }, 4.0);
    tl.to(view.arcs, { 3: 1, duration: 0.5, ease: "none" }, 4.15);
    timelinePanels.push([4.4, 4, 3]);

    // 5–6: pull back, the whole network
    tl.to(view, { lon: 30, lat: 20, scale: 1.05, duration: 0.8 }, 5.2);
    timelinePanels.push([5.5, 5, -1]);
    tl.to({}, { duration: 0.4 }, 6.0);

    const applyTime = (t) => {
      let current = timelinePanels[0];
      for (const entry of timelinePanels) if (t >= entry[0]) current = entry;
      const [, panel, activeClient] = current;
      view.active = activeClient;
      view.visited = Math.max(-1, panel >= 5 ? CLIENTS.length - 1 : panel - 1);
      showPanel(panel);
      setChip(activeClient);
    };

    if (reduce) {
      tl.progress(1);
      applyTime(tl.duration());
    }

    const st = reduce
      ? null
      : ScrollTrigger.create({
          trigger: stage,
          start: "top top",
          end: () => `+=${window.innerHeight * 4}`,
          pin: true,
          scrub: 0.6,
          animation: tl,
          invalidateOnRefresh: true,
          onUpdate: () => applyTime(tl.time()),
        });

    // Keep the globe alive while visible (slow idle spin before the story starts)
    const vis = ScrollTrigger.create({
      trigger: root,
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        inView = self.isActive;
        if (inView && !rafId) rafId = requestAnimationFrame(loop);
      },
    });
    // Idle spin before the story starts; eases back to 0 once scrolling begins
    const spinTick = () => {
      if (!inView) return;
      const k = 1 - Math.min(1, tl.progress() * 8);
      idleSpin = k > 0 ? (idleSpin + 0.08 * k) % 360 : idleSpin * 0.92;
    };
    gsap.ticker.add(spinTick);
    const spin = { kill: () => gsap.ticker.remove(spinTick) };

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    return () => {
      st?.kill();
      vis.kill();
      spin.kill();
      tl.kill();
      ro.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section ref={rootRef} className="gl" id="about">
      <SectionHead label="About" title="Made in Egypt, working worldwide" />

      <div className="gl-stage">
        <div className="gl-copy">
          <ul className="gl-chips" aria-hidden="true">
            {CLIENTS.map((c) => (
              <li key={c.code} className="gl-chip">{c.code}</li>
            ))}
          </ul>

          <div className="gl-panels">
            {/* 0 — about */}
            <div className="gl-panel">
              <p className="gl-kicker">[ Home — Egypt ]</p>
              <p className="gl-lead">
                I&apos;m a designer who builds what I design. Based in Egypt,
                working with founders and studios across the region and beyond.
              </p>
            </div>

            {/* 1..4 — testimonials */}
            {CLIENTS.map((c) => (
              <figure key={c.code} className="gl-panel">
                <p className="gl-kicker">[ Client — {c.country} ]</p>
                <blockquote className="gl-quote">“{c.quote}”</blockquote>
                <figcaption className="gl-cite">
                  <span>{c.name}</span>
                  <span>{c.role}</span>
                </figcaption>
              </figure>
            ))}

            {/* 5 — summary */}
            <div className="gl-panel">
              <p className="gl-kicker">[ Network ]</p>
              <p className="gl-lead gl-lead--big">
                Clients in {CLIENTS.length} countries — and counting.
              </p>
            </div>
          </div>
        </div>

        <div className="gl-globe" aria-hidden="true">
          <canvas className="gl-canvas" />
        </div>
      </div>
    </section>
  );
}
