"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

const TOTAL_IMAGE_COUNT = 12;

const galleryConfig = {
  ovalWidthRatio: 0.28,
  ovalHeightRatio: 0.26,
  tiltAngle: -20,
  idleRotationSpeed: 0.035,
  scrollAcceleration: 0.0055,
  maxRotationSpeed: 2.5,
  speedEasing: 0.05,
  hoverScale: 1.1,
  idleImageZoom: 1.1,
  dimmedBrightness: 0.35,
  hoverDuration: 1,
  hoverEase: "expo.out",
};

export default function GalleryRing() {
  const galleryRef = useRef(null);
  const wrapperRefs = useRef([]);
  const frameRefs = useRef([]);
  const imageRefs = useRef([]);

  useEffect(() => {
    let ovalRadiusX = 0;
    let ovalRadiusY = 0;
    let tiltCos = 0;
    let tiltSin = 0;

    let ringRotation = 0;
    let rotationDirection = 1;
    let rotationSpeed = galleryConfig.idleRotationSpeed;

    let pointerX = -1;
    let pointerY = -1;
    let hoveredItem = null;
    let rafId = null;

    const galleryItems = Array.from({ length: TOTAL_IMAGE_COUNT }).map(
      (_, index) => ({
        wrapper: wrapperRefs.current[index],
        frame: frameRefs.current[index],
        image: imageRefs.current[index],
        ringAngle: (index / TOTAL_IMAGE_COUNT) * Math.PI * 2,
      }),
    );

    galleryItems.forEach((item) => {
      gsap.set(item.frame, { scale: 1 });
      gsap.set(item.image, { scale: galleryConfig.idleImageZoom });
      gsap.set(item.wrapper, { filter: "saturate(1) brightness(1)" });
    });

    function measureGallery() {
      ovalRadiusX = window.innerWidth * galleryConfig.ovalWidthRatio;
      ovalRadiusY = window.innerHeight * galleryConfig.ovalHeightRatio;

      const tiltRadians = (galleryConfig.tiltAngle * Math.PI) / 180;
      tiltCos = Math.cos(tiltRadians);
      tiltSin = Math.sin(tiltRadians);
    }

    function positionItem(item, rotationRadians) {
      const angle = item.ringAngle + rotationRadians;
      const ovalX = Math.cos(angle) * ovalRadiusX;
      const ovalY = Math.sin(angle) * ovalRadiusY;

      const tiltedX = ovalX * tiltCos - ovalY * tiltSin;
      const tiltedY = ovalX * tiltSin + ovalY * tiltCos;

      item.wrapper.style.transform = `translate(${tiltedX}px, ${tiltedY}px)`;
    }

    measureGallery();
    galleryItems.forEach((item) => positionItem(item, 0));

    function getHoveredItem() {
      if (pointerX < 0) return null;
      const target = document.elementFromPoint(pointerX, pointerY);
      const hovered = target ? target.closest(".item") : null;
      return hovered
        ? galleryItems.find((item) => item.wrapper === hovered) || null
        : null;
    }

    function applyHoverState(activeItem) {
      galleryItems.forEach((item) => {
        const isActive = item === activeItem;
        const isDimmed = activeItem && !isActive;

        gsap.to(item.frame, {
          scale: isActive ? galleryConfig.hoverScale : 1,
          duration: galleryConfig.hoverDuration,
          ease: galleryConfig.hoverEase,
          overwrite: true,
        });

        gsap.to(item.image, {
          scale: isActive ? 1 : galleryConfig.idleImageZoom,
          duration: galleryConfig.hoverDuration,
          ease: galleryConfig.hoverEase,
          overwrite: true,
        });

        gsap.to(item.wrapper, {
          filter: `saturate(${isDimmed ? 0 : 1}) brightness(${
            isDimmed ? galleryConfig.dimmedBrightness : 1
          })`,
          duration: galleryConfig.hoverDuration,
          ease: galleryConfig.hoverEase,
          overwrite: true,
        });
      });
    }

    function animateGallery() {
      rotationSpeed +=
        (galleryConfig.idleRotationSpeed - rotationSpeed) *
        galleryConfig.speedEasing;
      ringRotation += rotationSpeed * rotationDirection;
      const rotationRadians = (ringRotation * Math.PI) / 180;

      const itemUnderCursor = getHoveredItem();
      if (itemUnderCursor !== hoveredItem) {
        applyHoverState(itemUnderCursor);
        hoveredItem = itemUnderCursor;
      }

      galleryItems.forEach((item) => positionItem(item, rotationRadians));
      rafId = requestAnimationFrame(animateGallery);
    }

    animateGallery();

    const onWheel = (event) => {
      rotationDirection = event.deltaY > 0 ? 1 : -1;
      rotationSpeed += Math.abs(event.deltaY) * galleryConfig.scrollAcceleration;
      rotationSpeed = Math.min(rotationSpeed, galleryConfig.maxRotationSpeed);
    };
    const onMouseMove = (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
    };
    const onMouseLeave = () => {
      pointerX = -1;
      pointerY = -1;
    };

    window.addEventListener("wheel", onWheel);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("resize", measureGallery);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("resize", measureGallery);
    };
  }, []);

  return (
    <section className="gallery" ref={galleryRef}>
      <div className="gallery-logo">
        <img src="/gallery/logo.png" alt="" />
      </div>

      {Array.from({ length: TOTAL_IMAGE_COUNT }).map((_, index) => (
        <div
          className="item"
          key={index}
          ref={(el) => (wrapperRefs.current[index] = el)}
        >
          <div className="img" ref={(el) => (frameRefs.current[index] = el)}>
            <img
              src={`/gallery/img${index + 1}.jpg`}
              alt=""
              ref={(el) => (imageRefs.current[index] = el)}
            />
          </div>
        </div>
      ))}
    </section>
  );
}
