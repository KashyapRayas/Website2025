import { ART, LIDS, MOUTH } from './characterArt';

const BLACK = 'var(--off-black)';
const WHITE = 'var(--off-white)';
const TEAL = 'var(--off-teal)';

// Where the near side of the hull meets the lake. Same centre and flatness as the ripples in characterRig.js.
const WATERLINE = 'A42 4.8 0 0 1 128 102.5';

// The portrait as a puppet. Every group with data-part is moved by characterRig.js.
export default function Character({ svgRef, className, viewBox = '0 0 375 480', bands = [60, 120, 150, 165], onPoolEnter }) {
  const [, , width, height] = viewBox.split(' ');

  return (
    <svg ref={svgRef} className={className} width={width} height={height} viewBox={viewBox} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="portrait-neck-a" x1="145" y1="394.5" x2="271" y2="425.6" gradientUnits="userSpaceOnUse">
          <stop stopColor={TEAL} />
          <stop offset="1" stopColor="var(--light-off-teal)" />
        </linearGradient>
        <linearGradient id="portrait-neck-b" x1="150" y1="394" x2="172.8" y2="493.8" gradientUnits="userSpaceOnUse">
          <stop stopColor={TEAL} />
          <stop offset="1" stopColor="var(--light-off-teal)" />
        </linearGradient>
        <clipPath id="portrait-face"><path data-part="faceClip" d={ART.face} /></clipPath>
        <clipPath id="portrait-eye-right"><path d="M196 248Q212 234 238 250Q236 262 218 261.5Q203 259 196 248Z" /></clipPath>
        <clipPath id="portrait-eye-left"><path d="M121 240Q136 229 151.5 239.5Q151 251 138 250.5Q126 249 121 240Z" /></clipPath>
        <clipPath id="portrait-waterline"><path d={`M260 -40V102.5H212${WATERLINE}H-40V-40Z`} /></clipPath>
        <clipPath id="portrait-hull"><path data-part="hullClip" d={ART.hull} /></clipPath>
        <clipPath id="portrait-pool"><path d={ART.pool} /></clipPath>
        <mask id="portrait-mute-gap" maskUnits="userSpaceOnUse" x="60" y="300" width="80" height="90">
          <rect x="60" y="300" width="80" height="90" fill="#fff" />
          <line data-part="slashGap" stroke="#000" strokeWidth="7.5" strokeLinecap="round" />
        </mask>
      </defs>

      {/* Wider than the portrait, because the mobile crop shows a little past its sides */}
      <rect x="-40" width="480" height="480" fill="#00A084" />
      <rect data-part="wave4" x="-40" width="480" height={bands[3]} fill="#009178" />
      <rect data-part="wave3" x="-40" width="480" height={bands[2]} fill="#00826B" />
      <rect data-part="wave2" x="-40" width="480" height={bands[1]} fill="#00735F" />
      <rect data-part="wave1" x="-40" width="480" height={bands[0]} fill="#006352" />

      <g>
        <g data-part="parallax">
          <g data-part="body">
            <path d={ART.shoulders} fill={BLACK} />
            <g data-part="neck">
              <path d={ART.neck} fill={WHITE} />
              <path d={ART.neckShadow} fill="url(#portrait-neck-a)" />
              <path d={ART.neckRight} fill="var(--light-off-teal)" />
              <path d={ART.neckLeft} fill="url(#portrait-neck-b)" />
            </g>
          </g>

          <g data-part="head">
            <path d={ART.earFill} fill={WHITE} />
            <path data-part="face" d={ART.face} fill={WHITE} />

            {/* Features share one transform: they were drawn touching, so moving them apart opens gaps */}
            <g clipPath="url(#portrait-face)">
              <g data-part="hairShade">
                <path d={ART.hairShade} fill={TEAL} />
                <path d={ART.hairShadeBleed} fill={TEAL} />
              </g>
              <g data-part="features">
                <path data-part="faceShade" d={MOUTH.faceShade[0]} fill={TEAL} />
                <path d={ART.shadeBleed} fill={TEAL} />

                <g transform="translate(213 245.5) scale(1 1.05) translate(-213 -245.5)">
                  <path data-part="rightLash" d={LIDS.rightLash[0]} fill={BLACK} />
                  <g clipPath="url(#portrait-eye-right)"><circle data-part="rightIris" cx="216" cy="247" r="8.5" fill={BLACK} /></g>
                  <path data-part="rightLid" d={LIDS.rightLid[0]} fill={WHITE} />
                  <path data-part="rightLidBottom" d={LIDS.rightLidBottom[0]} fill={WHITE} />
                </g>
                <path d={ART.underEye} fill={TEAL} />
                <g transform="translate(135 237.5) scale(1 1.08) translate(-135 -237.5)">
                  <path d={ART.leftEyeWhite} fill={WHITE} />
                  <path data-part="leftLash" d={LIDS.leftLash[0]} fill={BLACK} />
                  <g clipPath="url(#portrait-eye-left)"><circle data-part="leftIris" cx="138" cy="239" r="8" fill={BLACK} /></g>
                  <path data-part="leftLid" d={LIDS.leftLid[0]} fill={TEAL} />
                  <path data-part="leftLidBottom" d={LIDS.leftLidBottom[0]} fill={TEAL} />
                </g>

                <path data-part="mouthInside" d={MOUTH.mouthInside[0]} fill={BLACK} />
                <path d={ART.upperLip} fill={BLACK} />
                <path data-part="lipLine" d={MOUTH.lipLine[0]} fill={BLACK} />
                <path data-part="lowerLip" d={MOUTH.lowerLip[0]} fill={WHITE} />

                <path d={ART.noseTip} fill={BLACK} />
                <path data-part="leftCrease" d={ART.leftCrease} fill={BLACK} />
              </g>
            </g>
            {/* His voice. When he is muted a slash strikes it out, like a mute icon with his mouth as the speaker. */}
            <g data-part="voice" stroke={WHITE} strokeWidth="3" strokeLinecap="round" opacity="0">
              <g mask="url(#portrait-mute-gap)">
                <path data-part="sound0" d="M110.5 333A17 17 0 0 0 110.5 357" />
                <path data-part="sound1" d="M101.3 323.8A30 30 0 0 0 101.3 366.2" />
              </g>
              <line data-part="slash" />
            </g>
            <g data-part="brows">
              <path data-part="leftBrow" d={ART.leftBrow} fill={BLACK} />
              <path data-part="rightBrow" d={ART.rightBrow} fill={BLACK} />
            </g>

            <g data-part="hair">
              <path d={ART.hair} fill={BLACK} />
              <path d={ART.hairPatch} fill={BLACK} />
            </g>

            {/* The lake is part of the head: it never moves against the hair. Only what floats on it does. */}
            <g data-part="lake" onPointerEnter={onPoolEnter}>
              <path d={ART.pool} fill="var(--light-green)" />
              <g clipPath="url(#portrait-pool)">
                {/* The sunk part of the hull, seen through the water */}
                <path data-part="hullUnder" d={ART.hull} fill={BLACK} opacity="0.22" />
                {[0, 1, 2, 3, 4].map((i) => (
                  <ellipse key={i} data-part={`ripple${i}`} cx="170" cy="102.5" stroke={WHITE} opacity="0" />
                ))}
              </g>
              {/* Carried around the lake while he is dizzy, waterline and all */}
              <g data-part="drift">
                <g clipPath="url(#portrait-waterline)">
                  <g data-part="boat">
                    <path d={ART.hull} fill={BLACK} />
                    <path d={ART.boat} fill={WHITE} />
                  </g>
                </g>
                <g clipPath="url(#portrait-hull)">
                  <path d={`M212 102.5${WATERLINE}`} stroke={WHITE} strokeWidth="1.2" opacity="0.85" />
                </g>
                <g data-part="angler">
                  <path d={ART.rod} fill={WHITE} />
                  <path d={ART.fishermanBody} fill={BLACK} />
                  <path d={ART.fishermanHead} fill={BLACK} />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>

      {/* Appears beside the cursor or finger when he is tapped */}
      <g data-part="stingMark" stroke="#E5322D" strokeWidth="3.9" strokeLinecap="round" opacity="0" pointerEvents="none">
        {[0, 90, 180, 270].map((turn) => <path key={turn} d={ART.stingStroke} transform={`rotate(${turn})`} />)}
      </g>
    </svg>
  );
}
