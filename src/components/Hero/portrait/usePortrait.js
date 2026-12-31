import { useCallback, useEffect, useRef, useState } from 'react';
import { useLenis } from 'lenis/react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createRig } from './characterRig';

gsap.registerPlugin(ScrollTrigger, useGSAP);

// What the little man and the visitor are doing about the font
export const NO_ARGUMENT = { event: null, locked: null, round: 0, settled: false };

const SCROLL_STOP_MS = 120;
const SCROLL_VELOCITY = 0.8;

// He introduces himself once, on the first visit. Coming back from a project, he already has.
export const shouldIntroduce = (returnedFrom) =>
  !returnedFrom && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Runs the portrait inside a hero. introduces: play the intro once isLoaded turns true.
export function usePortrait({ isLoaded, introduces, introRef, chestRef, parallax }) {
  const svgRef = useRef(null);
  const tackleRef = useRef(null);
  const listRef = useRef(null);
  const rigRef = useRef(null);
  const [font, setFont] = useState(0);
  const [argument, setArgument] = useState(NO_ARGUMENT);

  useEffect(() => {
    const rig = createRig({
      svg: svgRef.current,
      tackle: tackleRef.current,
      list: listRef.current,
      chest: chestRef?.current,
      onSpeech: (speech) => introRef?.current?.show(speech),
      onFont: setFont,
      onArgue: setArgument,
    });
    rigRef.current = rig;
    introRef?.current?.onReplay(() => rig.playIntro());
    return () => rig.destroy();
  }, [chestRef, introRef]);

  useEffect(() => {
    if (isLoaded && introduces) rigRef.current.playIntro();
  }, [isLoaded, introduces]);

  const lenis = useLenis();
  useEffect(() => {
    if (!lenis) return;
    let timer;
    const onScroll = ({ velocity }) => {
      if (Math.abs(velocity || 0) > SCROLL_VELOCITY) rigRef.current?.setScrolling(true);
      clearTimeout(timer);
      timer = setTimeout(() => rigRef.current?.setScrolling(false), SCROLL_STOP_MS);
    };
    lenis.on('scroll', onScroll);
    return () => {
      lenis.off('scroll', onScroll);
      clearTimeout(timer);
    };
  }, [lenis]);

  const { y, start } = parallax;
  useGSAP(() => {
    gsap.to(svgRef.current.querySelector('[data-part="parallax"]'), {
      y,
      ease: 'none',
      scrollTrigger: { trigger: svgRef.current, start, end: 'bottom top', scrub: 1 },
    });
  }, [y, start]);

  return {
    svgRef,
    tackleRef,
    listRef,
    font,
    argument,
    pickFont: useCallback((i) => rigRef.current?.pickFont(i), []),
    lockFont: useCallback((i) => rigRef.current?.lockFont(i), []),
    pauseLine: useCallback((value) => rigRef.current?.pauseLine(value), []),
    nudgeBoat: useCallback(() => rigRef.current?.nudgeBoat(), []),
  };
}
