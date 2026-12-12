import { STATUS } from '../outputs.js';

// Each status has its own shape as well as its own colour and icon, so it never rests on colour alone:
// circle, rounded square, hollow ring, triangle, diamond. The same glyph is used on the map, in the key, in the card and in the charts.
const SHAPE = [
  p => <circle cx="12" cy="12" r="10" {...p} />,
  p => <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" {...p} />,
  p => <circle cx="12" cy="12" r="8.75" {...p} />,
  p => <path d="M12 3.6L20.9 19.4H3.1Z" {...p} />,
  p => <path d="M12 2.6L21.4 12 12 21.4 2.6 12Z" {...p} />,
];
const ICON = [
  'M7.4 12.4l3.1 3.1 6-6.8',
  'M12 7.2v9.6M7.2 12h9.6',
  'M9.5 9.8a2.6 2.6 0 1 1 4.1 2.1c-.9.6-1.6 1.1-1.6 2.2M12 17.3v.1',
  'M9.6 17.5l4.2-4.2M10.4 13.3h3.6v3.6',
  'M12 7v6.3M12 17v.1',
];

// Extra props (x, y, style) pass through, so a glyph can also sit inside another SVG.
export default function Glyph({ code, size = 18, ring = false, icon = true, dim = false, ...rest }) {
  const color = STATUS[code].color, hollow = code === 2, Shape = SHAPE[code];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={'gl' + (dim ? ' dim' : '')} aria-hidden="true" {...rest}>
      {ring && Shape({ fill: 'var(--ring)', stroke: 'var(--ring)', strokeWidth: hollow ? 7 : 5.5, strokeLinejoin: 'round' })}
      {Shape({ fill: hollow ? 'var(--ring)' : color, stroke: color, strokeWidth: hollow ? 2.6 : code >= 3 ? 2.4 : 0, strokeLinejoin: 'round' })}
      {icon && <path d={ICON[code]} fill="none" stroke={hollow ? 'var(--ink)' : code === 3 ? '#0b0b0b' : '#ffffff'} strokeWidth={code === 3 ? 2 : 2.2} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

export const Chip = ({ code, size = 18 }) => <span className="chip"><Glyph code={code} size={size} /><span>{STATUS[code].label}</span></span>;
