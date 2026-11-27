"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { gsap, SplitText } from "@/lib/gsap";

const MENU_ITEMS = [
  { index: "01", label: "Home", href: "/", sans: false },
  { index: "02", label: "Work", href: "/#work", sans: true },
  { index: "03", label: "Gallery", href: "/gallery", sans: false },
  { index: "04", label: "About", href: "/about", sans: true },
  { index: "05", label: "Contact", href: "#contact", sans: false },
];

export default function NavMenu() {
  const menuRef = useRef(null);
  const menuBgRef = useRef(null);
  const itemRefs = useRef([]);
  const navTogglerRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const menuItems = itemRefs.current.filter(Boolean);

      const items = menuItems.map((item) => {
        const index = item.querySelector(".item-index");
        const label = item.querySelector(".item-label");
        const divider = item.querySelector(".item-divider");

        const chars = new SplitText(label, { type: "chars", mask: "chars" })
          .chars;
        const [firstChar, ...trailingChars] = chars;

        const trailingCharBox = document.createElement("span");
        trailingCharBox.className = "item-body";
        trailingChars.forEach((char) =>
          trailingCharBox.appendChild(char.parentElement),
        );
        label.after(trailingCharBox);

        const indexWord = new SplitText(index, {
          type: "words",
          mask: "words",
        }).words;

        gsap.set([indexWord, firstChar], { yPercent: 100 });
        gsap.set(trailingChars, { xPercent: 125 });
        gsap.set(trailingCharBox, { width: 0 });

        return {
          indexWord,
          firstChar,
          trailingChars,
          trailingCharBox,
          divider,
        };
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
      });

      tl.to(menuBgRef.current, { opacity: 1, duration: 0.75 }, 0);

      items.forEach(
        (
          { indexWord, firstChar, trailingChars, trailingCharBox, divider },
          i,
        ) => {
          const startTime = 0.5 + i * 0.15;

          tl.to(
            [indexWord, firstChar],
            { yPercent: 0, duration: 0.75 },
            startTime,
          )
            .to(
              divider,
              { scaleY: 1, duration: 1, ease: "power3.out" },
              startTime + 0.05,
            )
            .to(
              trailingCharBox,
              {
                width: trailingCharBox.scrollWidth,
                duration: 1,
                ease: "power4.inOut",
              },
              startTime + 0.25,
            )
            .to(
              trailingChars,
              { xPercent: 0, duration: 0.75, stagger: 0.05 },
              startTime + 0.5,
            );
        },
      );

      const toggle = () => {
        const nextOpen = !menuRef.current.classList.contains("is-menu-open");
        menuRef.current.classList.toggle("is-menu-open", nextOpen);
        nextOpen ? tl.play() : tl.reverse();
        flickerTextTo(navTogglerRef.current, nextOpen ? "Close" : "Menu");
      };

      const close = () => {
        if (!menuRef.current.classList.contains("is-menu-open")) return;
        menuRef.current.classList.remove("is-menu-open");
        tl.reverse();
        flickerTextTo(navTogglerRef.current, "Menu");
      };

      // Menu items are hidden in CSS until this point (prevents a flash on load)
      menuRef.current.classList.add("is-ready");

      navTogglerRef.current.addEventListener("click", toggle);
      menuItems.forEach((item) => item.addEventListener("click", close));

      return () => {
        navTogglerRef.current?.removeEventListener("click", toggle);
        menuItems.forEach((item) => item.removeEventListener("click", close));
      };
    }, menuRef);

    return () => ctx.revert();
  }, []);

  return (
    <>
      <nav>
        <div className="nav-logo">
          <Link href="/">Portfolio</Link>
        </div>
        <button className="nav-toggler" ref={navTogglerRef}>
          Menu
        </button>
      </nav>

      <nav className="menu" ref={menuRef}>
        <div
          className="menu-bg"
          ref={menuBgRef}
          style={{ backdropFilter: "blur(40px)", WebkitBackdropFilter: "blur(40px)" }}
        ></div>

        {MENU_ITEMS.map((item, i) => {
          const className = `menu-item${item.sans ? " sans" : ""}`;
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
              className={className}
              href={item.href}
              ref={(el) => (itemRefs.current[i] = el)}
            >
              {content}
            </a>
          ) : (
            <Link
              key={item.label}
              className={className}
              href={item.href}
              ref={(el) => (itemRefs.current[i] = el)}
            >
              {content}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
