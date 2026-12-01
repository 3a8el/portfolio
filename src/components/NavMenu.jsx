"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap, SplitText } from "@/lib/gsap";
import { GLYPHS } from "@/lib/decode";
import { NAME, EMAIL, SOCIALS } from "@/lib/site";
import { getLenis } from "@/providers/SmoothScrollProvider";

/*
 * Full-screen menu.
 * Kept from the original: the word "unfold" — first letter rises, the rest
 * slides out of a growing box with a soft power4 ease, item by item.
 * New, in the site's language:
 *  - background: large orange blocks step out from the MENU button and
 *    build a staircase panel on the right, under the words; the rest of
 *    the page stays visible, dimmed. Each block flashes a signature glyph
 *    as it lands
 *  - an orange caret rides at the end of each word as it "types" out
 *  - letters flash through the signature glyphs as they land
 *  - hover: caret blinks, others dim
 *  - a contact column: email, socials, availability, local time in Cairo
 */

const MENU_ITEMS = [
  { index: "01", label: "Home", href: "/" },
  { index: "02", label: "Work", href: "/#work" },
  { index: "03", label: "Gallery", href: "/gallery" },
  { index: "04", label: "About", href: "/about" },
  { index: "05", label: "Contact", href: "/contact" },
];

const BLOCK_STEP = 0.055; // seconds between one diagonal of blocks and the next

// small seeded random, so the block shape is the same on every open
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
  const blocksRef = useRef(null);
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
    const blockLayer = blocksRef.current;
    const cleanups = [];

    const ctx = gsap.context(() => {
      const menuItems = itemRefs.current.filter(Boolean);

      // ---------- blocks ----------
      // A coarse grid of square blocks. Blocks behind the words and the
      // contact column are always filled; each row then runs solid to the
      // right edge, and its left edge steps out by 0–2 extra blocks, which
      // gives the staircase. Everything else stays empty (dimmed page).
      const small = window.matchMedia("(max-width: 1000px)").matches;
      const W = menu.clientWidth;
      const H = menu.clientHeight;
      const COLS = small ? 4 : 7;
      const SIZE = W / COLS;
      const ROWS = Math.ceil(H / SIZE);
      const rand = seeded(11);

      // what must sit on orange: the words, the contact column and, on
      // phones (where the panel is full width), the header with the name
      // (the contact column's own lines: its box stretches to the right edge)
      const zoneEls = [...menuItems, ...menu.querySelectorAll(".menu-aside p, .menu-aside a")];
      if (small) zoneEls.push(document.querySelector("body > nav:not(.menu)"));
      const zones = zoneEls.filter(Boolean).map((el) => el.getBoundingClientRect());
      const pad = SIZE * 0.2; // vertical breathing room only
      const firstCol = Array.from({ length: ROWS }, (_, r) => {
        const y0 = r * SIZE, y1 = (r + 1) * SIZE;
        let col = COLS; // no content in this row
        zones.forEach((z) => {
          if (z.bottom + pad > y0 && z.top - pad < y1) col = Math.min(col, Math.floor(z.left / SIZE));
        });
        return col;
      });
      firstCol[0] = Math.min(firstCol[0], COLS - 1); // the MENU/Close corner is always covered
      // the staircase: rows with content step out 0–2 blocks past it; empty
      // rows keep only 1–2 blocks at the right edge, leaving the page visible
      const edge = firstCol.map((col) => {
        if (col >= COLS) return COLS - 1 - (rand() < 0.5 ? 0 : 1);
        const roll = rand();
        const out = roll < 0.5 ? 0 : roll < 0.85 ? 1 : 2;
        return Math.max(0, col - out);
      });
      // a straight edge reads as a plain panel: make sure it has steps
      if (new Set(edge).size === 1 && edge[0] > 0) {
        for (let r = 1; r < ROWS; r += 2) edge[r] -= 1;
      }

      // the cells to fill: each row from its edge to the right side ...
      const filled = new Set();
      for (let r = 0; r < ROWS; r++) for (let c = edge[r]; c < COLS; c++) filled.add(`${r},${c}`);
      // ... plus one block in the top-left corner, under the name ...
      filled.add("0,0");
      // ... minus one on the right edge: the lowest row that is mostly on
      // screen, as long as no text sits on it
      const lastRow = Math.max(1, Math.floor((H - SIZE * 0.5) / SIZE));
      const hx0 = (COLS - 1) * SIZE, hy0 = lastRow * SIZE;
      const clear = !zones.some(
        // 32px clearance: text right up against the gap looks cramped (and the
        // web font can be wider than the fallback measured here)
        (z) => z.right + 32 > hx0 && z.left < hx0 + SIZE && z.bottom > hy0 && z.top < hy0 + SIZE,
      );
      if (clear) filled.delete(`${lastRow},${COLS - 1}`);

      const blocks = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!filled.has(`${r},${c}`)) continue;
          const el = document.createElement("div");
          el.className = "menu-block";
          const x = Math.round(c * SIZE), y = Math.round(r * SIZE);
          el.style.left = `${x}px`;
          el.style.top = `${y}px`;
          el.style.width = `${Math.round((c + 1) * SIZE) - x}px`;
          el.style.height = `${Math.round((r + 1) * SIZE) - y}px`;
          blockLayer.appendChild(el);
          // diagonals from the top-right corner (the MENU button) set the order
          const step = COLS - 1 - c + r;
          blocks.push({ el, delay: 0.02 + step * BLOCK_STEP + rand() * 0.04 });
        }
      }
      cleanups.push(() => blocks.forEach(({ el }) => el.remove()));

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
        // the header goes back to blending with the page once the panel is gone
        onReverseComplete: () => document.documentElement.classList.remove("menu-open"),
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

      // dim the page, then the blocks land in steps from the MENU button,
      // each flashing a signature glyph for a moment
      tl.fromTo(menuBgRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "steps(3)" }, 0);
      const blockGlyph = (el) => {
        if (tl.reversed()) return;
        el.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        setTimeout(() => (el.textContent = ""), 110);
      };
      blocks.forEach(({ el, delay }) => {
        tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, ease: "none" }, delay);
        tl.call(blockGlyph, [el], delay);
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

      // ---------- scroll lock ----------
      // The page stays put while the menu is open. Wheel: pause Lenis.
      // Touch and keys: block them directly. (Hiding the scrollbar with
      // overflow:hidden would shift the page and the header sideways.)
      const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);
      const blockTouch = (e) => e.preventDefault();
      const blockKeys = (e) => {
        const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
        if (!typing && SCROLL_KEYS.has(e.key)) e.preventDefault();
      };
      let locked = false;
      const lockScroll = (on) => {
        if (on === locked) return;
        locked = on;
        if (on) {
          getLenis()?.stop();
          menu.addEventListener("touchmove", blockTouch, { passive: false });
          window.addEventListener("keydown", blockKeys);
        } else {
          getLenis()?.start();
          menu.removeEventListener("touchmove", blockTouch);
          window.removeEventListener("keydown", blockKeys);
        }
      };
      cleanups.push(() => lockScroll(false));

      // ---------- open / close ----------
      const toggle = () => {
        const nextOpen = !menu.classList.contains("is-menu-open");
        menu.classList.toggle("is-menu-open", nextOpen);
        menu.classList.remove("is-typed");
        lockScroll(nextOpen);
        if (nextOpen) {
          document.documentElement.classList.add("menu-open");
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
        // unlock before the link acts, so "Work" (/#work) can scroll there
        lockScroll(false);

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
            document.documentElement.classList.remove("menu-open");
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
        <div className="menu-blocks" ref={blocksRef} aria-hidden="true"></div>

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
