const fs = require('fs');
const path = require('path');

// --- Directories ---
const CARDS_DIR = path.join(__dirname, 'src/public/img/cards');
const CHIPS_DIR = path.join(__dirname, 'src/public/img/chips');
const IMG_DIR   = path.join(__dirname, 'src/public/img');

fs.mkdirSync(CARDS_DIR, { recursive: true });
fs.mkdirSync(CHIPS_DIR, { recursive: true });

// --- Card constants ---
const W = 120;
const H = 168;
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const SUIT_SYMBOLS = { hearts: '\u2665', diamonds: '\u2666', clubs: '\u2663', spades: '\u2660' };
const SUIT_COLORS  = { hearts: '#D40000', diamonds: '#D40000', clubs: '#1A1A1A', spades: '#1A1A1A' };

function displayValue(v) {
  if (v <= 10) return String(v);
  if (v === 11) return '\u0412';  // В (Jack)
  if (v === 12) return '\u0414';  // Д (Queen)
  if (v === 13) return '\u041A';  // К (King)
  if (v === 14) return '\u0422';  // Т (Ace)
}

// Pip layouts: [x, y, rotated?]
const PIP_LAYOUTS = {
  2:  [[60,56,false],[60,112,true]],
  3:  [[60,50,false],[60,84,false],[60,118,true]],
  4:  [[42,52,false],[78,52,false],[42,116,true],[78,116,true]],
  5:  [[42,52,false],[78,52,false],[60,84,false],[42,116,true],[78,116,true]],
  6:  [[42,52,false],[78,52,false],[42,84,false],[78,84,false],[42,116,true],[78,116,true]],
  7:  [[42,50,false],[78,50,false],[60,66,false],[42,84,false],[78,84,false],[42,118,true],[78,118,true]],
  8:  [[42,48,false],[78,48,false],[60,64,false],[42,82,false],[78,82,false],[60,100,true],[42,118,true],[78,118,true]],
  9:  [[42,46,false],[78,46,false],[42,68,false],[78,68,false],[60,84,false],[42,100,true],[78,100,true],[42,122,true],[78,122,true]],
  10: [[42,44,false],[78,44,false],[60,58,false],[42,72,false],[78,72,false],[42,96,true],[78,96,true],[60,110,true],[42,124,true],[78,124,true]],
};

function suitSymbolSVG(sym, x, y, size, color, rotated) {
  const transform = rotated
    ? ` transform="rotate(180,${x},${y})"`
    : '';
  return `<text x="${x}" y="${y}"${transform} text-anchor="middle" dominant-baseline="central" font-family="serif" font-size="${size}" fill="${color}">${sym}</text>`;
}

