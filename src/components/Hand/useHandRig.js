import { useEffect, useRef } from 'react';
import { createHandRig } from './handRig';

// trigger: selector of the section that makes him reach out on scroll. ready: whether the hand is in the page yet
export function useHandRig({ handRef, shadowRef, pictureRef, trigger, ready = true }) {
  const rigRef = useRef(null);
  useEffect(() => {
    if (!ready) return;
    const rig = createHandRig({ hand: handRef.current, shadow: shadowRef.current, picture: pictureRef?.current, trigger });
    rigRef.current = rig;
    return () => rig.destroy();
  }, [handRef, shadowRef, pictureRef, trigger, ready]);
  return rigRef;
}
