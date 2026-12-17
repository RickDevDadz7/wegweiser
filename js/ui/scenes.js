// Paisagens da Alemanha em estilo cartoon (SVG feito à mão em código, sem imagens externas).
// Cada tela tem uma cena de dia e uma de noite. by Riktarov
// Área útil: viewBox 1000×1000. No celular aparece o miolo (x ≈ 270–730);
// os pontos turísticos ficam entre y ≈ 100 e 470 para aparecerem no topo da tela.

let uid = 0;
const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- peças comuns
function sky(id, d, top, bottom) {
  const [a, b] = d ? (top ? [top, bottom] : ['#0A1230', '#2B3A6B']) : (top ? [top, bottom] : ['#6EC1F0', '#DDF2FB']);
  return `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/></linearGradient>
  <radialGradient id="${id}g"><stop offset="0" stop-color="${d ? '#FFF6D8' : '#FFF3B0'}" stop-opacity=".55"/><stop offset="1" stop-color="${d ? '#FFF6D8' : '#FFE27A'}" stop-opacity="0"/></radialGradient></defs>
  <rect width="1000" height="1000" fill="url(#${id}s)"/>`;
}
const sun = (id, x = 650, y = 130) => `<g class="sc-sun"><circle cx="${x}" cy="${y}" r="120" fill="url(#${id}g)"/><circle cx="${x}" cy="${y}" r="46" fill="#FFD43B"/><circle cx="${x}" cy="${y}" r="38" fill="#FFE36E"/></g>`;
function moon(id, x = 650, y = 125) {
  return `<g class="sc-moon"><circle cx="${x}" cy="${y}" r="110" fill="url(#${id}g)"/><mask id="${id}m"><circle cx="${x}" cy="${y}" r="34" fill="#fff"/><circle cx="${x + 16}" cy="${y - 10}" r="30" fill="#000"/></mask>
  <circle cx="${x}" cy="${y}" r="34" fill="#FFF1C1" mask="url(#${id}m)"/></g>`;
}
function stars(seed, n = 70, maxY = 420) {
  const r = rnd(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = r() * 1000, y = r() * maxY, z = r() * 1.6 + .5, tw = r() < .3;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${z.toFixed(1)}" fill="#fff" ${tw ? `class="sc-tw" style="animation-delay:${(r() * 4).toFixed(1)}s"` : `opacity="${(.5 + r() * .5).toFixed(2)}"`}/>`;
  }
  return `<g class="sc-stars">${s}</g>`;
}
function snow(seed, n = 70) {
  const r = rnd(seed); let f = '';
  for (let i = 0; i < n; i++) f += `<circle cx="${(r() * 1000).toFixed(0)}" cy="${(r() * 1000).toFixed(0)}" r="${(r() * 2.6 + 1).toFixed(1)}" fill="#fff" opacity="${(.55 + r() * .45).toFixed(2)}"/>`;
  return `<g class="sc-snow"><g>${f}</g><g transform="translate(0,-1000)">${f}</g></g>`;
}
const cloud = (x, y, s = 1, c = '#fff') => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><ellipse cx="0" cy="0" rx="60" ry="22"/><ellipse cx="-28" cy="-14" rx="30" ry="24"/><ellipse cx="18" cy="-22" rx="36" ry="30"/><ellipse cx="50" cy="-6" rx="26" ry="18"/></g>`;
const clouds = d => d ? '' : `<g class="sc-clouds" opacity=".95">${cloud(180, 150, 1)}${cloud(820, 210, .8)}${cloud(420, 90, .6)}</g>`;
const pine = (x, y, h, c) => { x = +x; y = +y; h = +h; return `<path d="M${x} ${y - h} L${x + h * .34} ${y - h * .45} L${x + h * .2} ${y - h * .45} L${x + h * .4} ${y} L${x - h * .4} ${y} L${x - h * .2} ${y - h * .45} L${x - h * .34} ${y - h * .45} Z" fill="${c}"/>`; };
function pines(seed, x0, x1, y, h, c, n) { const r = rnd(seed); let s = ''; for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + r() * .6) / n; s += pine(x.toFixed(0), y + r() * 14, h * (.75 + r() * .5), c); } return s; }
const snowpine = (x, y, h, c) => pine(x, y, h, c) + `<path d="M${x} ${y - h} L${x + h * .2} ${y - h * .62} L${x - h * .2} ${y - h * .62} Z" fill="#E8F0FF"/>`;
const tree = (x, y, s, c, t) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-10" width="8" height="26" fill="${t}"/><circle cx="0" cy="-30" r="24" fill="${c}"/><circle cx="-14" cy="-18" r="16" fill="${c}"/><circle cx="14" cy="-18" r="16" fill="${c}"/></g>`;
const win = (x, y, w, h, d, lit = .75) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 3}" fill="${d ? '#FFD36B' : '#5A6E86'}" ${d ? `opacity="${lit}" class="lit"` : ''}/>`;

