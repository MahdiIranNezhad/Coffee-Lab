/* Coffee Lab — original, locally bundled SVG illustrations (line art, currentColor). No remote assets. */
(function (root) {
  'use strict';
  const S = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const A = 'fill="#c8773b" stroke="none"';
  const wrap = (body, label) => `<svg viewBox="0 0 120 120" role="img" aria-label="${label || ''}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

  const devices = {
    'espresso-semi': `<g ${S}><rect x="22" y="18" width="76" height="22" rx="5"/><path d="M28 40v52h64V40"/><rect x="20" y="92" width="80" height="8" rx="3"/><path d="M46 50h28l-4 8H50z"/><path d="M60 58v6"/><path d="M74 54h14"/><path d="M84 40v-8"/><path d="M50 74h20v14H50z"/><path d="M70 78h5a4 4 0 0 1 0 8h-5"/><circle cx="36" cy="29" r="4"/><path d="M48 29h30"/></g><path d="M56 64v8M64 64v8" stroke="#c8773b" stroke-width="2.5" stroke-linecap="round"/>`,
    'espresso-super': `<g ${S}><rect x="24" y="12" width="72" height="88" rx="8"/><rect x="34" y="22" width="52" height="16" rx="3"/><path d="M46 52h28v6H46z"/><path d="M54 58v6M66 58v6"/><path d="M48 74h24v16H48z"/><path d="M72 78h5a4 4 0 0 1 0 8h-5"/><path d="M84 46v24"/><rect x="20" y="100" width="80" height="6" rx="3"/></g><circle cx="44" cy="30" r="2.5" ${A}/><circle cx="54" cy="30" r="2.5" ${A}/><circle cx="64" cy="30" r="2.5" ${A}/>`,
    'espresso-lever': `<g ${S}><path d="M42 22v58"/><path d="M78 22v58"/><path d="M36 22h48"/><path d="M60 22L96 6"/><circle cx="98" cy="5" r="4"/><rect x="44" y="40" width="32" height="26" rx="4"/><path d="M50 66h20l-3 6H53z"/><path d="M52 84h16v12H52z"/><rect x="30" y="98" width="60" height="8" rx="3"/></g>`,
    capsule: `<g ${S}><path d="M30 16h60v84H30z"/><path d="M30 34h60"/><path d="M52 34v10h16V34"/><path d="M46 68h28v20H46z"/><path d="M74 72h5a4 4 0 0 1 0 8h-5"/><rect x="26" y="100" width="68" height="6" rx="3"/></g><path d="M50 18l4-10h12l4 10" fill="#c8773b"/>`,
    moka: `<g ${S}><path d="M40 104l6-40h28l6 40z"/><path d="M44 64l-4-8h40l-4 8"/><path d="M42 56l6-36h24l6 36"/><path d="M48 20h24"/><path d="M78 30h10a6 6 0 0 1 0 12h-8"/><path d="M42 30l-8-4"/></g><path d="M58 12v4" stroke="#c8773b" stroke-width="3" stroke-linecap="round"/>`,
    v60: `<g ${S}><path d="M28 30h64L66 70H54z"/><path d="M54 70v6h12v-6"/><path d="M44 84h32v20H44z"/><path d="M36 104h48"/><path d="M92 30h6"/><path d="M40 40h40" opacity=".5"/></g><path d="M58 18c0-6 4-6 4-12" stroke="#c8773b" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
    chemex: `<g ${S}><path d="M36 12h48L64 56l20 44H36l20-44z"/><path d="M54 52h12"/><path d="M52 60h16"/><path d="M40 12l-4 -4"/></g><path d="M52 52h16l-4 8H56z" fill="#c8773b"/>`,
    kalita: `<g ${S}><path d="M28 30h64l-14 34H42z"/><path d="M42 64h36"/><path d="M48 64v6h24v-6"/><path d="M44 82h32v22H44z"/><path d="M36 104h48"/><path d="M34 40h52M38 50h44" opacity=".45"/></g>`,
    'french-press': `<g ${S}><rect x="34" y="30" width="44" height="70" rx="4"/><path d="M30 30h52"/><path d="M56 30V10"/><circle cx="56" cy="8" r="4"/><path d="M78 44h10v40H78"/><path d="M38 62h36"/><rect x="30" y="100" width="52" height="6" rx="2"/></g><rect x="37" y="64" width="38" height="34" fill="#c8773b" opacity=".55"/>`,
    aeropress: `<g ${S}><rect x="44" y="10" width="32" height="20" rx="3"/><path d="M40 30h40v52H40z"/><path d="M36 82h48"/><path d="M48 82v8h24v-8"/><path d="M42 96h36v10H42z"/><path d="M46 44h28M46 56h28M46 68h28" opacity=".45"/></g>`,
    'cold-brew': `<g ${S}><path d="M34 22h52v76a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6z"/><path d="M30 22h60"/><path d="M48 22V12h24v10"/><path d="M86 40h8v36h-8"/></g><g fill="none" stroke="#8fb6d9" stroke-width="3"><rect x="44" y="56" width="12" height="12" rx="2"/><rect x="62" y="70" width="12" height="12" rx="2"/></g><rect x="37" y="48" width="46" height="52" fill="#c8773b" opacity=".35"/>`,
    turkish: `<g ${S}><path d="M40 52h40l-4 46H44z"/><path d="M36 52h48"/><path d="M80 60l32-18"/><path d="M40 52l-8-6"/></g><path d="M50 40c0-6 4-6 4-12M62 40c0-6 4-6 4-12" stroke="#c8773b" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
    phin: `<g ${S}><path d="M34 28h52"/><path d="M40 28l4 22h32l4-22"/><path d="M30 52h60"/><path d="M42 62h36v40H42z"/><rect x="48" y="18" width="24" height="10" rx="2"/></g><path d="M60 52v8" stroke="#c8773b" stroke-width="3" stroke-dasharray="2 4"/><rect x="45" y="84" width="30" height="16" fill="#efe3d0" opacity=".35"/>`,
    siphon: `<g ${S}><circle cx="60" cy="80" r="18"/><path d="M50 14h20l-2 30H52z"/><path d="M60 44v18"/><path d="M36 100h48"/><path d="M42 98l-6 8M78 98l6 8"/><path d="M86 70v24"/></g><path d="M54 112c2-4 4-4 6 0 2-4 4-4 6 0" stroke="#c8773b" stroke-width="2.5" fill="none"/>`,
    'drip-machine': `<g ${S}><path d="M30 12h60v20H30z"/><path d="M30 32v70h60V32"/><path d="M44 32l6 16h20l6-16"/><path d="M44 66h32l-4 30H48z"/><path d="M76 72h6v14h-6"/><rect x="40" y="96" width="40" height="6" rx="2"/></g><circle cx="80" cy="22" r="3" ${A}/>`,
  };

  const icons = {
    dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
    discover: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/><path d="M9 9l4 1-1 4-4-1z"/>',
    blend: '<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
    encyclopedia: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    equipment: '<path d="M6 8h10v6a5 5 0 0 1-10 0z"/><path d="M16 9h2a2 2 0 0 1 0 4h-2"/><path d="M8 2v3M11 2v3M14 2v3"/><path d="M4 21h16"/>',
    market: '<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>',
    collection: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L22 7H6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    bean: '<ellipse cx="12" cy="12" rx="6" ry="9" transform="rotate(30 12 12)"/><path d="M9 5c3 3 3 11 6 14"/>',
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.bean}</svg>`;
  }
  function device(id, label) { return wrap(devices[id] || devices['espresso-semi'], label); }
  function brandMark() {
    return `<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="bm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0a458"/><stop offset="1" stop-color="#b8672f"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="12" fill="#241913" stroke="url(#bm)" stroke-width="2"/><path d="M18 10h12M19 10v9l-7 13a3 3 0 0 0 2.6 4.5h18.8A3 3 0 0 0 36 32l-7-13v-9" fill="none" stroke="#efe3d0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 27h17l3 5.5a2 2 0 0 1-1.8 3H14.3a2 2 0 0 1-1.8-3z" fill="url(#bm)"/><ellipse cx="24" cy="31" rx="2.4" ry="3.6" transform="rotate(30 24 31)" fill="#2a1a10"/></svg>`;
  }

  root.CL = root.CL || {};
  root.CL.Art = { icon, device, brandMark, deviceIds: Object.keys(devices) };
})(typeof window !== 'undefined' ? window : globalThis);
