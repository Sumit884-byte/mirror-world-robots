// Decides how the buildings around a place should look by looking at real photos taken there.
// A small CLIP model scores every photo against plain descriptions; colours are read from the photo itself.
// The same code runs in a browser worker (live) and in tools/looks.mjs (for the stored places).
export const ASK = {
  scene: ['a photo of a street with buildings', 'a photo of the outside of a building', 'a city skyline seen from far away', 'a photo of an indoor room', 'a photo of people or a portrait', 'a photo of nature, trees or water', 'a photo of a vehicle', 'a map, drawing, document or sign', 'a close-up of a small object or plaque', 'a black and white old photograph', 'food'],
  wall: ['a building with painted plaster walls', 'a building with red brick walls', 'a building with cut stone or sandstone walls', 'a building with bare concrete walls', 'a modern building with glass walls', 'a wooden house with timber walls', 'a white marble building'],
  roof: ['buildings with red clay tile roofs', 'buildings with grey slate or metal sloping roofs', 'buildings with flat roofs'],
  win: ['a building with arched windows', 'a building with plain rectangular windows', 'a building with window shutters', 'a building with many balconies'],
  type: ['small houses in a village', 'old town houses along a street', 'modern office towers', 'apartment blocks', 'a bazaar street with shops']
};
// what each kind of landmark looks like to the photo AI; forms.js can build every kind but the last
export const LOOKS = {
  mosque: ['a mosque with a big dome and minarets', 'an Islamic mausoleum with a dome'],
  shikhara: ['a Hindu temple with a tall curved stone tower', 'an ancient carved Indian stone temple'],
  gopuram: ['a south Indian temple with a colourful pyramid gate tower', 'a stepped pyramid temple tower covered in sculptures'],
  stupa: ['a round white Buddhist stupa', 'a golden Buddhist pagoda spire in Thailand'],
  pagoda: ['a Japanese or Chinese temple with curved tiled roofs', 'a Japanese castle with white walls and curved roofs', 'a palace with sweeping East Asian roofs'],
  church: ['a Gothic cathedral with towers and spires', 'a church with two bell towers', 'a cathedral with a pointed steeple'],
  capitol: ['a government building with a big dome and columns', 'a white church with a large dome'],
  columns: ['an ancient Greek or Roman temple with columns', 'a building with a row of columns and a pediment'],
  arch: ['a triumphal arch monument', 'a monumental stone gateway arch'],
  fort: ['a fort with long stone walls and round towers', 'a red sandstone fortress with battlements'],
  castle: ['a medieval castle on a hill with towers', 'a fairy tale castle with pointed turrets'],
  pyramid: ['a stone pyramid', 'a stepped ancient pyramid'],
  stadium: ['a football stadium seen from the air', 'a cricket stadium with stands'],
  obelisk: ['a tall stone obelisk', 'a tall monument column'],
  mast: ['a television tower with an observation deck', 'a red and white steel lattice tower'],
  tower: ['an old stone round tower', 'a brick clock tower', 'a tall ancient brick minaret'],
  palace: ['a large European palace with rows of windows', 'a royal palace facade with a courtyard'],
  wheel: ['a giant ferris wheel'],
  statue: ['a giant statue of a person', 'a statue standing on a tall pedestal'],
  none: ['a modern glass skyscraper', 'a city street with shops', 'apartment buildings', 'a mountain landscape', 'a waterfall', 'a beach', 'a bridge over a river', 'ruins of old walls', 'a museum exhibit', 'a map or logo', 'a modern building', 'a garden with trees', 'a skyline of a city']
};
export const NAMES = { wall: ['plaster', 'brick', 'stone', 'concrete', 'glass', 'timber', 'marble'], roof: ['tile', 'slate', 'flat'], win: ['arched', 'plain', 'shutters', 'balconies'], type: ['village', 'townhouse', 'tower', 'block', 'bazaar'] };
const soft = (v, t = 60) => { const m = Math.max(...v), e = v.map(x => Math.exp((x - m) * t)), s = e.reduce((a, b) => a + b, 0); return e.map(x => +(x / s).toFixed(3)); };

// photos near a point, nearest first, from Wikimedia Commons and Panoramax (both open and free)
export async function photos(lat, lon, json, max = 16) {
  const K = 111320, kx = K * Math.cos(lat * Math.PI / 180), out = [], bad = /\b(map|plan|logo|coat|flag|portrait|interior|inside|museum piece|plaque|coin|stamp|diagram|manuscript|painting|poster|bird|flower)\b/i;
  const commons = async r => { const j = await json(`https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}%7C${lon}&ggsradius=${r}&ggsnamespace=6&ggslimit=60&prop=imageinfo%7Ccoordinates&colimit=60&iiprop=url%7Cmime&iiurlwidth=330&format=json&origin=*`); for (const p of Object.values(j.query?.pages || {})) { const i = p.imageinfo?.[0], c = p.coordinates?.[0]; if (!i || !c || i.mime !== 'image/jpeg' || bad.test(p.title)) continue; out.push({ u: i.thumburl, page: i.descriptionurl, x: (c.lon - lon) * kx, z: -(c.lat - lat) * K }); } };
  const pano = async () => { const d = .0035, j = await json(`https://api.panoramax.xyz/api/search?bbox=${lon - d},${lat - d},${lon + d},${lat + d}&limit=12`); for (const f of j.features || []) { const u = f.assets?.thumb?.href, g = f.geometry?.coordinates; if (u && g) out.push({ u, page: 'https://api.panoramax.xyz', x: (g[0] - lon) * kx, z: -(g[1] - lat) * K, street: 1 }); } };
  await Promise.all([commons(650).catch(() => 0), pano().catch(() => 0)]); if (out.length < 5) await commons(4000).catch(() => 0);
  // spread them out, so one much-photographed monument does not speak for the whole district
  const pick = []; for (const gap of [70, 35, 12, 0]) for (const p of out.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) if (pick.length < max && !pick.includes(p) && !pick.some(q => Math.hypot(q.x - p.x, q.z - p.z) < gap)) pick.push(p); return pick;
}