// ---------- 1) Painel: castelo nos Alpes da Baviera (inspirado em Neuschwanstein)
function castelo(d) {
  const id = 'sc' + (++uid);
  const C = d ? { far: '#2E3E69', cap: '#C9D5EE', hill: '#1C2A47', pine: '#13203A', wall: '#D8D6E6', roof: '#3D4E78', gate: '#8E5A57', g1: '#D7E1F2', g2: '#C3D0EA', g3: '#AFC0E0' }
    : { far: '#9FB9DA', cap: '#FFFFFF', hill: '#4F8F4A', pine: '#2F6B3A', wall: '#F6EFE2', roof: '#5C6F92', gate: '#C9725B', g1: '#8DC96B', g2: '#F4D25A', g3: '#79B85C' };
  const tower = (x, y, w, h, rh) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.wall}"/><path d="M${x - 3} ${y} L${x + w / 2} ${y - rh} L${x + w + 3} ${y} Z" fill="${C.roof}"/>${win(x + w / 2 - 3, y + 14, 6, 12, d)}${win(x + w / 2 - 3, y + 40, 6, 12, d, .5)}`;
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(11) + moon(id) : sun(id) + clouds(d)}
  <path d="M0 420 L90 300 L170 360 L260 230 L340 330 L420 250 L500 340 L600 200 L700 320 L790 240 L880 330 L1000 260 L1000 520 L0 520 Z" fill="${C.far}"/>
  <path d="M260 230 L300 284 L280 280 L262 296 L240 262 Z M600 200 L640 254 L620 250 L600 266 L578 232 Z M790 240 L822 282 L802 280 L788 292 L770 262 Z" fill="${C.cap}"/>
  <path d="M120 520 C240 420 380 380 470 372 C560 366 700 390 900 520 Z" fill="${C.hill}"/>
  ${pines(3, 150, 470, 505, 60, C.pine, 9)}${pines(4, 650, 880, 510, 60, C.pine, 7)}
  <g>${tower(492, 282, 28, 92, 40)}${tower(612, 300, 22, 74, 34)}
    <rect x="520" y="300" width="92" height="76" fill="${C.wall}"/><path d="M516 300 L566 262 L616 300 Z" fill="${C.roof}"/>
    ${win(532, 318, 8, 14, d)}${win(550, 318, 8, 14, d, .55)}${win(568, 318, 8, 14, d)}${win(586, 318, 8, 14, d, .6)}${win(541, 344, 8, 14, d, .5)}${win(577, 344, 8, 14, d)}
    <rect x="450" y="330" width="44" height="48" fill="${C.gate}"/><path d="M446 330 L472 306 L498 330 Z" fill="${C.roof}"/>${win(466, 344, 12, 18, d)}
    ${tower(556, 226, 18, 76, 30)}</g>
  <path d="M0 520 C200 470 360 500 520 486 C700 472 860 450 1000 480 L1000 1000 L0 1000 Z" fill="${C.g1}"/>
  <path d="M0 600 C220 560 420 590 600 570 C780 552 900 560 1000 580 L1000 1000 L0 1000 Z" fill="${C.g2}"/>
  <path d="M0 720 C260 680 520 720 760 690 C880 676 960 690 1000 700 L1000 1000 L0 1000 Z" fill="${C.g3}"/>
  ${d ? snowpine(250, 590, 70, C.pine) + snowpine(760, 600, 80, C.pine) + snow(5) : tree(250, 585, 1.2, '#3E8E3E', '#6B4A2B') + tree(770, 592, 1.4, '#367F37', '#6B4A2B')}
  </svg>`;
}

// ---------- 2) Plano: lago alpino com igreja de cúpulas vermelhas (inspirado no Königssee)
function alpes(d) {
  const id = 'sc' + (++uid);
  const C = d ? { m1: '#33457A', m2: '#24345C', cap: '#D3DDF2', lake: '#1A2A52', lake2: '#22356A', shore: '#1C2A47', pine: '#12203B', church: '#D7D3E2', dome: '#7E3B3B', house: '#C9C3D6', roof: '#5A3A3A', g: '#DCE5F5' }
    : { m1: '#8FA9CE', m2: '#6F8FB8', cap: '#FFFFFF', lake: '#3F9AC9', lake2: '#6CB9DE', shore: '#4E8C45', pine: '#2D6638', church: '#F7F1E6', dome: '#C0473B', house: '#F3E6CF', roof: '#A8442F', g: '#7CBF5E' };
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(22) + moon(id, 690, 110) : sun(id, 690, 120) + clouds(d)}
  <path d="M0 440 L120 260 L210 340 L330 170 L420 280 L520 120 L640 300 L720 220 L840 330 L1000 210 L1000 480 L0 480 Z" fill="${C.m1}"/>
  <path d="M330 170 L372 232 L350 226 L330 246 L308 222 Z M520 120 L566 190 L540 182 L520 204 L498 178 Z M720 220 L750 262 L730 258 L716 270 L700 250 Z" fill="${C.cap}"/>
  <path d="M0 480 L80 380 L180 470 L260 400 L330 470 L0 470 Z M640 470 L740 380 L820 440 L900 370 L1000 450 L1000 480 Z" fill="${C.m2}"/>
  <rect y="470" width="1000" height="140" fill="${C.lake}"/>
  <g opacity=".35"><path d="M0 470 L120 560 L210 520 L330 600 L420 545 L520 610 L640 520 L720 560 L840 510 L1000 570 L1000 470 Z" fill="${C.m1}"/></g>
  <rect x="380" y="500" width="240" height="4" rx="2" fill="${C.lake2}" opacity=".7"/><rect x="300" y="530" width="140" height="3" rx="2" fill="${C.lake2}" opacity=".6"/><rect x="560" y="560" width="180" height="3" rx="2" fill="${C.lake2}" opacity=".6"/>
  <path d="M300 482 C360 462 460 456 560 470 L560 490 L300 490 Z" fill="${C.shore}"/>
  ${pines(7, 300, 360, 482, 36, C.pine, 3)}
  <g><rect x="400" y="420" width="90" height="56" fill="${C.church}"/><path d="M396 420 L445 396 L494 420 Z" fill="${C.roof}"/>
    <rect x="490" y="404" width="34" height="72" fill="${C.church}"/>
    <ellipse cx="507" cy="398" rx="22" ry="18" fill="${C.dome}"/><rect x="505" y="372" width="4" height="12" fill="${C.dome}"/><circle cx="507" cy="370" r="5" fill="${C.dome}"/>
    <ellipse cx="420" cy="414" rx="16" ry="14" fill="${C.dome}"/><ellipse cx="460" cy="412" rx="16" ry="14" fill="${C.dome}"/>
    ${win(416, 440, 8, 16, d)}${win(440, 440, 8, 16, d, .55)}${win(464, 440, 8, 16, d)}${win(503, 420, 8, 14, d)}</g>
  <g transform="translate(640 470)"><rect x="0" y="-40" width="70" height="40" fill="${C.house}"/><path d="M-10 -40 L35 -72 L80 -40 Z" fill="${C.roof}"/>${win(10, -28, 12, 14, d)}${win(46, -28, 12, 14, d, .6)}<rect x="0" y="-44" width="70" height="4" fill="${C.roof}" opacity=".6"/></g>
  <path d="M0 610 C200 580 420 600 600 590 C800 580 920 590 1000 600 L1000 1000 L0 1000 Z" fill="${C.g}"/>
  ${d ? snowpine(180, 660, 90, C.pine) + snowpine(830, 670, 100, C.pine) + snowpine(900, 700, 70, C.pine) + snow(9, 90) : pines(8, 120, 260, 660, 90, C.pine, 3) + pines(9, 780, 940, 670, 100, C.pine, 3)}
  </svg>`;
}

