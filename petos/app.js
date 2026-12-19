// PetOS — приложение для питомца и его хозяина.
// Всё состояние лежит в одном объекте `S` (см. README.md: модель данных) и сохраняется
// в аккаунт Claude (capability db) или, вне claude.ai, в localStorage этого браузера.
{
const $ = s => document.querySelector(s)
const main = $('#main'), box = $('#box'), boxBody = $('#boxBody')
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pad = n => String(n).padStart(2, '0')
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
const today = () => iso(new Date())
const asDate = k => new Date(k + 'T12:00:00')
const shift = (k, n) => { const d = asDate(k); d.setDate(d.getDate() + n); return iso(d) }
const diff = (a, b) => Math.round((asDate(a) - asDate(b)) / 864e5)
const fmt = (k, opt = { day: 'numeric', month: 'long' }) => asDate(k).toLocaleDateString('ru', opt)
const uid = () => Math.random().toString(36).slice(2, 10)
const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, l = m % 10; return m > 10 && m < 20 ? c : l === 1 ? a : l > 1 && l < 5 ? b : c }

// ---------- справочники ----------
const SPECIES = { cat: 'Кошка', dog: 'Собака', other: 'Другой питомец' }
const CARE = {
  dog: ['Утренняя прогулка', 'Вечерняя прогулка', 'Завтрак', 'Ужин', 'Свежая вода', 'Игра или тренировка'],
  cat: ['Завтрак', 'Ужин', 'Свежая вода', 'Лоток', 'Игра', 'Вычесать шерсть'],
  other: ['Корм', 'Свежая вода', 'Уборка', 'Общение']
}
const MOODS = ['Вяло', 'Тревожно', 'Спокойно', 'Игриво', 'Радостно']
// Вид процедуры: название, повтор в днях по умолчанию (0 — без повтора)
const KINDS = [['Прививка', 365], ['Обработка от блох и клещей', 30], ['Глистогонка', 90], ['Осмотр ветеринара', 365], ['Лекарство', 0], ['Груминг', 60], ['Стрижка когтей', 21], ['Другое', 0]]

