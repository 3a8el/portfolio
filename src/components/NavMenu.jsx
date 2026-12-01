"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap, SplitText } from "@/lib/gsap";
import { GLYPHS } from "@/lib/decode";
import { NAME, EMAIL, SOCIALS } from "@/lib/site";

/*
 * Full-screen menu.
 * Kept from the original: the word "unfold" — first letter rises, the rest
 * slides out of a growing box with a soft power4 ease, item by item.
 * New, in the site's language:
 *  - background: a grid of square tiles in the site palette (greys, a few
 *    orange + cream accents), each with its own transparency so the page
 *    shows through. Tiles behind the words and the contact column are solid
 *    ink so the text stays readable. Tiles arrive in steps from the MENU
 *    button
 *  - an orange caret rides at the end of each word as it "types" out
 *  - letters flash through the signature glyphs as they land
 *  - hover: caret blinks, number turns orange, others dim
 *  - a contact column: email, socials, availability, local time in Cairo
 */

const MENU_ITEMS = [
  { index: "01", label: "Home", href: "/" },
  { index: "02", label: "Work", href: "/#work" },
  { index: "03", label: "Gallery", href: "/gallery" },
  { index: "04", label: "About", href: "/about" },
  { index: "05", label: "Contact", href: "/contact" },
];

// Mosaic palette — weighted heavily to the dark end so cream words stay readable
const DARKS = ["#1a1a1a", "#1e1e1e", "#252525", "#2d2d2d", "#363636"];
const MIDS = ["#4a4a4a", "#5c5c5c", "#6e6e6e"];
const ORANGE = "#ff6426";
const CREAM = "#f0f0e6";
const ALPHAS = [0.15, 0.35, 0.55, 0.75, 0.9]; // per-tile opacity: the page shows through
const FILL = 0.75; // share of grid slots that hold a tile; the rest show the page