// ---------- 3a) Cidades (dia): vale do Reno com vinhedos e castelo
function reno() {
  const id = 'sc' + (++uid);
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, false)}${sun(id, 640, 120)}${clouds(false)}
  <path d="M0 330 C180 260 300 300 420 270 C540 240 700 280 820 250 C900 232 960 250 1000 240 L1000 520 L0 520 Z" fill="#7FA6C8"/>
  <path d="M0 380 C120 300 260 290 380 360 L470 470 L0 520 Z" fill="#6FA14E"/>
  <path d="M1000 360 C880 290 720 300 600 380 L540 470 L1000 520 Z" fill="#5E9644"/>
  <g stroke="#4D7F37" stroke-width="5" stroke-linecap="round" opacity=".8">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${60 + i * 50} ${410 - i * 6} L${120 + i * 50} ${470 - i * 4}" />`).join('')}${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${940 - i * 50} ${410 - i * 6} L${880 - i * 50} ${470 - i * 4}" />`).join('')}</g>
  <g transform="translate(300 300)"><rect x="0" y="0" width="60" height="44" fill="#D9CBB5"/><rect x="40" y="-34" width="24" height="78" fill="#CDBDA4"/><path d="M0 0 h8 v-8 h8 v8 h8 v-8 h8 v8 h8 v-8 h8 v8 h12" fill="none" stroke="#CDBDA4" stroke-width="6"/><path d="M36 -34 L52 -60 L68 -34 Z" fill="#7B4B3A"/>${win(48, -20, 8, 12, false)}${win(14, 14, 8, 12, false)}</g>
  <rect y="470" width="1000" height="530" fill="#86C066"/>
  <path d="M440 470 C470 520 400 560 470 620 C540 680 460 760 520 1000 L700 1000 C620 780 700 690 620 620 C560 560 620 520 560 470 Z" fill="#4AA3D6"/>
  <path d="M470 520 C490 540 470 560 500 580" stroke="#BDE5F7" stroke-width="4" fill="none" stroke-linecap="round"/>
  <g transform="translate(520 640)"><path d="M-40 0 L40 0 L30 14 L-30 14 Z" fill="#fff"/><rect x="-22" y="-12" width="40" height="12" fill="#E5ECF2"/><rect x="-2" y="-24" width="8" height="12" fill="#C0473B"/></g>
  <g transform="translate(640 460)">${[0, 1, 2, 3].map(i => `<rect x="${i * 30}" y="${-30 - (i % 2) * 8}" width="26" height="${30 + (i % 2) * 8}" fill="${['#F3E6CF', '#F6D7A8', '#EBD9C6', '#F2E2B9'][i]}"/><path d="M${i * 30 - 3} ${-30 - (i % 2) * 8} L${i * 30 + 13} ${-48 - (i % 2) * 8} L${i * 30 + 29} ${-30 - (i % 2) * 8} Z" fill="#B5523B"/>`).join('')}<rect x="122" y="-70" width="16" height="70" fill="#EFE4D2"/><path d="M118 -70 L130 -108 L142 -70 Z" fill="#4F5F7A"/></g>
  <path d="M0 560 C150 540 300 580 430 620 L420 1000 L0 1000 Z" fill="#86C066"/><path d="M1000 560 C860 540 740 580 680 640 L700 1000 L1000 1000 Z" fill="#7AB85B"/>
  ${tree(150, 640, 1.3, '#3E8E3E', '#6B4A2B')}${tree(860, 650, 1.4, '#367F37', '#6B4A2B')}
  </svg>`;
}