// ---------- рисунки ----------
const furs = ['#c98b4f', '#2b2622', '#e9e2d4', '#8a8f96', '#e0a253', '#7a4a2c']
const coatText = c => { if (!c?.col) return ''; if (c.col === CAT_WHITE) return c.col; const w = c.white && c.white !== CAT_NO_WHITE ? c.white.split(' (')[0].toLowerCase() : ''; return [c.col, c.pat && c.pat !== CAT_SOLID ? c.pat.toLowerCase() : '', c.tone && c.tone !== CAT_NO_TONE ? c.tone.toLowerCase() : '', w].filter(Boolean).join(', ') }
// Цвет шерсти для рисунка по названию окраса: первое совпадение по ключевому слову.
const COAT_HEX = [[/голубо-крем/, '#8a8f96'], [/лилово-череп/, '#b9a9a6'], [/шоколадно-череп/, '#6b4226'], [/череп|торти/, '#2b2622'], [/снежн/, '#c9a57e'], [/бел/, '#f6f3ec'], [/серебр|чёрн|сил-|соболин|угольн/, '#2b2622'], [/золот/, '#8a5a2b'], [/персик/, '#dba45c'], [/голуб|блю|дымчат/, '#8a8f96'], [/лилов|лайлак|платин/, '#b9a9a6'], [/циннамон|соррель/, '#b5673a'], [/фавн|шампань|сепия/, '#d9b99a'], [/рыж|красн|ред-/, '#e0873a'], [/крем/, '#eed3a6'], [/шокол/, '#6b4226'], [/коричн|бронз|табач|дикий|натуральн/, '#a8794a']]
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('') }
const lum = h => { const [r, g, b] = rgb(h); return (r * .3 + g * .59 + b * .11) / 255 }
// Разбирает окрас на то, что нужно для рисунка: цвета, тип рисунка, пойнты, пятна, сколько белого (0–4).
function coatPaint(c) {
  if (c.col === CAT_WHITE) return { base: '#f6f3ec', body: '#f6f3ec', mark: '#f6f3ec', white: 0, plain: true }
  const name = (c.col || '').toLowerCase(), all = name + ' ' + (c.pat || '').toLowerCase(), tone = all + ' ' + (c.tone || '').toLowerCase()
  const base = (COAT_HEX.find(x => x[0].test(name)) || [0, '#a8794a'])[1]
  const kind = /розетк/.test(all) ? 'rosette' : /мрамор/.test(all) ? 'classic' : /пятнист/.test(all) ? 'spotted' : /тикир|гризли|агути|роан/.test(all) ? 'ticked' : /полосат|табби|линкс/.test(all) ? 'mackerel' : ''
  const snow = /снежн/.test(name), point = /пойнт|линкс|минк|сепия/.test(all) && !/агути/.test(name) && !snow, depth = /минк/.test(all) ? .5 : /сепия/.test(all) ? .78 : 0
  const shaded = /затуш|шиншилл/.test(all), silver = /серебр/.test(tone), gold = /золот/.test(tone), flat = !kind && !shaded && !point
  const light = silver ? '#e3e5e8' : gold ? '#e6b76c' : ''
  const body = snow ? mix('#f4ecdd', base, /минк/.test(name) ? .3 : /сепия/.test(name) ? .5 : .1) : point ? mix('#f1e6d3', base, depth) : flat ? (gold ? mix(base, '#e6b76c', .45) : base) : light || (shaded ? '#f1ede4' : mix(base, '#ecd9b8', .6))
  const w = c.white || '', white = !w || /^(без|колорпойнт)/i.test(w) ? 0 : /ван/i.test(w) ? 4 : /арлекин/i.test(w) ? 3 : /биколор/i.test(w) ? 2 : 1
  return { base, body, mark: lum(base) < .25 ? base : mix(base, '#1d1b16', .3), kind, point, shaded, white, smoke: /дымчат/.test(all) || flat && silver, tortie: /череп|торти|голубо-крем/.test(name), patch: /голубо|лилово/.test(name) ? '#eed3a6' : '#e0873a' }
}
// Квадратик-образец шерсти 40×40
function swatch(c) {
  const P = coatPaint(c), m = P.mark, spot = P.kind ? mix(P.body, m, .4) : P.base
  let s = `<rect width="40" height="40" fill="${P.body}"/>`
  if (P.shaded) s += `<rect width="40" height="9" fill="${P.base}"/><rect y="9" width="40" height="7" fill="${P.base}" opacity=".4"/>`
  if (P.smoke) s += '<rect y="27" width="40" height="13" fill="#fff" opacity=".8"/><rect y="20" width="40" height="7" fill="#fff" opacity=".4"/>'
  if (P.tortie && !P.point) s += `<ellipse cx="29" cy="9" rx="12" ry="9" fill="${P.patch}"/><ellipse cx="8" cy="29" rx="10" ry="8" fill="${P.patch}"/><ellipse cx="31" cy="35" rx="7" ry="5" fill="${P.patch}"/>`
  if (!P.point) s += {
    mackerel: [4, 12, 20, 28, 36].map(x => `<path d="M${x} -2q5 22 0 44" stroke="${m}" stroke-width="3" fill="none"/>`).join(''),
    classic: `<circle cx="20" cy="20" r="4.5" fill="${m}"/><circle cx="20" cy="20" r="11" fill="none" stroke="${m}" stroke-width="3.5"/><circle cx="20" cy="20" r="19.5" fill="none" stroke="${m}" stroke-width="3.5"/>`,
    spotted: [[7, 7], [21, 5], [34, 11], [13, 19], [27, 22], [6, 31], [19, 34], [34, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${m}"/>`).join(''),
    rosette: [[9, 9], [28, 8], [18, 22], [34, 26], [8, 33], [25, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="${mix(P.body, m, .35)}" stroke="${m}" stroke-width="2.2"/>`).join(''),
    ticked: `<path d="${Array.from({ length: 36 }, (_, i) => `M${i % 6 * 7 + 2 + (i / 6 | 0) % 2 * 3} ${(i / 6 | 0) * 7 + 2}v3`).join('')}" stroke="${m}" stroke-width="1.7" stroke-opacity=".75"/>`
  }[P.kind] || ''
  if (P.point) s += `<circle cx="2" cy="2" r="19" fill="${P.base}"/><circle cx="40" cy="40" r="13" fill="${P.base}"/>${P.tortie ? `<circle cx="10" cy="6" r="6" fill="${P.patch}"/>` : ''}${P.kind ? '<path d="M2 7l13 3M2 14l9 2M7 2l3 12" stroke="#f1e6d3" stroke-width="2"/>' : ''}`
  if (P.white === 1) s += '<circle cx="20" cy="47" r="16" fill="#fff"/>'
  if (P.white === 2) s += '<path d="M0 40L40 6V40Z" fill="#fff"/>'
  if (P.white === 3) s += `<rect width="40" height="40" fill="#fff"/><ellipse cx="9" cy="9" rx="11" ry="9" fill="${spot}"/><ellipse cx="29" cy="28" rx="9" ry="8" fill="${P.tortie ? P.patch : spot}"/><circle cx="34" cy="6" r="4" fill="${spot}"/>`
  if (P.white === 4) s += `<rect width="40" height="40" fill="#fff"/><ellipse cx="35" cy="4" rx="12" ry="8" fill="${spot}"/>${P.tortie ? `<circle cx="4" cy="4" r="6" fill="${P.patch}"/>` : ''}`
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${s}</svg>`
}
function drawCat(p, big) {
  const c = p.coat || {}, ink = '#1d1b16', id = 'c' + uid(), fur = p.fur || '#c98b4f'
  const P = c.col ? coatPaint(c) : { base: fur, body: fur, mark: ink, white: 0 }
  const most = P.white >= 3, cap = P.kind ? P.body : P.base, face = most ? '#fff' : P.body, ear = most ? cap : P.point ? P.base : P.body
  const line = lum(P.white ? '#fff' : P.point ? P.base : face) < .3 ? '#f4ead8' : ink, eye = P.point ? '#7cc3ee' : '#d9ea4f'
  const s = 'stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"'
  return `<svg viewBox="0 ${big ? 0 : 10} 200 ${big ? 200 : 180}" aria-hidden="true"><defs><clipPath id="${id}"><ellipse cx="100" cy="100" rx="64" ry="58"/></clipPath></defs>
  ${big ? `<path d="M48 202Q52 150 100 150Q148 150 152 202Z" fill="${face}" ${s}/>${P.white && !most ? '<path d="M78 202Q82 160 100 156Q118 160 122 202Z" fill="#fff"/>' : ''}<rect x="64" y="160" width="72" height="11" rx="5" fill="#f2503c" ${s}/><circle cx="100" cy="178" r="8" fill="#e3f24c" stroke="${ink}" stroke-width="2"/>` : ''}
  <path d="M40 70 46 18 86 48Z M160 70 154 18 114 48Z" fill="${ear}" ${s}/><path d="M52 56 54 32 74 48Z M148 56 146 32 126 48Z" fill="#f3a9a0"/>
  <ellipse cx="100" cy="100" rx="64" ry="58" fill="${face}" ${s}/><g clip-path="url(#${id})">
  ${P.shaded && !most ? `<ellipse cx="100" cy="42" rx="56" ry="18" fill="${P.base}" opacity=".55"/>` : ''}
  ${P.point ? `<ellipse cx="100" cy="108" rx="40" ry="34" fill="${P.base}" opacity=".9"/>` : ''}
  ${P.tortie && !P.point && !most ? `<path d="M100 40Q120 70 104 100Q96 130 120 160L170 160 170 40Z" fill="${P.patch}"/>` : ''}
  ${P.kind && !P.point && !most ? `<path d="M100 42v22M86 46l3 18M114 46l-3 18M38 92l18 4M40 106l16-1M162 92l-18 4M160 106l-16-1" stroke="${P.mark}" stroke-width="5" stroke-linecap="round" fill="none"/>` : ''}
  ${most ? `<path d="M30 36h62v38Q58 86 30 72Z" fill="${cap}"/><path d="M170 36h-62v38Q142 86 170 72Z" fill="${P.tortie ? P.patch : cap}"/>` : ''}
  ${P.white && !most ? `<ellipse cx="100" cy="126" rx="32" ry="24" fill="#fff"/>${P.white === 2 ? '<path d="M100 44 122 120H78Z" fill="#fff"/>' : ''}` : ''}</g>
  <ellipse cx="78" cy="96" rx="10" ry="9" fill="${eye}" stroke="${ink}" stroke-width="2.5"/><ellipse cx="122" cy="96" rx="10" ry="9" fill="${eye}" stroke="${ink}" stroke-width="2.5"/><ellipse cx="78" cy="96" rx="3" ry="7" fill="${ink}"/><ellipse cx="122" cy="96" rx="3" ry="7" fill="${ink}"/>
  <path d="M93 114h14l-7 8Z" fill="#e56b6b"/><path d="M100 122v6M100 128q-8 6-14 2M100 128q8 6 14 2" stroke="${line}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M60 116 26 110M60 124 28 128M140 116 174 110M140 124 172 128" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/></svg>`
}
function drawPet(p, big) {
  if (p?.species === 'cat') return drawCat(p, big)
  const f = p?.fur || furs[0], dark = '#1d1b16', s = p?.species || 'dog'
  const eye = `<circle cx="78" cy="96" r="${big ? 7 : 8}" fill="${dark}"/><circle cx="122" cy="96" r="${big ? 7 : 8}" fill="${dark}"/><circle cx="80" cy="93" r="2.4" fill="#fff"/><circle cx="124" cy="93" r="2.4" fill="#fff"/>`
  let body
  if (s === 'cat') body = `<path d="M40 70 46 18 86 48Z M160 70 154 18 114 48Z" fill="${f}"/><path d="M52 56 54 32 74 48Z M148 56 146 32 126 48Z" fill="#f3a9a0"/><ellipse cx="100" cy="100" rx="64" ry="58" fill="${f}"/>${eye}<path d="M93 114h14l-7 8Z" fill="#e56b6b"/><path d="M100 122v6M100 128q-8 6-14 2M100 128q8 6 14 2" stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M60 116 26 110M60 124 28 128M140 116 174 110M140 124 172 128" stroke="${dark}" stroke-width="2.5" stroke-linecap="round"/>`
  else if (s === 'other') body = `<ellipse cx="78" cy="40" rx="14" ry="40" fill="${f}"/><ellipse cx="122" cy="40" rx="14" ry="40" fill="${f}"/><ellipse cx="78" cy="42" rx="6" ry="28" fill="#f3a9a0"/><ellipse cx="122" cy="42" rx="6" ry="28" fill="#f3a9a0"/><ellipse cx="100" cy="108" rx="58" ry="52" fill="${f}"/>${eye}<ellipse cx="100" cy="116" rx="7" ry="5" fill="#e56b6b"/><path d="M100 121v6M100 127q-6 5-11 2M100 127q6 5 11 2" stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round"/>`
  else body = `<ellipse cx="100" cy="98" rx="62" ry="60" fill="${f}"/><path d="M42 58Q20 62 22 112Q26 140 48 130Q58 100 58 70Z M158 58Q180 62 178 112Q174 140 152 130Q142 100 142 70Z" fill="${dark}" opacity=".78"/>${eye}<ellipse cx="100" cy="128" rx="34" ry="26" fill="#f4ead8"/><ellipse cx="100" cy="114" rx="13" ry="9" fill="${dark}"/><path d="M100 123v8M100 131q-9 7-16 2M100 131q9 7 16 2" stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M93 138q7 18 14 0Z" fill="#ef6f73"/>`
  const neck = big ? `<path d="M48 200Q52 150 100 150Q148 150 152 200Z" fill="${f}"/><rect x="64" y="160" width="72" height="11" rx="5" fill="#f2503c"/><circle cx="100" cy="178" r="8" fill="#e3f24c" stroke="${dark}" stroke-width="2"/>` : ''
  return `<svg viewBox="0 ${big ? 0 : 10} 200 ${big ? 200 : 180}" aria-hidden="true">${neck}${body}</svg>`
}
const icons = {
  left:'M15 6l-6 6 6 6', right:'M9 6l6 6-6 6', down:'M6 9l6 6 6-6',plus:'M5 12h14M12 5v14',
  scale:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M7 8q5-4 10 0M12 11l2-3',
  cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
  today:'M3 10l9-8 9 8v9q0 2-2 2h-4v-7H9v7H5q-2 0-2-2Z',
  health:'M3 12C-1 4 8 0 12 6c4-6 13-2 9 6l-9 9-6-6M2 12h6l2-3 3 6 2-3h4',
  stock:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M8 5l9 5',
  pet:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 check: 'M5 12l5 5L20 6', trash: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3', pen: 'M4 16 17 3l4 4L8 20l-5 1Z', paw: 'M12 13c-3 0-6 3-6 5.5S8 21 12 19.5 18 21 18 18.5 15 13 12 13ZM6 9a2 2.5 0 1 0 .1 0M18 9a2 2.5 0 1 0 .1 0M9.5 4a2 2.5 0 1 0 .1 0M14.5 4a2 2.5 0 1 0 .1 0' }
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`
const face = i => { const m = ['M8 17q4-2 8 0', 'M8 17q4-3 8 0', 'M8 16h8', 'M8 15q4 3 8 0', 'M7 14q5 6 10 0'][i]; return `<svg class="face" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="${m}"/></svg>` }
const img = ref => !ref ? '' : String(ref).startsWith('data:image/') ? ref : '/_blob/' + encodeURIComponent(ref)
const ava = p => p?.photo ? `<img class="ava" src="${esc(img(p.photo))}" alt="">` : `<span class="ava">${drawPet(p)}</span>`

// ---------- состояние и хранение ----------
const LS = 'petos-v1'
const blank = () => ({ v: 1, owner: { name: '', phone: '', channel: 'sms', verified: false }, pets: [], cur: null, days: {}, health: [], moments: [], walking: null })
let S = blank(), caps = {}, remote = null, saveTimer, route = 'today'
const use = n => window.claude?.use ? Promise.race([window.claude.use(n).catch(() => null), new Promise(r => setTimeout(() => r(null), 12000))]) : Promise.resolve(null)

async function boot() {
  route = (location.hash.slice(1) || window.claude?.hot?.data?.route || 'today')
  const [db, user, assets, sample, downloads] = await Promise.all(['db', 'user', 'assets', 'sample', 'downloads'].map(use))
  caps = { assets, sample, downloads }
  let id = null
  try { id = user ? await user.id() : null } catch { }
  if (db && id) remote = db.doc('data/users/' + id + '/petos')
  let loaded = null
  if (remote) {
    try { const s = await remote.get(); if (s.exists) loaded = JSON.parse(s.data().j) } catch { remote = null }
  }
  if (!loaded) { try { loaded = JSON.parse(localStorage.getItem(LS) || 'null') } catch { } }
  if (!loaded) {
    S.pets.push({id:'simba',name:'Симба',breed:'Бенгальская',species:'cat',sex:'m',care:[...CARE.cat],weights:[],coat:{col:'Коричневый (браун)',pat:'Розетки'}})
    S.cur='simba'
  }
  document.querySelectorAll('#nav button').forEach(b=>b.insertAdjacentHTML('afterbegin',ic(b.dataset.r)))
  if (loaded && Array.isArray(loaded.pets)) { S = { ...blank(), ...loaded }; S.owner = { ...blank().owner, ...S.owner } }
  $('#foot').textContent = remote ? 'Данные сохраняются в твоём аккаунте Claude и видны только тебе.' : 'Данные хранятся в этом браузере. Чтобы они не потерялись, время от времени сохраняй копию в профиле.'
  render()
}

function save() {
  try { localStorage.setItem(LS, JSON.stringify(S)) } catch { toast('Запись не сохранена. Проверь место в браузере.') }
  clearTimeout(saveTimer)
  if (remote) saveTimer = setTimeout(() => remote.set({ j: JSON.stringify(S), at: Date.now() }).catch(() => toast('Не удалось сохранить. Проверь соединение.')), 500)
}
const commit = () => { save(); render() }
let toastT
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3000) }
function open(title, html) { boxBody.innerHTML = `<h2>${title}</h2>` + html; if (!box.open) box.showModal(); boxBody.querySelector('input,textarea,select')?.focus() }

const pet = () => S.pets.find(p => p.id === S.cur) || S.pets[0]
const dayOf = (k, p = pet()) => ((S.days[k] ??= {})[p.id] ??= { care: [], mood: 0, walks: [], note: '' })
const peek = (k, p = pet()) => S.days[k]?.[p.id] || { care: [], mood: 0, walks: [], note: '' }
const ageText = b => { if (!b) return ''; const d = new Date(), x = asDate(b); let m = (d.getFullYear() - x.getFullYear()) * 12 + d.getMonth() - x.getMonth() - (d.getDate() < x.getDate()); if (m < 0) return ''; return m < 12 ? m + ' ' + plural(m, 'месяц', 'месяца', 'месяцев') : Math.floor(m / 12) + ' ' + plural(Math.floor(m / 12), 'год', 'года', 'лет') }
const lastWeight = p => p.weights?.length ? p.weights[p.weights.length - 1] : null
const dueList = p => S.health.filter(h => h.pet === p.id && h.due).sort((a, b) => a.due.localeCompare(b.due))
function dueTag(k) { const n = diff(k, today()); return n < 0 ? `<span class="due late">просрочено на ${-n} ${plural(-n, 'день', 'дня', 'дней')}</span>` : n === 0 ? '<span class="due late">сегодня</span>' : n <= 14 ? `<span class="due soon">через ${n} ${plural(n, 'день', 'дня', 'дней')}</span>` : `<span class="due">${fmt(k)}</span>` }

// ---------- отрисовка ----------
const fabrics = ['Бенгал','Оленёнок','Белый тигр','Карамель','Шоколад','Зебра','Ирбис','Ваниль','Зефир']
function matchFur(p){
  if(p.species!=='cat') return [0,4,7,2,0,4][furs.indexOf(p.fur)] ?? 7
  const c=p.coat||{}, color=(c.col||p.color||'').toLowerCase()
  const pattern=(c.pat||'').toLowerCase()
  if(color==='белый')return 7
  if(c.white && c.white!==CAT_NO_WHITE) return /чёрн/.test(color)?5:3
  const pale=/снеж|серебр|голуб|лилак|лилов|дымч|бел|крем/.test(color)
  const striped=/полос|тигр|макрел|мрамор/.test(pattern)
  if(/пятн|розет/.test(pattern)||p.breed==='Бенгальская')return pale?6:0
  if(striped)return pale?2:5
  if(/череп|трёхцвет/.test(color))return 3
  if(/чёрн|шокол|уголь|собол/.test(color))return 4
  if(/золот|рыж|корич|красн/.test(color))return 0
  return pale?7:1
}
const furChoice=p=>Number.isInteger(p.fabric)&&fabrics[p.fabric]?p.fabric:-1
const texture=i=>'url("fur'+i+'.webp")'
function applyFur(p,choice=furChoice(p)){
  const i=choice===-1?matchFur(p):choice
  document.documentElement.style.setProperty('--coat',texture(i))
}
function chooseFur(){
  const p=pet(), auto=matchFur(p)
  let current=furChoice(p)
  open('Мех для фона',`<div class="fabricPicker">
    <div class="preview"><span>${esc(p.name)}</span></div>
    <button class="autoFur" data-fabric="-1">По окрасу питомца <small>${fabrics[auto]}</small></button>
    <div class="samples">${fabrics.map((name,i)=>`<button data-fabric="${i}"><img alt="" src="fur${i}.webp">${name}</button>`).join('')}</div>
    <button class="btn main" id="setFur">Сохранить</button></div>`)
  const choices=box.querySelectorAll('[data-fabric]')
  function preview(i){
    current=i
    applyFur(p,i)
    choices.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.fabric===i)))
  }
  choices.forEach(b=>b.onclick=()=>preview(+b.dataset.fabric))
  preview(current)
  box.addEventListener('close',()=>applyFur(pet()),{once:true})
  $('#setFur').onclick=()=>{p.fabric=current;box.close();commit()}
}

function render() {
  if (!S.pets.length) return welcome()
  if (!S.pets.some(p => p.id === S.cur)) S.cur = S.pets[0].id
  if (!['today', 'stock', 'health', 'pet'].includes(route)) route = 'today'
  $('#nav').hidden = false
  document.querySelectorAll('#nav button').forEach(b => b.dataset.r === route ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))
  applyFur(pet())
  $('#pets').innerHTML = `<button class="fabricBtn" data-act="chooseFur" aria-label="Выбрать фон"><i></i>Фон</button><button class="switch" data-act="switchPet">${ava(pet())}${esc(pet().name)}${ic('down')}</button>`
  ;({ today: viewToday, stock: supplies, health: viewHealth, pet: viewPet })[route]()
  window.claude?.hot?.snapshot?.(() => ({ route }))
}

function hero(p, title, text, extra = '') {
  const w = lastWeight(p)
  return `<section class="hero"><div class="wrap heroIn"><div class="heroText"><small style="color:inherit">${fmt(today(), { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>${title}</h1><p>${text}</p>
  <div class="stats">${[[ageText(p.birth), 'возраст'], [w ? String(w.kg).replace('.', ',') + ' кг' : '', 'вес']].filter(x => x[0]).map(([a, b]) => `<div class="stat"><b>${esc(a)}</b><span>${b}</span></div>`).join('')}</div>${extra}</div>
  <div class="portrait">${p.photo ? `<img src="${esc(img(p.photo))}" alt="${esc(p.name)}">` : drawPet(p, true)}</div></div></section>`
}

let selected = today()
const categories = ['Питание','Вода','Стул','Рвота']
const options = [['Поел','Сухой корм','Влажный корм','Лакомство','Другое'],['Выпил','Долили'],['Стул'],['Рвота']]
const stool = ['Не указано','Обычный','Твёрдый','Мягкий','Жидкий','Со слизью','С кровью','Другое']
const unit = ['г','мл']
const amount = n => Number(n.toFixed(2)).toLocaleString('ru')
const events = () => pet().events ||= []
const stock = () => pet().stock ||= []
const painting = i => '<i class="art a'+i+'" aria-hidden="true"></i>'
const listOptions = (arr, value) => arr.map(x=>`<option ${x===value?'selected':''}>${esc(x)}</option>`).join('')
const clock = () => { const d=new Date(); return pad(d.getHours())+':'+pad(d.getMinutes()) }
function logForm(i,old,kind){
  const n=Number(i)
  open(categories[n],`<form id="entry">
    <div class="pair"><label>Дата<input type="date" name="date" required max="${today()}" value="${old?.date||selected}"></label>
    <label>Время<input type="time" required name="time" value="${old?.time||clock()}"></label></div>
    <label>${['Корм','Вода','Событие','Состояние'][n]}<select name="kind">${listOptions(old&&!options[n].includes(old.kind)?[old.kind]:options[n],old?.kind||kind)}</select></label>
    ${n<2?`<label>Количество, ${unit[n]}<input name="qty" type="number" step=".01" min=".01" inputmode="decimal" placeholder="Необязательно" value="${old?.qty??''}"></label>`:''}
    ${n===2?`<label id="texture">Какой стул<select name="texture">${listOptions(stool,old?.texture)}</select></label>`:''}
    <label>Комментарий<textarea name="note" maxlength="500" placeholder="${['Марка корма, вкус…','Из миски или фонтанчика…','Цвет, примеси…','Что заметили…'][n]}">${esc(old?.note)}</textarea></label>
    <button class="btn main">Сохранить</button>${old?'<button type="button" class="link" id="remove">Удалить запись</button>':''}</form>`)
  const f=$('#entry')
  if(n===2){
    f.kind.onchange=()=>$('#texture').style.display=f.kind.value==='Стул'?'grid':'none'
    f.kind.onchange()
  }
  if(old) $('#remove').onclick=()=>{if(confirm('Удалить запись?')){events().splice(events().indexOf(old),1);box.close();commit()}}
  f.onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(f))
    if(data.kind!=='Стул'||data.texture==='Не указано')data.texture=''
    if(data.kind==='Стул')delete dayOf(data.date).noStool
    data.qty=data.qty?Number(data.qty):null
    if(old)Object.assign(old,data)
    else events().push({...data,n,id:uid()})
    selected=data.date;box.close();commit()
  }
}
function journal(rows,dates=false){
  return rows.map(x=>`<button class="log" data-entry="${esc(x.id)}">${painting(x.n)}<span><b>${esc(x.kind)}${x.qty?' · '+amount(x.qty)+' '+unit[x.n]:''}${x.texture?' · '+esc(x.texture):''}</b><small>${esc(x.note)}</small></span><small>${dates?fmt(x.date)+' · ':''}${esc(x.time)}</small>${ic('pen')}</button>`).join('')
}
function historyLog(){
  open('Дневник',`<select id="filter"><option>Все записи</option>${listOptions(categories)}</select><div id="rows"></div>`)
  const f=$('#filter')
  f.onchange=()=>$('#rows').innerHTML=journal(sorted().filter(x=>!f.selectedIndex||trackIndex(x)===f.selectedIndex-1),true)||'<p class="muted">Пока нет записей</p>'
  f.onchange()
}
const sorted=()=>events().slice().reverse().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
let period=0, metric=2
const ranges=['Неделя','Месяц','Год']
const labels=['Питание','Вода','Стул','Рвота']
const quickKinds=['Поел','Выпил','Стул','Рвота']
const trackIndex=x=>x.n===0?0:x.n===1&&x.kind==='Выпил'?1:x.n===2&&x.kind==='Стул'?2:x.n===3&&x.kind==='Рвота'?3:-1

function quick(n){
  const item={id:uid(),n,date:selected,time:clock(),kind:quickKinds[n],note:''}
  if(n===2) delete dayOf(selected).noStool
  events().push(item)
  commit()
}
function marksByDay(rows){
  const days=new Map()
  for(const x of rows){
    const i=trackIndex(x)
    if(i<0)continue
    if(!days.has(x.date))days.set(x.date,[0,0,0,0])
    days.get(x.date)[i]++
  }
  return days
}
const shapes=[
  '<path d="M2 12h20l-3 8H5z"/><circle cx="7" cy="8" r="3"/><circle cx="13" cy="6" r="3"/><circle cx="18" cy="9" r="2"/>',
  '<path d="M12 1C9 6 4 11 4 15a8 8 0 0 0 16 0c0-4-5-9-8-14"/><path d="M8 14q-1 3 2 4" stroke="white" fill="none" stroke-width="2"/>',
  '<path d="M5 22a4 4 0 0 1-1-8q-2-4 3-6c2-1 5-2 3-7 6 0 7 4 7 7q5 1 3 6a4 4 0 0 1-1 8Z"/><g fill="white"><ellipse cx="9" cy="13" rx="1.5" ry="2"/><ellipse cx="15" cy="13" rx="1.5" ry="2"/><path d="M8 17h8q-4 5-8 0"/></g>',
  '<circle cx="12" cy="11" r="10"/><path stroke="white" fill="none" stroke-width="2" d="m6 7 3 2-3 2m12-4-3 2 3 2M8 16q4-5 8 0"/><path d="M9 16h6l2 7H7Z" stroke="white"/>'
]
const symbol=(i,active=true)=>`<svg aria-hidden="true" class="sym s${i} ${active?'':'off'}" fill="currentColor" viewBox="0 0 24 24">${shapes[i]}</svg>`
const monday=k=>shift(k,-((asDate(k).getDay()+6)%7))
const firstMonth=k=>k.slice(0,7)+'-01'
function movePeriod(step){
  if(period===0)return shift(selected,step*7)
  const d=asDate(firstMonth(selected))
  d.setMonth(d.getMonth()+step*(period===1?1:12))
  return iso(d)
}
function calendar(){
  const marks=marksByDay(events()), now=today()
  const date=asDate(selected), year=date.getFullYear(), start=monday(selected)
  const caption=period===0?fmt(start)+' – '+fmt(shift(start,6))+' '+shift(start,6).slice(0,4):period===1?fmt(selected,{month:'long',year:'numeric'}):year
  const head=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<small>'+x+'</small>').join('')
  function cell(k){
    const a=marks.get(k)||[0,0,0,0], future=k>now
    const desc=labels.map((l,i)=>l+' '+(a[i]||'нет записи')).join(', ')
    const icons=a.map((v,i)=>`<span>${symbol(i,v)}${period===0&&v?'<b>'+v+'</b>':''}</span>`).join('')
    return `<button data-pick="${k}" ${future?'disabled':''} aria-label="${fmt(k)}, ${desc}" aria-pressed="${selected===k}" class="${now===k?'now ':''}">${+k.slice(-2)}${future?'':'<span class="symbols">'+icons+'</span>'}</button>`
  }
  function month(k){
    const d=asDate(k), n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()
    const first=(d.getDay()+6)%7
    const content=Array.from({length:n},(_,i)=>{
      const day=shift(k,i)
      if(period===1)return cell(day)
      const active=marks.get(day)?.[metric]
      return `<i class="${day>now?'future':active?'s'+metric:''}"></i>`
    }).join('')
    return `<span class="dates">${period===1?head:''}${'<i></i>'.repeat(first)}${content}</span>`
  }
  const body=period===0?`<div class="dates">${head}${Array.from({length:7},(_,i)=>cell(shift(start,i))).join('')}</div>`:period===1?month(firstMonth(selected)):
    `<div class="months">${Array.from({length:12},(_,i)=>{
      const k=year+'-'+pad(i+1)+'-01'
      return `<button data-month="${k}" ${k>now?'disabled':''}>${fmt(k,{month:'long'})}${month(k)}</button>`
    }).join('')}</div>`
  return `<section class="card tracker mode${period}">
    <div class="calTop"><h2>Календарь</h2><div class="segments">${ranges.map((x,i)=>`<button data-mode="${i}" aria-pressed="${i===period}">${x}</button>`).join('')}</div></div>
    <div class="period"><button data-move="-1" aria-label="Назад">${ic('left')}</button><b>${caption}</b><button data-move="1" aria-label="Вперёд" ${movePeriod(1)>now?'disabled':''}>${ic('right')}</button></div>
    <div class="legend">${labels.map((x,i)=>period===2?`<button data-metric="${i}" aria-pressed="${metric===i}">${symbol(i)}${x}</button>`:`<span>${symbol(i)}${x}</span>`).join('')}</div>
    ${body}
    <div class="calFoot"><small>Серый — нет отметки.${period===2?' Выбери показатель и открой месяц.':''}</small><button class="link" data-shift="0">Сегодня</button></div>
  </section>`
}
function alerts(rows,now=new Date()){
  const k=iso(now), last=rows.find(x=>trackIndex(x)===2&&x.date<=k)
  const hours=last?Math.floor((now-new Date(last.date+'T'+last.time))/36e5):null
  const vomit=rows.filter(x=>trackIndex(x)===3&&x.date>=shift(k,-6)&&x.date<=k)
  const repeat=vomit.length>1, days=new Set(vomit.map(x=>x.date)).size
  const warning=hours>=48
  const notes=[]
  if(warning)notes.push('С последней отметки стула прошло '+hours+' ч. Проверь, не пропущена ли запись. Если стула действительно нет 48 часов, свяжись с ветеринаром сейчас.')
  else if(hours>=24)notes.push('Прошли сутки без отметки стула. Проверь лоток и обнови дневник.')
  if(repeat)notes.push('Повторная рвота за последние 7 дней. Эпизодов — '+vomit.length+', дней с рвотой — '+days+'. Свяжись с ветеринаром как можно скорее.')
  else if(vomit[0]?.date===k)notes.push('Отмечена рвота. При повторении, вялости, отказе от еды или крови в рвоте срочно свяжись с ветеринаром.')
  if(!notes.length)return ''
  return `<div class="notice ${warning||repeat?'urgent':''}" role="alert"><b>Проверь сейчас · ${fmt(k)}</b>${notes.map(x=>'<p>'+x+'</p>').join('')}<small>Если кот тужится, а мочи мало или нет, немедленно в ветклинику.</small></div>`
}
function portion(kg,c={}){
  if(!(kg>0))return {}
  const water=kg*52
  const factor={fixed:1.2,intact:1.4}[c.mode]
  const kcal=c.mode==='vet'?Number(c.energy):factor*70*Math.pow(kg,.75)
  const share=Number(c.share)/100
  if(!(kcal>0&&share>=0&&share<=1))return {water}
  const dry=share===0?0:c.dry>0?kcal*share*100/c.dry:null
  const wet=share===1?0:c.wet>0?kcal*(1-share)*100/c.wet:null
  const moisture=(g,m)=>g===0?0:g!=null&&m!=null&&m!==''?g*m/100:null
  const a=moisture(dry,c.dm),b=moisture(wet,c.wm)
  return {water,kcal,dry,wet,foodWater:a!=null&&b!=null?a+b:null}
}
function numbers(v){
  const show=(x,u)=>x==null?'—':amount(Math.round(x*10)/10)+' '+u
  return `<span class="numbers"><span>Сухой<b>${show(v.dry,'г')}</b></span><span>Влажный<b>${show(v.wet,'г')}</b></span><span>Вся вода<b>${show(v.water,'мл')}</b></span></span>`
}
function dailyPlan(p){
  if(p.species!=='cat')return ''
  const v=portion(lastWeight(p)?.kg,p.diet)
  return `<button data-act="diet" class="plan" aria-label="Настроить суточный рацион"><span class="planTitle">${v.kcal?'На сутки · ≈ '+Math.round(v.kcal)+' ккал':'Рассчитать на сутки'} ${ic('pen')}</span>${numbers(v)}${v.water?'<small>Вода включает влагу корма</small>':''}</button>`
}
function diet(){
  const p=pet(),kg=lastWeight(p)?.kg,c=p.diet||{}
  const field=(name,title,val,max,min=0)=>`<label>${title}<input type="number" step="any" min="${min}" max="${max}" name="${name}" inputmode="decimal" value="${esc(val??'')}"></label>`
  open('Вес и рацион',`<form id="diet">
    <label>Вес сегодня, кг<input type="number" name="kg" required step="0.01" min="0.01" max="150" inputmode="decimal" value="${kg??''}"></label>
    <div id="est"></div>
    <label>Расчёт калорий<select name="mode">
    <option value="">Только вес и вода</option>
    <option value="fixed">Взрослый кот после кастрации</option>
    <option value="intact">Взрослый кот без кастрации</option>
    <option value="vet">По назначению ветеринара</option></select></label>
    <small>Формулы подходят здоровым взрослым кошкам с нормальным весом. При болезни, росте, беременности или коррекции веса согласуй питание и воду с врачом.</small>
    <div id="energy">${field('energy','Ккал в сутки для основного корма',c.energy,10000,1)}</div>
    <div id="foods" class="stack">
    <label>Доля калорий сухого корма, %<input type="number" name="share" min="0" max="100" step="1" inputmode="numeric" value="${esc(c.share??50)}"></label>
    <small>0% — только влажный, 100% — только сухой. Для смеси укажи пропорцию по калориям.</small>
    <div id="dryFields" class="pair">${field('dry','Сухой, ккал/100 г',c.dry,1000,1)}${field('dm','Влажность, %',c.dm,100)}</div>
    <div id="wetFields" class="pair">${field('wet','Влажный, ккал/100 г',c.wet,1000,1)}${field('wm','Влажность, %',c.wm,100)}</div>
    <small>Возьми калорийность с упаковки. Если указаны ккал/кг, раздели на 10. Влажность можно пропустить.</small></div>
    <button class="btn main">Сохранить</button></form>`)
  const f=$('#diet'),el=f.elements
  el.mode.value=c.mode||''
  const read=()=>Object.fromEntries(new FormData(f))
  function update(){
    const m=el.mode.value,s=Number(el.share.value)
    for(const [id,visible,key] of [['energy',m==='vet','energy'],['foods',!!m,'share'],['dryFields',!!m&&s>0,'dry'],['wetFields',!!m&&s<100,'wet']]){
      $('#'+id).style.display=visible?'grid':'none'
      el[key].required=visible
      el[key].disabled=!visible
    }
    const v=portion(+el.kg.value,read())
    $('#est').innerHTML=numbers(v)+`<small>${v.kcal?'≈ '+Math.round(v.kcal)+' ккал в сутки. ':''}Вода из всех источников.${v.foodWater!=null?' В порции ≈ '+Math.round(v.foodWater)+' мл влаги.':''} Не ограничивай питьё.</small>`
  }
  f.oninput=update;f.onchange=update;update()
  f.onsubmit=e=>{
    e.preventDefault()
    const {kg:value,...data}=read()
    if(+value!==kg)recordWeight(p,+value,today())
    p.diet={...c,...data}
    box.close();commit()
  }
}
function recordWeight(p,kg,d){
  p.weights=(p.weights||[]).filter(x=>x.d!==d).concat({d,kg}).sort((a,b)=>a.d.localeCompare(b.d))
}
function guide(){
  return `<details class="help"><summary>Справка · вода, обезвоживание и корм</summary>
  <h3>Сколько воды нужно коту?</h3>
  <p>Ориентир для здорового взрослого кота нормального телосложения — около 52 мл на кг в сутки. Это вода из миски, фонтанчика и еды вместе. Свежая вода должна быть доступна всегда.</p>
  <p>За сутки сложи начальный объём и всё, что долили. Вычти остаток и учти проливы и испарение. При общей миске расход одного кота определить сложно. «+» отмечает один подход. Чтобы указать мл, открой запись в дневнике. Если вводишь общий объём один раз, не дублируй его по подходам.</p>
  <p>Вода в корме ≈ съеденные граммы × влажность / 100. Например, в 85 г корма с влажностью 80% около 68 мл. Сложи влагу всех порций и выпитую воду. По числу подходов к миске обезвоживание определить нельзя.</p>
  <h3>Как заметить обезвоживание?</h3>
  <p>Обрати внимание на сухие или липкие дёсны, вялость, слабость и снижение аппетита. Если аккуратно приподнять кожу над лопатками, она обычно быстро расправляется. Медленное расправление — тревожный признак. У пожилых кошек этот тест менее надёжен.</p>
  <p>Если подозреваешь обезвоживание или рвота повторяется, сразу свяжись с ветеринаром. Если кот тужится и мочи почти нет, срочно в клинику. Не жди предупреждения в приложении.</p>
  <h3>Сколько дать сухого и влажного корма?</h3>
  <p>Нажми «Рассчитать на сутки» в карточке кота. Для здорового взрослого кота начальная оценка в ккал — 70 × вес в кг в степени 0,75 × коэффициент. После кастрации коэффициент 1,2, без неё — 1,4. Потребность зависит от активности и упитанности. При заболевании используй назначение врача.</p>
  <p>Граммы каждого корма = его доля суточных калорий в ккал × 100 / ккал на 100 г. Например, при 200 ккал и делении поровну корм с 400 ккал/100 г даст 25 г сухого, а с 100 ккал/100 г — 100 г влажного. Это две части одного рациона. Лакомства тоже входят в суточные калории.</p>
  <p>Напоминания видны только в открытом приложении.</p>
  <a target="_blank" rel="noopener" href="https://www.vet.cornell.edu/departments-centers-and-institutes/cornell-feline-health-center/health-information/feline-health-topics/hydration">Cornell · Вода</a> · <a target="_blank" rel="noopener" href="https://www.merckvetmanual.com/multimedia/table/daily-maintenance-energy-requirements-for-dogs-and-cats">Merck · Энергия</a></details>`
}
let removed=null
function subtract(n){
  const x=sorted().find(item=>item.date===selected&&trackIndex(item)===n)
  if(!x)return
  const list=events(),index=list.indexOf(x)
  removed={x,index,list}
  list.splice(index,1)
  commit()
  toast('Убрано · '+x.kind+' '+x.time)
  const undo=document.createElement('button')
  undo.textContent='Вернуть'
  undo.onclick=()=>{
    if(removed?.x===x&&events()===list){
      list.splice(index,0,x);removed=null;commit()
    }
    $('#toast').classList.remove('on')
  }
  $('#toast').append(undo)
}
function tracking(rows,k){
  const tiles=labels.map((name,n)=>{
    const count=rows.filter(x=>trackIndex(x)===n).length
    return `<section class="tile t${n}">
      <strong>${name}</strong>
      <div class="tally">${n===3?symbol(3):painting(n)}<b aria-live="polite">${count}</b></div>
      <div class="stepper"><button data-minus="${n}" aria-label="Убрать последнюю отметку · ${name}" ${count?'':'disabled'}>−</button><button data-quick="${n}" aria-label="Добавить · ${name}">+</button></div>
    </section>`
  }).join('')
  return `<div class="tiles">${tiles}</div><div class="liveAlerts" aria-live="polite">${alerts(sorted())}</div>${calendar()}${guide()}`
}
function dashboard(p,k){
  const rows=sorted().filter(x=>x.date===k)
  const w=lastWeight(p)
  const date=fmt(k,{day:'numeric',month:'long',...(k.slice(0,4)!==today().slice(0,4)?{year:'numeric'}:{})})
  const day=k===today()?'Сегодня':diff(today(),k)===1?'Вчера':fmt(k,{weekday:'long'})
  const low=stock().filter(x=>x.left<=x.min).length
  return `<div class="wrap">
  <section class="banner">
    <div><h1>${esc(p.name)} ${p.sex?'<em>'+(p.sex==='m'?'♂':'♀')+'</em>':''}</h1>
    <p>${esc(p.breed||SPECIES[p.species])}${p.breed==='Бенгальская'?' кошка':''}${p.birth?' · '+ageText(p.birth):''}</p>
    <div class="pills"><button data-act="${p.species==='cat'?'diet':'addWeight'}" >${ic('scale')}${w?amount(w.kg)+' кг':'Указать вес'}</button><button data-go="pet">Профиль ${ic('right')}</button></div></div>
    <div class="scene">${p.photo?`<img src="${esc(img(p.photo))}" alt="">`:p.breed==='Бенгальская'?'<div class="bengal"></div>':drawPet(p,true)}</div>
    <svg class="marks" viewBox="0 0 600 200" fill="none" stroke="#9980dd" stroke-width="3" stroke-linecap="round"><path d="M56 96Q14 61 38 59Q49 59 53 73Q62 44 74 59Q82 68 56 96Z M530 55q16 0 17-22 0 21 17 22-16 0-17 20-1-20-17-20Z M412 25l4 15m-10-6 15-3 M90 145v20m-10-10h20 M190 21l-7-13m-4 21-14-6"/></svg>
  ${dailyPlan(p)}</section>
  <div class="daybar"><div class="row"><h2>${day}, ${date}</h2><button data-shift="-1" aria-label="Предыдущий день">${ic('left')}</button>
  <button data-shift="1" aria-label="Следующий день" ${k>=today()?'disabled':''}>${ic('right')}</button><button data-act="date" aria-label="Выбрать дату">${ic('cal')}</button></div>
  <button class="btn main" data-act="choose" aria-label="Добавить запись">${ic('plus')}<span>Добавить запись</span></button></div>
  ${tracking(rows,k)}
  ${low?`<button class="link" data-go="stock">Пора купить · ${low} →</button>`:''}
  </div>`
}
function supplies(){
  const all=stock(), low=all.filter(x=>x.left<=x.min)
  main.innerHTML=`<div class="wrap"><div class="daybar"><h1>Запасы</h1><button class="btn main" data-act="supply">+ Добавить</button></div>
  <div class="grid"><section class="card"><h2>Расходники</h2>${all.map((x,i)=>`<div class="item"><div><b>${esc(x.title)}</b><br><small>Осталось ${amount(x.left)} ${esc(x.unit)} · минимум ${amount(x.min)}</small></div><button class="btn small" data-stock="${i}">Изменить</button></div>`).join('')||'<button class="empty" data-act="supply">Добавить корм, наполнитель или другие запасы</button>'}</section>
  <section class="card"><h2>Купить</h2>${low.map(x=>`<div class="item"><div>${esc(x.title)}</div><button data-stock="${all.indexOf(x)}" class="link">Пополнить</button></div>`).join('')||'<p class="muted">Здесь появятся расходники, когда остаток дойдёт до минимума.</p>'}</section></div></div>`
}
function supply(old){
  open(old?'Изменить запас':'Новый запас',`<form id="supply"><label>Название<input name="title" maxlength="60" required pattern=".*\\S.*" value="${esc(old?.title)}"></label>
  <label>Единица измерения<select name="unit">${listOptions(['шт.','г','кг','мл','л','уп.'],old?.unit)}</select></label>
  <div class="pair">${['left','min'].map((key,i)=>`<label>${i?'Минимум':'Остаток'}<input type="number" step=".01" min="0" required name="${key}" value="${old?.[key]??0}"></label>`).join('')}</div>
  <small>Укажи текущий остаток вручную. Кормления не списываются автоматически.</small>
  <button class="btn main">Сохранить</button>${old?'<button type="button" id="remove" class="link">Удалить</button>':''}</form>`)
  if(old)$('#remove').onclick=()=>{if(confirm('Удалить запас?')){stock().splice(stock().indexOf(old),1);box.close();commit()}}
  $('#supply').onsubmit=e=>{e.preventDefault();const x=Object.fromEntries(new FormData(e.target));x.left=+x.left;x.min=+x.min;if(old)Object.assign(old,x);else stock().push(x);box.close();commit()}
}

function viewToday(){
  const p=pet(), k=selected, d=peek(k), due=dueList(p).filter(h=>diff(h.due,today())<=14)
  const rows=sorted().filter(x=>x.date===k)
  main.innerHTML=dashboard(p,k)+`<div class="wrap grid daily">
  <div class="stack">
    <section class="card"><div class="row between"><h2>${ic('book')} Дневник</h2><button class="link" data-act="history">Вся история →</button></div>
    ${journal(rows)||'<button class="placeholder" data-act="choose"><b>Записей пока нет</b><span>Нажми «+» на нужной карточке</span></button>'}</section>
    <div class="card"><h2>Как настроение?</h2><div class="moods">${MOODS.map((m,i)=>`<button aria-pressed="${d.mood===i+1}" data-mood="${i+1}">${face(i)}${m}</button>`).join('')}</div></div>
  </div><div class="stack">
    <div class="card"><div class="row between"><h2>Скоро по здоровью</h2><button class="link" data-go="health">Все</button></div>
      ${due.map(h => `<div class="item"><div><b>${esc(h.title)}</b><br><small>${h.kind !== h.title ? esc(h.kind) : ''}</small></div>${dueTag(h.due)}<button class="btn small" data-hdone="${esc(h.id)}">Готово</button></div>`).join('') || '<p class="muted">Ближайшие две недели ничего не запланировано.</p>'}
    </div>
  </div></div>`
}

function viewHealth() {
  const p = pet(), list = dueList(p), w = p.weights || [], past = S.health.filter(h => h.pet === p.id && h.history?.length).flatMap(h => h.history.map(d => [d, h])).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12)
  main.innerHTML = `<div class="wrap headline"><small>${esc(p.name)}</small><h1>Здоровье</h1><p class="muted">Прививки, обработки и визиты к врачу с напоминаниями. Отметь «Готово» — следующая дата посчитается сама.</p></div>
  <div class="wrap grid">
    <div class="card"><div class="row between"><h2>Запланировано</h2><button class="round" aria-label="Добавить процедуру" data-act="addHealth">+</button></div>
      ${list.map(h => `<div class="item"><div><b>${esc(h.title)}</b><br><small>${[h.kind !== h.title ? esc(h.kind) : '', h.every ? 'каждые ' + h.every + ' ' + plural(h.every, 'день', 'дня', 'дней') : ''].filter(Boolean).join(' · ')}</small></div>${dueTag(h.due)}<button class="btn small" data-hdone="${esc(h.id)}">Готово</button><button class="mini" aria-label="Изменить" data-hedit="${esc(h.id)}">${ic('pen')}</button></div>`).join('') || '<button class="empty" data-act="addHealth">Добавь прививку, обработку или визит к врачу</button>'}
      ${list.length ? '<button class="btn ghost" data-act="ics">Добавить напоминания в календарь</button>' : ''}
    </div>
    <div class="card"><div class="row between"><h2>Вес</h2><button class="round" aria-label="Записать вес" data-act="addWeight">+</button></div>
      ${w.length > 1 ? '<svg class="chart" id="chart" role="img" aria-label="График веса"></svg>' : ''}
      ${w.slice().reverse().slice(0, 6).map((x) => `<div class="item"><div>${fmt(x.d, { day: 'numeric', month: 'long', year: 'numeric' })}</div><b>${String(x.kg).replace('.', ',')} кг</b><button class="mini" aria-label="Удалить запись веса" data-delw="${esc(x.d)}">${ic('trash')}</button></div>`).join('') || '<button class="empty" data-act="addWeight">Запиши первый вес — так будет видно, как он меняется</button>'}
    </div>
    <div class="card"><h2>История</h2>${past.map(([d, h]) => `<div class="item"><div>${esc(h.title)}</div><small>${fmt(d, { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>`).join('') || '<p class="muted">Здесь появятся выполненные процедуры.</p>'}</div>
    ${caps.sample?`<div class="card coral"><h2>Спросить Claude</h2><p>Вопрос о кормлении, поведении или уходе. Ответ учитывает вид, породу, возраст и вес питомца.</p><small>Это не замена ветеринару: при тревожных симптомах сразу обращайся в клинику.</small><button class="btn main" data-act="ask">Задать вопрос</button></div>`: ''}
  </div>`
  if (w.length > 1) { const el = $('#chart'); new ResizeObserver(() => drawChart(el, w)).observe(el) }
}

function drawChart(el, w) {
  const W = el.clientWidth, H = 180, pts = w.slice(-12), min = Math.min(...pts.map(x => x.kg)), max = Math.max(...pts.map(x => x.kg)), r = max - min || 1
  const x = i => 30 + i * (W - 60) / (pts.length - 1), y = v => 20 + (1 - (v - min) / r) * (H - 60)
  el.setAttribute('viewBox', `0 0 ${W} ${H}`)
  el.innerHTML = `<polyline fill="none" stroke="var(--coral)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p, i) => x(i) + ',' + y(p.kg)).join(' ')}"/>` +
    pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="5" fill="var(--ink)"/>${i === 0 || i === pts.length - 1 || pts.length < 6 ? `<text x="${x(i)}" y="${y(p.kg) - 12}" text-anchor="middle">${esc(String(p.kg).replace('.', ','))}</text><text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(fmt(p.d, { day: 'numeric', month: 'short' }))}</text>` : ''}`).join('')
}

function viewPet() {
  const p = pet()
  main.innerHTML = hero(p, esc(p.name), [SPECIES[p.species], p.breed, p.color, p.sex === 'f' ? 'девочка' : p.sex === 'm' ? 'мальчик' : ''].filter(Boolean).map(esc).join(' · ')) + `<div class="wrap grid">
  <div class="card"><div class="row between"><h2>Профиль питомца</h2><button class="fabricBtn" data-act="chooseFur"><i></i>Фон</button></div>${[['Кличка', p.name], ['Вид', SPECIES[p.species]], ['Порода', p.breed], ['Окрас', p.color], ['Дата рождения', p.birth ? fmt(p.birth, { day: 'numeric', month: 'long', year: 'numeric' }) : ''], ['Чип', p.chip], ['Ветклиника', p.vet], ['Особенности', p.notes]].filter(x => x[1]).map(([a, b]) => `<div class="item"><small style="width:7.5em">${a}</small><div>${esc(b)}</div></div>`).join('')}
    <div class="row"><button class="btn" data-act="editPet">Изменить</button><button class="btn ghost" data-act="photo">${p.photo ? 'Сменить фото' : 'Добавить фото'}</button></div></div>
  <div class="card"><h2>Владелец</h2><form id="ownerForm">${ownerFields(S.owner)}<button class="btn">Сохранить</button></form>
    <small>Питомцев в PetOS: ${S.pets.length}. Переключайся между ними вверху экрана.</small></div>
  <div class="card"><h2>Данные</h2><p>Скачай копию, чтобы перенести данные на другое устройство или потом подключить к Life OS.</p>
    <div class="row"><button class="btn" data-act="backup">Сохранить копию</button><button class="btn ghost" data-act="restore">Восстановить из копии</button></div>
    <button class="link" data-act="delPet" style="justify-self:start">Удалить питомца из PetOS</button></div>
  </div>`
}

const CHANNELS = { sms: 'СМС', telegram: 'Telegram' }
const ownerFields = o => `<label>Имя владельца<input id="oName" maxlength="40" required autocomplete="name" value="${esc(o.name)}"></label>
  <div class="two"><label>Телефон владельца<input id="oPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required pattern="\\+?[0-9 \\(\\)\\-]{10,20}" placeholder="+7 900 000-00-00" value="${esc(o.phone)}"></label>
  <label>Куда присылать уведомления<select id="oCh">${Object.entries(CHANNELS).map(([k, v]) => `<option value="${k}" ${o.channel === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
  <small>Номер пока не подтверждён: код по СМС или в Telegram и сами уведомления заработают, когда к PetOS подключат сервер рассылки. Сейчас номер просто сохраняется в профиле.</small>`
function readOwner() { const phone = $('#oPhone').value.trim(); if (phone !== S.owner.phone) S.owner.verified = false; Object.assign(S.owner, { name: $('#oName').value.trim(), phone, channel: $('#oCh').value }) }

// Поля питомца: общие для регистрации и профиля. Порода и окрас перерисовываются при смене вида и породы.
function petFields(p, full) {
  return `<div class="two"><label>Кто это<select id="pSpecies">${Object.entries(SPECIES).filter(([k]) => k !== 'other' || p.species === 'other').map(([k, v]) => `<option value="${k}" ${p.species === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <label>Кличка<input id="pName" required maxlength="30" value="${esc(p.name)}"></label></div>
  <div id="breedBox" class="stack"></div><div id="coatBox" class="stack"></div>
  <div class="two"><label>Дата рождения<input id="pBirth" type="date" required max="${today()}" value="${esc(p.birth)}"><small>Если точной нет, укажи примерную</small></label>
  <label>Пол<select id="pSex"><option value="">Не указан</option><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Мальчик</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Девочка</option></select></label></div>
  <div class="two"><label>Номер чипа<input id="pChip" inputmode="numeric" maxlength="30" placeholder="15 цифр, если есть" value="${esc(p.chip)}"></label><label>Ветклиника: телефон или сайт<input id="pVet" maxlength="80" value="${esc(p.vet)}"></label></div>
  ${full ? `<label>Особенности, аллергии, корм<textarea id="pNotes" maxlength="500">${esc(p.notes)}</textarea></label>` : ''}`
}
function wirePet(p, onChange) {
  const names = Object.keys(CAT_BREEDS).filter(b => b !== CAT_NONE && b !== CAT_OTHER).sort((a, b) => a.localeCompare(b, 'ru'))
  const known = p.species === 'cat' && p.breed && CAT_BREEDS[p.breed]
  let breed = p.species !== 'cat' ? p.breed || '' : known ? p.breed : p.breed ? CAT_OTHER : '', other = known ? '' : p.breed || '', fur = p.fur || furs[0]
  const coat = { ...(p.coat || {}) }
  const species = () => $('#pSpecies').value
  const LABELS = [['col', 'Окрас'], ['pat', 'Рисунок'], ['tone', 'Подтон'], ['white', 'Белые пятна']]
  let common = []
  const draft = () => ({ species: species(), fur, coat: species() === 'cat' && coat.col ? coat : null })
  function drawBreed() {
    $('#breedBox').innerHTML = species() === 'cat'
      ? `<label>Порода<select id="pBreed" required><option value="">Выбери породу</option><option ${breed === CAT_NONE ? 'selected' : ''}>${CAT_NONE}</option>${names.map(b => `<option ${breed === b ? 'selected' : ''}>${b}</option>`).join('')}<option ${breed === CAT_OTHER ? 'selected' : ''}>${CAT_OTHER}</option></select></label>${breed === CAT_OTHER ? `<label>Название породы<input id="pBreedOther" maxlength="40" required value="${esc(other)}"></label>` : ''}`
      : `<label>Порода<input id="pBreed" maxlength="40" value="${esc(CAT_BREEDS[breed] ? '' : breed)}"></label>`
  }
  function drawCoat() {
    const spec = species() === 'cat' ? CAT_BREEDS[breed] : null, el = $('#coatBox')
    if (species() !== 'cat') { el.innerHTML = `<label>Окрас на рисунке<div class="row">${furs.map(f => `<button type="button" class="ava" style="background:${f};width:40px;height:40px;${fur === f ? 'outline:3px solid var(--coral)' : ''}" aria-label="Окрас" data-fur="${f}"></button>`).join('')}</div></label>`; return onChange?.(draft()) }
    if (!spec) { el.innerHTML = '<small>Сначала выбери породу — от неё зависит список окрасов.</small>'; return onChange?.(draft()) }
    for (const [k] of LABELS) { const list = spec[k]; if (!list) delete coat[k]; else if (!list.includes(coat[k])) coat[k] = list.length === 1 || k !== 'col' ? list[0] : '' }
    const white = coat.col === CAT_WHITE, shown = LABELS.filter(([k]) => spec[k] && (k === 'col' || !white && coat.col))
    const tile = (c, attrs, name, on) => `<button type="button" class="sw" ${attrs} aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name)}">${swatch(c)}</button>`
    // Частые окрасы одним нажатием — только те, что допустимы для породы
    common = CAT_COMMON.map(c => ({ ...Object.fromEntries(LABELS.filter(([k]) => spec[k]).map(([k]) => [k, spec[k][0]])), ...c })).filter(c => LABELS.every(([k]) => !c[k] || spec[k]?.includes(c[k])))
    if (spec.col.length < 6) common = []
    const same = c => LABELS.every(([k]) => !spec[k] || c.col === CAT_WHITE && k !== 'col' || c[k] === coat[k])
    el.innerHTML = `<div class="stack" role="group" aria-label="Окрас">${common.length ? `<div class="pick"><b>Частые окрасы</b><div class="sws">${common.map((c, i) => tile(c, `data-common="${i}"`, coatText(c), same(c))).join('')}</div></div>` : ''}
    ${shown.filter(([k]) => spec[k].length > 1).map(([k, t]) => `<div class="pick"><b>${k === 'col' && common.length ? 'Или собери сам: цвет' : k === 'col' ? 'Окрас' : t}</b><div class="sws">${spec[k].map((v, i) => tile(k === 'white' ? { ...coat, white: v } : { ...coat, [k]: v, white: '' }, `data-coat="${k}" data-i="${i}"`, v, coat[k] === v)).join('')}</div></div>`).join('')}</div>
    ${coat.col ? `<div class="chosen">${swatch(coat)}<span><small>${spec.col.length === 1 && shown.every(([k]) => spec[k].length === 1) ? 'У этой породы один окрас' : 'Выбран окрас'}</small><br><b>${esc(coatText(coat))}</b></span></div>` : '<small id="coatHint">Нажми на квадратик, похожий на шерсть твоей кошки.</small>'}`
    onChange?.(draft())
  }
  drawBreed(); drawCoat()
  $('#pSpecies').onchange = () => { breed = ''; drawBreed(); drawCoat() }
  $('#breedBox').addEventListener('change', e => { if (e.target.id !== 'pBreed') return; if (species() === 'cat') { breed = e.target.value; drawBreed(); drawCoat(); $('#pBreed').focus() } })
  $('#breedBox').addEventListener('input', e => { if (e.target.id === 'pBreedOther') other = e.target.value; else if (species() !== 'cat') breed = e.target.value })
  $('#coatBox').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return
    const d = b.dataset, sel = d.fur ? `[data-fur="${d.fur}"]` : d.common ? `[data-common="${d.common}"]` : `[data-coat="${d.coat}"][data-i="${d.i}"]`
    if (d.fur) fur = d.fur
    else if (d.common) Object.assign(coat, common[+d.common])
    else if (d.coat) coat[d.coat] = CAT_BREEDS[breed][d.coat][+d.i]
    else return
    drawCoat(); $('#coatBox').querySelector(sel)?.focus()
  })
  // Собирает значения формы в объект питомца
  return () => {
    const sp = species(), cat = sp === 'cat', white = coat.col === CAT_WHITE
    if (cat && !coat.col) { toast('Выбери окрас кошки'); $('#coatBox').scrollIntoView({ block: 'center' }); $('#coatBox button')?.focus(); return null }
    const c = cat && coat.col ? Object.fromEntries(Object.entries(coat).filter(([k]) => k === 'col' || !white)) : null
    const out = { name: $('#pName').value.trim(), species: sp, sex: $('#pSex').value, birth: $('#pBirth').value, chip: $('#pChip').value.trim(), vet: $('#pVet').value.trim(), fur,
      breed: cat ? (breed === CAT_OTHER ? other.trim() : breed) : $('#pBreed').value.trim(), coat: c, color: coatText(c) }
    if ($('#pNotes')) out.notes = $('#pNotes').value.trim()
    return out
  }
}
function applyPet(p, data) {
  if (!p.care?.length || (data.species !== p.species && p.care.join() === CARE[p.species].join())) p.care = [...CARE[data.species]]
  Object.assign(p, data)
}

function welcome() {
  $('#nav').hidden = true; $('#pets').innerHTML = ''
  const p = { id: uid(), name: '', species: 'cat', care: [], weights: [] }
  main.innerHTML = `<section class="welcome"><div class="wrap heroIn"><div class="heroText"><h1>Уход за питомцем без забытых дел</h1><p>Кормления, прививки, вес и самочувствие — в одном месте. Начнём со знакомства.</p>
  <form id="first"><h2>Владелец</h2>${ownerFields(S.owner)}<h2>Питомец</h2>${petFields(p)}<button class="btn main">Зарегистрировать</button></form></div><div class="portrait" id="wPic"></div></div></section>`
  const read = wirePet(p, d => { $('#wPic').innerHTML = drawPet(d, true) })
  $('#first').onsubmit = e => {
    e.preventDefault()
    const d = read(); if (!d) return
    readOwner(); applyPet(p, d)
    S.pets.push(p); S.cur = p.id; route = 'today'; commit(); scrollTo(0, 0); toast('Добро пожаловать в PetOS')
  }
}

// ---------- формы ----------
function editPet(isNew) {
  const p = isNew === 'add' ? { id: uid(), name: '', species: 'cat', care: [], weights: [] } : pet()
  open(isNew === 'add' ? 'Новый питомец' : 'Профиль · ' + esc(p.name), `<form id="petForm">${petFields(p, true)}<button class="btn main">Сохранить</button></form>`)
  const read = wirePet(p)
  $('#petForm').onsubmit = e => {
    e.preventDefault()
    const d = read(); if (!d) return
    applyPet(p, d)
    if (isNew === 'add') { S.pets.push(p); S.cur = p.id; route = 'today' }
    box.close(); commit(); toast('Сохранено')
  }
}

function healthForm(h) {
  const p = pet(), isNew = !h
  h ||= { id: uid(), pet: p.id, kind: KINDS[0][0], title: '', due: today(), every: 365, history: [] }
  open(isNew ? 'Новая процедура' : esc(h.title), `<form id="hForm">
  <label>Тип<select id="hKind">${KINDS.map(([k]) => `<option ${h.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
  <label>Название<input id="hTitle" maxlength="80" placeholder="Например, комплексная прививка" value="${esc(h.title)}"></label>
  <div class="two"><label>Когда<input id="hDue" type="date" required value="${esc(h.due || today())}"></label>
  <label>Повторять<select id="hEvery">${[[0, 'Один раз'], [7, 'Раз в неделю'], [14, 'Раз в 2 недели'], [21, 'Раз в 3 недели'], [30, 'Раз в месяц'], [60, 'Раз в 2 месяца'], [90, 'Раз в 3 месяца'], [180, 'Раз в полгода'], [365, 'Раз в год']].map(([v, t]) => `<option value="${v}" ${+h.every === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
  <label>Заметки<textarea id="hNotes" maxlength="400" placeholder="Препарат, дозировка, клиника">${esc(h.notes)}</textarea></label>
  <button class="btn main">Сохранить</button>${isNew ? '' : '<button type="button" class="btn ghost" id="hDel">Удалить</button>'}</form>`)
  $('#hKind').onchange = e => { const k = KINDS.find(x => x[0] === e.target.value); $('#hEvery').value = String(k[1]) }
  $('#hDel')?.addEventListener('click', () => { S.health = S.health.filter(x => x !== h); box.close(); commit(); toast('Удалено') })
  $('#hForm').onsubmit = e => {
    e.preventDefault()
    Object.assign(h, { kind: $('#hKind').value, title: $('#hTitle').value.trim() || $('#hKind').value, due: $('#hDue').value, every: +$('#hEvery').value, notes: $('#hNotes').value.trim() })
    if (isNew) S.health.push(h)
    box.close(); commit()
  }
}
function healthDone(id) {
  const h = S.health.find(x => x.id === id); if (!h) return
  const t = today(); (h.history ||= []).push(t)
  h.due = h.every ? shift(t, h.every) : null
  commit(); toast(h.due ? 'Следующий раз — ' + fmt(h.due) : 'Отмечено')
}

function addWeight() {
  const w = lastWeight(pet())
  open('Вес · ' + esc(pet().name), `<form id="wForm"><div class="two"><label>Килограммов<input id="kg" type="number" min="0.01" max="150" step="0.01" required value="${w ? w.kg : ''}"></label><label>Дата<input id="kgD" type="date" max="${today()}" value="${today()}" required></label></div><button class="btn main">Записать</button></form>`)
  $('#wForm').onsubmit = e => { e.preventDefault(); const kg = +(+$('#kg').value).toFixed(2), d = $('#kgD').value; if (!(kg > 0) || !d) return; recordWeight(pet(),kg,d); box.close(); commit() }
}

// Фото: уменьшаем в браузере, затем загружаем в аккаунт (assets) или, без аккаунта, храним небольшим data:-URL.
function shrink(file, max, q = .85) {
  return new Promise((res, rej) => {
    if (!file || !/^image\/(jpeg|png|webp|gif)/.test(file.type) && !/\.(jpe?g|png|webp|gif)$/i.test(file.name)) return rej(Error('type'))
    const u = URL.createObjectURL(file), im = new Image()
    im.onload = () => { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res({ blob: b, url: c.toDataURL('image/jpeg', q) }) : rej(Error('blob')), 'image/jpeg', q) }
    im.onerror = () => { URL.revokeObjectURL(u); rej(Error('decode')) }
    im.src = u
  })
}
async function storePhoto(file, max) {
  if (caps.assets) { const { blob } = await shrink(file, max); const a = await caps.assets.upload(new File([blob], 'petos-' + uid() + '.jpg', { type: 'image/jpeg' })); return a.id }
  return (await shrink(file, Math.min(max, 480), .75)).url
}
function photo() {
  open('Фото · ' + esc(pet().name), `<label class="btn main">Выбрать фото<input type="file" accept="image/*" id="ph" hidden></label>${pet().photo ? '<button class="btn ghost" id="phDel">Вернуть рисунок</button>' : ''}<p class="muted" id="phMsg"></p>`)
  $('#phDel')?.addEventListener('click', () => { delete pet().photo; box.close(); commit() })
  $('#ph').onchange = async e => {
    $('#phMsg').textContent = 'Загружаем…'
    try { pet().photo = await storePhoto(e.target.files[0], 900); box.close(); commit() } catch { $('#phMsg').textContent = 'Не получилось открыть это фото. Попробуй JPEG или PNG.' }
  }
}
// Спросить Claude (capability sample). Ответ — недоверенный текст, показываем через textContent.
function ask() {
  const p = pet()
  if (!caps.sample) return open('Спросить Claude', '<p>Вопросы к Claude работают, когда PetOS открыт на claude.ai.</p>')
  open('Вопрос · ' + esc(p.name), `<form id="aForm"><textarea id="aQ" maxlength="800" required placeholder="Сколько гулять со щенком в 4 месяца?"></textarea><button class="btn main">Спросить</button></form><div id="aOut" class="stack" aria-live="polite"></div>`)
  $('#aForm').onsubmit = async e => {
    e.preventDefault()
    const q = $('#aQ').value.trim(), out = $('#aOut'); if (!q) return
    out.innerHTML = '<p class="muted">Claude думает…</p>'
    const w = lastWeight(p), ctx = `Питомец: ${SPECIES[p.species]}${p.breed ? ', порода: ' + p.breed : ''}${p.color ? ', окрас: ' + p.color : ''}${p.sex ? ', ' + (p.sex === 'f' ? 'девочка' : 'мальчик') : ''}${p.birth ? ', возраст ' + ageText(p.birth) : ''}${w ? ', вес ' + w.kg + ' кг' : ''}${p.notes ? '. Особенности: ' + p.notes : ''}.`
    try {
      const r = await caps.sample.json(`Ты заботливый помощник хозяина домашнего животного. ${ctx}\nВопрос хозяина: ${q}\nОтветь по-русски, коротко и практично, 3–8 предложений, без markdown. Ты не ветеринар и не ставишь диагнозов. Если вопрос описывает симптомы, при которых нужно срочно к врачу (отравление, кровь, судороги, затруднённое дыхание, вздутие живота, отказ от еды и воды дольше суток, травма), поставь urgent=true. Ответь только JSON {"answer":"текст","urgent":false}.`, { modelTier: 'default' })
      out.innerHTML = ''
      if (r?.urgent === true) { const wEl = document.createElement('p'); wEl.className = 'warn'; wEl.textContent = 'Похоже, это повод срочно обратиться к ветеринару.' + (p.vet ? ' Твоя клиника: ' + p.vet : ''); out.append(wEl) }
      const a = document.createElement('p'); a.className = 'answer'; a.textContent = typeof r?.answer === 'string' ? r.answer.slice(0, 3000) : 'Не получилось получить ответ. Попробуй переформулировать вопрос.'; out.append(a)
    } catch { out.innerHTML = '<p class="muted">Claude сейчас недоступен. Попробуй чуть позже.</p>' }
  }
}

// Файлы: календарь .ics и резервная копия JSON.
async function deliver(filename, data, mime) {
  if (caps.downloads) { try { await caps.downloads.save({ filename, data, mimeType: mime }); return toast('Файл готов') } catch { } }
  if ('download' in document.createElement('a')) {
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([data],{type:mime}))
    link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);return
  }
  open('Скопируй содержимое', `<p class="muted">Скачивание недоступно в этом окне. Скопируй текст и сохрани его в файл ${esc(filename)}.</p><textarea id="dump" readonly style="min-height:220px">${esc(data)}</textarea><button class="btn main" id="copy">Скопировать</button>`)
  $('#copy').onclick = () => navigator.clipboard.writeText(data).then(() => toast('Скопировано'), () => { $('#dump').select(); toast('Выдели текст и скопируй') })
}
function ics() {
  const p = pet(), clean = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n'), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const ev = dueList(p).map(h => ['BEGIN:VEVENT', 'UID:' + h.id + '-' + h.due + '@petos', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + h.due.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + shift(h.due, 1).replace(/-/g, ''), 'SUMMARY:' + clean(p.name + ': ' + h.title), h.every ? 'RRULE:FREQ=DAILY;INTERVAL=' + h.every : '', 'BEGIN:VALARM', 'TRIGGER:-PT12H', 'ACTION:DISPLAY', 'DESCRIPTION:' + clean(h.title), 'END:VALARM', 'END:VEVENT'].filter(Boolean).join('\r\n'))
  deliver('PetOS-' + p.name + '.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PetOS//RU', ...ev, 'END:VCALENDAR'].join('\r\n'), 'text/calendar')
}
function restore() {
  open('Восстановить из копии', `<p>Текущие данные PetOS заменятся данными из файла.</p><input type="file" accept=".json,application/json" id="rf"><small id="rMsg"></small>`)
  $('#rf').onchange = async e => {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(d.pets)) throw 0; S = { ...blank(), ...d }; S.owner = { ...blank().owner, ...S.owner }; box.close(); commit(); toast('Данные восстановлены') }
    catch { $('#rMsg').textContent = 'Это не похоже на копию PetOS.' }
  }
}

// ---------- события ----------
const actions = {
  chooseFur, diet,
  switchPet:()=>open('Питомцы',S.pets.map(p=>`<button class="item" data-pet="${esc(p.id)}">${ava(p)}${esc(p.name)}</button>`).join('')+'<button class="link" data-act="newPet">+ Питомец</button>'),
  history:historyLog,supply:()=>supply(),
  date:()=>{open('День дневника',`<input type="date" id="day" max="${today()}" value="${selected}"><button class="link" data-shift="0">Сегодня</button>`);$('#day').onchange=e=>{if(e.target.value&&e.target.checkValidity()){selected=e.target.value;box.close();render()}}},
  choose:()=>open('Добавить запись',categories.map((x,i)=>`<button class="log" data-log="${i}">${painting(i)}${x}${ic('right')}</button>`).join('')),

  newPet: () => editPet('add'), editPet: () => editPet(false), addHealth: () => healthForm(), addWeight, photo, ask, ics, restore,
  backup: () => deliver('PetOS-' + today() + '.json', JSON.stringify(S, null, 1), 'application/json'),
  delPet: () => { const p = pet(); open('Удалить ' + esc(p.name) + '?', `<p>Удалятся профиль, отметки ухода, процедуры и моменты этого питомца. Перед этим можно сохранить копию.</p><button class="btn main" id="yes">Удалить</button>`); $('#yes').onclick = () => { S.pets = S.pets.filter(x => x !== p); S.health = S.health.filter(h => h.pet !== p.id); S.moments = S.moments.filter(m => m.pet !== p.id); for (const k in S.days) delete S.days[k][p.id]; if (S.walking?.pet === p.id) S.walking = null; S.cur = S.pets[0]?.id || null; box.close(); route = 'today'; commit() } }
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return
  const ds = t.dataset
  if(ds.shift){selected=+ds.shift?shift(selected,+ds.shift):today();box.close();render();return}
  if(ds.stock)return supply(stock()[+ds.stock])
  if(ds.quick)return quick(+ds.quick)
  if(ds.minus)return subtract(+ds.minus)
  if(ds.mode){period=+ds.mode;render();return}
  if(ds.metric){metric=+ds.metric;render();return}
  if(ds.move){const k=movePeriod(+ds.move);selected=k>today()?today():k;render();return}
  if(ds.pick||ds.month){
    selected=ds.month||ds.pick
    if(ds.month)period=1
    render()
    document.querySelector('.daybar')?.scrollIntoView({block:'start'})
    return
  }
  if(ds.log)return logForm(ds.log,null,ds.kind)
  if(ds.entry){const x=events().find(x=>x.id===ds.entry);return logForm(x.n,x)}
  if (ds.r) { if(ds.r==='today'){selected=today();period=0} route = ds.r; location.hash = ds.r; render(); scrollTo(0, 0) }
  else if (ds.go) { route = ds.go; location.hash = ds.go; render(); scrollTo(0, 0) }
  else if (ds.pet) { box.close(); S.cur = ds.pet; commit() }
  else if (ds.act && actions[ds.act]) actions[ds.act]()
  else if (ds.mood) { const d = dayOf(selected); d.mood = d.mood === +ds.mood ? 0 : +ds.mood; commit() }
  else if (ds.hdone) healthDone(ds.hdone)
  else if (ds.hedit) healthForm(S.health.find(h => h.id === ds.hedit))
  else if (ds.delw) { const p = pet(); p.weights = p.weights.filter(x => x.d !== ds.delw); commit() }
})
document.addEventListener('submit', e => {
  if (e.target.id !== 'ownerForm') return
  e.preventDefault(); readOwner(); commit(); toast('Сохранено')
})
addEventListener('hashchange', () => { const r = location.hash.slice(1); if (r && r !== route) { route = r; render() } })
addEventListener('claude:export', e => e.detail?.setRows?.('#main', S.moments.map(m => ({ Дата: m.d, Питомец: S.pets.find(p => p.id === m.pet)?.name || '', Момент: m.text }))))

let lastDay=today()
function refreshTracker(){
  if(!S.pets.length||route!=='today'||box.open||document.hidden)return
  if(lastDay!==today()&&selected===lastDay)selected=today()
  const changed=lastDay!==today()
  lastDay=today()
  if(changed)render()
  else {
    const target=main.querySelector('.liveAlerts')
    const html=alerts(sorted())
    if(target&&target.innerHTML!==html)target.innerHTML=html
  }
}
setInterval(refreshTracker,60000)
document.addEventListener('visibilitychange',refreshTracker)
boot()
}

