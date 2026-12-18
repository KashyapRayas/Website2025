import Digit from '../../components/Digit';

// Shared 404 chrome: title, description, two metrics, controls panel, and the board frame on the right.
// Each puzzle type supplies its own description, metrics, control hints, button pad and board.
export default function PuzzleLayout({ variant, description, action, metrics, controls, pad, boardRef, children }) {
  return (
    <div className={'e4-root' + (variant ? ` e4-root--${variant}` : '')}>
      <section className="e4-section">

        <div className={"extremes-wrapper-left"}>
          <div className={"extremes"}></div>
        </div>

        <div className="e4-middle">

          {/* ── LEFT ── */}
          <div className="e4-left">
            <div className="e4-sticky">

              <div className="e4-title-box">
                PAGE NOT FOUND
                <span className="e4-counter">404</span>
              </div>

              <div className="e4-third">
                <h4 className="e4-label-sm">ABOUT THIS PAGE</h4>
                <div className="e4-desc">{description}</div>
              </div>

              {action}

              <div className="e4-metrics-row">
                {metrics.map((m) => (
                  <div className="e4-metric" key={m.label}>
                    <p className="e4-label-sm">{m.label}</p>
                    <Digit key={`${m.label}${m.value}`} number={m.value} isLoaded={true} />
                  </div>
                ))}
              </div>

              <div className="e4-controls-panel">
                <div className="e4-controls-info">
                  <h4 className="e4-label-sm">CONTROLS</h4>
                  <div className="e4-bullet-list">
                    {controls.map((c) => (
                      <div className="e4-bullet-item" key={c}>
                        <div className="e4-bullet-wrap"><img src="/star.svg" alt="" /></div>
                        <span className="e4-desc">{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="e4-dpad-wrap">{pad}</div>
              </div>

              <div className="e4-rounder">
                <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
                  <path d="M0 0H9C4.02944 0 3.22128e-07 4.02944 0 9V0Z" fill="var(--off-teal)" />
                </svg>
                <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
                  <path d="M9 0H0C4.97056 0 9 4.02944 9 9V0Z" fill="var(--off-teal)" />
                </svg>
              </div>
            </div>
          </div>

          {/* ── RIGHT ── */}
          <div className="e4-right">
            <div className="e4-content-wrapper">
              <div className="e4-content-block">
                <div ref={boardRef} className="e4-board-outer">
                  {children}
                </div>
              </div>
            </div>
          </div>

        </div>

        <div className={"extremes-wrapper-right"}>
          <div className={"extremes"}></div>
        </div>

      </section>
    </div>
  );
}

/** Win / pass overlay that sits over the board. */
export function PuzzleOverlay({ title, stats, countdown }) {
  return (
    <div className="e4-overlay">
      <div className="e4-ol-title">{title}</div>
      <div className="e4-ol-stats">{stats}</div>
      <div className="e4-ol-sub">Redirecting in {countdown}s</div>
    </div>
  );
}
