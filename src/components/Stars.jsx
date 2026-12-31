import { useEffect, useState } from "react";
import styles from "../sections/Home.module.css";

const DEFAULT_COLORS = [
  "var(--light-off-teal)",
  "var(--off-teal)",
  "var(--dark-green)",
  "var(--off-black)",
  "var(--dark-green)",
  "var(--off-teal)",
  "var(--light-off-teal)",
];
const HOVER_COLOR_BANDS = [
  "var(--off-black)",
  "var(--dark-green)",
  "var(--off-teal)",
  "var(--light-off-teal)",
];
const LAST = DEFAULT_COLORS.length - 1;

const starStyle = (index, x) => {
  if (x === null) {
    return {
      color: DEFAULT_COLORS[index],
      transform: "rotate(0deg)",
      transition: "color 0.4s ease, transform 0.5s ease",
    };
  }
  const band = Math.floor(Math.abs(index / LAST - x) * LAST);
  return {
    color: HOVER_COLOR_BANDS[Math.min(band, HOVER_COLOR_BANDS.length - 1)],
    transform: `rotate(${x * 360}deg)`,
    transition: "color 0.15s ease",
  };
};

// Follows the pointer across the whole section. Its own component, so a mouse move only re-renders the stars.
const Stars = ({ sectionRef }) => {
  const [x, setX] = useState(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const onMove = (e) => {
      const rect = section.getBoundingClientRect();
      setX(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
    };
    const onLeave = () => setX(null);
    section.addEventListener("mousemove", onMove);
    section.addEventListener("mouseleave", onLeave);
    return () => {
      section.removeEventListener("mousemove", onMove);
      section.removeEventListener("mouseleave", onLeave);
    };
  }, [sectionRef]);

  return (
    <div className={styles.stars}>
      {DEFAULT_COLORS.map((_, i) => (
        <svg key={i} width="9" height="10" viewBox="0 0 9 10" fill="none" aria-hidden="true" style={starStyle(i, x)}>
          <path d="M3.70596 1.00568C4.02063 0.331439 4.97937 0.33144 5.29404 1.00568L6.17762 2.89892C6.26466 3.08542 6.41458 3.23534 6.60108 3.32238L8.49432 4.20596C9.16856 4.52063 9.16856 5.47937 8.49432 5.79404L6.60108 6.67762C6.41458 6.76466 6.26466 6.91458 6.17762 7.10108L5.29404 8.99432C4.97937 9.66856 4.02063 9.66856 3.70595 8.99432L2.82238 7.10108C2.73534 6.91458 2.58542 6.76466 2.39892 6.67762L0.505681 5.79404C-0.168561 5.47937 -0.16856 4.52063 0.505682 4.20595L2.39892 3.32238C2.58542 3.23534 2.73534 3.08542 2.82238 2.89892L3.70596 1.00568Z" fill="currentColor" />
        </svg>
      ))}
    </div>
  );
};

export default Stars;
