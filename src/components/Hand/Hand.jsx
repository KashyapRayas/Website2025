import { FINGERS, HAND, PALM, SHADOW_OFFSET } from './handArt';

const Art = () => HAND.map(({ d, fill }) => <path key={d} d={d} fill={fill} />);

export function HandArt({ svgRef, className }) {
  return (
    <svg ref={svgRef} className={className} width="375" height="204" viewBox="0 0 375 204" overflow="visible" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="hand-window"><rect width="375" height="240" rx="9" /></clipPath>
        <clipPath id="hand-palm"><path d={PALM} /></clipPath>
        {FINGERS.map(({ area }, i) => <clipPath key={i} id={`hand-finger-${i}`}><path d={area} /></clipPath>)}
      </defs>
      <g clipPath="url(#hand-window)">
        <g data-hand="arm">
          <g clipPath="url(#hand-palm)"><Art /></g>
          {FINGERS.map((_, i) => (
            <g key={i} data-hand="finger">
              <g clipPath={`url(#hand-finger-${i})`}><Art /></g>
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

// The fingers' shadows overlap, so the transparency sits on the group around them
export function HandShadow({ svgRef, className }) {
  const { x, y } = SHADOW_OFFSET;
  return (
    <svg ref={svgRef} className={className} width="99" height="89" viewBox={`${x} ${y} 99 89`} overflow="visible" fill="none" aria-hidden="true">
      <g data-hand="arm" opacity="0.3">
        {FINGERS.map(({ shadow }, i) => (
          <g key={i} data-hand="finger">
            <path d={shadow} transform={`translate(${x} ${y})`} fill="var(--off-black)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
