import { useLayoutEffect, useRef } from "react";

import "./IntroAnimation.css";

const INTRO_SESSION_KEY = "velora-home-intro-played";

export default function IntroAnimation({ onFinish }) {
  const leashRef = useRef(null);
  const dogRef = useRef(null);
  const tailRef = useRef(null);
  const shadowRef = useRef(null);
  const onFinishRef = useRef(onFinish);
  const finishRef = useRef(() => {});
  onFinishRef.current = onFinish;

  useLayoutEffect(() => {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, "true");

    const page = document.getElementById("site-shell");
    const dog = dogRef.current;
    const tail = tailRef.current;
    const shadow = shadowRef.current;
    const path = leashRef.current;

    if (!page || !dog || !tail || !shadow || !path) {
      console.error("Impossible de démarrer l’animation d’introduction.");
      onFinishRef.current();
      return undefined;
    }

    const originalBackgroundColor = document.body.style.backgroundColor;
    const originalTransform = page.style.transform;
    const originalWillChange = page.style.willChange;
    const D = 3000, L = 220, DW = window.innerWidth < 600 ? 180 : 300, HOPS = 2.4;
    let animationFrameId;
    let t0;
    let finished = false;

    document.body.style.backgroundColor = "#ead7bf";
    page.style.willChange = "transform";
    dog.style.width = `${DW}px`;

    function restoreStyles() {
      document.body.style.backgroundColor = originalBackgroundColor;
      page.style.transform = originalTransform;
      page.style.willChange = originalWillChange;
    }

    function finish() {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(animationFrameId);
      restoreStyles();
      onFinishRef.current();
    }
    finishRef.current = finish;

    function frame(t) {
      const W = window.innerWidth, H = window.innerHeight, p = Math.min(t / D, 1);
      const e = 0.5 * p + 0.5 * p * p * (3 - 2 * p);
      const dogH = DW * 333 / 756, ground = H * 0.5 + dogH / 2;
      const x = -DW + e * (W + L + DW * 0.76 + DW);
      const h = (t / 1000 * HOPS) % 1, air = 4 * h * (1 - h);
      const land = Math.max(0, 1 - Math.min(h, 1 - h) / 0.14);
      const jump = air * 38, sy = 1 - 0.1 * land + 0.05 * air, sx = 1 + 0.08 * land - 0.03 * air;
      dog.style.transform = `translate(${x}px,${ground - dogH - jump}px) rotate(${(h - 0.5) * 10}deg) scale(${sx},${sy})`;
      tail.style.transform = `rotate(${Math.sin(t / 1000 * 14) * 16}deg)`;
      shadow.style.cssText = `left:${x + DW * 0.5}px;top:${ground - 6}px;opacity:${0.28 - air * 0.14};transform:translateX(-50%) scaleX(${1 - air * 0.35})`;
      const cx = x + DW * 0.24, cy = ground - dogH - jump + dogH * 0.47;
      const edge = Math.min(W, x + DW * 0.24 - L);
      page.style.transform = `translateX(${edge - W}px)`;
      const ay = ground - dogH * 0.5 + 14, sag = 4 + land * 12;
      path.setAttribute("d", `M${edge} ${ay} Q${(edge + cx) / 2} ${(ay + cy) / 2 + sag} ${cx} ${cy}`);
    }

    function loop(now) {
      t0 ??= now;
      frame(now - t0);
      if (now - t0 < D) {
        animationFrameId = window.requestAnimationFrame(loop);
      } else {
        finish();
      }
    }

    frame(0);
    animationFrameId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      restoreStyles();
      finishRef.current = () => {};
    };
  }, []);

  return (
    <button
      type="button"
      className="velora-intro-animation"
      onClick={() => finishRef.current()}
      aria-label="Passer l’animation d’introduction"
    >
      <svg className="velora-intro-leash" aria-hidden="true">
        <path ref={leashRef} fill="none" stroke="#c9531a" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <span ref={shadowRef} className="velora-intro-shadow" aria-hidden="true" />
      <span ref={dogRef} className="velora-intro-dog" aria-hidden="true">
        <img ref={tailRef} className="velora-intro-tail" src="/assets/brand-tail.png" alt="" />
        <img src="/assets/brand-dog.png" alt="" />
      </span>
      <span className="velora-intro-skip" aria-hidden="true">Passer</span>
    </button>
  );
}
