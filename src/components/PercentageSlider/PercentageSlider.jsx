import { useEffect, useRef, useState } from "react";
import "./PercentageSlider.css";
import { useButtonSounds } from "../../hooks/useButtonSounds";
import { askForTilt, tiltNeedsPermission, watchPhoneTilt } from "../../utils/phoneTilt";
import PlayIcon from "/icons/Play.svg";
import PauseIcon from "/icons/Pause.svg";

// In the order of /about_imgs/1.webp to 25.webp. Not shown, only read out by screen readers.
const STYLES = [
  "Charcoal", "Impasto", "Red chalk", "Marble", "Woodblock",
  "Stained glass", "Mosaic", "Clay", "Graffiti", "Pastel",
  "Blueprint", "Anatomy", "Silverpoint", "Old photo", "Pointillism",
  "Art nouveau", "Linocut", "Engraving", "Fresco", "Tapestry",
  "Old master", "Colour pencil", "Specimen", "Ink", "Romantic",
];
const HOLD_MS = 4600;
const SETTLE_MS = 2500; // the page gets this long to itself before the 3D is set up
const DRAG_PX = 6; // moving further than this while pressed is a drag, not a click

const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// isReady: the page has been revealed
const PercentageSlider = ({ isReady = true }) => {
  const { playHover, playClick } = useButtonSounds();
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => !prefersCalm());
  const [isLoaded, setIsLoaded] = useState(false);
  const [loaded, setLoaded] = useState(0); // images so far
  const [isInView, setIsInView] = useState(false);
  const [canSetUp, setCanSetUp] = useState(false);
  const [isBuilt, setIsBuilt] = useState(false); // someone has seen it, so the first portrait has been put together
  const [isMixed, setIsMixed] = useState(false);
  const [isTiltAllowed, setIsTiltAllowed] = useState(false); // the visitor said yes when asked
  const hasAskedRef = useRef(false);
  const canvasRef = useRef(null);
  const pinsRef = useRef(null);
  const dragRef = useRef({ from: null, moved: false });
  const originRef = useRef({ x: 0, y: -1 }); // where the next wave starts

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, []);

  // Setting up the 3D is heavy, so it waits for a quiet moment, or until someone is on their way here
  useEffect(() => {
    if (!isReady || canSetUp) return;
    const timer = setTimeout(() => setCanSetUp(true), SETTLE_MS);
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setCanSetUp(true); }, { rootMargin: "100% 0px" });
    observer.observe(canvasRef.current);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [isReady, canSetUp]);

  useEffect(() => {
    if (!canSetUp) return;
    let cancelled = false;
    const images = STYLES.map((_, i) => {
      const image = new Image();
      image.src = `/about_imgs/${i + 1}.webp`;
      return image;
    });
    Promise.all([import("./portraitPins"), ...images.map((image) => image.decode().then(() => { if (!cancelled) setLoaded((n) => n + 1); }))]).then(async ([{ createPortraitPins }]) => {
      if (cancelled) return;
      const pins = await createPortraitPins({ canvas: canvasRef.current, images, calm: prefersCalm(), onMix: setIsMixed });
      if (cancelled) {
        pins.destroy();
        return;
      }
      pinsRef.current = pins;
      setIsLoaded(true);
    }).catch((error) => console.error("Portraits failed to load", error));
    return () => {
      cancelled = true;
      pinsRef.current?.destroy();
      pinsRef.current = null;
    };
  }, [canSetUp]);

  useEffect(() => {
    if (isLoaded && isInView) setIsBuilt(true);
  }, [isLoaded, isInView]);

  // The first portrait is built from the bottom up on an empty baseplate, once someone is there to see it
  useEffect(() => {
    if (!isBuilt) return;
    pinsRef.current?.show(index, originRef.current);
    originRef.current = undefined;
  }, [index, isBuilt]);

  useEffect(() => {
    if (isLoaded) pinsRef.current?.setActive(isInView);
  }, [isInView, isLoaded]);

  // Phones have no hover, so tilting the phone tilts the card
  useEffect(() => {
    if (!isLoaded || !isInView || prefersCalm()) return;
    return watchPhoneTilt((tilt) => pinsRef.current?.tiltTo(tilt));
  }, [isLoaded, isInView, isTiltAllowed]);

  useEffect(() => {
    if (!isPlaying || !isLoaded || !isInView || isMixed) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % STYLES.length), HOLD_MS);
    return () => clearTimeout(timer);
  }, [index, isPlaying, isLoaded, isInView, isMixed]);

  const scrub = (e) => {
    const next = Number(e.target.value);
    if (next !== index) playHover(1);
    originRef.current = { x: next < index ? 1 : -1, y: 0 };
    setIndex(next);
    setIsPlaying(false);
  };

  const grab = (e) => {
    dragRef.current = { from: { x: e.clientX, y: e.clientY }, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const move = (e) => {
    if (e.pointerType !== "touch") pinsRef.current?.tilt(e);
    const drag = dragRef.current;
    if (!drag.from) return;
    if (Math.hypot(e.clientX - drag.from.x, e.clientY - drag.from.y) > DRAG_PX) drag.moved = true;
    if (drag.moved) pinsRef.current?.brush(e);
  };

  const release = () => {
    dragRef.current.from = null;
    pinsRef.current?.lift();
  };

  // A click sends the next portrait out from under the cursor
  const nextFrom = (e) => {
    if (dragRef.current.moved) return;
    if (tiltNeedsPermission() && !hasAskedRef.current && !prefersCalm()) {
      hasAskedRef.current = true;
      askForTilt().then(setIsTiltAllowed);
    }
    playClick(3);
    originRef.current = pinsRef.current?.locate(e);
    setIndex((i) => (i + 1) % STYLES.length);
  };

  return (
    <div className="portrait-player">
      <div
        className="portrait-frame"
        onPointerDown={grab}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={(e) => { if (e.pointerType !== "touch") pinsRef.current?.rest(); }}
        onClick={nextFrom}
      >
        <canvas
          ref={canvasRef}
          className="portrait-canvas"
          role="img"
          aria-label={`Portrait of Kashyap, one of ${STYLES.length} in different art styles`}
        />
        {!isLoaded && (
          <div className="portrait-loader" style={{ "--loaded": loaded / STYLES.length }}>
            <span role="progressbar" aria-label="Loading portraits" aria-valuemax={STYLES.length} aria-valuenow={loaded} />
          </div>
        )}
      </div>

      <div className="portrait-controls">
        <button
          type="button"
          id="play-pause-button"
          aria-label={isPlaying ? "Pause portraits" : "Play portraits"}
          onMouseEnter={() => playHover(3)}
          onClick={() => { playClick(3); setIsPlaying((p) => !p); }}
        >
          <img src={isPlaying ? PauseIcon : PlayIcon} alt="" />
        </button>

        <input
          type="range"
          min="0"
          max={STYLES.length - 1}
          value={index}
          onChange={scrub}
          className="percentage-slider"
          style={{ "--value": `${(index / (STYLES.length - 1)) * 100}%` }}
          aria-label="Browse portraits"
          aria-valuetext={STYLES[index]}
        />
      </div>
    </div>
  );
};

export default PercentageSlider;