// ---------- 3b) Cidades (noite): catedral de Colônia e a ponte sobre o Reno
function colonia() {
  const id = 'sc' + (++uid);
  const spire = (x, w, top) => `<path d="M${x} 440 L${x} ${top + 60} L${x + w / 2} ${top} L${x + w} ${top + 60} L${x + w} 440 Z" fill="#3A3354"/><path d="M${x + 6} 440 L${x + 6} ${top + 70} L${x + w / 2} ${top + 18} L${x + w - 6} ${top + 70} L${x + w - 6} 440 Z" fill="#FFC56B" opacity=".18"/>${[0, 1, 2, 3].map(i => win(x + w / 2 - 4, top + 90 + i * 60, 8, 26, true, .55 + (i % 2) * .2)).join('')}`;
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, true)}${stars(33)}${moon(id, 720, 110)}
  <g fill="#1B2440">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<rect x="${i * 100}" y="${400 + (i % 3) * 14}" width="${90}" height="80"/>`).join('')}</g>
  <g fill="#FFD36B" opacity=".5">${[30, 140, 250, 760, 850, 940].map((x, i) => `<rect x="${x}" y="${420 + (i % 3) * 14}" width="8" height="10"/><rect x="${x + 22}" y="${436 + (i % 3) * 14}" width="8" height="10"/>`).join('')}</g>
  <ellipse cx="500" cy="320" rx="150" ry="170" fill="#FFB84D" opacity=".05"/>
  ${spire(392, 64, 140)}${spire(544, 64, 140)}
  <rect x="456" y="300" width="88" height="140" fill="#342E4D"/><path d="M456 300 L500 250 L544 300 Z" fill="#342E4D"/>
  <circle cx="500" cy="330" r="18" fill="#FFC56B" opacity=".55"/>${win(472, 370, 10, 40, true, .5)}${win(518, 370, 10, 40, true, .5)}
  <rect x="0" y="476" width="1000" height="10" fill="#141B33"/>
  <g fill="none" stroke="#5A6584" stroke-width="5">${[0, 1, 2].map(i => `<path d="M${120 + i * 260} 476 Q${250 + i * 260} 396 ${380 + i * 260} 476"/>`).join('')}</g>
  <g stroke="#3E4866" stroke-width="2">${Array.from({ length: 24 }, (_, i) => `<path d="M${130 + i * 32} 476 L${130 + i * 32} ${460 - Math.abs(Math.sin((i % 8) / 8 * Math.PI)) * 50}"/>`).join('')}</g>
  <rect y="486" width="1000" height="514" fill="#121A36"/>
  <g opacity=".5">${[420, 452, 470, 560, 590, 610].map((x, i) => `<rect x="${x}" y="${500 + i * 18}" width="${30 - i * 2}" height="3" rx="1.5" fill="#FFC56B"/>`).join('')}${[160, 300, 700, 820].map((x, i) => `<rect x="${x}" y="${510 + i * 22}" width="40" height="3" rx="1.5" fill="#8FA4D8"/>`).join('')}</g>
  <path d="M0 640 C200 610 400 630 600 622 C800 614 920 626 1000 630 L1000 1000 L0 1000 Z" fill="#1A2443"/>
  ${snow(12, 40)}
  </svg>`;
}

