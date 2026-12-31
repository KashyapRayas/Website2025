import { useButtonSounds } from '../../hooks/useButtonSounds';
import Headline from './Headline';
import FontMenu from './FontMenu';
import Character from './portrait/Character';
import Tackle from './portrait/Tackle';
import { FONTS } from './portrait/fonts';
import { usePortrait } from './portrait/usePortrait';
import styles from './Hero.module.css';

const PARALLAX = { y: 60, start: 'top top' };

const Hero = ({ isLoaded, introduces, introRef, chestRef }) => {
  const { playHover, playClick } = useButtonSounds();
  const { svgRef, tackleRef, listRef, font, argument, pickFont, lockFont, pauseLine, nudgeBoat } = usePortrait({
    isLoaded, introduces, introRef, chestRef, parallax: PARALLAX,
  });

  return (
    <div className={styles.hero}>
      <Headline styles={styles} font={FONTS[font]} locked={argument.locked} />
      <FontMenu
        styles={styles}
        listRef={listRef}
        active={font}
        argument={argument}
        onPick={(i) => { pickFont(i); playHover(); }}
        onLock={(i) => { lockFont(i); playClick(); }}
        onHoverList={pauseLine}
      />
      <div className={styles.heroWrapper}>
        <Character svgRef={svgRef} className={styles.me} onPoolEnter={nudgeBoat} />
      </div>
      <Tackle svgRef={tackleRef} className={styles.tackle} />
    </div>
  );
};

export default Hero;
