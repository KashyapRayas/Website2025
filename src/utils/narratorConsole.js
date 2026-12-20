import { getNarratorMessage } from "../data/narratorMessages";

const SANS =
  "'Stara', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
const SERIF = "'Lora', Georgia, 'Times New Roman', serif";

const STYLES = {
  eyebrow: [
    "padding:3px 10px",
    "border-radius:999px",
    "background:#121312",
    "color:#4EDF88",
    "border:1px solid rgba(0,160,132,0.65)",
    `font-family:${SANS}`,
    "font-size:11px",
    "font-weight:600",
    "letter-spacing:0.14em",
    "line-height:1.5",
  ].join(";"),

  label: [
    "padding:8px 4px 8px 14px",
    "border-radius:9px 0 0 9px",
    "background:#ECF8F5",
    "color:#121312",
    "border:1px solid rgba(0,160,132,0.28)",
    "border-right:none",
    `font-family:${SANS}`,
    "font-size:13px",
    "font-weight:600",
    "line-height:1.5",
  ].join(";"),

  message: [
    "padding:8px 4px",
    "background:#ECF8F5",
    "color:rgba(17,35,34,0.68)",
    "border-top:1px solid rgba(0,160,132,0.28)",
    "border-bottom:1px solid rgba(0,160,132,0.28)",
    `font-family:${SERIF}`,
    "font-size:13px",
    "font-style:italic",
    "font-weight:400",
    "line-height:1.5",
  ].join(";"),

  cursor: [
    "padding:8px 14px 8px 2px",
    "border-radius:0 9px 9px 0",
    "background:#ECF8F5",
    "color:#00A084",
    "border:1px solid rgba(0,160,132,0.28)",
    "border-left:none",
    `font-family:${SANS}`,
    "font-size:13px",
    "line-height:1.5",
  ].join(";"),
};

export function logNarratorConsoleMessage(message = getNarratorMessage("console")) {
  if (typeof message !== "string" || message.length === 0) return;

  console.log("%c✦ OFF THE RECORD", STYLES.eyebrow);
  console.log(
    `%cNarrator:%c ${message}%c▌`,
    STYLES.label,
    STYLES.message,
    STYLES.cursor
  );
}