// small seeded random, so the mosaic is the same on every open
const seeded = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export default function NavMenu() {
  const menuRef = useRef(null);
  const mosaicRef = useRef(null);
  const itemRefs = useRef([]);
  const navTogglerRef = useRef(null);
  const [time, setTime] = useState("");

  // local time in Cairo (client only — avoids a server/client mismatch)
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Cairo",
      hour: "2-digit",
      minute: "2-digit",
    });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const menu = menuRef.current;
    const mosaic = mosaicRef.current;
    const cleanups = [];

    const ctx = gsap.context(() => {
      const menuItems = itemRefs.current.filter(Boolean);

      // ---------- mosaic cells ----------
      const small = window.matchMedia("(max-width: 700px)").matches;
      // square tiles: the column count is fixed, the tile size follows the
      // width and the rows fill the height. The mosaic overhangs the screen
      // by 4% on every side (room for the parallax), so it is 108% x 108%.
      const COLS = small ? 5 : 10;
      const MW = window.innerWidth * 1.08;
      const MH = window.innerHeight * 1.08;
      const SIZE = MW / COLS;
      const ROWS = Math.ceil(MH / SIZE);
      const OX = -window.innerWidth * 0.04; // mosaic origin on screen
      const OY = -window.innerHeight * 0.04;

      // areas whose tiles stay solid ink: behind the words and the contact
      // column (measured now, with some margin for the final web font)
      const pad = (r, m) => ({ x0: r.left - m, x1: r.right + m, y0: r.top - m / 2, y1: r.bottom + m / 2 });
      const union = (rs) => rs.reduce((a, r) => ({
        left: Math.min(a.left, r.left), right: Math.max(a.right, r.right),
        top: Math.min(a.top, r.top), bottom: Math.max(a.bottom, r.bottom),
      }));
      const solidZones = [
        pad(union(menuItems.map((it) => it.getBoundingClientRect())), 80),
        pad(menu.querySelector(".menu-aside").getBoundingClientRect(), 40),
      ];
      const overlaps = (b) => solidZones.some((z) => b.x0 < z.x1 && b.x1 > z.x0 && b.y0 < z.y1 && b.y1 > z.y0);

      const rand = seeded(7);
      const cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const box = { x0: OX + c * SIZE, x1: OX + (c + 1) * SIZE, y0: OY + r * SIZE, y1: OY + (r + 1) * SIZE };
          const solid = overlaps(box);
          // light tiles (greys, orange, cream) only outside the solid zones and
          // below the top row (the logo/Close invert their colour over them)
          const open = !solid && r > 0;
          const roll = rand();
          const keep = solid || rand() < FILL;
          let color;
          if (open && roll < 0.12) color = ORANGE;
          else if (open && roll < 0.17) color = CREAM;
          else if (open && roll < 0.4) color = MIDS[(rand() * MIDS.length) | 0];
          else color = solid ? "#0f0f0f" : DARKS[(rand() * DARKS.length) | 0];
          const alpha = solid ? 1 : ALPHAS[(rand() * ALPHAS.length) | 0];

          if (!keep) continue; // an empty slot: the page shows through

          const el = document.createElement("div");
          el.className = "menu-cell";
          // whole-pixel edges: neighbours meet exactly, with no overlap (an
          // overlap of two see-through tiles shows as a darker line)
          const x = Math.round(c * SIZE), y = Math.round(r * SIZE);
          el.style.left = `${x}px`;
          el.style.top = `${y}px`;
          el.style.width = `${Math.round((c + 1) * SIZE) - x}px`;
          el.style.height = `${Math.round((r + 1) * SIZE) - y}px`;
          el.style.background = color;
          mosaic.appendChild(el);

          // distance from the MENU button (top-right corner) sets arrival order
          const d = Math.hypot((COLS - 1 - c) / COLS, r / ROWS) / Math.SQRT2;
          cells.push({ el, alpha, open, color, delay: d * 0.45 + rand() * 0.06 });
        }
      }
      // always at least one orange tile: on some screen sizes the dice gave none
      if (!cells.some((t) => t.color === ORANGE)) {
        const pool = cells.filter((t) => t.open && t.color !== CREAM);
        const pick = pool[(rand() * pool.length) | 0];
        if (pick) {
          pick.color = ORANGE;
          pick.el.style.background = ORANGE;
        }
      }
      cleanups.push(() => cells.forEach(({ el }) => el.remove()));

      // ---------- words ----------
      const items = menuItems.map((item) => {
        const index = item.querySelector(".item-index");
        const label = item.querySelector(".item-label");
        const divider = item.querySelector(".item-divider");

        const chars = new SplitText(label, { type: "chars", mask: "chars" }).chars;
        const [firstChar, ...trailingChars] = chars;

        const trailingCharBox = document.createElement("span");
        trailingCharBox.className = "item-body";
        trailingChars.forEach((char) => trailingCharBox.appendChild(char.parentElement));
        label.after(trailingCharBox);

        const indexWord = new SplitText(index, { type: "words", mask: "words" }).words;

        gsap.set([indexWord, firstChar], { yPercent: 100 });
        gsap.set(trailingChars, { xPercent: 125 });
        gsap.set(trailingCharBox, { width: 0 });
        gsap.set(divider, { scaleY: 0 });

        return { indexWord, firstChar, trailingChars, trailingCharBox, divider };
      });

      function flickerTextTo(element, text) {
        element.flickerSplit?.revert();
        element.textContent = text;
        element.flickerSplit = new SplitText(element, { type: "chars" });
        gsap.fromTo(
          element.flickerSplit.chars,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.05,
            ease: "power2.inOut",
            overwrite: true,
            stagger: { amount: 0.3, from: "random" },
          },
        );
      }

      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: "power3.out" },
        onComplete: () => menu.classList.add("is-typed"),
      });

      // glyph flash: a letter shows a signature glyph for two quick steps as
      // it lands (opening only — not while the menu rewinds closed)
      const flash = (char) => {
        if (tl.reversed()) return;
        const g = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
        char.dataset.glyph = g();
        char.classList.add("glyph-flash");
        setTimeout(() => (char.dataset.glyph = g()), 60);
        setTimeout(() => char.classList.remove("glyph-flash"), 130);
      };

      // mosaic: each tile snaps in at its own opacity
      cells.forEach(({ el, alpha, delay }) => {
        tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: alpha, duration: 0.01, ease: "none" }, delay);
      });

      // the original unfold, untouched in timing
      items.forEach(({ indexWord, firstChar, trailingChars, trailingCharBox, divider }, i) => {
        const startTime = 0.5 + i * 0.15;

        tl.to([indexWord, firstChar], { yPercent: 0, duration: 0.75 }, startTime)
          .to(divider, { scaleY: 1, duration: 1, ease: "power3.out" }, startTime + 0.05)
          .to(
            trailingCharBox,
            // measured when the menu opens (fonts loaded) — measuring once at
            // setup clipped the last letters ("Hom", "Contac")
            { width: () => trailingCharBox.scrollWidth, duration: 1, ease: "power4.inOut" },
            startTime + 0.25,
          )
          .to(trailingChars, { xPercent: 0, duration: 0.75, stagger: 0.05 }, startTime + 0.5);

        tl.call(flash, [firstChar], startTime + 0.1);
        trailingChars.forEach((ch, k) => tl.call(flash, [ch], startTime + 0.55 + k * 0.05));
      });

      // contact column
      tl.fromTo(
        menu.querySelectorAll(".menu-aside > *"),
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.06 },
        0.9,
      );

      // ---------- parallax ----------
      const onMove = (e) => {
        if (!menu.classList.contains("is-menu-open")) return;
        const x = (e.clientX / window.innerWidth - 0.5) * -24;
        const y = (e.clientY / window.innerHeight - 0.5) * -24;
        gsap.to(mosaic, { x, y, duration: 1.2, ease: "power3.out", overwrite: true });
      };
      menu.addEventListener("mousemove", onMove);
      cleanups.push(() => menu.removeEventListener("mousemove", onMove));

      // ---------- open / close ----------
      const toggle = () => {
        const nextOpen = !menu.classList.contains("is-menu-open");
        menu.classList.toggle("is-menu-open", nextOpen);
        menu.classList.remove("is-typed");
        if (nextOpen) {
          if (tl.progress() === 0) tl.invalidate(); // re-measure word widths
          tl.play();
        } else {
          tl.reverse();
        }
        flickerTextTo(navTogglerRef.current, nextOpen ? "Close" : "Menu");
      };

      const close = (e) => {
        if (!menu.classList.contains("is-menu-open")) return;
        menu.classList.remove("is-menu-open", "is-typed");
        flickerTextTo(navTogglerRef.current, "Menu");

        // A link to ANOTHER page: the page transition covers the screen in
        // ~0.75s, so close instantly behind it (the slow 2.5s rewind would
        // still be playing on the new page). Same-page links rewind normally.
        const link = e?.currentTarget;
        const url = link?.href ? new URL(link.href, window.location.href) : null;
        const leavesPage =
          url && url.origin === window.location.origin && url.pathname !== window.location.pathname;
        if (leavesPage) {
          menu.classList.add("is-closing-behind"); // stays visible until covered
          setTimeout(() => {
            tl.pause();
            tl.progress(0);
            menu.classList.remove("is-closing-behind");
          }, 800);
        } else {
          tl.reverse();
        }
      };

      // Menu items are hidden in CSS until this point (prevents a flash on load)
      menu.classList.add("is-ready");

      const toggler = navTogglerRef.current;
      toggler.addEventListener("click", toggle);
      const closers = [...menuItems, ...menu.querySelectorAll(".menu-aside a")];
      closers.forEach((el) => el.addEventListener("click", close));
      cleanups.push(() => {
        toggler?.removeEventListener("click", toggle);
        closers.forEach((el) => el.removeEventListener("click", close));
      });
    }, menuRef);

    return () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
    };
  }, []);

  return (
    <>
      <nav>
        <div className="nav-logo">
          <Link href="/">{NAME}</Link>
        </div>
        <button className="nav-toggler" ref={navTogglerRef}>
          Menu
        </button>
      </nav>

      <nav className="menu" ref={menuRef}>
        <div className="menu-mosaic" ref={mosaicRef} aria-hidden="true"></div>

        {MENU_ITEMS.map((item, i) => {
          const content = (
            <>
              <span className="item-index">{item.index}</span>
              <span className="item-label">{item.label}</span>
              <span className="item-divider"></span>
            </>
          );

          return item.href.startsWith("#") ? (
            <a
              key={item.label}
              className="menu-item"
              href={item.href}
              ref={(el) => (itemRefs.current[i] = el)}
            >
              {content}
            </a>
          ) : (
            <Link
              key={item.label}
              className="menu-item"
              href={item.href}
              ref={(el) => (itemRefs.current[i] = el)}
            >
              {content}
            </Link>
          );
        })}

        <aside className="menu-aside">
          <p className="menu-aside-status">
            <span className="menu-dot" aria-hidden="true">●</span> Available for new projects
          </p>
          <a className="menu-aside-email" href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>
          <ul className="menu-aside-socials">
            {SOCIALS.map((s) => (
              <li key={s.label}>
                <a href={s.href}>{s.label}</a>
              </li>
            ))}
          </ul>
          <p className="menu-aside-time">
            Cairo, EG — <span suppressHydrationWarning>{time || "--:--"}</span>
          </p>
        </aside>
      </nav>
    </>
  );
}