// wall colours of a photo: the commonest colours that are not sky, plants, road or deep shadow
export function colours(px, n) {
  const B = new Map(); for (let j = n * .15 | 0; j < n * .8; j += 2) for (let i = 0; i < n; i += 2) { const k = (j * n + i) * 4, r = px[k], g = px[k + 1], b = px[k + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0; if (hi < 62 || lo > 247 || b > r * 1.06 && b >= g && sat > .08 || g > r * 1.03 && g > b * 1.1 || sat > .72) continue; const q = (r >> 4) << 8 | (g >> 4) << 4 | b >> 4, w = 1 - Math.abs(j / n - .45); const v = B.get(q) || [0, 0, 0, 0]; v[0] += w; v[1] += r * w; v[2] += g * w; v[3] += b * w; B.set(q, v); }
  const l = [...B.values()].map(v => [v[0] * (1 + (v[1] - v[3]) / v[0] / 140), v[1] / v[0], v[2] / v[0], v[3] / v[0]]).sort((a, b) => b[0] - a[0]), out = []; for (const v of l) { if (out.some(o => Math.hypot(o[1] - v[1], o[2] - v[2], o[3] - v[3]) < 34)) continue; out.push(v); if (out.length === 4) break; } return out.map(v => '#' + v.slice(1).map(x => Math.round(Math.min(238, x * 1.06)).toString(16).padStart(2, '0')).join(''));
}
// the colour of a landmark's top: the commonest colour high in the middle of the photo that is not sky
export function crown(px, n) { const B = new Map(); for (let j = n * .1 | 0; j < n * .46; j += 2) for (let i = n * .3 | 0; i < n * .7; i += 2) { const k = (j * n + i) * 4, r = px[k], g = px[k + 1], b = px[k + 2], hi = Math.max(r, g, b); if (hi < 50 || Math.min(r, g, b) > 243 || b > r * 1.08 && b >= g * .98) continue; const q = (r >> 5) << 6 | (g >> 5) << 3 | b >> 5, v = B.get(q) || [0, 0, 0, 0]; v[0]++; v[1] += r; v[2] += g; v[3] += b; B.set(q, v); } const v = [...B.values()].sort((a, b) => b[0] - a[0])[0]; return v && v[0] > 30 ? '#' + v.slice(1).map(x => Math.round(x / v[0]).toString(16).padStart(2, '0')).join('') : null; }
// the wall colour of one landmark: the commonest colour that is not also the colour of its sky, so a grey day does not make a brown building white
export function wallOf(px, n) { let r = 0, g = 0, b = 0, m = 0; for (let j = 0; j < n * .06; j++) for (let i = 0; i < n; i += 2) { const k = (j * n + i) * 4; r += px[k]; g += px[k + 1]; b += px[k + 2]; m++; } const all = colours(px, n), far = all.filter(c => Math.hypot(parseInt(c.slice(1, 3), 16) / 1.06 - r / m, parseInt(c.slice(3, 5), 16) / 1.06 - g / m, parseInt(c.slice(5, 7), 16) / 1.06 - b / m) > 48); return far[0] || all[0]; }
export const formScores = (e, words) => words.form.map(w => Math.max(...w.map(x => dot(e, x))));
export const SIZE = 224, MEAN = [.48145466, .4578275, .40821073], STD = [.26862954, .26130258, .27577711];
// px: RGBA of a 224 x 224 picture → the model's input
export function tensor(px) { const n = SIZE * SIZE, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[c * n + i] = (px[i * 4 + c] / 255 - MEAN[c]) / STD[c]; return f; }
export const unit = v => { const n = Math.hypot(...v) || 1; return Array.from(v, x => x / n); };
export const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// one photo's verdict, or null when it does not show buildings
export function judge(e, words, px) { const p = k => soft(words[k].map(w => dot(e, w))), s = p('scene'), out = s[0] + s[1] + s[2] * .6; if (out < .45) return null; return { sure: +out.toFixed(2), wall: p('wall'), roof: p('roof'), win: p('win'), type: p('type'), col: colours(px, SIZE) }; }
export function gather(list) { const l = list.filter(v => v.col.length); if (l.length < 2) return null; const mean = k => l[0][k].map((_, i) => +(l.reduce((s, v) => s + v[k][i] * v.sure, 0) / l.reduce((s, v) => s + v.sure, 0)).toFixed(3)); return { n: l.length, wall: mean('wall'), roof: mean('roof'), win: mean('win'), type: mean('type'), spots: l.map(v => ({ x: Math.round(v.x), z: Math.round(v.z), wall: v.wall, win: v.win, col: v.col })) }; }