function generateCard(value, suit) {
  const color = SUIT_COLORS[suit];
  const sym   = SUIT_SYMBOLS[suit];
  const disp  = displayValue(value);
  const isFace = value >= 11;

  const cornerFontSize = disp.length > 1 ? 12 : 14;
  const cornerSuitSize = 11;

  // Top-left corner
  const topCorner = `
    <text x="10" y="19" text-anchor="middle" dominant-baseline="auto" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-weight="bold" font-size="${cornerFontSize}" fill="${color}">${disp}</text>
    <text x="10" y="31" text-anchor="middle" dominant-baseline="auto" font-family="serif" font-size="${cornerSuitSize}" fill="${color}">${sym}</text>`;

  // Bottom-right corner (rotated 180 around card center)
  const bottomCorner = `
    <g transform="rotate(180,60,84)">
      <text x="10" y="19" text-anchor="middle" dominant-baseline="auto" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-weight="bold" font-size="${cornerFontSize}" fill="${color}">${disp}</text>
      <text x="10" y="31" text-anchor="middle" dominant-baseline="auto" font-family="serif" font-size="${cornerSuitSize}" fill="${color}">${sym}</text>
    </g>`;

  let body = '';
  if (value === 14) {
    // Ace: one large suit symbol in the centre
    body = `<text x="60" y="84" text-anchor="middle" dominant-baseline="central" font-family="serif" font-size="52" fill="${color}">${sym}</text>`;
  } else if (isFace) {
    // Face cards: decorative frame + large letter + suit
    body = `
    <rect x="22" y="38" width="76" height="92" rx="4" ry="4" fill="none" stroke="${color}" stroke-width="1" opacity="0.2"/>
    <rect x="26" y="42" width="68" height="84" rx="3" ry="3" fill="none" stroke="${color}" stroke-width="0.5" opacity="0.12"/>
    <text x="60" y="74" text-anchor="middle" dominant-baseline="central" font-family="'Georgia',serif" font-weight="bold" font-size="38" fill="${color}" opacity="0.15">${disp}</text>
    <text x="60" y="92" text-anchor="middle" dominant-baseline="central" font-family="serif" font-size="40" fill="${color}">${sym}</text>
    <line x1="30" y1="82" x2="90" y2="82" stroke="${color}" stroke-width="0.5" opacity="0.12"/>`;
  } else {
    // Number cards: pip layout
    const pips = PIP_LAYOUTS[value] || [];
    const pipSize = value <= 4 ? 22 : (value <= 7 ? 20 : 18);
    body = pips.map(([px, py, rot]) => suitSymbolSVG(sym, px, py, pipSize, color, rot)).join('\n    ');
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <filter id="cardShadow" x="-4%" y="-3%" width="108%" height="106%">
      <feDropShadow dx="0.5" dy="1" stdDeviation="1.2" flood-opacity="0.15"/>
    </filter>
  </defs>
  <rect x="1" y="1" width="${W-2}" height="${H-2}" rx="8" ry="8" fill="#FFFFFF" stroke="#C0C0C0" stroke-width="1" filter="url(#cardShadow)"/>
  ${topCorner}
  ${bottomCorner}
  ${body}
</svg>`;
}

function generateCardBack() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <pattern id="backPattern" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill="#1B3A6B"/>
      <path d="M6 0L12 6L6 12L0 6Z" fill="#1E4480" opacity="0.55"/>
      <circle cx="6" cy="6" r="0.8" fill="#FFD700" opacity="0.3"/>
    </pattern>
    <filter id="cardShadow" x="-4%" y="-3%" width="108%" height="106%">
      <feDropShadow dx="0.5" dy="1" stdDeviation="1.2" flood-opacity="0.15"/>
    </filter>
  </defs>
  <rect x="1" y="1" width="${W-2}" height="${H-2}" rx="8" ry="8" fill="url(#backPattern)" stroke="#0F2649" stroke-width="1.5" filter="url(#cardShadow)"/>
  <rect x="6" y="6" width="${W-12}" height="${H-12}" rx="5" ry="5" fill="none" stroke="#FFD700" stroke-width="0.7" opacity="0.4"/>
  <rect x="10" y="10" width="${W-20}" height="${H-20}" rx="3" ry="3" fill="none" stroke="#FFD700" stroke-width="0.35" opacity="0.22"/>
</svg>`;
}

// --- Poker chips ---
function generateChip(chipColor) {
  const CHIP_HEX = {
    white:  { main: '#EEEEEE', dark: '#C8C8C8', accent: '#999999', edge: '#AAAAAA' },
    yellow: { main: '#FFD700', dark: '#C8A800', accent: '#A08600', edge: '#B89E00' },
    orange: { main: '#FF8C00', dark: '#CC7000', accent: '#995400', edge: '#B06200' },
    red:    { main: '#E02020', dark: '#B01818', accent: '#801010', edge: '#A01515' },
  };
  const c = CHIP_HEX[chipColor];
  const S = 60;
  const cx = S / 2, cy = S / 2, outerR = 27;

  // Edge notches
  let notches = '';
  const numNotches = 20;
  for (let i = 0; i < numNotches; i++) {
    const angleDeg = i * (360 / numNotches);
    const angleRad = angleDeg * Math.PI / 180;
    const nx = cx + (outerR + 0.5) * Math.cos(angleRad);
    const ny = cy + (outerR + 0.5) * Math.sin(angleRad);
    notches += `<rect x="${(nx - 2).toFixed(2)}" y="${(ny - 1).toFixed(2)}" width="4" height="2" rx="0.8" ry="0.8" fill="${c.edge}" transform="rotate(${angleDeg.toFixed(1)},${nx.toFixed(2)},${ny.toFixed(2)})"/>
    `;
  }

  // Alternating white stripes on the rim
  let stripes = '';
  for (let i = 0; i < 8; i++) {
    const a1 = ((i * 45) - 8) * Math.PI / 180;
    const a2 = ((i * 45) + 8) * Math.PI / 180;
    const innerR = 22, rimR = 27;
    const ix1 = cx + innerR * Math.cos(a1);
    const iy1 = cy + innerR * Math.sin(a1);
    const ix2 = cx + innerR * Math.cos(a2);
    const iy2 = cy + innerR * Math.sin(a2);
    const ox1 = cx + rimR * Math.cos(a1);
    const oy1 = cy + rimR * Math.sin(a1);
    const ox2 = cx + rimR * Math.cos(a2);
    const oy2 = cy + rimR * Math.sin(a2);
    stripes += `<path d="M${ix1.toFixed(2)},${iy1.toFixed(2)} A${innerR},${innerR} 0 0,1 ${ix2.toFixed(2)},${iy2.toFixed(2)} L${ox2.toFixed(2)},${oy2.toFixed(2)} A${rimR},${rimR} 0 0,0 ${ox1.toFixed(2)},${oy1.toFixed(2)} Z" fill="#FFFFFF" opacity="0.4"/>
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
  <defs>
    <radialGradient id="cg_${chipColor}" cx="40%" cy="38%" r="58%">
      <stop offset="0%" stop-color="${c.main}"/>
      <stop offset="100%" stop-color="${c.dark}"/>
    </radialGradient>
    <filter id="chipShadow_${chipColor}">
      <feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-opacity="0.25"/>
    </filter>
  </defs>
  <!-- Notches behind the main disc -->
  ${notches}
  <!-- Main disc -->
  <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="url(#cg_${chipColor})" stroke="${c.dark}" stroke-width="1.2" filter="url(#chipShadow_${chipColor})"/>
  <!-- Rim stripes -->
  ${stripes}
  <!-- Decorative inner rings -->
  <circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${c.accent}" stroke-width="0.7" stroke-dasharray="3,2.5" opacity="0.45"/>
  <circle cx="${cx}" cy="${cy}" r="15" fill="none" stroke="${c.accent}" stroke-width="0.5" opacity="0.25"/>
  <!-- Centre disc with highlight -->
  <circle cx="${cx}" cy="${cy}" r="10" fill="${c.main}" stroke="${c.dark}" stroke-width="0.5"/>
  <ellipse cx="${cx - 2}" cy="${cy - 2}" rx="6" ry="5" fill="#FFFFFF" opacity="0.1"/>
</svg>`;
}

// --- Logo ---
function generateLogo() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 64" width="260" height="64">
  <defs>
    <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFD700"/>
      <stop offset="100%" stop-color="#FF8C00"/>
    </linearGradient>
    <filter id="glow">
      <feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#FFD700" flood-opacity="0.5"/>
    </filter>
  </defs>
  <rect x="0" y="0" width="260" height="64" rx="12" ry="12" fill="#1B2838"/>
  <text x="18" y="40" font-family="serif" font-size="22" fill="#D40000" opacity="0.7">\u2665</text>
  <text x="242" y="40" font-family="serif" font-size="22" fill="#CCCCCC" opacity="0.5">\u2660</text>
  <text x="130" y="28" text-anchor="middle" dominant-baseline="central" font-family="'Georgia','Times New Roman',serif" font-weight="bold" font-size="28" fill="url(#logoGrad)" filter="url(#glow)" letter-spacing="5">GANG</text>
  <text x="130" y="50" text-anchor="middle" dominant-baseline="central" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="9" fill="#8899AA" letter-spacing="3">POKER CLUB</text>
  <line x1="55" y1="37" x2="98" y2="37" stroke="#FFD700" stroke-width="0.5" opacity="0.35"/>
  <line x1="162" y1="37" x2="205" y2="37" stroke="#FFD700" stroke-width="0.5" opacity="0.35"/>
</svg>`;
}

// === Generate everything ===
let count = 0;

// 1. Playing cards (52 + 1 back)
for (const suit of SUITS) {
  for (let v = 2; v <= 14; v++) {
    const filename = `${v}_${suit}.svg`;
    fs.writeFileSync(path.join(CARDS_DIR, filename), generateCard(v, suit));
    count++;
  }
}
fs.writeFileSync(path.join(CARDS_DIR, 'card_back.svg'), generateCardBack());
count++;
console.log(`Cards: generated ${count} SVGs in ${CARDS_DIR}`);

// 2. Poker chips
const chipColors = ['white', 'yellow', 'orange', 'red'];
for (const cc of chipColors) {
  fs.writeFileSync(path.join(CHIPS_DIR, `chip_${cc}.svg`), generateChip(cc));
  count++;
}
console.log(`Chips: generated ${chipColors.length} SVGs in ${CHIPS_DIR}`);

// 3. Logo
fs.writeFileSync(path.join(IMG_DIR, 'logo.svg'), generateLogo());
count++;
console.log(`Logo: generated in ${IMG_DIR}`);

console.log(`\nTotal: ${count} SVG files generated successfully.`);
