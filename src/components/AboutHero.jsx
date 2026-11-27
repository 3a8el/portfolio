"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger, SplitText } from "@/lib/gsap";

export default function AboutHero() {
  const rootRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const root = rootRef.current;

      const outroHeaderSplit = SplitText.create(
        root.querySelectorAll(".hero-outro-header h3"),
        {
          type: "lines",
          mask: "lines",
          linesClass: "line",
        },
      );
      gsap.set(outroHeaderSplit.lines, { y: "100%" });

      const fgContent = root.querySelector(".hero-fg-content");
      const fgOverlayDark = root.querySelector(".hero-fg-overlay-dark");
      const fgOverlayAccent = root.querySelector(".hero-fg-overlay");
      const bgCopyLeft = root.querySelectorAll(".hero-bg-content-copy")[0];
      const bgCopyRight = root.querySelectorAll(".hero-bg-content-copy")[1];
      const outroImgTop = root.querySelectorAll(".hero-outro-img")[0];
      const outroImgBottom = root.querySelectorAll(".hero-outro-img")[1];

      let areOutroLinesRevealed = false;

      ScrollTrigger.create({
        trigger: root.querySelector(".hero"),
        start: "top top",
        end: `+=${window.innerHeight * 5}px`,
        pin: true,
        pinSpacing: true,
        scrub: 1,
        onUpdate: (self) => {
          const scrollProgress = self.progress;

          const phase1Progress = gsap.utils.clamp(0, 1, scrollProgress / 0.25);
          const slitLeftEdge = gsap.utils.interpolate(0, 48, phase1Progress);
          const slitRightEdge = gsap.utils.interpolate(100, 52, phase1Progress);

          gsap.set(fgContent, {
            clipPath: `polygon(${slitLeftEdge}% 0%, ${slitRightEdge}% 0%, ${slitRightEdge}% 100%, ${slitLeftEdge}% 100%)`,
          });

          const darkOverlayOpacity = gsap.utils.interpolate(0, 1, phase1Progress);
          gsap.set(fgOverlayDark, { opacity: darkOverlayOpacity });

          const phase2Progress = gsap.utils.clamp(
            0,
            1,
            (scrollProgress - 0.25) / 0.2,
          );
          const fgRotation = gsap.utils.interpolate(0, 65, phase2Progress);
          gsap.set(fgContent, { rotate: fgRotation });

          const phase3Progress = gsap.utils.clamp(
            0,
            1,
            (scrollProgress - 0.45) / 0.2,
          );
          const fgScale = gsap.utils.interpolate(1, 0, phase3Progress);
          gsap.set(fgContent, { scale: fgScale });

          const bgCopyLeftX = gsap.utils.interpolate(0, 100, phase3Progress);
          const bgCopyRightX = gsap.utils.interpolate(0, -100, phase3Progress);
          gsap.set(bgCopyLeft, { x: `${bgCopyLeftX}%` });
          gsap.set(bgCopyRight, { x: `${bgCopyRightX}%` });

          const phase3OverlayProgress = gsap.utils.clamp(
            0,
            1,
            (scrollProgress - 0.45) / 0.05,
          );
          const redOverlayOpacity = gsap.utils.interpolate(
            0,
            1,
            phase3OverlayProgress,
          );
          gsap.set(fgOverlayAccent, { opacity: redOverlayOpacity });

          const phase4Progress = gsap.utils.clamp(
            0,
            1,
            (scrollProgress - 0.65) / 0.2,
          );

          const topImgBottomEdge = gsap.utils.interpolate(0, 100, phase4Progress);
          gsap.set(outroImgTop, {
            clipPath: `polygon(0% 0%, 100% 0%, 100% ${topImgBottomEdge}%, 0% ${topImgBottomEdge}%)`,
          });

          const bottomImgTopEdge = gsap.utils.interpolate(100, 0, phase4Progress);
          gsap.set(outroImgBottom, {
            clipPath: `polygon(0% ${bottomImgTopEdge}%, 100% ${bottomImgTopEdge}%, 100% 100%, 0% 100%)`,
          });

          if (scrollProgress >= 0.9 && !areOutroLinesRevealed) {
            areOutroLinesRevealed = true;
            gsap.to(outroHeaderSplit.lines, {
              y: "0%",
              duration: 0.75,
              stagger: 0.1,
              ease: "power3.out",
            });
          } else if (scrollProgress < 0.9 && areOutroLinesRevealed) {
            areOutroLinesRevealed = false;
            gsap.to(outroHeaderSplit.lines, {
              y: "100%",
              duration: 0.25,
              stagger: -0.05,
              ease: "power3.out",
            });
          }
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div className="about-page" ref={rootRef}>
      <section className="hero">
        <div className="hero-fg-content">
          <div className="hero-fg-img">
            <img src="/about/hero.jpg" alt="" />
          </div>

          <div className="hero-fg-header">
            <h1>Silhouettes against the burning dark</h1>
          </div>

          <div className="hero-fg-overlay-dark"></div>
          <div className="hero-fg-overlay"></div>
        </div>

        <div className="hero-bg-content">
          <div className="hero-bg-content-col">
            <div className="hero-bg-content-copy">
              <h3>Motion</h3>
              <p>
                Bodies drawn through engineered light and open dark. Every
                frame caught between the signal and the shadow that it
                quietly leaves behind.
              </p>
            </div>
          </div>
          <div className="hero-bg-content-col">
            <div className="hero-bg-content-copy">
              <h3>Silence</h3>
              <p>
                Stillness measured in reflected color and slow heat. Where
                the moving crowd dissolves and only the burning outline
                holds against the night.
              </p>
            </div>
          </div>
        </div>

        <div className="hero-outro-content">
          <div className="hero-outro-img">
            <img src="/about/hero-outro-img-1.jpg" alt="" />
          </div>
          <div className="hero-outro-img">
            <img src="/about/hero-outro-img-2.jpg" alt="" />
          </div>
          <div className="hero-outro-header">
            <h3>You become the shape that the light finally learns to find.</h3>
          </div>
        </div>
      </section>

      <section className="about">
        <h3>
          A studio built for image, motion, and the quiet glow that keeps
          burning after.
        </h3>
      </section>
    </div>
  );
}
