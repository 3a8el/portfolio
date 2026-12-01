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
 *  - background: a grid of separate square tiles in the site palette (greys,
 *    a few orange + cream accents) with empty slots between them. Tiles
 *    arrive SHARP in steps from the MENU button (snap), then soften slightly
 *    (settle)
 *  - an orange caret rides at the end of each word as it "types" out
 *  - letters flash through the signature glyphs as they land
 *  - hover: caret blinks, number turns orange, others dim, and the mosaic
 *    cells behind the word come into focus (blur drops in hard steps)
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
const BLURS = [0, 1.5, 3]; // sharp / soft edge / softer edge — small enough
// that a tile never bleeds across the gap into its neighbour
const FILL = 0.55; // share of grid slots that hold a tile; the rest stay empty ink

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
  const menuBgRef = useRef(null);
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
      const GAP = small ? 6 : 10; // px between neighbouring tiles
      const OX = -window.innerWidth * 0.04; // mosaic origin on screen
      const OY = -window.innerHeight * 0.04;
      const rand = seeded(7);
      const cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const fx = (c + 0.5) / COLS; // 0 = left (words), 1 = right
          // light tiles (greys, orange, cream) only on the right, below the top
          // row: the words sit on the left, and the logo/Close in the top row
          // invert their colour (light tiles behind them washed them out).
          // Not along the bottom either, where the contact column sits.
          const cy = OY + (r + 0.5) * SIZE; // tile centre on screen
          const open = r > 0 && fx > 0.5 && cy < window.innerHeight * 0.68;
          const bright = open ? 1.7 : 0;
          const roll = rand();
          const keep = rand() < FILL;
          let color;
          if (roll < 0.09 * bright) color = ORANGE;
          else if (roll < 0.12 * bright) color = CREAM;
          else if (open && roll < 0.12 * bright + 0.2) color = MIDS[(rand() * MIDS.length) | 0];
          else color = DARKS[(rand() * DARKS.length) | 0];

          const b = rand();
          const blur = b < 0.1 ? BLURS[0] : b < 0.62 ? BLURS[1] : BLURS[2];

          if (!keep) continue; // an empty slot: the ink background shows through

          const el = document.createElement("div");
          el.className = "menu-cell";
          // half the gap on each side, so every tile stands apart
          el.style.left = `${c * SIZE + GAP / 2}px`;
          el.style.top = `${r * SIZE + GAP / 2}px`;
          el.style.width = `${SIZE - GAP}px`;
          el.style.height = `${SIZE - GAP}px`;
          el.style.background = color;
          mosaic.appendChild(el);

          // distance from the MENU button (top-right corner) sets arrival order
          const d = Math.hypot((COLS - 1 - c) / COLS, r / ROWS) / Math.SQRT2;
          // its box on screen (for the hover focus)
          const box = { x0: OX + c * SIZE, x1: OX + (c + 1) * SIZE, y0: OY + r * SIZE, y1: OY + (r + 1) * SIZE };
          cells.push({ el, box, blur, open, color, delay: d * 0.45 + rand() * 0.06 });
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

      // backdrop + mosaic: cells snap in sharp, then soften into their blur
      tl.fromTo(menuBgRef.current, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "steps(5)" }, 0);
      cells.forEach(({ el, blur, delay }) => {
        tl.fromTo(el, { autoAlpha: 0, filter: "blur(0px)" }, { autoAlpha: 1, duration: 0.01, ease: "none" }, delay);
        tl.to(el, { filter: `blur(${blur}px)`, duration: 0.9, ease: "power2.out" }, delay + 0.15);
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

      // ---------- hover focus + parallax ----------
      // the cells behind the hovered word come into focus: their blur drops
      // in hard steps (snap) to sharp, and steps back out on leave
      let hoverTweens = [];
      const killHover = () => {
        hoverTweens.forEach((t) => t.kill()); // only ours — never the open/close timeline's
        hoverTweens = [];
      };
      const focusFor = (item, on) => {
        const ir = item.getBoundingClientRect();
        cells.forEach(({ el, box, blur }) => {
          const { x0, x1, y0, y1 } = box;
          const ox = Math.max(0, Math.min(x1, ir.right + 60) - Math.max(x0, ir.left - 60));
          const oy = Math.max(0, Math.min(y1, ir.bottom + 20) - Math.max(y0, ir.top - 20));
          if (!ox || !oy) return;
          hoverTweens.push(
            gsap.to(el, {
              filter: `blur(${on ? 0 : blur}px)`,
              duration: on ? 0.3 : 0.36,
              ease: "steps(3)",
            }),
          );
        });
      };
      menuItems.forEach((item) => {
        const enter = () => {
          if (!menu.classList.contains("is-menu-open")) return;
          killHover();
          focusFor(item, true);
        };
        const leave = () => {
          if (!menu.classList.contains("is-menu-open")) return;
          killHover();
          focusFor(item, false);
        };
        item.addEventListener("mouseenter", enter);
        item.addEventListener("mouseleave", leave);
        cleanups.push(() => {
          item.removeEventListener("mouseenter", enter);
          item.removeEventListener("mouseleave", leave);
        });
      });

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
          killHover();
          tl.reverse();
        }
        flickerTextTo(navTogglerRef.current, nextOpen ? "Close" : "Menu");
      };

      const close = (e) => {
        if (!menu.classList.contains("is-menu-open")) return;
        menu.classList.remove("is-menu-open", "is-typed");
        flickerTextTo(navTogglerRef.current, "Menu");
        killHover();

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
        <div className="menu-bg" ref={menuBgRef}></div>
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
