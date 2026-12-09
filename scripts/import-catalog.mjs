// Phase 3, run once (its output is committed): recovered/products/*.json plus the corrections of build plan 2.2 and
// Appendix B -> content/catalog/products/<slug>.json. Every value comes from the live page or the T-Clip flyer (A2820).
import fs from 'node:fs';
import { load } from 'cheerio';
const REC = '/home/rebuildly/data/sites/irarm.com/recovered/products/';
const OUT = new URL('../content/catalog/', import.meta.url).pathname;
const SCHEMATICS = JSON.parse(fs.readFileSync(new URL('../src/content/schematics.json', import.meta.url)));
const c = (s) => s.replace(/\s+/g, ' ').trim();
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `A${a + i}`);
/** 2.2 #14, #15: one spelling for units and labels. */
const fix = (s) => c(s).replace(/12\s?(?:um|µm|μm)/g, '12 µm').replace(/2\s?[xх×]\s?CR123A/g, '2x CR123A').replace(/16850/g, '18650')
  .replace(/(\d)× (\d)/g, '$1 × $2').replace(/^– /, '').replace(/(\d)m\b/g, '$1 m');
const label = (s) => ({ 'FoV [H x V]': 'FoV [H × V]', Eyepiecet: 'Eyepiece', 'Battery Type': 'Battery type' })[s] ?? s;

