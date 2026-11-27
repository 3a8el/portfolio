"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

export default function Hero() {
  const heroRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const heroSection = heroRef.current;
      const heroBackground = heroSection.querySelector(".hero-bg");
      const heroContent = heroSection.querySelector(".hero-content");
      const heroRevealer = heroSection.querySelector(".hero-revealer");
      const heroImagesWrapper = heroSection.querySelector(".hero-images");
      const heroImages = gsap.utils.toArray(
        heroSection.querySelectorAll(".hero-img"),
      );
      const heroOutroContent = heroSection.querySelector(
        ".hero-outro-content",
      );

      const heroOutroClone = heroOutroContent.cloneNode(true);
      heroOutroContent.classList.add("hero-outro-left");
      heroOutroClone.classList.add("hero-outro-right");
      heroOutroContent.parentNode.appendChild(heroOutroClone);

      gsap.set(heroSection.querySelectorAll(".hero-outro-left"), {
        clipPath: "polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%)",
      });
      gsap.set(heroSection.querySelectorAll(".hero-outro-right"), {
        clipPath: "polygon(50% 0%, 100% 0%, 100% 100%, 50% 100%)",
      });

      gsap.set(heroImagesWrapper, { scale: 1 });

      const heroScrollTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: heroSection.querySelector(".hero"),
          start: "top top",
          end: () => `+=${window.innerHeight * 7}`,
          pin: true,
          pinSpacing: false,
          scrub: true,
          invalidateOnRefresh: true,
        },
      });

      heroScrollTimeline.to(heroBackground, { scale: 1, duration: 0.5 }, 0);

      heroScrollTimeline.to(
        heroRevealer,
        {
          clipPath: "polygon(49.5% 0%, 50.5% 0%, 50.5% 100%, 49.5% 100%)",
          duration: 0.2,
        },
        0,
      );

      heroScrollTimeline.to(
        heroRevealer,
        {
          clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
          duration: 0.3,
        },
        0.2,
      );

      const cascadeStart = 0.4;
      const cascadeStagger = 0.04;
      const cascadeDuration = 0.16;

      heroImages.forEach((heroImage, index) => {
        heroScrollTimeline.to(
          heroImage,
          {
            clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
            scale: 1,
            duration: cascadeDuration,
          },
          cascadeStart + index * cascadeStagger,
        );
      });

      heroScrollTimeline.to(
        heroSection.querySelectorAll(".hero-outro-content"),
        { scale: 1, duration: cascadeDuration },
        cascadeStart + heroImages.length * cascadeStagger + cascadeStagger * 0.5,
      );

      heroScrollTimeline.set(
        [heroBackground, heroContent, heroRevealer, heroImagesWrapper],
        { autoAlpha: 0 },
        0.7,
      );

      heroScrollTimeline.set(
        heroSection.querySelector(".hero"),
        { backgroundColor: "transparent" },
        0.7,
      );

      heroScrollTimeline.to(
        heroSection.querySelectorAll(".hero-outro-left"),
        { xPercent: -150, duration: 0.3 },
        0.7,
      );
      heroScrollTimeline.to(
        heroSection.querySelectorAll(".hero-outro-right"),
        { xPercent: 50, duration: 0.3 },
        0.7,
      );
    }, heroRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={heroRef} className="section-hero" id="top">
      <section className="hero">
        <div className="hero-bg">
          <img src="/hero-bg.jpg" alt="" />
        </div>

        <div className="hero-content">
          <h1>A modern approach to design and timeless digital experiences</h1>
        </div>

        <div className="hero-revealer"></div>

        <div className="hero-images">
          <div className="hero-img">
            <img src="/hero-img-1.jpg" alt="" />
          </div>
          <div className="hero-img">
            <img src="/hero-img-2.jpg" alt="" />
          </div>
          <div className="hero-img">
            <img src="/hero-img-3.jpg" alt="" />
          </div>
        </div>

        <div className="hero-outro-content">
          <h1>
            Thoughtfully crafted work designed to inspire modern digital
            connections
          </h1>
        </div>
      </section>
    </div>
  );
}
