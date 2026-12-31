import {
  useState,
  useRef,
  forwardRef,
  useCallback,
  useMemo,
  useEffect,
} from "react";
import "./Work.css";
import { useButtonSounds } from "../hooks/useButtonSounds";
import AnimatedArrow from "../components/AnimatedArrow";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useGSAP } from "@gsap/react";
import GrassOverlay from "../components/GrassOverlay";
import ScrollTrigger from "gsap/ScrollTrigger";
import star from "/star.svg";
import WorkCursor from "../components/WorkCursor";
import { HandArt, HandShadow } from "../components/Hand/Hand";
import { useHandRig } from "../components/Hand/useHandRig";

gsap.registerPlugin(ScrollTrigger, CustomEase);

const BASE_PATH = "";
const PROJECTS_JSON_URL = `${BASE_PATH}/data/projects.json`;
const FALLBACK_IMG_SRC = BASE_PATH + "/project_imgs/placeholder.webp";

const LEGO_GRID      = 30;
const LEGO_REVEAL_MS = 1200;
const LEGO_BAND_FRAC = 0.30;
const LEGO_FADE_MS   = 350;
const LEGO_JITTER    = LEGO_GRID * 0.65;
const LEGO_LIGHT_ANGLE = Math.atan2(-0.707, -0.707);
const legoClamp = (v) => (v > 255 ? 255 : v < 0 ? 0 : v | 0);
const legoHash  = (ix, iy) => ((Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453) % 1 + 1) % 1;

const drawLegoBrick = (ctx, r, g, b, bx, by, cornerR, studR) => {
  const cx = bx + LEGO_GRID / 2;
  const cy = by + LEGO_GRID / 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, LEGO_GRID, LEGO_GRID, cornerR);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, by, LEGO_GRID, LEGO_GRID, cornerR);
  ctx.clip();
  const bevel = ctx.createLinearGradient(bx, by, bx + LEGO_GRID, by + LEGO_GRID);
  bevel.addColorStop(0,    "rgba(255,255,255,0.15)");
  bevel.addColorStop(0.35, "rgba(255,255,255,0)");
  bevel.addColorStop(0.65, "rgba(0,0,0,0)");
  bevel.addColorStop(1,    "rgba(0,0,0,0.18)");
  ctx.fillStyle = bevel;
  ctx.fillRect(bx, by, LEGO_GRID, LEGO_GRID);
  if (studR >= 1.5) {
    const shCx = cx + 0.707 * studR * 0.34;
    const shCy = cy + 0.707 * studR * 0.34;
    const sh = ctx.createRadialGradient(shCx, shCy, studR * 0.55, shCx, shCy, studR * 1.25);
    sh.addColorStop(0, "rgba(0,0,0,0.30)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sh;
    ctx.fillRect(bx, by, LEGO_GRID, LEGO_GRID);
  }
  ctx.restore();
  if (studR < 1.5) return;
  ctx.beginPath();
  ctx.arc(cx, cy, studR, 0, Math.PI * 2);
  ctx.fillStyle = `rgb(${legoClamp(r + 6)},${legoClamp(g + 6)},${legoClamp(b + 6)})`;
  ctx.fill();
  const rim = ctx.createConicGradient(LEGO_LIGHT_ANGLE, cx, cy);
  rim.addColorStop(0,   "rgba(255,255,255,0.58)");
  rim.addColorStop(0.3, "rgba(255,255,255,0)");
  rim.addColorStop(0.5, "rgba(0,0,0,0.30)");
  rim.addColorStop(0.7, "rgba(255,255,255,0)");
  rim.addColorStop(1,   "rgba(255,255,255,0.58)");
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(0.7, studR * 0.14);
  ctx.beginPath();
  ctx.arc(cx, cy, studR * 0.93, 0, Math.PI * 2);
  ctx.stroke();
};

const buildLegoCache = (img, w, h) => {
  const cols = Math.ceil(w / LEGO_GRID);
  const rows = Math.ceil(h / LEGO_GRID);
  const samp = document.createElement("canvas");
  samp.width = cols; samp.height = rows;
  const sCtx = samp.getContext("2d");
  sCtx.imageSmoothingEnabled = true;
  sCtx.drawImage(img, 0, 0, cols, rows);
  const { data } = sCtx.getImageData(0, 0, cols, rows);
  const studR   = LEGO_GRID * 0.30;
  const cornerR = Math.max(0.5, LEGO_GRID * 0.12);
  const make = (withStud) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const cCtx = c.getContext("2d");
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = (row * cols + col) * 4;
        drawLegoBrick(cCtx, data[i], data[i + 1], data[i + 2],
          col * LEGO_GRID, row * LEGO_GRID, cornerR, withStud ? studR : 0);
      }
    }
    return c;
  };
  return { studded: make(true), plain: make(false), w, h };
};

const applyLegoRadialClip = (ctx, w, h, threshold) => {
  const cols = Math.ceil(w / LEGO_GRID);
  const rows = Math.ceil(h / LEGO_GRID);
  const cx = w / 2, cy = h / 2;
  ctx.beginPath();
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const dist = Math.max(
        Math.abs((ix + 0.5) * LEGO_GRID - cx),
        Math.abs((iy + 0.5) * LEGO_GRID - cy)
      );
      if (dist < threshold + (legoHash(ix, iy) - 0.5) * LEGO_JITTER)
        ctx.rect(ix * LEGO_GRID, iy * LEGO_GRID, LEGO_GRID, LEGO_GRID);
    }
  }
};

const getAppScale = () => {
    const value = getComputedStyle(document.documentElement)
        .getPropertyValue("--app-scale")
        .trim();

    return parseFloat(value) || 1;
};

