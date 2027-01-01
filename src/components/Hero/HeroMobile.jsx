import Headline from './Headline';
import FontMenu from './FontMenu';
import Character from './portrait/Character';
import Tackle from './portrait/Tackle';
import { FONTS } from './portrait/fonts';
import { usePortrait } from './portrait/usePortrait';
import styles from './HeroMobile.module.css';

// The same portrait, cropped to a squarer window and drawn at about 70% size
const VIEW = '-11.35 8.25 408.2 456.55';
const BANDS = [94, 179, 222, 243];
const PARALLAX = { y: 85, start: 'top bottom' };

const HeroMobile = ({ isLoaded, introduces, introRef }) => {
  const { svgRef, tackleRef, listRef, font, argument, isShakeable, pickFont, lockFont, pauseLine, nudgeBoat } = usePortrait({
    isLoaded, introduces, introRef, parallax: PARALLAX,
  });

  return (
    <div className={styles.hero}>
      <Headline styles={styles} font={FONTS[font]} locked={argument.locked} />
      {/* Telling people not to is how they find out that they can */}
      {isShakeable && <p className={styles.sign}>Please do not tap or shake him</p>}
      <div className={styles.portrait}>
        <Character svgRef={svgRef} className={styles.me} viewBox={VIEW} bands={BANDS} onPoolEnter={nudgeBoat} />
        <Tackle svgRef={tackleRef} className={styles.tackle} viewBox={VIEW} cursorSize={1.42} />
      </div>
      <FontMenu styles={styles} listRef={listRef} active={font} argument={argument} onPick={pickFont} onLock={lockFont} onHoverList={pauseLine} />
    </div>
  );
};

export default HeroMobile;