const HAWK = (sensor, lens, h, v, mag, size, g, images) => ({ category: 'hawk-thermal-scope-line', family: `Hawk ${sensor}`, name: `Hawk ${sensor}-${lens}`, sensor: String(sensor), lens_mm: lens, fov_h: h, fov_v: v, optical_mag: mag, size_text: size, weight_g: g, schematic_model: 'hawk', schematic_variant: String(lens), images });
const MINI = (name, family, sensor, lens, h, v, size, g, variant, images, model = 'mini') => ({ category: 'mini-thermal-scope', family, name, sensor: String(sensor), lens_mm: lens, fov_h: h, fov_v: v, optical_mag: 1.0, size_text: size, weight_g: g, schematic_model: model, schematic_variant: variant, images });
const S = '114 × 63 × 70 mm', L = '175 × 71 × 87 mm';
const P = {
  'hawk-640-25': HAWK(640, 25, 17.6, 13.2, 1.1, L, 742, ['A2732', 'A2813', 'A2814', 'A2787', 'A2788', 'A2790', 'A2791', 'A2793', 'A2795']),
  'hawk-640-35': HAWK(640, 35, 12.6, 9.4, 1.5, '196 × 71 × 87 mm', 782, ['A2729', 'A2728', 'A2730', ...range(2719, 2723)]),
  'hawk-640-50': HAWK(640, 50, 8.8, 6.6, 2.1, '197 × 71 × 87 mm', 837, ['A2716', 'A2731', 'A2733', 'A2724', 'A2725', 'A2726', 'A2734', 'A2736', 'A2738', 'A2739', 'A2740', 'A2741']),
  'hawk-640-75': HAWK(640, 75, 5.9, 4.4, 3.2, '225 × 89 × 89 mm', 1010, ['A2727', 'A2777', 'A2774', 'A2775', 'A2776', 'A2773', ...range(2778, 2783)]),
  'hawk-320-25': HAWK(320, 25, 8.8, 6.6, 2.1, L, 742, ['A2732', 'A2771', 'A2772', 'A2735', 'A2737', 'A2738', 'A2741']),
  'hawk-320-35': HAWK(320, 35, 6.3, 4.7, 3.2, '196 × 71 × 87 mm', 782, ['A2729', 'A2784', 'A2785', 'A2786', 'A2789', 'A2788', 'A2792', 'A2794']),
  'hawk-320-50': HAWK(320, 50, 4.4, 3.3, 4.2, '197 × 71 × 87 mm', 837, ['A2716', 'A2717', 'A2718', 'A2724', 'A2725', 'A2726', ...range(2719, 2723)]),
  'hawk-320-75': HAWK(320, 75, 2.9, 2.2, 6.4, '225 × 89 × 89 mm', 1010, ['A2727', 'A2796', 'A2797', 'A2777', 'A2774', 'A2775', 'A2776', 'A2798', 'A2799', 'A2801', 'A2802', 'A2803', 'A2804']),
  '640-mini': MINI('640-Mini', 'Monoculars', 640, 19, 23.16, 17.37, S, 235, '19', ['A2713', 'A2744', ...range(2746, 2758)]),
  '320-mini': MINI('320-Mini', 'Monoculars', 320, 9.1, 24.18, 18.13, S, 235, '9', ['A2742', ...range(2761, 2767)]),
  'pvst-640-25': MINI('PVST 640-25', 'Monoculars', 640, 25, 17.6, 13.2, L, 300, '25', ['A2713', 'A2744', 'A2749', 'A2750', 'A2759', 'A2760']),
  'pvst-640-19': MINI('PVST 640-19', 'Monoculars', 640, 19, 23.2, 17.4, S, 235, '19', ['A2713', 'A2744', 'A2746', 'A2747', 'A2748', 'A2758']),
  'pvst-320-25': MINI('PVST 320-25', 'Monoculars', 320, 25, 8.8, 6.6, L, 300, '25', ['A2742', ...range(2761, 2765)]),
  'pvst-320-19': MINI('PVST 320-19', 'Monoculars', 320, 19, 11.6, null, S, 235, '19', ['A2742', ...range(2761, 2767)]),
  'mini-320-09-clip-on': MINI('Mini 320-09 Clip-on', 'Clip-ons', 320, 9.1, 24.18, 18.13, S, 235, '9', ['A2714', ...range(2805, 2812)]),
  't-clip_640-35': { ...MINI('T-Clip 640-35', 'Clip-ons', 640, 35, 12.57, 9.4, S, 315, '35', ['A2715'], 'tclip'), optical_mag: 1.0 },
  't-clip_320-35': { ...MINI('T-Clip 320-35', 'Clip-ons', 320, 35, 6.29, 4.71, S, 315, '35', ['A2715'], 'tclip'), optical_mag: 2.0 },
  'pvsf-640-19': MINI('PVSF 640-19', 'Fusion', 640, 19, 23.2, 17.4, L, 442, '19', ['A2712'], 'pvsf'),
  'pvsf-320-09': MINI('PVSF 320-09', 'Fusion', 320, 9.1, 24.5, 18.3, L, 442, '9', ['A2712'], 'pvsf'),
  'irarm-pvs-14': { category: 'night-vision-scope', family: '', name: 'PVS-14', sensor: null, lens_mm: 19, fov_h: 40, fov_v: 40, optical_mag: 1.0, size_text: '110 × 51 × 57 mm', weight_g: 335, schematic_model: 'pvs14', schematic_variant: '19', images: ['A2768', 'A2769', 'A2770'] },
  'lrf-1800': { category: 'components-oem', family: 'Rangefinders', name: 'LRF 1800', size_text: '119 × 48 × 55 mm', weight_g: 142, images: ['A2743'] },
  'lrf-1000': { category: 'components-oem', family: 'Rangefinders', name: 'LRF 1000', size_text: '119 × 48 × 55 mm', weight_g: 142, images: ['A2743'] },
  'ighost-protocol': { category: 'components-oem', family: '', name: 'iGhost Protocol', sku: '1120-1', size_text: null, weight_g: 1000, images: ['A2745'] },
};
const SUMMARY = {
  'irarm-pvs-14': 'Detector Type: GEN 2/3 (no tube)',
  'ighost-protocol': 'The ultimate privacy vault',
  'lrf-1800': 'The irARM LRF 1800 delivers precise distance measurements up to 1800 meters using a 905 nm laser with 3 mrad beam divergence.',
  'lrf-1000': 'The irARM LRF 1000 is a compact and accurate laser rangefinder designed for professionals, measuring distances from 5 to 1000 meters.',
  't-clip_320-35': 'Experience the power of irARM™ T-Clip 320-35 Thermal Scope. Compact, lightweight, and packed with advanced features. Sold by Erglon Ltd.',
};
const replaceOrDie = (slug, s, a, b) => { if (!s.includes(a)) throw new Error(`${slug}: text not found: ${a}`); return s.replace(a, b); };
/** 2.2 #6, #7, #8 */
const DESC = {
  'hawk-640-25': [[' The 25mm lens system with an optical magnification of 1.1x and digital zoom of 1× – 4× continuous provides clear, detailed images even at long ranges.', '']],
  'hawk-640-35': [['The package includes a rangefinder, external battery, and USB accessories for your convenience.', 'It supports USB accessories such as a rangefinder or an external battery.']],
  'hawk-640-50': [[' The lens system features a 50 mm aperture with an optical magnification of 2.1x, and a 4x continuous digital zoom for close-up precision.', ''], ['The package includes a rangefinder, external battery, and USB accessories for your convenience.', 'It supports USB accessories such as a rangefinder or an external battery.']],
  'hawk-320-25': [['a 35mm lens system with 3.2x optical magnification', 'a 25mm lens system with 2.1x optical magnification'], ['782 grams', '742 grams'], ['a 1-year warranty', 'a 2-year warranty']],
};
const INFO_ORDER = ['Detector Type', 'FoV [H × V]', 'Eye Relief', 'Memory', 'Package', 'Size', 'Weight', 'Warranty'];
const FLYER_FEATURES = (zoom) => ['12 µm thermal detector, NETD < 20 mK', 'Fast 60 Hz imaging', `${zoom} digital zoom`, 'Adjustable color palettes', 'High resolution 1024 x 768 OLED display', 'Long eye relief eyepiece', 'No diopter adjustment needed', 'Ballistic Calculator', 'Various reticle types and colors', 'Picture-in-Picture mode', 'Built-in EMMC storage (64 GB)', 'Standby mode', 'Onboard video recording and image capture', '2.5 hours battery life', 'External power supply compatibility', 'Waterproof & shockproof', '5-year warranty'];
const RANGES = { title: 'Detection ranges', columns: ['', 'Human', 'Vehicle'], rows: [['Detection', '1850 m', '4470 m'], ['Recognition', '460 m', '1120 m'], ['Identification', '230 m', '560 m']], note: 'Drone recognition is possible at 970m.' };