const Work = forwardRef(({ handleProjectSelect }, ref) => {
  const { playHover, playClick } = useButtonSounds();
  const [projectsData, setProjectsData] = useState(null);
  const [hoveredIndex, setHoveredIndex] = useState(() => {
    if (typeof window === "undefined") return 0;
    return window.innerWidth < 1201 ? -1 : 0;
  });
  const [selectedIndex, setSelectedIndex] = useState(null);

  const [scale, setScale] = useState(getAppScale);
  useEffect(() => {
    const apply = () => setScale(getAppScale());
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);
  const imagesRef = useRef({});
  const topImgRef = useRef(null);
  const bottomImgRef = useRef(null);
  const prevActiveIndex = useRef(null);
  const handRef = useRef(null);
  const handShadowRef = useRef(null);
  const pictureRef = useRef(null);
  const grassTargetRef1 = useRef(null);
  const grassTargetRef2 = useRef(null);
  const headingRef = useRef(null);
  const starRefsMap = useRef({});

    const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
    const [isCursorVisible, setIsCursorVisible] = useState(false);

  const pixelCanvasRef = useRef(null);
  const legoRafRef = useRef(null);
  const legoObserverRef = useRef(null);
  const legoCacheRef = useRef(null);

    const handleImgMouseMove = useCallback((e) => {
      const s = getAppScale();
      setCursorPos({ x: e.clientX / s, y: e.clientY / s });
    }, []);

    const handleImgMouseEnter = useCallback(
      (e) => {
        // Ensure the cursor position is correct on first entry,
        // even if there hasn't been a prior mousemove in this area.
        handleImgMouseMove(e);
        setIsCursorVisible(true);
      },
      [handleImgMouseMove]
    );

    const handleImgMouseLeave = useCallback(() => {
    setIsCursorVisible(false);
    }, []);


  const syncCanvasSize = useCallback(() => {
    const canvas = pixelCanvasRef.current;
    const img = topImgRef.current;
    if (!canvas || !img) return;

    const { offsetWidth, offsetHeight } = img;
    if (offsetWidth > 0 && offsetHeight > 0) {
      canvas.width = offsetWidth;
      canvas.height = offsetHeight;
    }
  }, []);

  useEffect(() => {
    const img = topImgRef.current;
    if (!img) return;

    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(img);
    syncCanvasSize();

    return () => ro.disconnect();
  }, [syncCanvasSize]);

  const runLegoReveal = useCallback(() => {
    const canvas = pixelCanvasRef.current;
    const cache  = legoCacheRef.current;
    if (!canvas || !cache) return;

    if (legoRafRef.current) cancelAnimationFrame(legoRafRef.current);

    const { studded, plain, w, h } = cache;
    if (canvas.width !== w || canvas.height !== h) return;

    const off    = document.createElement("canvas");
    off.width = w; off.height = h;
    const offCtx = off.getContext("2d");
    const maxR   = Math.max(w, h) / 2 + LEGO_GRID;
    const start  = performance.now();
    const ctx    = canvas.getContext("2d");

    canvas.style.transition = "none";
    canvas.style.opacity    = "1";

    const frame = (now) => {
      const t  = Math.min(1, (now - start) / LEGO_REVEAL_MS);
      const rp = t * (1 + LEGO_BAND_FRAC);

      offCtx.clearRect(0, 0, w, h);
      offCtx.drawImage(studded, 0, 0);

      const plainR = rp * maxR;
      if (plainR > 0) {
        offCtx.save();
        applyLegoRadialClip(offCtx, w, h, plainR);
        offCtx.clip();
        offCtx.drawImage(plain, 0, 0);
        offCtx.restore();
      }

      const imageR = (rp - LEGO_BAND_FRAC) * maxR;
      if (imageR > 0) {
        offCtx.save();
        applyLegoRadialClip(offCtx, w, h, imageR);
        offCtx.clip();
        offCtx.globalCompositeOperation = "destination-out";
        offCtx.fillStyle = "rgba(0,0,0,1)";
        offCtx.fillRect(0, 0, w, h);
        offCtx.globalCompositeOperation = "source-over";
        offCtx.restore();
      }

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(off, 0, 0);

      if (t < 1) {
        legoRafRef.current = requestAnimationFrame(frame);
      } else {
        legoRafRef.current = null;
        canvas.style.transition = `opacity ${LEGO_FADE_MS}ms ease`;
        canvas.style.opacity    = "0";
      }
    };

    legoRafRef.current = requestAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!projectsData || projectsData.length === 0) return;

    const canvas = pixelCanvasRef.current;
    const img    = topImgRef.current;
    if (!canvas || !img) return;

    // Reduced motion: skip the Lego-reveal overlay, show the clean image.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      canvas.style.transition = "none";
      canvas.style.opacity = "0";
      return;
    }

    const startObserver = () => {
      syncCanvasSize();
      const w = canvas.width, h = canvas.height;
      if (w === 0 || h === 0 || !img.complete || img.naturalWidth === 0) return;

      const ctx = canvas.getContext("2d");
      canvas.style.transition = "none";
      canvas.style.opacity    = "1";

      // Immediately cover the real image so it never flashes through
      ctx.fillStyle = "#C2E9E7";
      ctx.fillRect(0, 0, w, h);

      // Build the lego cache in the next frame (heavy sync work)
      legoRafRef.current = requestAnimationFrame(() => {
        legoRafRef.current = null;
        legoCacheRef.current = buildLegoCache(img, w, h);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(legoCacheRef.current.studded, 0, 0);

        legoObserverRef.current = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                runLegoReveal();
                legoObserverRef.current?.disconnect();
              }
            });
          },
          { threshold: 0.5 }
        );

        legoObserverRef.current.observe(canvas);
      });
    };

    if (img.complete && img.naturalWidth > 0) {
      startObserver();
    } else {
      img.addEventListener("load", startObserver, { once: true });
    }

    return () => {
      legoObserverRef.current?.disconnect();
      if (legoRafRef.current) cancelAnimationFrame(legoRafRef.current);
    };
  }, [projectsData, syncCanvasSize, runLegoReveal]);

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const res = await fetch(PROJECTS_JSON_URL);
        if (!res.ok) throw new Error("Failed to fetch projects.json");
        const data = await res.json();
        setProjectsData(data.projects || []);
      } catch (err) {
        console.error("[ERROR] Could not load projects.json:", err);
        setProjectsData([]);
      }
    };
    loadProjects();
  }, []);

  const activeIndex = useMemo(() => {
    if (selectedIndex !== null) return selectedIndex;
    if (hoveredIndex >= 0) return hoveredIndex;
    return 0;
  }, [hoveredIndex, selectedIndex]);

  // activeIndex falls back to 0 so the preview image always has something to
  // show. Spinning stars are a hover/active affordance, so they need a real
  // hover or selection — on touch, hoveredIndex stays -1 and nothing spins.
  const hasActiveCard = selectedIndex !== null || hoveredIndex >= 0;

  const activeProject = useMemo(() => {
    if (!projectsData || projectsData.length === 0) return {};
    if (activeIndex < 0 || activeIndex >= projectsData.length) return {};
    return projectsData[activeIndex] ?? {};
  }, [activeIndex, projectsData]);

  const getOrLoadImage = (src) => {
    if (imagesRef.current[src]) return imagesRef.current[src];
    const img = new Image();
    img.src = src;
    imagesRef.current[src] = img;
    return img;
  };

  useEffect(() => {
    if (!projectsData || projectsData.length === 0) return;
    const sources = projectsData.map((p) =>
      p.img ? BASE_PATH + p.img : FALLBACK_IMG_SRC
    );
    if (!sources.includes(FALLBACK_IMG_SRC)) sources.push(FALLBACK_IMG_SRC);
    sources.forEach((src) => getOrLoadImage(src));
  }, [projectsData]);

  // The projects load late and change the page height, so scroll positions need measuring again
  useGSAP(() => {
    if (!projectsData) return;
    const refresh = gsap.delayedCall(0.5, () => ScrollTrigger.refresh());
    return () => refresh.kill();
  }, [projectsData]);

  // He taps the preview each time it changes to another project
  const handRigRef = useHandRig({
    handRef,
    shadowRef: handShadowRef,
    pictureRef,
    trigger: "#WORK",
    ready: !!projectsData,
  });
  const tappedIndex = useRef(activeIndex);
  useEffect(() => {
    if (tappedIndex.current === activeIndex) return;
    tappedIndex.current = activeIndex;
    handRigRef.current?.tap();
  }, [activeIndex, handRigRef]);

  useEffect(() => {
    if (!headingRef.current || !projectsData) return;
    const section = document.querySelector("#WORK");
    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        headingRef.current?.classList.toggle("heading--active", entry.isIntersecting);
      },
      // rootMargin -40% on bottom mirrors "start: top 60%" — fires when
      // the section's top has crossed 60% down from the top of the viewport
      { rootMargin: "0px 0px -40% 0px" }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, [projectsData]);

  useGSAP(() => {
    if (!projectsData) return;

    Object.entries(starRefsMap.current).forEach(([projIndex, starArray]) => {
      if (Array.isArray(starArray)) {
        starArray.forEach((star) => {
          if (star) {
            gsap.killTweensOf(star);
            gsap.set(star, { rotate: 0 });
          }
        });
      }
    });

    if (activeIndex < 0 || !hasActiveCard) return;

    const starRefs = starRefsMap.current[activeIndex];
    if (!starRefs || starRefs.length === 0) return;

    // Reduced motion: leave tag stars static instead of spinning on hover.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    CustomEase.create("wave", "M0,0 C0.6,0, 0.3,1.4, 1,1");

    const tl = gsap.timeline();

    starRefs.forEach((starEl, idx) => {
      if (starEl) {
        tl.to(
          starEl,
          {
            rotate: "360deg",
            duration: 3,
            ease: "wave",
            repeat: -1,
          },
          idx * 0.8
        );
      }
    });

    return () => {
      tl.kill();
    };
  }, [activeIndex, hasActiveCard, projectsData]);

  // ClipPath reveal animation when active project changes
    useGSAP(() => {
    if (!topImgRef.current || !bottomImgRef.current) return;
    if (!projectsData || projectsData.length === 0) return;

    const newSrc = activeProject.img
        ? BASE_PATH + activeProject.img
        : FALLBACK_IMG_SRC;

    // First mount — set both without animating
    if (prevActiveIndex.current === null) {
        topImgRef.current.src = newSrc;
        bottomImgRef.current.src = newSrc;
        gsap.set(topImgRef.current, {
            clipPath: "inset(0% 0% 0% 0% round 6px)",
        });
        prevActiveIndex.current = activeIndex;
        return;
    }

    if (activeIndex === prevActiveIndex.current) return;

    // Kill any in-progress animation
    gsap.killTweensOf(topImgRef.current);

    // Snapshot outgoing image onto bottom layer
    bottomImgRef.current.src = topImgRef.current.src;

    // Set new src on top layer, collapsed via clippath
    topImgRef.current.src = newSrc;
    gsap.set(topImgRef.current, {
        clipPath: "inset(50% 50% 50% 50% round 6px)",
    });

    gsap.fromTo(topImgRef.current,
        {
        clipPath: "inset(50% 50% 50% 50% round 6px)",
        },
        {
        clipPath: "inset(0% 0% 0% 0% round 6px)",
        duration: 0.9,
        ease: "power2.inOut",
        onComplete: () => {
        if (topImgRef.current) {
                gsap.set(topImgRef.current, {
                clipPath: "inset(0% 0% 0% 0% round 6px)",
            });
        }
        },
    });

    prevActiveIndex.current = activeIndex;
    }, [activeIndex, projectsData, activeProject]);

  const handleMouseEnter = useCallback(
    (index) => setHoveredIndex(index),
    []
  );
  const handleMouseLeave = useCallback(() => {
    if (typeof window === "undefined") {
      setHoveredIndex(0);
      return;
    }
    setHoveredIndex(window.innerWidth < 1201 ? -1 : 0);
  }, []);

  const handleClick = useCallback(
    (project, index) => {
      setSelectedIndex(index);
      handleProjectSelect(project);
    },
    [handleProjectSelect]
  );

  if (!projectsData) {
    return (
      <section id="WORK" ref={ref} aria-label="Work">
        <div style={{ textAlign: "center", padding: "100px" }}>
          Loading Works...
        </div>
      </section>
    );
  }

  return (
    <section id="WORK" ref={ref}>
      <div className="extremes-wrapper-left">
        <div className="extremes"></div>
      </div>

      <div className="middle">
        <div className="right">
          <div className="headingWrapper">
            <h2 className="heading" ref={headingRef}>
              <div className="workHeadingWrapper">
                <span className="heading-bracket left">{"<"}</span>
                WORKS
                <span className="heading-bracket right">{"/>"}</span>
              </div>
              <div className="descHeading">
                A collection of Kashyap's curated works. Choose one below
                to view.
              </div>
            </h2>
            <div className="rounder" ref={grassTargetRef2}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="9"
                height="9"
                viewBox="0 0 9 9"
                fill="none"
              >
                <path
                  d="M0 0H9C4.02944 0 3.22128e-07 4.02944 0 9V0Z"
                  fill="var(--off-teal)"
                />
              </svg>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="9"
                height="9"
                viewBox="0 0 9 9"
                fill="none"
              >
                <path
                  d="M9 0H0C4.97056 0 9 4.02944 9 9V0Z"
                  fill="var(--off-teal)"
                />
              </svg>
            </div>
          </div>

          {projectsData.map((project, index) => {
            const isActive = hoveredIndex === index || selectedIndex === index;
            return (
              <div
                key={index}
                className={`project ${isActive ? "project--active" : ""}`}
                role="button"
                tabIndex={0}
                aria-label={`View project: ${project.name}`}
                onMouseEnter={() => { handleMouseEnter(index); playHover(3); }}
                onMouseLeave={handleMouseLeave}
                onClick={() => { handleClick(project, index); playClick(3); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(project, index); playClick(3); } }}
              >
                <div className="title">
                  <AnimatedArrow isActive={hoveredIndex !== index} />
                  <h3>{project.name}</h3>
                  <AnimatedArrow isActive={hoveredIndex === index} />
                </div>
                <div className="description">
                  <p className="description-text">{project.description}</p>
                </div>
                <div className="tags">
                  {project.tags?.map((tag, tagIndex) => (
                    <div className="tag" key={tagIndex}>
                      <img
                        ref={(el) => {
                          if (el) {
                            if (!starRefsMap.current[index]) {
                              starRefsMap.current[index] = [];
                            }
                            starRefsMap.current[index][tagIndex] = el;
                          }
                        }}
                        src={star}
                        alt=""
                      />
                      {tag}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="left">
          <div className="img-superwrapper">
            <div className="hand-wrapper">
              <HandArt svgRef={handRef} className="hand" />
            </div>

            <div className="first">
              {/* <svg
                className="cell"
                ref={grassTargetRef1}
                width="229"
                height="132"
                viewBox="0 0 229 132"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="229" height="132" rx="9" fill="#C2E9E7" />
                <path
                  d="M14.5 29.4483V22H38.5V29.4483C38.5 36.0757 33.1274 41.4483 26.5 41.4483C19.8726 41.4483 14.5 36.0757 14.5 29.4483Z"
                  fill="#559991"
                />
                <circle cx="26.5" cy="22" r="12" fill="#C2E9E7" />
                <path
                  d="M26.5 10C33.1274 10 38.5 15.3726 38.5 22C38.5 22.2781 38.4893 22.5538 38.4707 22.8271C38.0453 16.586 32.8491 11.6553 26.5 11.6553C20.1509 11.6553 14.9537 16.586 14.5283 22.8271C14.5097 22.5538 14.5 22.278 14.5 22C14.5 15.3726 19.8726 10 26.5 10Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M58.5 29.4483V22H82.5V29.4483C82.5 36.0757 77.1274 41.4483 70.5 41.4483C63.8726 41.4483 58.5 36.0757 58.5 29.4483Z"
                  fill="#559991"
                />
                <circle cx="70.5" cy="22" r="12" fill="#C2E9E7" />
                <path
                  d="M70.5 10C77.1274 10 82.5 15.3726 82.5 22C82.5 22.2781 82.4893 22.5538 82.4707 22.8271C82.0453 16.586 76.8491 11.6553 70.5 11.6553C64.1509 11.6553 58.9537 16.586 58.5283 22.8271C58.5097 22.5538 58.5 22.278 58.5 22C58.5 15.3726 63.8726 10 70.5 10Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M102.5 29.4483V22H126.5V29.4483C126.5 36.0757 121.127 41.4483 114.5 41.4483C107.873 41.4483 102.5 36.0757 102.5 29.4483Z"
                  fill="#559991"
                />
                <circle cx="114.5" cy="22" r="12" fill="#C2E9E7" />
                <path
                  d="M114.5 10C121.127 10 126.5 15.3726 126.5 22C126.5 22.2781 126.489 22.5538 126.471 22.8271C126.045 16.586 120.849 11.6553 114.5 11.6553C108.151 11.6553 102.954 16.586 102.528 22.8271C102.51 22.5538 102.5 22.278 102.5 22C102.5 15.3726 107.873 10 114.5 10Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M146.5 29.4483V22H170.5V29.4483C170.5 36.0757 165.127 41.4483 158.5 41.4483C151.873 41.4483 146.5 36.0757 146.5 29.4483Z"
                  fill="#559991"
                />
                <circle cx="158.5" cy="22" r="12" fill="#C2E9E7" />
                <path
                  d="M158.5 10C165.127 10 170.5 15.3726 170.5 22C170.5 22.2781 170.489 22.5538 170.471 22.8271C170.045 16.586 164.849 11.6553 158.5 11.6553C152.151 11.6553 146.954 16.586 146.528 22.8271C146.51 22.5538 146.5 22.278 146.5 22C146.5 15.3726 151.873 10 158.5 10Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M190.5 29.4483V22H214.5V29.4483C214.5 36.0757 209.127 41.4483 202.5 41.4483C195.873 41.4483 190.5 36.0757 190.5 29.4483Z"
                  fill="#559991"
                />
                <circle cx="202.5" cy="22" r="12" fill="#C2E9E7" />
                <path
                  d="M202.5 10C209.127 10 214.5 15.3726 214.5 22C214.5 22.2781 214.489 22.5538 214.471 22.8271C214.045 16.586 208.849 11.6553 202.5 11.6553C196.151 11.6553 190.954 16.586 190.528 22.8271C190.51 22.5538 190.5 22.278 190.5 22C190.5 15.3726 195.873 10 202.5 10Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M14.5 73.4483V66H38.5V73.4483C38.5 80.0757 33.1274 85.4483 26.5 85.4483C19.8726 85.4483 14.5 80.0757 14.5 73.4483Z"
                  fill="#559991"
                />
                <circle cx="26.5" cy="66" r="12" fill="#C2E9E7" />
                <path
                  d="M26.5 54C33.1274 54 38.5 59.3726 38.5 66C38.5 66.2781 38.4893 66.5538 38.4707 66.8271C38.0453 60.586 32.8491 55.6553 26.5 55.6553C20.1509 55.6553 14.9537 60.586 14.5283 66.8271C14.5097 66.5538 14.5 66.278 14.5 66C14.5 59.3726 19.8726 54 26.5 54Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M58.5 73.4483V66H82.5V73.4483C82.5 80.0757 77.1274 85.4483 70.5 85.4483C63.8726 85.4483 58.5 80.0757 58.5 73.4483Z"
                  fill="#559991"
                />
                <circle cx="70.5" cy="66" r="12" fill="#C2E9E7" />
                <path
                  d="M70.5 54C77.1274 54 82.5 59.3726 82.5 66C82.5 66.2781 82.4893 66.5538 82.4707 66.8271C82.0453 60.586 76.8491 55.6553 70.5 55.6553C64.1509 55.6553 58.9537 60.586 58.5283 66.8271C58.5097 66.5538 58.5 66.278 58.5 66C58.5 59.3726 63.8726 54 70.5 54Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M102.5 73.4483V66H126.5V73.4483C126.5 80.0757 121.127 85.4483 114.5 85.4483C107.873 85.4483 102.5 80.0757 102.5 73.4483Z"
                  fill="#559991"
                />
                <circle cx="114.5" cy="66" r="12" fill="#C2E9E7" />
                <path
                  d="M114.5 54C121.127 54 126.5 59.3726 126.5 66C126.5 66.2781 126.489 66.5538 126.471 66.8271C126.045 60.586 120.849 55.6553 114.5 55.6553C108.151 55.6553 102.954 60.586 102.528 66.8271C102.51 66.5538 102.5 66.278 102.5 66C102.5 59.3726 107.873 54 114.5 54Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M146.5 73.4483V66H170.5V73.4483C170.5 80.0757 165.127 85.4483 158.5 85.4483C151.873 85.4483 146.5 80.0757 146.5 73.4483Z"
                  fill="#559991"
                />
                <circle cx="158.5" cy="66" r="12" fill="#C2E9E7" />
                <path
                  d="M158.5 54C165.127 54 170.5 59.3726 170.5 66C170.5 66.2781 170.489 66.5538 170.471 66.8271C170.045 60.586 164.849 55.6553 158.5 55.6553C152.151 55.6553 146.954 60.586 146.528 66.8271C146.51 66.5538 146.5 66.278 146.5 66C146.5 59.3726 151.873 54 158.5 54Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M190.5 73.4483V66H214.5V73.4483C214.5 80.0757 209.127 85.4483 202.5 85.4483C195.873 85.4483 190.5 80.0757 190.5 73.4483Z"
                  fill="#559991"
                />
                <circle cx="202.5" cy="66" r="12" fill="#C2E9E7" />
                <path
                  d="M202.5 54C209.127 54 214.5 59.3726 214.5 66C214.5 66.2781 214.489 66.5538 214.471 66.8271C214.045 60.586 208.849 55.6553 202.5 55.6553C196.151 55.6553 190.954 60.586 190.528 66.8271C190.51 66.5538 190.5 66.278 190.5 66C190.5 59.3726 195.873 54 202.5 54Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M14.5 117.448V110H38.5V117.448C38.5 124.076 33.1274 129.448 26.5 129.448C19.8726 129.448 14.5 124.076 14.5 117.448Z"
                  fill="#559991"
                />
                <circle cx="26.5" cy="110" r="12" fill="#C2E9E7" />
                <path
                  d="M26.5 98C33.1274 98 38.5 103.373 38.5 110C38.5 110.278 38.4893 110.554 38.4707 110.827C38.0453 104.586 32.8491 99.6553 26.5 99.6553C20.1509 99.6553 14.9537 104.586 14.5283 110.827C14.5097 110.554 14.5 110.278 14.5 110C14.5 103.373 19.8726 98 26.5 98Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M58.5 117.448V110H82.5V117.448C82.5 124.076 77.1274 129.448 70.5 129.448C63.8726 129.448 58.5 124.076 58.5 117.448Z"
                  fill="#559991"
                />
                <circle cx="70.5" cy="110" r="12" fill="#C2E9E7" />
                <path
                  d="M70.5 98C77.1274 98 82.5 103.373 82.5 110C82.5 110.278 82.4893 110.554 82.4707 110.827C82.0453 104.586 76.8491 99.6553 70.5 99.6553C64.1509 99.6553 58.9537 104.586 58.5283 110.827C58.5097 110.554 58.5 110.278 58.5 110C58.5 103.373 63.8726 98 70.5 98Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M102.5 117.448V110H126.5V117.448C126.5 124.076 121.127 129.448 114.5 129.448C107.873 129.448 102.5 124.076 102.5 117.448Z"
                  fill="#559991"
                />
                <circle cx="114.5" cy="110" r="12" fill="#C2E9E7" />
                <path
                  d="M114.5 98C121.127 98 126.5 103.373 126.5 110C126.5 110.278 126.489 110.554 126.471 110.827C126.045 104.586 120.849 99.6553 114.5 99.6553C108.151 99.6553 102.954 104.586 102.528 110.827C102.51 110.554 102.5 110.278 102.5 110C102.5 103.373 107.873 98 114.5 98Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M146.5 117.448V110H170.5V117.448C170.5 124.076 165.127 129.448 158.5 129.448C151.873 129.448 146.5 124.076 146.5 117.448Z"
                  fill="#559991"
                />
                <circle cx="158.5" cy="110" r="12" fill="#C2E9E7" />
                <path
                  d="M158.5 98C165.127 98 170.5 103.373 170.5 110C170.5 110.278 170.489 110.554 170.471 110.827C170.045 104.586 164.849 99.6553 158.5 99.6553C152.151 99.6553 146.954 104.586 146.528 110.827C146.51 110.554 146.5 110.278 146.5 110C146.5 103.373 151.873 98 158.5 98Z"
                  fill="#FBFFFD"
                />
                <path
                  d="M190.5 117.448V110H214.5V117.448C214.5 124.076 209.127 129.448 202.5 129.448C195.873 129.448 190.5 124.076 190.5 117.448Z"
                  fill="#559991"
                />
                <circle cx="202.5" cy="110" r="12" fill="#C2E9E7" />
                <path
                  d="M202.5 98C209.127 98 214.5 103.373 214.5 110C214.5 110.278 214.489 110.554 214.471 110.827C214.045 104.586 208.849 99.6553 202.5 99.6553C196.151 99.6553 190.954 104.586 190.528 110.827C190.51 110.554 190.5 110.278 190.5 110C190.5 103.373 195.873 98 202.5 98Z"
                  fill="#FBFFFD"
                />
              </svg> */}
              <svg 
              className="cell"
              ref={grassTargetRef1}
              width="229"
              height="132"
              viewBox="0 0 229 132"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              >
              <g clipPath="url(#clip0_2996_15697)">
              <path d="M0 9C0 4.02944 4.02944 0 9 0H220C224.971 0 229 4.02944 229 9V123C229 127.971 224.971 132 220 132H9.00001C4.02944 132 0 127.971 0 123V9Z" fill="#C2E9E7"/>
              <rect width="229" height="132" rx="9" fill="#C2E9E7"/>
              <path d="M14.5 29.4483V22H38.5V29.4483C38.5 36.0757 33.1274 41.4483 26.5 41.4483C19.8726 41.4483 14.5 36.0757 14.5 29.4483Z" fill="#559991"/>
              <circle cx="26.5" cy="22" r="12" fill="#C2E9E7"/>
              <path d="M26.5 10C33.1274 10 38.5 15.3726 38.5 22C38.5 22.2781 38.4893 22.5538 38.4707 22.8271C38.0453 16.586 32.8491 11.6553 26.5 11.6553C20.1509 11.6553 14.9537 16.586 14.5283 22.8271C14.5097 22.5538 14.5 22.278 14.5 22C14.5 15.3726 19.8726 10 26.5 10Z" fill="#FBFFFD"/>
              <path d="M58.5 29.4483V22H82.5V29.4483C82.5 36.0757 77.1274 41.4483 70.5 41.4483C63.8726 41.4483 58.5 36.0757 58.5 29.4483Z" fill="#559991"/>
              <circle cx="70.5" cy="22" r="12" fill="#C2E9E7"/>
              <path d="M70.5 10C77.1274 10 82.5 15.3726 82.5 22C82.5 22.2781 82.4893 22.5538 82.4707 22.8271C82.0453 16.586 76.8491 11.6553 70.5 11.6553C64.1509 11.6553 58.9537 16.586 58.5283 22.8271C58.5097 22.5538 58.5 22.278 58.5 22C58.5 15.3726 63.8726 10 70.5 10Z" fill="#FBFFFD"/>
              <path d="M102.5 29.4483V22H126.5V29.4483C126.5 36.0757 121.127 41.4483 114.5 41.4483C107.873 41.4483 102.5 36.0757 102.5 29.4483Z" fill="#559991"/>
              <circle cx="114.5" cy="22" r="12" fill="#C2E9E7"/>
              <path d="M114.5 10C121.127 10 126.5 15.3726 126.5 22C126.5 22.2781 126.489 22.5538 126.471 22.8271C126.045 16.586 120.849 11.6553 114.5 11.6553C108.151 11.6553 102.954 16.586 102.528 22.8271C102.51 22.5538 102.5 22.278 102.5 22C102.5 15.3726 107.873 10 114.5 10Z" fill="#FBFFFD"/>
              <path d="M146.5 29.4483V22H170.5V29.4483C170.5 36.0757 165.127 41.4483 158.5 41.4483C151.873 41.4483 146.5 36.0757 146.5 29.4483Z" fill="#559991"/>
              <circle cx="158.5" cy="22" r="12" fill="#C2E9E7"/>
              <path d="M158.5 10C165.127 10 170.5 15.3726 170.5 22C170.5 22.2781 170.489 22.5538 170.471 22.8271C170.045 16.586 164.849 11.6553 158.5 11.6553C152.151 11.6553 146.954 16.586 146.528 22.8271C146.51 22.5538 146.5 22.278 146.5 22C146.5 15.3726 151.873 10 158.5 10Z" fill="#FBFFFD"/>
              <path d="M190.5 29.4483V22H214.5V29.4483C214.5 36.0757 209.127 41.4483 202.5 41.4483C195.873 41.4483 190.5 36.0757 190.5 29.4483Z" fill="#559991"/>
              <circle cx="202.5" cy="22" r="12" fill="#C2E9E7"/>
              <path d="M202.5 10C209.127 10 214.5 15.3726 214.5 22C214.5 22.2781 214.489 22.5538 214.471 22.8271C214.045 16.586 208.849 11.6553 202.5 11.6553C196.151 11.6553 190.954 16.586 190.528 22.8271C190.51 22.5538 190.5 22.278 190.5 22C190.5 15.3726 195.873 10 202.5 10Z" fill="#FBFFFD"/>
              <path d="M14.5 73.4483V66H38.5V73.4483C38.5 80.0757 33.1274 85.4483 26.5 85.4483C19.8726 85.4483 14.5 80.0757 14.5 73.4483Z" fill="#559991"/>
              <circle cx="26.5" cy="66" r="12" fill="#C2E9E7"/>
              <path d="M26.5 54C33.1274 54 38.5 59.3726 38.5 66C38.5 66.2781 38.4893 66.5538 38.4707 66.8271C38.0453 60.586 32.8491 55.6553 26.5 55.6553C20.1509 55.6553 14.9537 60.586 14.5283 66.8271C14.5097 66.5538 14.5 66.278 14.5 66C14.5 59.3726 19.8726 54 26.5 54Z" fill="#FBFFFD"/>
              <path d="M58.5 73.4483V66H82.5V73.4483C82.5 80.0757 77.1274 85.4483 70.5 85.4483C63.8726 85.4483 58.5 80.0757 58.5 73.4483Z" fill="#559991"/>
              <circle cx="70.5" cy="66" r="12" fill="#C2E9E7"/>
              <path d="M70.5 54C77.1274 54 82.5 59.3726 82.5 66C82.5 66.2781 82.4893 66.5538 82.4707 66.8271C82.0453 60.586 76.8491 55.6553 70.5 55.6553C64.1509 55.6553 58.9537 60.586 58.5283 66.8271C58.5097 66.5538 58.5 66.278 58.5 66C58.5 59.3726 63.8726 54 70.5 54Z" fill="#FBFFFD"/>
              <path d="M102.5 73.4483V66H126.5V73.4483C126.5 80.0757 121.127 85.4483 114.5 85.4483C107.873 85.4483 102.5 80.0757 102.5 73.4483Z" fill="#559991"/>
              <circle cx="114.5" cy="66" r="12" fill="#C2E9E7"/>
              <path d="M114.5 54C121.127 54 126.5 59.3726 126.5 66C126.5 66.2781 126.489 66.5538 126.471 66.8271C126.045 60.586 120.849 55.6553 114.5 55.6553C108.151 55.6553 102.954 60.586 102.528 66.8271C102.51 66.5538 102.5 66.278 102.5 66C102.5 59.3726 107.873 54 114.5 54Z" fill="#FBFFFD"/>
              <path d="M146.5 73.4483V66H170.5V73.4483C170.5 80.0757 165.127 85.4483 158.5 85.4483C151.873 85.4483 146.5 80.0757 146.5 73.4483Z" fill="#559991"/>
              <circle cx="158.5" cy="66" r="12" fill="#C2E9E7"/>
              <path d="M158.5 54C165.127 54 170.5 59.3726 170.5 66C170.5 66.2781 170.489 66.5538 170.471 66.8271C170.045 60.586 164.849 55.6553 158.5 55.6553C152.151 55.6553 146.954 60.586 146.528 66.8271C146.51 66.5538 146.5 66.278 146.5 66C146.5 59.3726 151.873 54 158.5 54Z" fill="#FBFFFD"/>
              <path d="M190.5 73.4483V66H214.5V73.4483C214.5 80.0757 209.127 85.4483 202.5 85.4483C195.873 85.4483 190.5 80.0757 190.5 73.4483Z" fill="#559991"/>
              <circle cx="202.5" cy="66" r="12" fill="#C2E9E7"/>
              <path d="M202.5 54C209.127 54 214.5 59.3726 214.5 66C214.5 66.2781 214.489 66.5538 214.471 66.8271C214.045 60.586 208.849 55.6553 202.5 55.6553C196.151 55.6553 190.954 60.586 190.528 66.8271C190.51 66.5538 190.5 66.278 190.5 66C190.5 59.3726 195.873 54 202.5 54Z" fill="#FBFFFD"/>
              <path d="M14.5 117.448V110H38.5V117.448C38.5 124.076 33.1274 129.448 26.5 129.448C19.8726 129.448 14.5 124.076 14.5 117.448Z" fill="#559991"/>
              <circle cx="26.5" cy="110" r="12" fill="#C2E9E7"/>
              <path d="M26.5 98C33.1274 98 38.5 103.373 38.5 110C38.5 110.278 38.4893 110.554 38.4707 110.827C38.0453 104.586 32.8491 99.6553 26.5 99.6553C20.1509 99.6553 14.9537 104.586 14.5283 110.827C14.5097 110.554 14.5 110.278 14.5 110C14.5 103.373 19.8726 98 26.5 98Z" fill="#FBFFFD"/>
              <path d="M58.5 117.448V110H82.5V117.448C82.5 124.076 77.1274 129.448 70.5 129.448C63.8726 129.448 58.5 124.076 58.5 117.448Z" fill="#559991"/>
              <circle cx="70.5" cy="110" r="12" fill="#C2E9E7"/>
              <path d="M70.5 98C77.1274 98 82.5 103.373 82.5 110C82.5 110.278 82.4893 110.554 82.4707 110.827C82.0453 104.586 76.8491 99.6553 70.5 99.6553C64.1509 99.6553 58.9537 104.586 58.5283 110.827C58.5097 110.554 58.5 110.278 58.5 110C58.5 103.373 63.8726 98 70.5 98Z" fill="#FBFFFD"/>
              <path d="M102.5 117.448V110H126.5V117.448C126.5 124.076 121.127 129.448 114.5 129.448C107.873 129.448 102.5 124.076 102.5 117.448Z" fill="#559991"/>
              <circle cx="114.5" cy="110" r="12" fill="#C2E9E7"/>
              <path d="M114.5 98C121.127 98 126.5 103.373 126.5 110C126.5 110.278 126.489 110.554 126.471 110.827C126.045 104.586 120.849 99.6553 114.5 99.6553C108.151 99.6553 102.954 104.586 102.528 110.827C102.51 110.554 102.5 110.278 102.5 110C102.5 103.373 107.873 98 114.5 98Z" fill="#FBFFFD"/>
              <path d="M146.5 117.448V110H170.5V117.448C170.5 124.076 165.127 129.448 158.5 129.448C151.873 129.448 146.5 124.076 146.5 117.448Z" fill="#559991"/>
              <circle cx="158.5" cy="110" r="12" fill="#C2E9E7"/>
              <path d="M158.5 98C165.127 98 170.5 103.373 170.5 110C170.5 110.278 170.489 110.554 170.471 110.827C170.045 104.586 164.849 99.6553 158.5 99.6553C152.151 99.6553 146.954 104.586 146.528 110.827C146.51 110.554 146.5 110.278 146.5 110C146.5 103.373 151.873 98 158.5 98Z" fill="#FBFFFD"/>
              <path d="M190.5 117.448V110H214.5V117.448C214.5 124.076 209.127 129.448 202.5 129.448C195.873 129.448 190.5 124.076 190.5 117.448Z" fill="#559991"/>
              <circle cx="202.5" cy="110" r="12" fill="#C2E9E7"/>
              <path d="M202.5 98C209.127 98 214.5 103.373 214.5 110C214.5 110.278 214.489 110.554 214.471 110.827C214.045 104.586 208.849 99.6553 202.5 99.6553C196.151 99.6553 190.954 104.586 190.528 110.827C190.51 110.554 190.5 110.278 190.5 110C190.5 103.373 195.873 98 202.5 98Z" fill="#FBFFFD"/>
              <mask id="path-48-outside-1_2996_15697" maskUnits="userSpaceOnUse" x="0" y="0" width="138" height="48" fill="black">
              <rect fill="white" width="138" height="48"/>
              <path d="M0 9C0 4.02944 4.02944 0 9 0H128.4C133.371 0 137.4 4.02944 137.4 9V34C137.4 38.9706 133.371 43 128.4 43H9.00001C4.02944 43 0 38.9706 0 34V9Z"/>
              </mask>
              <path d="M0 9C0 4.02944 4.02944 0 9 0H128.4C133.371 0 137.4 4.02944 137.4 9V34C137.4 38.9706 133.371 43 128.4 43H9.00001C4.02944 43 0 38.9706 0 34V9Z" fill="#FBFFFD"/>
              <path d="M0 0H137.4H0M137.4 34C137.4 41.732 131.132 48 123.4 48H14C6.26801 48 0 41.732 0 34C0 36.2091 4.02944 38 9 38H128.4C133.371 38 137.4 36.2091 137.4 34ZM137.4 34M0 43V0V43M0 43M137.4 0V43V0" fill="#559991" mask="url(#path-48-outside-1_2996_15697)"/>
              <mask id="path-50-outside-2_2996_15697" maskUnits="userSpaceOnUse" x="45.8008" y="44" width="46" height="49" fill="black">
              <rect fill="white" x="45.8008" y="44" width="46" height="49"/>
              <path d="M45.8008 53C45.8008 48.0294 49.8302 44 54.8008 44H82.6008C87.5714 44 91.6008 48.0294 91.6008 53V79C91.6008 83.9706 87.5713 88 82.6008 88H54.8008C49.8302 88 45.8008 83.9706 45.8008 79V53Z"/>
              </mask>
              <path d="M45.8008 53C45.8008 48.0294 49.8302 44 54.8008 44H82.6008C87.5714 44 91.6008 48.0294 91.6008 53V79C91.6008 83.9706 87.5713 88 82.6008 88H54.8008C49.8302 88 45.8008 83.9706 45.8008 79V53Z" fill="#ECF8F5"/>
              <path d="M45.8008 44H91.6008H45.8008M91.6008 79C91.6008 86.732 85.3328 93 77.6008 93H59.8008C52.0688 93 45.8008 86.732 45.8008 79C45.8008 81.2091 49.8302 83 54.8008 83H82.6008C87.5713 83 91.6008 81.2091 91.6008 79ZM91.6008 79M45.8008 88V44V88M45.8008 88M91.6008 44V88V44" fill="#559991" mask="url(#path-50-outside-2_2996_15697)"/>
              <mask id="path-52-outside-3_2996_15697" maskUnits="userSpaceOnUse" x="0" y="88" width="46" height="49" fill="black">
              <rect fill="white" y="88" width="46" height="49"/>
              <path d="M0 97C0 92.0294 4.02944 88 9 88H36.8C41.7706 88 45.8 92.0294 45.8 97V123C45.8 127.971 41.7706 132 36.8 132H8.99999C4.02943 132 0 127.971 0 123V97Z"/>
              </mask>
              <path d="M0 97C0 92.0294 4.02944 88 9 88H36.8C41.7706 88 45.8 92.0294 45.8 97V123C45.8 127.971 41.7706 132 36.8 132H8.99999C4.02943 132 0 127.971 0 123V97Z" fill="#FBFFFD"/>
              <path d="M0 88H45.8H0M45.8 123C45.8 130.732 39.532 137 31.8 137H14C6.26801 137 0 130.732 0 123C0 125.209 4.02944 127 9 127H36.8C41.7706 127 45.8 125.209 45.8 123ZM45.8 123M0 132V88V132M0 132M45.8 88V132V88" fill="#559991" mask="url(#path-52-outside-3_2996_15697)"/>
              <mask id="path-54-outside-4_2996_15697" maskUnits="userSpaceOnUse" x="183.199" y="0" width="46" height="48" fill="black">
              <rect fill="white" x="183.199" width="46" height="48"/>
              <path d="M183.199 9C183.199 4.02944 187.229 0 192.199 0H219.999C224.97 0 228.999 4.02944 228.999 9V34C228.999 38.9706 224.97 43 219.999 43H192.199C187.229 43 183.199 38.9706 183.199 34V9Z"/>
              </mask>
              <path d="M183.199 9C183.199 4.02944 187.229 0 192.199 0H219.999C224.97 0 228.999 4.02944 228.999 9V34C228.999 38.9706 224.97 43 219.999 43H192.199C187.229 43 183.199 38.9706 183.199 34V9Z" fill="#FBFFFD"/>
              <path d="M183.199 0H228.999H183.199M228.999 34C228.999 41.732 222.731 48 214.999 48H197.199C189.467 48 183.199 41.732 183.199 34C183.199 36.2091 187.229 38 192.199 38H219.999C224.97 38 228.999 36.2091 228.999 34ZM228.999 34M183.199 43V0V43M183.199 43M228.999 0V43V0" fill="#559991" mask="url(#path-54-outside-4_2996_15697)"/>
              <mask id="path-56-outside-5_2996_15697" maskUnits="userSpaceOnUse" x="137.398" y="44" width="46" height="49" fill="black">
              <rect fill="white" x="137.398" y="44" width="46" height="49"/>
              <path d="M137.398 53C137.398 48.0294 141.428 44 146.398 44H174.198C179.169 44 183.198 48.0294 183.198 53V79C183.198 83.9706 179.169 88 174.198 88H146.398C141.428 88 137.398 83.9706 137.398 79V53Z"/>
              </mask>
              <path d="M137.398 53C137.398 48.0294 141.428 44 146.398 44H174.198C179.169 44 183.198 48.0294 183.198 53V79C183.198 83.9706 179.169 88 174.198 88H146.398C141.428 88 137.398 83.9706 137.398 79V53Z" fill="#ECF8F5"/>
              <path d="M137.398 44H183.198H137.398M183.198 79C183.198 86.732 176.93 93 169.198 93H151.398C143.666 93 137.398 86.732 137.398 79C137.398 81.2091 141.428 83 146.398 83H174.198C179.169 83 183.198 81.2091 183.198 79ZM183.198 79M137.398 88V44V88M137.398 88M183.198 44V88V44" fill="#559991" mask="url(#path-56-outside-5_2996_15697)"/>
              </g>
              <defs>
              <clipPath id="clip0_2996_15697">
              <path d="M0 9C0 4.02944 4.02944 0 9 0H220C224.971 0 229 4.02944 229 9V123C229 127.971 224.971 132 220 132H9.00001C4.02944 132 0 127.971 0 123V9Z" fill="white"/>
              </clipPath>
              </defs>
              </svg>

              <GrassOverlay targetRef={grassTargetRef1}></GrassOverlay>
              <div className="window"></div>
              <div className="cell-small"></div>
            </div>

            <div className="img-wrapper">
              <div className="work-img-wrapper"
                    ref={pictureRef}
                    onMouseMove={handleImgMouseMove}
                    onMouseEnter={handleImgMouseEnter}
                    onMouseLeave={handleImgMouseLeave}
                    >
                {/* Inside the picture, so its edge always cuts the shadow */}
                <HandShadow svgRef={handShadowRef} className="hand-shadow" />
                <div className="canvas-wrapper">
                  {/* Outgoing image — sits underneath */}
                  <img
                    ref={bottomImgRef}
                    className="work-img work-img--bottom"
                    alt=""
                    draggable={false}
                  />
                  {/* Incoming image — animates in via clippath */}
                  <img
                    ref={topImgRef}
                    className="work-img work-img--top"
                    alt={activeProject.name || ""}
                    draggable={false}
                  />
                  <canvas
                    ref={pixelCanvasRef}
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      zIndex: 2,
                      pointerEvents: "none",
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="rounder" ref={grassTargetRef2}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="9"
                height="9"
                viewBox="0 0 9 9"
                fill="none"
              >
                <path
                  d="M0 0H9C4.02944 0 3.22128e-07 4.02944 0 9V0Z"
                  fill="var(--off-teal)"
                />
              </svg>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="9"
                height="9"
                viewBox="0 0 9 9"
                fill="none"
              >
                <path
                  d="M9 0H0C4.97056 0 9 4.02944 9 9V0Z"
                  fill="var(--off-teal)"
                />
              </svg>
            </div>
            <GrassOverlay targetRef={grassTargetRef2}></GrassOverlay>
          </div>
        </div>
      </div>

      <div className="extremes-wrapper-right">
        <div className="extremes"></div>
      </div>
            <div
        style={{
          position: "fixed",
          top: cursorPos.y,
          left: cursorPos.x,
          transform: `translate(${16 / scale}px, ${16 / scale}px)`,
          pointerEvents: "none",
          zIndex: 9999,
        }}
      >
        <WorkCursor isVisible={isCursorVisible}/>
      </div>
    </section>
  );
});

export default Work;
