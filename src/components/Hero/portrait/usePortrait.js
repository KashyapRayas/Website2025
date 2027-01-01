import { useCallback, useEffect, useRef, useState } from 'react';
import { useLenis } from 'lenis/react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createRig } from './characterRig';
import { askForTilt, isPhone, tiltNeedsPermission, watchPhoneTilt } from '../../../utils/phoneTilt';
import { watchPhoneShake } from '../../../utils/phoneShake';
import { createRushWatcher } from '../../../utils/scrollRush';

gsap.registerPlugin(ScrollTrigger, useGSAP);

// What the little man and the visitor are doing about the font
export const NO_ARGUMENT = { event: null, locked: null, round: 0, settled: false };

const SCROLL_STOP_MS = 120;
const SCROLL_VELOCITY = 0.8;

// He introduces himself once, on the first visit. Coming back from a project, he already has.
export const shouldIntroduce = (returnedFrom) =>
  !returnedFrom && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canShake = () => isPhone() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Runs the portrait inside a hero. introduces: play the intro once isLoaded turns true.
export function usePortrait({ isLoaded, introduces, introRef, chestRef, parallax }) {
  const svgRef = useRef(null);
  const tackleRef = useRef(null);
  const listRef = useRef(null);
  const rigRef = useRef(null);
  const [font, setFont] = useState(0);
  const [argument, setArgument] = useState(NO_ARGUMENT);
  const [isShakeable] = useState(canShake);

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
    rigRef.current.setResting(!isLoaded);
    if (isLoaded && introduces) rigRef.current.playIntro();
  }, [isLoaded, introduces]);

  // Holding, tilting and shaking the phone. iPhones share this only after a tap, so tapping him asks once.
  useEffect(() => {
    const svg = svgRef.current;
    let stop = [];
    const watch = () => {
      stop.forEach((end) => end());
      stop = [
        watchPhoneTilt((tilt) => rigRef.current?.setTilt(tilt)),
        watchPhoneShake((force, seconds) => rigRef.current?.shake(force, seconds)),
      ];
    };
    const ask = () => {
      if (!tiltNeedsPermission()) return;
      svg.removeEventListener('click', ask);
      askForTilt().then((isAllowed) => { if (isAllowed && stop.length) watch(); });
    };
    watch();
    svg.addEventListener('click', ask);
    return () => {
      stop.forEach((end) => end());
      stop = [];
      svg.removeEventListener('click', ask);
    };
  }, []);

  const lenis = useLenis();
  useEffect(() => {
    if (!lenis || !isLoaded) return; // the page also jumps around while it is being swapped in
    let timer;
    const watchRush = createRushWatcher(() => rigRef.current?.rush());
    const onScroll = ({ velocity }) => {
      watchRush();
      if (Math.abs(velocity || 0) > SCROLL_VELOCITY) rigRef.current?.setScrolling(true);
      clearTimeout(timer);
      timer = setTimeout(() => rigRef.current?.setScrolling(false), SCROLL_STOP_MS);
    };
    lenis.on('scroll', onScroll);
    return () => {
      lenis.off('scroll', onScroll);
      clearTimeout(timer);
    };
  }, [lenis, isLoaded]);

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
    isShakeable,
    pickFont: useCallback((i) => rigRef.current?.pickFont(i), []),
    lockFont: useCallback((i) => rigRef.current?.lockFont(i), []),
    pauseLine: useCallback((value) => rigRef.current?.pauseLine(value), []),
    nudgeBoat: useCallback(() => rigRef.current?.nudgeBoat(), []),
  };
}