const md = ($, el) => { // inline HTML -> Markdown-lite (bold and links only)
  let s = '';
  for (const n of $(el).contents().toArray()) {
    if (n.type === 'text') s += n.data.replace(/\s+/g, ' ');
    else if (n.type === 'tag') {
      const inner = md($, n); if (n.name === 'br') { s += ' '; continue; }
      if (n.name === 'a' && inner.trim()) { const h = ($(n).attr('href') ?? '').replace(/^https?:\/\/(www\.)?irarm\.com/, '') || '/'; s += `[${inner.trim()}](${h})`; }
      else if (/^(b|strong)$/.test(n.name) && inner.trim()) s += inner.replace(/^(\s*)(.*?)(\s*)$/s, '$1**$2**$3');
      else s += inner;
    }
  }
  return s;
};
const order = Object.keys(P);
fs.mkdirSync(`${OUT}products`, { recursive: true });
for (const [i, slug] of order.entries()) {
  const b = P[slug]; const r = JSON.parse(fs.readFileSync(`${REC}${slug}.json`));
  const specs = []; let description = [];
  for (const t of r.tabs) {
    const $ = load(t.html ?? '');
    if (/^Description/.test(t.title)) { description = $('p').toArray().map((e) => c(md($, e))).filter((x) => x && x !== '****'); continue; }
    if (/Review/.test(t.title)) continue;
    const rows = $('tr').toArray().map((e) => $(e).find('td,th').toArray().map((x) => fix($(x).text()))).filter((x) => x.length === 2).map(([a, v]) => [label(a), v]);
    const lines = $('li,p').toArray().map((e) => fix($(e).text())).filter(Boolean);
    if (/INFORMATION/i.test(t.title)) specs.push({ title: 'Information', rows: [...rows].sort((x, y) => (INFO_ORDER.indexOf(x[0]) + 99) % 99 - (INFO_ORDER.indexOf(y[0]) + 99) % 99) });
    else if (/Optics|Connectivity/.test(t.title)) specs.push({ title: t.title, rows: lines.map((l) => { const k = l.indexOf(':'); return k < 0 ? [l, ''] : [label(l.slice(0, k).trim()), l.slice(k + 1).trim()]; }).filter(([, v]) => v !== '') });
    else if (/Feautures/.test(t.title)) specs.push({ title: 'Features', list: lines });
  }
  let text = description.join('\n\n').replace(/12µm/g, '12 µm').replace(/\*\*\*\*/g, '');
  for (const [a, x] of DESC[slug] ?? []) text = replaceOrDie(slug, text, a, x);
  let tables = [], groups = specs;
  if (slug.startsWith('t-clip')) {
    const s640 = b.sensor === '640'; const zoom = s640 ? '1x, 2x, 4x, 8x' : '1x, 2x, 4x';
    groups = [
      { title: 'Information', rows: [['Detector Type', `${s640 ? '640 × 480' : '320 × 240'} 12 µm`], ['FoV [H × V]', s640 ? '12.57° (H) × 9.4° (V)' : '6.29° (H) × 4.71° (V)'], ['Eye Relief', '38 mm'], ['Memory', '4 hours of video'], ['Package', 'Clip-On, CR123A Battery, Cloth, Soft Case'], ['Size', '114 × 63 × 70 mm (4.5 × 2.5 × 2.8 in)'], ['Weight', '315 grams'], ['Warranty', '5 years']] },
      { title: 'Optics', rows: [['Lens System', '35 mm'], ['Clip-on magnification', s640 ? '1.0x' : '2.0x'], ['Digital Zoom', zoom], ['Noise Equivalent Temperature Difference', '< 20 mK'], ['Refresh Rate', '60 Hz'], ['Diopter Adjustment', 'No diopter adjustment needed']] },
      { title: 'Display and power', rows: [['Display', 'High resolution 1024 x 768 OLED display'], ['Storage', 'Built-in EMMC storage (64 GB)'], ['Battery type', 'One CR123A'], ['Battery Life', '2.5 hours battery life'], ['External power', 'Through the USB Type-C port']] },
      { title: 'Features', list: FLYER_FEATURES(zoom) },
    ];
    tables = [RANGES];
  }
  if (slug === 'irarm-pvs-14') { text = ''; groups[0].rows.unshift(['Detector Type', 'GEN 2/3 (no tube)']); }
  if (slug === 'ighost-protocol') { text = `## The ultimate privacy vault\n\n${['Are you concerned that your IP is a target?', 'Are you afraid that the Agency is spying on you?', 'Do you want to become invisible?'].join('\n\n')}`; groups = [groups[0], { title: 'Options', rows: [['Function 1', 'Access point'], ['Function 2', 'Client']] }]; }
  const val = (k) => groups.flatMap((g) => g.rows ?? []).find(([l]) => l === k)?.[1];
  const labels = {};
  if (b.schematic_model) {
    for (const p of SCHEMATICS[b.schematic_model].parts) labels[p.key] = p.text;
    const det = b.sensor ? (b.sensor === '640' ? '640 × 480 · 12 µm' : '320 × 240 · 12 µm') : '';
    const netd = val('Noise Equivalent Temperature Difference');
    const f = (val('Lens System') ?? '').match(/F\/[\d.]+/)?.[0];
    if (b.schematic_model !== 'pvs14') { labels.objective = [`${b.lens_mm} mm lens system`, f].filter(Boolean).join(' · '); labels.detector = det + (netd ? ` · NETD ${netd}` : ''); }
    if (b.schematic_model === 'hawk') { labels.connectivity = `Bluetooth 4.3, Wi-Fi · USB video stream · ${val('Memory')}`; labels.housing = `${b.size_text} · ${b.weight_g} grams · On screen controls`; }
    if (b.schematic_model === 'mini' || b.schematic_model === 'pvsf') {
      labels.power = `${val('Battery type')} · ${val('Battery Life').toLowerCase().replace('°c', '°C')}`; labels.housing = `${b.size_text} · ${b.weight_g} grams`;
      if (slug === 'mini-320-09-clip-on') labels.eyepiece = 'Eye relief 20 mm · Collimated clipon';
    }
    if (b.schematic_model === 'tclip') labels.processing = `Fast 60 Hz imaging · ${b.sensor === '640' ? '1x, 2x, 4x, 8x' : '1x, 2x, 4x'} digital zoom · Picture-in-Picture · Ballistic Calculator`;
  }
  const summary = SUMMARY[slug] ?? r.summary;
  if (summary.length > 200) throw new Error(`${slug}: summary ${summary.length}`);
  const out = { slug, category: b.category, family: b.family, status: 'published', name: b.name, sku: b.sku ?? null, summary, seo_title: r.title.replace(/\s*[-|]\s*irARM$/, ''), description_md: text, specs: groups, tables, sensor: b.sensor ?? null, lens_mm: b.lens_mm ?? null, fov_h: b.fov_h ?? null, fov_v: b.fov_v ?? null, optical_mag: b.optical_mag ?? null, weight_g: b.weight_g ?? null, size_text: b.size_text ?? null, schematic_model: b.schematic_model ?? null, schematic_variant: b.schematic_variant ?? null, schematic_labels: labels, video_url: null, sort_order: (i + 1) * 10, images: b.images, documents: slug.startsWith('t-clip') ? [{ title: 'T-Clip 320/640-35 flyer', kind: 'specification', file_path: '/files/irarm-t-clip-320-640-35-flyer.pdf' }] : [], related: r.related };
  fs.writeFileSync(`${OUT}products/${slug}.json`, JSON.stringify(out, null, 2) + '\n');
}
console.log(order.length, 'products');