// ---------- 4) Vistos: Portão de Brandemburgo e a torre de TV de Berlim
function berlim(d) {
  const id = 'sc' + (++uid);
  const C = d ? { tower: '#3B4466', ball: '#4C5680', gate: '#D9B77A', gateS: '#A88954', park: '#1A2A45', tree: '#16233D', ground: '#26304D', far: '#1F2947' }
    : { tower: '#AEB7C6', ball: '#C5CDD9', gate: '#E9D3A2', gateS: '#C9AE78', park: '#5FA04A', tree: '#3E8A3E', ground: '#D9D2C2', far: '#9FB4CF' };
  const cols = Array.from({ length: 6 }, (_, i) => `<rect x="${398 + i * 40}" y="330" width="14" height="110" fill="${C.gate}"/><rect x="${398 + i * 40}" y="330" width="4" height="110" fill="${C.gateS}"/>`).join('');
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(44) + moon(id, 300, 120) : sun(id, 300, 130) + clouds(d)}
  <g fill="${C.far}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => `<rect x="${i * 86}" y="${360 + (i * 37 % 60)}" width="70" height="140"/>`).join('')}</g>
  ${d ? `<g fill="#FFD36B" opacity=".45">${[40, 130, 220, 700, 790, 880].map((x, i) => `<rect x="${x}" y="${400 + (i * 37 % 60)}" width="8" height="10"/><rect x="${x + 24}" y="${420 + (i * 37 % 60)}" width="8" height="10"/>`).join('')}</g>` : ''}
  <g><rect x="676" y="150" width="16" height="320" fill="${C.tower}"/><rect x="682" y="60" width="4" height="70" fill="${C.tower}"/><circle cx="684" cy="150" r="30" fill="${C.ball}"/><rect x="654" y="146" width="60" height="6" fill="${C.tower}" opacity=".7"/>
    <circle cx="684" cy="58" r="4" fill="#FF4B3A" class="${d ? 'blink' : ''}"/></g>
  ${d ? '<ellipse cx="500" cy="380" rx="170" ry="90" fill="#FFC56B" opacity=".06"/>' : ''}
  <g><rect x="380" y="314" width="240" height="18" fill="${C.gate}"/><rect x="380" y="296" width="240" height="18" fill="${C.gateS}"/><rect x="460" y="272" width="80" height="24" fill="${C.gate}"/>
    <g fill="${d ? '#6D8A7A' : '#5E8A72'}"><rect x="476" y="248" width="48" height="14" rx="3"/><path d="M478 248 l8 -16 l6 16 Z M494 248 l8 -18 l6 18 Z M508 248 l8 -16 l6 16 Z"/><rect x="496" y="222" width="8" height="26"/><circle cx="500" cy="218" r="6"/></g>
    ${cols}<rect x="370" y="440" width="260" height="12" fill="${C.gateS}"/>
    <rect x="340" y="360" width="40" height="92" fill="${C.gate}"/><rect x="620" y="360" width="40" height="92" fill="${C.gate}"/></g>
  <path d="M0 452 L1000 452 L1000 1000 L0 1000 Z" fill="${C.ground}"/>
  <path d="M0 470 C120 440 240 460 300 470 L300 520 L0 540 Z M1000 470 C880 440 760 460 700 470 L700 520 L1000 540 Z" fill="${C.park}"/>
  ${tree(80, 470, 1.4, C.tree, '#5A4030')}${tree(200, 462, 1.1, C.tree, '#5A4030')}${tree(810, 466, 1.2, C.tree, '#5A4030')}${tree(930, 472, 1.5, C.tree, '#5A4030')}
  ${d ? `<g fill="#FFE3A0">${[350, 420, 580, 650].map(x => `<rect x="${x}" y="470" width="3" height="40" fill="#5A6584"/><circle cx="${x + 1.5}" cy="468" r="6" class="lit" opacity=".9"/>`).join('')}</g>` + snow(13, 40) : ''}
  </svg>`;
}

// ---------- 5a) Entrevista/perfil (dia): Floresta Negra com casas enxaimel
function floresta() {
  const id = 'sc' + (++uid);
  const house = (x, y, s, wall, roof) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="-60" width="90" height="60" fill="${wall}"/><path d="M-12 -60 L45 -112 L102 -60 Z" fill="${roof}"/>
    <g stroke="#6B3F25" stroke-width="5" fill="none"><path d="M0 -60 H90 M0 -30 H90 M30 -60 V0 M60 -60 V0 M0 -60 L30 -30 M90 -60 L60 -30 M30 -30 L0 0 M60 -30 L90 0"/></g>
    <rect x="38" y="-24" width="14" height="24" fill="#6B3F25"/><rect x="10" y="-52" width="12" height="14" fill="#7BB2D9"/><rect x="68" y="-52" width="12" height="14" fill="#7BB2D9"/><path d="M45 -100 L45 -84" stroke="#6B3F25" stroke-width="4"/><circle cx="45" cy="-78" r="6" fill="#7BB2D9"/></g>`;
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, false)}${sun(id, 680, 120)}${clouds(false)}
  <path d="M0 330 C160 260 320 300 460 250 C600 200 780 280 1000 230 L1000 520 L0 520 Z" fill="#3F6E49"/>
  ${pines(21, 0, 1000, 330, 70, '#2D5A38', 22)}
  <path d="M0 400 C180 340 340 380 500 360 C680 338 820 380 1000 350 L1000 560 L0 560 Z" fill="#4F8B4C"/>
  ${pines(22, 0, 330, 420, 90, '#24502F', 6)}${pines(23, 700, 1000, 420, 90, '#24502F', 6)}
  ${house(360, 470, 1, '#FBF4E6', '#9C3B2A')}${house(500, 462, .9, '#F6EBD6', '#8A3324')}
  <path d="M0 470 C200 452 420 480 600 470 C800 460 920 470 1000 476 L1000 1000 L0 1000 Z" fill="#86C066"/>
  <path d="M560 1000 C600 860 520 760 600 640 C640 580 620 520 660 480" stroke="#7FC2E6" stroke-width="22" fill="none" stroke-linecap="round"/>
  ${tree(200, 560, 1.3, '#3E8E3E', '#6B4A2B')}${pines(24, 760, 960, 600, 110, '#2D6638', 3)}
  <g fill="#FFE36E">${[120, 260, 340, 720, 880].map((x, i) => `<circle cx="${x}" cy="${620 + (i % 2) * 30}" r="5"/>`).join('')}</g>
  </svg>`;
}

// ---------- 5b) Entrevista/perfil (noite): mercado de Natal (Weihnachtsmarkt) com neve
function natal() {
  const id = 'sc' + (++uid);
  const stall = (x, y, c1, c2) => `<g transform="translate(${x} ${y})"><rect x="0" y="-46" width="90" height="46" fill="#3A2A2A"/><path d="M-10 -46 L45 -84 L100 -46 Z" fill="${c1}"/><path d="M-10 -46 L45 -84 L100 -46" fill="none" stroke="#fff" stroke-width="6"/>
    <rect x="6" y="-40" width="78" height="22" fill="#FFC56B" opacity=".85" class="lit"/><rect x="0" y="-18" width="90" height="18" fill="${c2}"/></g>`;
  const lights = (x0, x1, y, sag) => { let s = `<path d="M${x0} ${y} Q${(x0 + x1) / 2} ${y + sag} ${x1} ${y}" stroke="#3B3B4F" stroke-width="2" fill="none"/>`; for (let i = 1; i < 10; i++) { const t = i / 10, x = x0 + (x1 - x0) * t, yy = y + 2 * sag * t * (1 - t); s += `<circle cx="${x}" cy="${yy}" r="4" fill="${['#FFD36B', '#FF7A6B', '#9EE07A', '#7EC8FF'][i % 4]}" class="sc-tw" style="animation-delay:${(i * .37).toFixed(2)}s"/>`; } return s; };
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, true)}${stars(55)}${moon(id, 320, 110)}
  <g fill="#1E2540"><rect x="80" y="260" width="140" height="200"/><path d="M80 260 L150 200 L220 260 Z"/><rect x="760" y="280" width="160" height="180"/><path d="M760 280 L840 214 L920 280 Z"/></g>
  <g><rect x="472" y="160" width="56" height="300" fill="#2A3152"/><path d="M466 160 L500 70 L534 160 Z" fill="#3B4470"/><circle cx="500" cy="200" r="14" fill="#FFE3A0" opacity=".8"/>${win(492, 250, 16, 34, true)}</g>
  <g fill="#FFD36B" opacity=".55">${[100, 140, 180, 780, 820, 860, 900].map((x, i) => `<rect x="${x}" y="${300 + (i % 2) * 50}" width="14" height="20"/>`).join('')}</g>
  <path d="M630 460 L680 300 L730 460 Z" fill="#1F5A3A"/><path d="M640 400 L680 260 L720 400 Z" fill="#23673F"/><path d="M652 340 L680 220 L708 340 Z" fill="#2A7548"/>
  <path d="M680 206 l5 12 h13 l-10 8 l4 13 l-12 -8 l-12 8 l4 -13 l-10 -8 h13 Z" fill="#FFD36B"/>
  <g>${[[660, 300], [700, 330], [650, 380], [705, 410], [680, 440], [668, 260]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" fill="${['#FF7A6B', '#FFD36B', '#7EC8FF'][i % 3]}" class="sc-tw" style="animation-delay:${i * .5}s"/>`).join('')}</g>
  <rect y="460" width="1000" height="540" fill="#E6ECF7"/>
  ${stall(240, 470, '#B23A3A', '#7A2424')}${stall(370, 470, '#2E6B45', '#1E4A2F')}${stall(780, 480, '#B23A3A', '#7A2424')}
  ${lights(220, 480, 360, 40)}${lights(520, 820, 370, 36)}
  <path d="M0 520 C200 500 420 530 600 520 C800 510 920 520 1000 526 L1000 1000 L0 1000 Z" fill="#D7E1F2"/>
  ${snowpine(120, 620, 110, '#1B3A2E')}${snowpine(880, 640, 120, '#1B3A2E')}
  ${snow(17, 110)}
  </svg>`;
}

// ---------- 6) Mais/fontes: porto de Hamburgo e a Elbphilharmonie
function hamburgo(d) {
  const id = 'sc' + (++uid);
  const C = d ? { brick: '#4A2E2E', glass: '#2F4E86', glassL: '#7FB2FF', crane: '#3B4466', water: '#121D3E', water2: '#1B2B57', far: '#1C2645', ship: '#2E3550' }
    : { brick: '#A5553C', glass: '#6FAAD6', glassL: '#D6EEFF', crane: '#C0473B', water: '#3D8DC4', water2: '#77B8DF', far: '#9DB3CC', ship: '#2F4D6B' };
  const crane = (x, s) => `<g transform="translate(${x} 470) scale(${s})" fill="none" stroke="${C.crane}" stroke-width="6"><path d="M0 0 V-150 H120 M0 -150 L-40 -150 M0 -120 L60 -150 M0 -110 L40 -150"/><path d="M90 -150 V-100" stroke-width="3"/></g>`;
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(66) + moon(id, 300, 115) : sun(id, 300, 125) + clouds(d)}
  <g fill="${C.far}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => `<rect x="${i * 86}" y="${410 + (i * 29 % 40)}" width="74" height="80"/>`).join('')}</g>
  ${crane(120, 1)}${crane(668, .9)}${crane(800, 1.1)}${crane(900, .8)}
  <g><rect x="380" y="380" width="260" height="96" fill="${C.brick}"/>
    <g fill="${d ? '#FFC56B' : '#7A3A28'}" opacity="${d ? .55 : .5}">${Array.from({ length: 24 }, (_, i) => `<rect x="${392 + (i % 12) * 20}" y="${396 + Math.floor(i / 12) * 36}" width="8" height="14"/>`).join('')}</g>
    <path d="M380 380 L380 300 Q420 250 460 290 Q500 220 540 280 Q580 240 610 270 L640 260 L640 380 Z" fill="${C.glass}"/>
    <g stroke="${C.glassL}" stroke-width="2" opacity=".7">${Array.from({ length: 12 }, (_, i) => `<path d="M${392 + i * 21} 375 L${392 + i * 21} ${300 - Math.sin(i / 2) * 18}"/>`).join('')}</g>
    ${d ? '<path d="M380 380 L380 300 Q420 250 460 290 Q500 220 540 280 Q580 240 610 270 L640 260 L640 380 Z" fill="#7FB2FF" opacity=".25" class="lit"/>' : ''}</g>
  <rect y="476" width="1000" height="524" fill="${C.water}"/>
  <g opacity=".6">${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${(i * 157) % 900}" y="${500 + i * 22}" width="${60 + (i % 3) * 30}" height="3" rx="1.5" fill="${C.water2}"/>`).join('')}${d ? [410, 450, 520, 580].map((x, i) => `<rect x="${x}" y="${490 + i * 14}" width="26" height="3" rx="1.5" fill="#FFC56B"/>`).join('') : ''}</g>
  <g transform="translate(700 560)"><path d="M-90 0 L90 0 L70 26 L-74 26 Z" fill="${C.ship}"/><rect x="-60" y="-26" width="40" height="26" fill="${d ? '#3C4A6A' : '#E9EEF3'}"/><rect x="-14" y="-18" width="70" height="18" fill="${d ? '#3C4A6A' : '#D4473B'}"/>${d ? win(-52, -20, 8, 8, true) + win(-38, -20, 8, 8, true) : ''}</g>
  ${d ? '' : '<g stroke="#2F4D6B" stroke-width="3" fill="none"><path d="M240 230 q10 -10 20 0 q10 -10 20 0"/><path d="M300 270 q8 -8 16 0 q8 -8 16 0"/></g>'}
  <path d="M0 700 C220 680 460 700 700 690 C860 684 960 692 1000 696 L1000 1000 L0 1000 Z" fill="${d ? '#18224A' : '#5FA4D0'}" opacity=".7"/>
  ${d ? snow(19, 35) : ''}
  </svg>`;
}

// Qual cena cada tela usa
const MAPA = { painel: 'castelo', plano: 'alpes', cidades: 'reno', cidade: 'reno', comparar: 'reno', rotas: 'berlim', entrevista: 'floresta', perfil: 'floresta', linha: 'floresta', checklists: 'floresta', vida: 'hamburgo', animais: 'hamburgo', fontes: 'hamburgo', mais: 'hamburgo', sobre: 'hamburgo', imprimir: 'hamburgo' };
export const SCENES = {
  castelo: { dia: 'Castelo nos Alpes da Baviera', noite: 'Castelo na neve, sob a lua', draw: castelo },
  alpes: { dia: 'Lago alpino e igreja de cúpulas vermelhas', noite: 'Lago alpino com neve', draw: alpes },
  reno: { dia: 'Vale do Reno com vinhedos', noite: 'Catedral de Colônia e a ponte do Reno', draw: d => (d ? colonia() : reno()) },
  berlim: { dia: 'Portão de Brandemburgo', noite: 'Portão de Brandemburgo iluminado', draw: berlim },
  floresta: { dia: 'Floresta Negra e casas enxaimel', noite: 'Mercado de Natal na neve', draw: d => (d ? natal() : floresta()) },
  hamburgo: { dia: 'Porto de Hamburgo e Elbphilharmonie', noite: 'Elbphilharmonie à noite', draw: hamburgo },
};
export const sceneFor = view => MAPA[view] || 'castelo';
export const drawScene = (name, dark) => (SCENES[name] || SCENES.castelo).draw(!!dark);
export const sceneName = (name, dark) => (SCENES[name] || SCENES.castelo)[dark ? 'noite' : 'dia'];
