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
const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k || '') && !isNaN(new Date(k + 'T12:00:00'))
// Положительное число из поля ввода (запятая или точка), иначе 0
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return Number.isFinite(n) && n > 0 && n < 1e7 ? n : 0 }
const nice = (v, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',')
const exact = v => String(+(+v).toPrecision(9)).replace('.', ',')   // для полей формы: без округления до сотых
// Ссылка на товар: только http(s), иначе пусто
const safeLink = v => { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'https://' + v; try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : '' } catch { return '' } }
const uid = () => Math.random().toString(36).slice(2, 10)
const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, l = m % 10; return m > 10 && m < 20 ? c : l === 1 ? a : l > 1 && l < 5 ? b : c }
const wd = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

// ---------- справочники ----------
const SPECIES = { cat: 'Кошка', dog: 'Собака', other: 'Другой питомец' }
const MOODS = ['Вяло', 'Тревожно', 'Спокойно', 'Игриво', 'Радостно']
// Вид процедуры: название, повтор в днях по умолчанию (0 — без повтора)
// Разделы ветпаспорта. icon — значок, c — цвет отметки, name — подпись главного поля,
// f — дополнительные поля записи, next — подпись даты следующего раза, every — повтор по умолчанию в днях.
const HT = {
  rabies: { t: 'Прививка от бешенства', icon: 'syringe', c: '#d92d20', name: 'Вакцина', f: ['maker', 'batch'], next: 'Действительна до', every: 365 },
  vaccine: { t: 'Другие прививки', icon: 'syringe', c: '#2563eb', name: 'Вакцина и от чего', f: ['maker', 'batch'], next: 'Действительна до', every: 365 },
  worm: { t: 'Противоглистные', icon: 'pill', c: '#e8730c', name: 'Препарат', f: ['maker', 'dose'], every: 90 },
  ecto: { t: 'От блох и клещей', icon: 'bug', c: '#16803c', name: 'Препарат', f: ['maker', 'dose'], every: 30 },
  exam: { t: 'Приёмы у ветеринара', icon: 'steth', c: '#0e8a8a', name: 'Причина и заключение', f: [], every: 365 },
  lab: { t: 'Анализы и исследования', icon: 'tube', c: '#c026a3', name: 'Исследование', f: ['result'], hint: 'Например, титр антител к бешенству' },
  med: { t: 'Лекарства и лечение', icon: 'bottle', c: '#7c3aed', name: 'Препарат или назначение', f: ['maker', 'dose'] },
  surgery: { t: 'Операции и стерилизация', icon: 'cross', c: '#64748b', name: 'Операция', f: [] },
  repro: { t: 'Размножение', icon: 'heart', c: '#e11d74', name: 'Событие', f: [], list: ['Течка', 'Вязка', 'Роды'] },
  groom: { t: 'Груминг и когти', icon: 'scissors', c: '#a16207', name: 'Что делали', f: [], every: 60 },
  other: { t: 'Другое', icon: 'star', c: '#6b7280', name: 'Что сделали', f: [] }
}
const HFIELDS = { maker: 'Производитель', batch: 'Серия или номер партии', dose: 'Доза', result: 'Результат' }
const OLD_KINDS = { 'Прививка': 'vaccine', 'Обработка от блох и клещей': 'ecto', 'Глистогонка': 'worm', 'Осмотр ветеринара': 'exam', 'Лекарство': 'med', 'Груминг': 'groom', 'Стрижка когтей': 'groom' }
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']
const IDEAS = {
  dog: [['Новый маршрут', 'Пройдите там, где ещё не гуляли. Новые запахи утомляют собаку не хуже долгой пробежки.'], ['Найди лакомство', 'Спрячь пять кусочков корма по квартире или в траве и дай команду «ищи».'], ['Пять минут дрессировки', 'Выбери одну новую команду и повторяй её по пять минут в день всю неделю.'], ['Фотосессия', 'Сделайте серию снимков на прогулке — и добавь лучший в моменты.'], ['Встреча с друзьями', 'Договорись о совместной прогулке с другой собакой, которую твой питомец знает.'], ['Массаж и вычёсывание', 'Десять спокойных минут с щёткой: заодно проверь кожу, уши и лапы.']],
  cat: [['Охота за пером', 'Десять минут с удочкой-дразнилкой перед ужином — так кошка «ловит» свою еду.'], ['Коробка-крепость', 'Поставь картонную коробку с прорезанными окошками и брось внутрь игрушку.'], ['Окно в мир', 'Устрой место у окна: плед на подоконнике или полка — кошачий телевизор готов.'], ['Кликер', 'Научи кошку давать лапу или садиться по сигналу кликера за лакомство.'], ['Тихий час', 'Полчаса рядом без телефона: просто гладь, если кошка сама придёт.'], ['Новая текстура', 'Предложи когтеточку из другого материала или новую игрушку с мятой.']],
  other: [['Обогащение среды', 'Переставь домик и добавь новую безопасную игрушку или тоннель.'], ['Время вместе', 'Десять спокойных минут рядом, чтобы питомец привыкал к рукам и голосу.'], ['Свежая зелень', 'Узнай, какую зелень можно твоему питомцу, и предложи маленький кусочек.'], ['Генеральная уборка', 'Обнови подстилку и вымой поилку — отметь в моментах, как прошло.']]
}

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
const icons = { check: 'M5 12l5 5L20 6', trash: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3', pen: 'M4 16 17 3l4 4L8 20l-5 1Z', paw: 'M12 13c-3 0-6 3-6 5.5S8 21 12 19.5 18 21 18 18.5 15 13 12 13ZM6 9a2 2.5 0 1 0 .1 0M18 9a2 2.5 0 1 0 .1 0M9.5 4a2 2.5 0 1 0 .1 0M14.5 4a2 2.5 0 1 0 .1 0',
  syringe: 'M14 6l4 4-8.5 8.5h-4v-4L14 6ZM16 8l3-3M17 3l4 4M5.5 18.5 3 21M10.5 9.5 12 11M8 12l1.5 1.5',
  pill: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM6.5 17.5l11-11',
  bug: 'M8 12.5a4 5.5 0 0 1 8 0v2a4 5.5 0 0 1-8 0ZM10 6.5a2 2 0 0 1 4 0M10.5 5 9 3M13.5 5 15 3M8 11 4.5 9.5M8 14H4M8.5 17 5 19M16 11l3.5-1.5M16 14h4M15.5 17l3.5 2M12 8v11.5',
  steth: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v2.5a4.5 4.5 0 0 0 9 0V14M19 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  tube: 'M8.5 3h7M10 3v14a2 2 0 0 0 4 0V3M10 11h4',
  bottle: 'M9 3h6v3H9ZM7 9a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3ZM12 11v5M9.5 13.5h5',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  heart: 'M12 21C9 18 2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-7 10-10 13Z',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.5 7.5 20 19M8.5 16.5 20 5',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7Z',
  chip: 'M7 7h10v10H7ZM10 10h4v4h-4ZM9 4v3M15 4v3M9 17v3M15 17v3M4 9h3M4 15h3M17 9h3M17 15h3',
  pulse: 'M3 12h4l2-6 4 12 2-6h6',
  layers: 'M12 3 3 8l9 5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  pebbles: 'M7 12a3 3 0 1 0 .1 0M16 13a3.5 3.5 0 1 0 .1 0M12 3.500a3 3 0 1 0 .1 0',
  filter: 'M4 5h16l-6 8v6l-4-2v-4Z',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5ZM3 8l9 5 9-5M12 13v8',
  cart: 'M3 4h2.500l2.200 10.500h10l2-7.500H6.500M9 19a1 1 0 1 0 .1 0M17 19a1 1 0 1 0 .1 0',
  bowl: 'M3 11h18l-1.6 7a2.5 2.5 0 0 1-2.4 2H7a2.5 2.5 0 0 1-2.400-2ZM8 7h.01M12 5h.01M16 7h.01' }
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`
// Отметка раздела: закрашенная — сделано, с пунктирной рамкой — запланировано
const mark = (type, planned, title) => { const T = HT[type] || HT.other; return `<span class="mk${planned ? ' plan' : ''}" style="--c:${T.c}"${title ? ` title="${esc(title)}"` : ''}>${ic(T.icon)}</span>` }
const mk = (icon, c, planned, title) => `<span class="mk${planned ? ' plan' : ''}" style="--c:${c}"${title ? ` title="${esc(title)}"` : ''}>${ic(icon)}</span>`
// Трекер самочувствия: что отмечаем каждый день. Вариант: [значение, подпись, цвет значка].
const TRACK = {
  stool: { t: 'Стул', icon: 'poop', opts: [['yes', 'Был', '#2e9e4f'], ['soft', 'Жидкий', '#e8730c'], ['no', 'Не было', '#9aa0a6']] },
  vomit: { t: 'Рвота', icon: 'vomit', opts: [['no', 'Не было', '#9aa0a6'], ['yes', 'Была', '#d92d20']] },
  water: { t: 'Вода', icon: 'drop', opts: [['ok', 'Пьёт достаточно', '#2f80ed'], ['low', 'Пьёт мало', '#e8730c']] },
  food: { t: 'Питание', icon: 'bowl', opts: [['ok', 'Ел хорошо', '#2e9e4f'], ['low', 'Ел мало', '#e8730c'], ['off', 'Не по диете', '#d92d20']] }
}
// Закрашенные значки трекера: цвет показывает, что отмечено
const TI = {
  poop: c => `<path fill="${c}" d="M12 2.5c2.2 1.2 3.4 2.8 3 4.7 2 .4 3.2 1.8 3.2 3.4 0 .7-.2 1.3-.6 1.800 1.700.6 2.900 2 2.900 3.600 0 2.500-2.200 4.500-5 4.500h-7c-2.800 0-5-2-5-4.500 0-1.600 1.200-3 2.900-3.600-.4-.5-.6-1.100-.6-1.800 0-1.700 1.400-3.100 3.400-3.400 1.600-.3 2.800-1.300 2.800-2.700 0-.8-.1-1.400 0-2Z"/><circle cx="9.500" cy="15.200" r="1.200" fill="#fff"/><circle cx="14.500" cy="15.200" r="1.200" fill="#fff"/><path d="M9.500 18q2.500 1.500 5 0" stroke="#fff" stroke-width="1.300" fill="none" stroke-linecap="round"/>`,
  vomit: c => `<circle cx="12" cy="11" r="9" fill="${c}"/><path d="M7.500 8.500 10 10l-2.500 1.500M16.500 8.500 14 10l2.500 1.500" stroke="#fff" stroke-width="1.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.300 14.500h5.400v5.300a2.700 2.700 0 0 1-5.400 0Z" fill="#9ccc3c" stroke="#fff" stroke-width="1"/>`,
  drop: c => `<path fill="${c}" d="M12 2.500c3.500 4.800 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0c0-3.500 3-6.700 6.500-11.500Z"/><path d="M9 14.500a3 3 0 0 0 2.500 3" stroke="#fff" stroke-width="1.400" fill="none" stroke-linecap="round"/>`,
  bowl: c => `<path fill="${c}" d="M2.500 11.500h19l-1.700 6.700a2.500 2.500 0 0 1-2.400 1.800H6.600a2.500 2.500 0 0 1-2.400-1.800Z"/><circle cx="8" cy="8" r="2" fill="${c}"/><circle cx="12.500" cy="6" r="2" fill="${c}"/><circle cx="16.500" cy="8.500" r="2" fill="${c}"/>`
}
const trackOpt = (k, v) => Object.hasOwn(TRACK, k) ? TRACK[k].opts.find(x => x[0] === v) : undefined
const trackLabel = (k, v) => TRACK[k].t + ': ' + (trackOpt(k, v)?.[1] || 'не отмечено').toLowerCase()
const tmark = (k, v, title) => { const o = trackOpt(k, v); return `<svg class="ti${o ? '' : ' off'}" viewBox="0 0 24 24" ${title ? `role="img" aria-label="${esc(title)}"` : 'aria-hidden="true"'}>${title ? `<title>${esc(title)}</title>` : ''}${TI[TRACK[k].icon](o ? o[2] : '#9aa0a6')}</svg>` }
// Расходники: тип задаёт значок, цвет и значения по умолчанию в форме
const SUP = {
  pad: { t: 'Пелёнки', icon: 'layers', c: '#2f80ed', unit: 'шт', pack: 10, use: 1, every: 7, remind: true },
  litter: { t: 'Наполнитель', icon: 'pebbles', c: '#8d6e63', unit: 'уп', pack: 1, every: 30, days: 45, remind: true },
  food: { t: 'Корм', icon: 'bowl', c: '#2e9e4f', unit: 'кг', pack: 1.5, days: 30 },
  filter: { t: 'Фильтр для поилки', icon: 'filter', c: '#0e9aa7', unit: 'шт', pack: 1, use: 1, every: 30, remind: true },
  other: { t: 'Другое', icon: 'box', c: '#64748b', unit: 'шт' }
}
const UNITS = ['шт', 'уп', 'кг', 'г', 'л', 'мл']
// Стартовый набор хозяйки: расходники для системного лотка, корм и фильтр, со ссылками на её товары
const STARTER = [['pad', 'https://ozon.ru/t/9iYvNaK'], ['litter', 'https://ozon.ru/t/WApx034'], ['food', ''], ['filter', '']]
const ORDER_C = '#e8730c', END_C = '#d92d20'
const COND = { chronic: ['Хроническое', '#d92d20'], past: ['Перенесённое', '#64748b'], allergy: ['Аллергия', '#e8730c'] }
const face = i => { const m = ['M8 17q4-2 8 0', 'M8 17q4-3 8 0', 'M8 16h8', 'M8 15q4 3 8 0', 'M7 14q5 6 10 0'][i]; return `<svg class="face" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="${m}"/></svg>` }
const img = ref => !ref ? '' : String(ref).startsWith('data:image/') ? ref : '/_blob/' + encodeURIComponent(ref)
// Аватарка в кружке с рамкой. Стиль и цвет рамки проверяются: данные могли прийти из чужой копии.
const FRAMES = { solid: 'Сплошная', double: 'Двойная', dashed: 'Штрихи', dotted: 'Точки', glow: 'С ореолом', rainbow: 'Радуга', none: 'Без рамки' }
const FRAME_COLORS = [['#f2503c', 'Коралловый'], ['#1d1b16', 'Чёрный'], ['#e3f24c', 'Жёлто-зелёный'], ['#3b82f6', 'Синий'], ['#22a06b', 'Зелёный'], ['#a855f7', 'Фиолетовый'], ['#ff8fb1', 'Розовый'], ['#f5a524', 'Оранжевый'], ['#ffffff', 'Белый']]
function ava(p, size = 36, frame = p?.frame) {
  const style = FRAMES[frame?.style] ? frame.style : 'solid', color = /^#[0-9a-f]{6}$/i.test(frame?.color || '') ? frame.color : '#f2503c'
  return `<span class="fr fr-${style}" style="--s:${size}px;--fc:${color}">${p?.photo ? `<img src="${esc(img(p.photo))}" alt="">` : drawPet(p)}</span>`
}

// ---------- состояние и хранение ----------
// Имя Telegram-бота по умолчанию (без @). Пока пусто — владелец вводит его сам в окне подключения.
const BOT_DEFAULT = ''
const LS = 'petos-v1'
const blank = () => ({ v: 1, owner: { name: '', phone: '', channel: 'telegram', verified: false, bot: BOT_DEFAULT }, pets: [], cur: null, days: {}, health: [], records: [], conditions: [], supplies: [], moments: [], walking: null })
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
  if (loaded && Array.isArray(loaded.pets)) {
    try { S = { ...blank(), ...loaded }; migrate() }
    catch { try { localStorage.setItem(LS + '-broken', JSON.stringify(loaded)) } catch { } S = blank(); remote = null }   // сохранённое не читается: откладываем его в сторону и не перезаписываем
  }
  $('#foot').textContent = remote ? 'Данные сохраняются в твоём аккаунте Claude и видны только тебе.' : 'Данные хранятся в этом браузере. Чтобы они не потерялись, время от времени сохраняй копию в профиле.'
  render()
}

// Приводит сохранённые данные к текущему виду: типы процедур вместо названий, история — отдельными записями.
function migrate() {
  S.owner = { ...blank().owner, ...S.owner }
  const prim = v => typeof v === 'string' || typeof v === 'number' ? v : '', day = v => typeof v === 'string' && isDay(v) ? v : today(), obj = x => x && typeof x === 'object' && !Array.isArray(x)
  S.pets = S.pets.filter(p => obj(p) && prim(p.id) !== '').map(p => ({ ...p, id: String(p.id), name: String(prim(p.name) || 'Питомец').slice(0, 40), species: Object.hasOwn(SPECIES, p.species) ? p.species : 'other' }))
  S.moments = (Array.isArray(S.moments) ? S.moments : []).filter(m => obj(m) && typeof m.d === 'string' && isDay(m.d)).map(m => ({ ...m, id: String(prim(m.id) || uid()), text: String(prim(m.text)) }))
  S.health = (Array.isArray(S.health) ? S.health : []).filter(obj)
  S.records = (Array.isArray(S.records) ? S.records : []).filter(obj)
  S.conditions = (Array.isArray(S.conditions) ? S.conditions : []).filter(obj)
  S.supplies = (Array.isArray(S.supplies) ? S.supplies : []).filter(x => obj(x) && prim(x.pet) !== '').map(x => ({ id: String(prim(x.id) || uid()), pet: x.pet, kind: Object.hasOwn(SUP, x.kind) ? x.kind : 'other', name: String(prim(x.name) || 'Расходник').slice(0, 60), unit: UNITS.includes(x.unit) ? x.unit : 'шт',
    pack: num(prim(x.pack)), use: num(prim(x.use)) || '', every: Math.round(num(prim(x.every))) || '', days: Math.round(num(prim(x.days))) || '', left: Math.max(0, parseFloat(prim(x.left)) || 0), at: day(x.at),
    remind: x.remind === true, changed: day(x.changed), link: safeLink(prim(x.link)), lead: Number.isInteger(x.lead) && x.lead >= 0 && x.lead <= 90 ? x.lead : 7 }))
  for (const h of S.health) {
    if (!Object.hasOwn(HT, h.type)) h.type = /бешен/i.test(h.title || '') ? 'rabies' : OLD_KINDS[h.kind] || 'other'
    for (const d of Array.isArray(h.history) ? h.history : []) S.records.push({ id: uid(), pet: h.pet, type: h.type, date: d, name: h.title })
    delete h.history; delete h.kind
  }
  S.health = S.health.filter(h => typeof h.due === 'string' && isDay(h.due))
  for (const h of S.health) { h.id = String(h.id || uid()); h.title = String(h.title ?? '').slice(0, 120) || HT[h.type].t }
  // Копия могла прийти из чужих рук: числа, даты и ключи справочников приводим к ожидаемому виду
  for (const h of S.health) h.every = Number.isFinite(+h.every) && +h.every > 0 ? Math.round(+h.every) : 0
  S.records = S.records.filter(r => r && isDay(r.date))
  for (const r of S.records) if (!Object.hasOwn(HT, r.type)) r.type = 'other'
  for (const c of S.conditions) if (!Object.hasOwn(COND, c.kind)) c.kind = 'chronic'
  for (const p of S.pets) {
    if (!/^#[0-9a-f]{6}$/i.test(p.fur || '')) delete p.fur
    p.weights = (Array.isArray(p.weights) ? p.weights : []).filter(w => w && isDay(w.d) && Number.isFinite(+w.kg)).map(w => ({ d: w.d, kg: +w.kg }))
    if (Array.isArray(p.track)) p.track = [...new Set(p.track)].filter(k => Object.hasOwn(TRACK, k))
  }
  if (!S.days || typeof S.days !== 'object') S.days = {}
  for (const k in S.days) {
    if (!isDay(k) || !S.days[k] || typeof S.days[k] !== 'object') { delete S.days[k]; continue }
    for (const id in S.days[k]) {
      const d = S.days[k][id]
      if (!d || typeof d !== 'object') { delete S.days[k][id]; continue }
      d.walks = (Array.isArray(d.walks) ? d.walks : []).filter(w => w && Number.isFinite(+w.min)).map(w => ({ ...w, min: Math.max(0, Math.round(+w.min)), t: /^\d\d:\d\d$/.test(w.t) ? w.t : '' }))
      if (!Array.isArray(d.care)) d.care = []
      d.mood = Number.isInteger(d.mood) && d.mood >= 0 && d.mood <= 5 ? d.mood : 0
      if (d.track && typeof d.track !== 'object') delete d.track
    }
  }
}

function save() {
  try { localStorage.setItem(LS, JSON.stringify(S)) } catch { }
  clearTimeout(saveTimer)
  if (remote) saveTimer = setTimeout(() => remote.set({ j: JSON.stringify(S), at: Date.now() }).catch(() => toast('Не удалось сохранить. Проверь соединение.')), 500)
}
// После перерисовки возвращаем фокус на ту же кнопку (по её data-атрибутам), чтобы клавиатура и экранный диктор не теряли место
function commit() {
  const a = document.activeElement, keys = a && main.contains(a) ? Object.keys(a.dataset) : [], sel = keys.length ? keys.map(k => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(a.dataset[k])}"]`).join('') : ''
  const idx = sel ? [...main.querySelectorAll(sel)].indexOf(a) : -1
  save(); render()
  if (!sel || box.open) return
  const again = main.querySelectorAll(sel)[idx] || main.querySelector(sel) || main.querySelector('h1')
  if (again) { if (again.tagName === 'H1') again.tabIndex = -1; again.focus({ preventScroll: true }) }
}
let toastT
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3000) }
function open(title, html) { delete box.dataset.day; boxBody.innerHTML = `<h2>${title}</h2>` + html; if (!box.open) box.showModal(); boxBody.querySelector('input,textarea,select')?.focus() }

const pet = () => S.pets.find(p => p.id === S.cur) || S.pets[0]
const dayOf = (k, p = pet()) => ((S.days[k] ??= {})[p.id] ??= { care: [], mood: 0, walks: [], note: '' })
const peek = (k, p = pet()) => S.days[k]?.[p.id] || { care: [], mood: 0, walks: [], note: '' }
const ageText = b => { if (!b) return ''; const d = new Date(), x = asDate(b); let m = (d.getFullYear() - x.getFullYear()) * 12 + d.getMonth() - x.getMonth() - (d.getDate() < x.getDate()); if (m < 0) return ''; return m < 12 ? m + ' ' + plural(m, 'месяц', 'месяца', 'месяцев') : Math.floor(m / 12) + ' ' + plural(Math.floor(m / 12), 'год', 'года', 'лет') }
const lastWeight = p => p.weights?.length ? p.weights[p.weights.length - 1] : null
const walkMin = (k, p) => peek(k, p).walks.reduce((a, w) => a + w.min, 0)
function points(p) { let n = 0; for (const k in S.days) { const d = S.days[k][p.id]; if (d) n += (d.care?.length || 0) + (d.walks?.length || 0) + (d.mood ? 1 : 0) + (d.track && Object.keys(d.track).length ? 1 : 0) } return n + 2 * S.moments.filter(m => m.pet === p.id).length }
const dueList = p => S.health.filter(h => h.pet === p.id && h.due).sort((a, b) => a.due.localeCompare(b.due))
function dueTag(k) { const n = diff(k, today()); return n < 0 ? `<span class="due late">просрочено на ${-n} ${plural(-n, 'день', 'дня', 'дней')}</span>` : n === 0 ? '<span class="due late">сегодня</span>' : n <= 14 ? `<span class="due soon">через ${n} ${plural(n, 'день', 'дня', 'дней')}</span>` : `<span class="due">${fmt(k, k.slice(0, 4) === today().slice(0, 4) ? undefined : { day: 'numeric', month: 'short', year: 'numeric' })}</span>` }

// ---------- отрисовка ----------
let shownDay = today()
function render() {
  const now = today()
  if (now !== shownDay) { for (const c of Object.values(cals)) if (c.at === shownDay) c.at = now; shownDay = now }
  if (!S.pets.length) return welcome()
  if (!S.pets.some(p => p.id === S.cur)) S.cur = S.pets[0].id
  if (!['today', 'health', 'care', 'together', 'pet'].includes(route)) route = 'today'
  $('#nav').hidden = false
  document.querySelectorAll('#nav button').forEach(b => b.dataset.r === route ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))
  $('#nav [data-r="pet"]').innerHTML = ava(pet(), 26) + '<span class="nm">' + esc(pet().name) + '</span>'; $('#nav [data-r="pet"]').setAttribute('aria-label', 'Паспорт питомца: ' + pet().name)
  $('#pets').innerHTML = S.pets.map(p => `<button class="chip" aria-pressed="${p.id === S.cur}" data-pet="${esc(p.id)}">${ava(p)}${esc(p.name)}</button>`).join('') + '<button class="chip add" data-act="newPet">+ Питомец</button>'
  ;({ today: viewToday, health: viewHealth, care: viewCare, together: viewTogether, pet: viewPet })[route]()
  window.claude?.hot?.snapshot?.(() => ({ route }))
}

function hero(p, title, text, extra = '') {
  const w = lastWeight(p)
  return `<section class="hero"><div class="wrap heroIn"><div class="heroText"><small style="color:inherit">${fmt(today(), { weekday: 'long', day: 'numeric', month: 'long' })}</small><h1>${title}</h1><p>${text}</p>
  <div class="stats">${[[ageText(p.birth), 'возраст'], [w ? String(w.kg).replace('.', ',') + ' кг' : '', 'вес'], ['Ур. ' + (1 + Math.floor(points(p) / 25)), 'дружбы']].filter(x => x[0]).map(([a, b]) => `<div class="stat"><b>${esc(a)}</b><span>${b}</span></div>`).join('')}</div>${extra}</div>
  <div class="portrait">${p.photo ? `<img src="${esc(img(p.photo))}" alt="${esc(p.name)}">` : drawPet(p, true)}${S.walking?.pet === p.id ? '<span class="tag">гуляем!</span>' : ''}</div></div></section>`
}

function viewToday() {
  const p = pet(), k = today(), d = peek(k, p), due = dueList(p).filter(h => diff(h.due, k) <= 14), on = activeTrack(p), marked = on.filter(x => trackOf(k, p)[x]).length
  const owner = S.owner.name ? ', ' + esc(S.owner.name) : ''
  const msg = !on.length ? `Привет${owner}. Как сегодня ${esc(p.name)}?` : marked === on.length ? `Самочувствие за сегодня отмечено${owner}. ${esc(p.name)} под присмотром.` : `Привет${owner}. ${esc(p.name)}: сегодня отмечено ${marked} из ${on.length} ${plural(on.length, 'показателя', 'показателей', 'показателей')} самочувствия.`
  const alerts = trackAlerts(p), tracking = activeTrack(p).length
  main.innerHTML = hero(p, esc(p.name) + ' и ты', msg) + `<div class="wrap stack block">
  ${alerts.map(a => `<div class="alert ${a.level}">${tmark(a.k, a.v)}<p>${a.level === 'bad' ? '<span class="sr">Срочно. </span>' : ''}${esc(a.text)}</p></div>`).join('')}
  <div class="card"><div class="row between"><h2>Самочувствие сегодня</h2><button class="link" data-act="trackSetup">Настроить</button></div>
    ${tracking ? trackControls(p, k) : '<p class="muted">Трекер выключен. Нажми «Настроить», чтобы выбрать, что отмечать каждый день: стул, рвоту, воду, питание.</p>'}</div>
  ${tracking ? trackCal(p) : ''}</div>
  <div class="wrap grid">
  <div class="stack">
    <div class="card"><h2>Как настроение?</h2><div class="moods">${MOODS.map((m, i) => `<button aria-pressed="${d.mood === i + 1}" data-mood="${i + 1}">${face(i)}${m}</button>`).join('')}</div></div>
    ${supToday(p)}
  </div>
  <div class="stack">
    <div class="card coral">${walkCard(p, k)}</div>
    <div class="card"><div class="row between"><h2>Скоро по ветпаспорту</h2><button class="link" data-go="health">Все</button></div>
      ${due.map(h => `<div class="item">${mark(h.type, true)}<div><b>${esc(h.title)}</b><br><small>${esc(HT[h.type].t)}</small></div>${dueTag(h.due)}<button class="btn small" data-hdone="${esc(h.id)}">Готово</button></div>`).join('') || '<p class="muted">Ближайшие две недели ничего не запланировано.</p>'}
    </div>
    <div class="card"><div class="row between"><h2>Заметка дня</h2>${d.note ? `<button class="link" data-act="note">Изменить</button>` : ''}</div>${d.note ? `<p>${esc(d.note)}</p>` : `<button class="empty" data-act="note">Аппетит, стул, поведение — всё, что стоит запомнить</button>`}</div>
  </div></div>`
}

function walkCard(p, k) {
  const w = S.walking, d = peek(k, p), mins = walkMin(k, p)
  if (w) {
    const who = S.pets.find(x => x.id === w.pet)
    return `<h2>Гуляем: ${esc(who?.name || '')}</h2><div class="walkNow"><span class="timer" id="timer">0:00</span><button class="btn ink" data-act="stopWalk">Завершить</button><button class="link" data-act="cancelWalk">Отменить</button></div>`
  }
  return `<div class="row between"><h2>Прогулки</h2><b>${mins} мин сегодня</b></div>
  <div class="row"><button class="btn main" data-act="startWalk">Начать прогулку</button><button class="btn ghost" data-act="addWalk">Записать вручную</button></div>
  ${d.walks.map((x, i) => `<div class="item"><div>${esc(x.t)} · ${x.min} мин${x.km ? ' · ' + esc(x.km) + ' км' : ''}</div><button class="mini" aria-label="Удалить прогулку" data-delwalk="${i}">${ic('trash')}</button></div>`).join('')}`
}

// ---------- ветпаспорт ----------
const recs = p => S.records.filter(r => r.pet === p.id).sort((a, b) => b.date.localeCompare(a.date))
const dateLong = k => fmt(k, { day: 'numeric', month: 'long', year: 'numeric' })
// Три календаря с общим устройством: процедуры («Здоровье»), самочувствие («Сегодня») и расходники («Уход»)
const cals = { health: { mode: 'month', at: today(), sel: '' }, track: { mode: 'week', at: today(), sel: '' }, care: { mode: 'month', at: today(), sel: '' } }
// o.events(from, to) → { 'YYYY-MM-DD': [{ badge, row, quiet }] }; badge — значок в клетке, row — строка в списке дня,
// quiet — не показывать значок в клетке месяца. o.day — содержимое выбранного дня, o.action — кнопка в строке недели.
function calFrame(id, o) {
  const cal = cals[id], at = asDate(cal.at), y = at.getFullYear(), m = at.getMonth(), t = today(), A = `data-cal="${id}"`
  const cut = (list, max) => { list = list.filter(e => !e.quiet); return list.slice(0, list.length > max ? max - 1 : max).map(e => e.badge).join('') + (list.length > max ? `<small>+${list.length - max + 1}</small>` : '') }
  const head = (title, body) => `<div class="card cal" id="cal-${id}"><div class="row between"><div><small>${o.name}</small><h2>${title}</h2></div><div class="seg" role="group" aria-label="Период">${[['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']].map(([k, n]) => `<button aria-pressed="${cal.mode === k}" ${A} data-calmode="${k}">${n}</button>`).join('')}</div></div>
    <div class="row"><button class="round small" aria-label="Назад" ${A} data-calstep="-1">‹</button><button class="btn small" ${A} data-calstep="0">Сегодня</button><button class="round small" aria-label="Вперёд" ${A} data-calstep="1">›</button></div>${body}
    <div class="legend">${o.legend}</div></div>`
  if (cal.mode === 'year') {
    const ev = o.events(y + '-01-01', y + '-12-31')
    return head(String(y), `<div class="yr">${MONTHS.map((n, i) => { const k = y + '-' + pad(i + 1), list = Object.keys(ev).filter(d => d.startsWith(k)).sort().flatMap(d => ev[d]); return `<button ${A} data-calmonth="${k}-01" class="${t.startsWith(k) ? 'now' : ''}"><b>${n}</b><span class="mks">${(o.year ? o.year(list) : cut(list, 10)) || '<small>—</small>'}</span></button>` }).join('')}</div>`)
  }
  if (cal.mode === 'week') {
    const start = shift(cal.at, -((at.getDay() + 6) % 7)), end = shift(start, 6), ev = o.events(start, end)
    const title = (start.slice(0, 7) === end.slice(0, 7) ? asDate(start).getDate() : fmt(start)) + ' – ' + dateLong(end)
    return head(title, `<div class="wk">${Array.from({ length: 7 }, (_, i) => shift(start, i)).map(d => `<div class="${d === t ? 'now' : ''}"><b>${wd[asDate(d).getDay()]}, ${asDate(d).getDate()}</b><div>${(ev[d] || []).map(e => e.row).join('') || '<small>—</small>'}</div>${o.action(d)}</div>`).join('')}</div>`)
  }
  const first = y + '-' + pad(m + 1) + '-01', days = new Date(y, m + 1, 0).getDate(), lead = (asDate(first).getDay() + 6) % 7, ev = o.events(first, shift(first, days - 1))
  const sel = cal.sel.startsWith(first.slice(0, 7)) ? cal.sel : ''
  return head(MONTHS[m] + ' ' + y, `<div class="mo">${['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(d => `<small>${d}</small>`).join('')}${'<i></i>'.repeat(lead)}${Array.from({ length: days }, (_, i) => { const d = shift(first, i); return `<button ${A} data-calday="${d}" class="${d === t ? 'now' : ''}" aria-pressed="${d === sel}" aria-label="${fmt(d)}${ev[d] ? ', отметок: ' + ev[d].length : ''}"><b>${i + 1}</b><span class="mks">${cut(ev[d] || [], o.max)}</span></button>` }).join('')}</div>
    ${sel ? `<div class="daybox"><b>${fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</b>${o.day(sel, ev[sel] || [])}</div>` : `<small>${o.hint}</small>`}`)
}
// События календаря процедур: сделанное из записей, запланированное из напоминаний (с повторами)
function calEvents(p, from, to) {
  const map = {}, put = (d, e) => { if (d >= from && d <= to) (map[d] ||= []).push(e) }
  for (const r of recs(p)) { const text = r.name || HT[r.type].t; put(r.date, { badge: mark(r.type, false, text), row: `<button class="ev" data-redit="${esc(r.id)}">${mark(r.type)}<span>${esc(text)}</span></button>` }) }
  for (const h of dueList(p)) { let d = h.due; for (let n = 0; n < 400 && d <= to; n++) { put(d, { planned: true, badge: mark(h.type, true, h.title), row: `<button class="ev" data-hedit="${esc(h.id)}">${mark(h.type, true)}<span>${esc(h.title)} <small>· план</small></span></button>` }); if (!h.every) break; d = shift(d, h.every) } }
  for (const d in map) map[d].sort((a, b) => (a.planned ? 1 : 0) - (b.planned ? 1 : 0))
  return map
}
function healthCal(p) {
  const t = today()
  return calFrame('health', { name: 'Календарь процедур', max: 3, events: (a, b) => calEvents(p, a, b), hint: 'Нажми на день, чтобы увидеть записи или добавить новую.',
    legend: Object.entries(HT).map(([k, T]) => `<span>${mark(k)}${T.t}</span>`).join('') + `<span>${mark('other', true)}запланировано</span>`,
    day: (d, list) => (list.map(e => e.row).join('') || '<small>Отметок нет.</small>') + (d <= t ? `<button class="btn small" data-radd="${d}">Добавить запись на этот день</button>` : ''),
    action: d => d <= t ? `<button class="mini" aria-label="Добавить запись на ${fmt(d)}" data-radd="${d}">+</button>` : '' })
}

// ---------- трекер самочувствия ----------
const activeTrack = p => Array.isArray(p.track) ? [...new Set(p.track)].filter(k => Object.hasOwn(TRACK, k)) : Object.keys(TRACK)
const trackOf = (d, p) => S.days[d]?.[p.id]?.track || {}
// Кнопки отметок за день d
function trackControls(p, d) {
  const tr = trackOf(d, p)
  return `<div class="trk">${activeTrack(p).map(k => `<div class="trkRow"><span class="trkName">${tmark(k, tr[k])}<b>${TRACK[k].t}</b></span><div class="opts" role="group" aria-label="${TRACK[k].t}">${TRACK[k].opts.map(([v, label, c]) => `<button class="opt" style="--c:${c}" aria-pressed="${tr[k] === v}" data-track="${k}" data-v="${v}" data-d="${d}">${label}</button>`).join('')}</div></div>`).join('')}</div>`
}
function trackBox(d, fresh = []) {
  open('Отметки · ' + fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), `<div role="alert">${fresh.map(x => `<div class="alert bad"><p>${esc(x)}</p></div>`).join('')}</div>` + trackControls(pet(), d) + '<button class="btn main" id="tDone" style="margin-top:14px;width:100%">Готово</button>')
  box.dataset.day = d
  $('#tDone').onclick = () => box.close()
}
box.addEventListener('close', () => { const d = box.dataset.day; delete box.dataset.day; if (d) (document.querySelector(`[data-trackday="${d}"]`) || document.querySelector(`[data-cal="track"][data-calday="${d}"]`))?.focus({ preventScroll: true }) })
function trackEvents(p, from, to) {
  const map = {}, on = activeTrack(p)
  for (const d in S.days) {
    if (d < from || d > to) continue
    const tr = trackOf(d, p), list = on.filter(k => trackOpt(k, tr[k])).map(k => ({ d, k, v: tr[k], quiet: k === 'vomit' && tr[k] === 'no', badge: tmark(k, tr[k], trackLabel(k, tr[k])), row: `<span class="ev">${tmark(k, tr[k])}<span>${trackLabel(k, tr[k])}</span></span>` }))
    if (list.length) map[d] = list
  }
  return map
}
function trackCal(p) {
  const t = today(), notable = [['stool', 'yes'], ['stool', 'soft'], ['stool', 'no'], ['vomit', 'yes'], ['water', 'low'], ['food', 'low'], ['food', 'off']]
  return calFrame('track', { name: 'Календарь самочувствия', max: 4, events: (a, b) => trackEvents(p, a, b), hint: 'Нажми на день, чтобы посмотреть или исправить отметки.',
    legend: activeTrack(p).flatMap(k => TRACK[k].opts.map(([v]) => `<span>${tmark(k, v)}${trackLabel(k, v)}</span>`)).join(''),
    day: d => d <= t ? trackControls(p, d) : '<small>Этот день ещё не наступил.</small>',
    action: d => d <= t ? `<button class="mini" aria-label="Отметить ${fmt(d)}" data-trackday="${d}">${ic('pen')}</button>` : '<span></span>',
    year: list => notable.map(([k, v]) => [k, v, list.filter(e => e.k === k && e.v === v).length]).filter(x => x[2]).map(([k, v, n]) => `<span class="cnt">${tmark(k, v, trackLabel(k, v))}${n}</span>`).join('') || (list.length ? `<small>отмечено: ${daysText(new Set(list.map(e => e.d)).size)}, всё спокойно</small>` : '') })
}
// Сколько дней строго подряд стоит одно из значений bad. Счёт идёт от сегодня, а если сегодня не отмечено — от вчера.
function runLen(p, k, bad) {
  let d = today(), n = 0
  if (!trackOf(d, p)[k]) d = shift(d, -1)
  while (bad.includes(trackOf(d, p)[k])) { n++; d = shift(d, -1) }
  return n
}
// «Плохие» отметки за последние дни до первой «хорошей». День без отметки пропускается, а не обрывает счёт.
// n — сколько таких отметок, row — идут ли они день за днём, fresh — последняя из них сегодня или вчера.
function badRun(p, k, bad, span = 5) {
  let n = 0, last = '', first = ''
  for (let i = 0, d = today(); i < span; i++, d = shift(d, -1)) { const v = trackOf(d, p)[k]; if (!v) continue; if (!bad.includes(v)) break; n++; last ||= d; first = d }
  return { n, span, row: n > 0 && diff(last, first) === n - 1, fresh: !!last && diff(today(), last) <= 1 }
}
const runText = r => r.row ? daysText(r.n) + ' подряд' : `в ${r.n} из последних ${r.span} дней`
// Сколько дней нет стула: от последнего дня, когда он был, до сегодня (если сегодня отмечено) или до вчера.
// n — дней без стула, no — сколько из них отмечены «не было», остальные без отметки.
function stoolGap(p) {
  const t = today(), end = trackOf(t, p).stool ? t : shift(t, -1)
  let n = 0, no = 0, first = 0
  for (let i = 1, d = end; i <= 14; i++, d = shift(d, -1)) { const v = trackOf(d, p).stool; if (v === 'yes' || v === 'soft') return { n, no }; n = i; if (v === 'no') { no++; first = i } }
  return { n: first, no }   // за две недели стул не отмечали: считаем от самого раннего «не было»
}
// Предупреждения по отметкам: запор, рвота несколько дней, мало воды, плохой аппетит
function trackAlerts(p) {
  const out = [], on = activeTrack(p), vet = p.vet ? ' Клиника: ' + p.vet + '.' : '', t = today()
  const add = (level, k, v, text) => out.push({ level, k, v, text })
  if (on.includes('stool')) {
    const g = stoolGap(p), gaps = g.no < g.n ? ' (считая дни без отметки)' : ' подряд', soft = badRun(p, 'stool', ['soft'])
    // Тревога — только если «не было» отмечено хотя бы дважды: один такой день и пропуски в отметках ещё не запор
    if (g.no >= 2 && g.n >= 3) add('bad', 'stool', 'no', `Стула нет ${daysText(g.n)}${gaps}. Это запор: свяжись с ветеринаром.` + vet)
    else if (g.no >= 2) add('bad', 'stool', 'no', `Стула нет 2 дня${gaps}. Похоже, начинается запор — срочно обрати внимание.`)
    else if (g.no && g.n >= 2) add('note', 'stool', 'no', 'В последний отмеченный день стула не было, а соседние дни без отметки. Отметь их: если стула не было и тогда, это уже запор.')
    else if (g.no) add('note', 'stool', 'no', 'В последний отмеченный день стула не было. Один день допустим, проследи дальше.')
    else if (g.n >= 2) add('note', 'stool', '', `Стул не отмечен ${daysText(g.n)}. Отметь, был ли он: без отметок трекер не заметит запор.`)
    if (soft.n >= 2) add('warn', 'stool', 'soft', `Жидкий стул ${runText(soft)}. Стоит показать врачу.` + vet)
  }
  // Рвота: считаем дни с рвотой за последние четыре дня, даже если между ними был спокойный день
  const vomitDays = on.includes('vomit') ? [0, 1, 2, 3].map(i => shift(t, -i)).filter(d => trackOf(d, p).vomit === 'yes') : [], run = runLen(p, 'vomit', ['yes'])
  const calm = [0, 1, 2, 3].map(i => trackOf(shift(t, -i), p).vomit).find(Boolean) === 'no'   // последняя отметка — «не было»
  if (vomitDays.length >= 2 && calm) add('warn', 'vomit', 'yes', `Рвота была в ${vomitDays.length} из последних 4 дней. По последней отметке её не было — наблюдай. Если повторится, сразу ехать к врачу.` + vet)
  else if (vomitDays.length >= 2) add('bad', 'vomit', 'yes', (run >= 2 ? `Рвота ${daysText(run)} подряд.` : `Рвота была в ${vomitDays.length} из последних 4 дней.`) + ' Нужно сразу ехать к врачу.' + vet)
  else if (vomitDays.length && diff(t, vomitDays[0]) <= 1) add('note', 'vomit', 'yes', 'Была рвота. Один раз — не страшно, но если повторится на следующий день, нужно ехать к врачу.')
  const water = on.includes('water') ? badRun(p, 'water', ['low']) : { n: 0 }
  // «Рвота и мало воды одновременно» — только если рвота была сегодня или вчера и после неё не отмечено «не было»
  const both = water.n && water.fresh && !calm && vomitDays.some(d => diff(t, d) <= 1)
  if (water.n >= 2) add(water.row || both ? 'bad' : 'warn', 'water', 'low', `Пьёт мало ${runText(water)} — есть риск обезвоживания. Свяжись с ветеринаром.` + vet)
  else if (water.n && water.fresh) add(both ? 'bad' : 'note', 'water', 'low', both ? 'Рвота и мало воды одновременно — высокий риск обезвоживания. Свяжись с ветеринаром.' + vet : 'Пьёт мало. Предложи свежую воду и проследи завтра.')
  if (on.includes('food')) {
    const low = badRun(p, 'food', ['low', 'off'])
    if (low.n >= 2) add('warn', 'food', 'low', `Плохо ест или ест не по диете ${runText(low)}. Обрати внимание и при необходимости свяжись с врачом.`)
    else if (trackOf(t, p).food === 'off') add('note', 'food', 'off', 'Сегодня ел не по диете. Проследи за стулом и самочувствием.')
  }
  return out.sort((a, b) => ['bad', 'warn', 'note'].indexOf(a.level) - ['bad', 'warn', 'note'].indexOf(b.level))
}
function trackSetup() {
  const p = pet(), on = activeTrack(p)
  open('Что отслеживать', `<form id="tsForm"><p class="muted">Отметки ставятся каждый день на вкладке «Сегодня». Выключенные показатели скрываются, но прошлые отметки сохраняются.</p>${Object.entries(TRACK).map(([k, M]) => `<label class="row"><input type="checkbox" value="${k}" ${on.includes(k) ? 'checked' : ''} style="width:24px;min-height:24px">${tmark(k, M.opts[0][0])} ${M.t}</label>`).join('')}<button class="btn main">Сохранить</button></form>`)
  $('#tsForm').onsubmit = e => { e.preventDefault(); p.track = [...boxBody.querySelectorAll('input:checked')].map(x => x.value); box.close(); commit() }
}

// ---------- уход: расходники ----------
// Запас считается по времени: на дату at было left единиц, упаковки (pack) хватает на supDays дней.
const sups = p => S.supplies.filter(x => x.pet === p.id)
const supT = x => Object.hasOwn(SUP, x.kind) ? SUP[x.kind] : SUP.other
const supAuto = x => num(x.pack) && num(x.use) && num(x.every) ? num(x.pack) / num(x.use) * num(x.every) : 0   // дней по расчёту
const supDays = x => num(x.days) || supAuto(x)                                                                    // вручную важнее расчёта
const supRate = x => { const n = supDays(x); return n ? num(x.pack) / n : 0 }                                     // единиц в день
const supLeft = (x, d = today()) => Math.max(0, num(x.left) - supRate(x) * Math.max(0, diff(d, x.at)))
const supEnd = x => { const r = supRate(x); return r ? shift(x.at, Math.min(36500, Math.floor(num(x.left) / r + 1e-6))) : '' }
const supLead = x => Number.isInteger(x.lead) && x.lead >= 0 && x.lead <= 90 ? x.lead : 7
const supOrder = x => { const e = supEnd(x); return e ? shift(e, -supLead(x)) : '' }
const supAmount = (x, v = supLeft(x)) => (x.unit === 'шт' ? String(Math.ceil(v - 1e-9)) : nice(v)) + ' ' + x.unit
const daysText = n => n + ' ' + plural(n, 'день', 'дня', 'дней')
// День следующей замены: последняя замена плюс шаг. Не сдвигается сам: пока не нажато «Поменяла», замена считается несделанной.
function supDue(x) {
  const e = Math.round(num(x.every))
  return x.remind && e && isDay(x.changed) ? shift(x.changed, e) : ''
}
const supDueTag = due => { const n = diff(due, today()); return n < 0 ? `<span class="due late">просрочено на ${daysText(-n)}</span>` : n === 0 ? '<span class="due late">сегодня</span>' : `<span class="due${n <= 3 ? ' soon' : ''}">через ${daysText(n)}</span>` }
// Строка «изменились данные для бота»: показывается, если бот подключён, а процедуры или запасы с тех пор поменялись
const botStale = () => S.owner.synced && S.owner.synced !== syncMark() ? '<div class="item"><div><small>Процедуры или запасы изменились. Бот в Telegram узнает о них, когда ты обновишь данные.</small></div><button class="btn small" data-act="telegram">Обновить</button></div>' : ''
function supState(x) {
  const end = supEnd(x)
  if (!end) return { k: 'none' }
  const n = diff(end, today())
  return { k: n <= 0 ? 'out' : n <= supLead(x) ? 'order' : 'ok', n, end, order: supOrder(x) }
}
const supAlerts = p => sups(p).map(x => ({ x, st: supState(x) })).filter(a => a.st.k === 'out' || a.st.k === 'order').sort((a, b) => a.st.n - b.st.n)
const supAlertText = ({ x, st }) => st.k === 'out' ? 'По расчёту запас закончился. Закажи или поправь остаток.' : `Хватит до ${fmt(st.end)} — ещё ${daysText(st.n)}. Пора заказывать: доставка до ${daysText(supLead(x))}.`
const supBtns = x => { const link = safeLink(x.link); return (link ? `<a class="btn small main" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Заказать</a>` : '') + `<button class="btn small" data-sbuy="${esc(x.id)}">Купила</button>` }

function careEvents(p, from, to) {
  const map = {}, put = (d, e) => { if (d && d >= from && d <= to) (map[d] ||= []).push(e) }, rank = { order: 0, end: 1, change: 2 }
  for (const x of sups(p)) {
    const T = supT(x), name = esc(x.name), link = safeLink(x.link), end = supEnd(x), due = supDue(x), e = Math.round(num(x.every)), t = today()
    const row = (m, text, extra = '') => `<span class="evRow"><button class="ev" data-sedit="${esc(x.id)}">${m}<span>${text}</span></button>${extra}</span>`
    if (end) {
      put(supOrder(x), { k: 'order', badge: mk('cart', ORDER_C, false, 'Пора заказать: ' + x.name), row: row(mk('cart', ORDER_C), `Пора заказать: ${name} <small>· доставка до ${daysText(supLead(x))}</small>`, link ? `<a class="btn small main" href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="Заказать: ${name}">Заказать</a>` : '') })
      put(end, { k: 'end', badge: mk(T.icon, END_C, false, 'Закончится: ' + x.name), row: row(mk(T.icon, END_C), `Закончится: ${name}`) })
    }
    // Замены: ближайшая (в том числе просроченная) и дальше по графику; пропущенные дни между ней и сегодня не рисуем
    for (let d = due, n = 0; d && d <= to && n < 800; n++, d = shift(d, e)) if (d === due || d >= t) put(d, { k: 'change', badge: mk(T.icon, T.c, true, 'Замена: ' + x.name), row: row(mk(T.icon, T.c, true), `Замена: ${name} <small>· ${d < t ? 'не отмечена' : 'по графику'}</small>`) })
  }
  for (const d in map) map[d].sort((a, b) => rank[a.k] - rank[b.k])
  return map
}
function careCal(p) {
  return calFrame('care', { name: 'Календарь расходников', max: 3, events: (a, b) => careEvents(p, a, b), hint: 'Нажми на день, чтобы увидеть, что пора заказать, что закончится и что менять.',
    legend: `<span>${mk('cart', ORDER_C)}пора заказать</span><span>${mk('box', END_C)}запас закончится</span><span>${mk('box', '#64748b', true)}замена по графику</span>`,
    day: (d, list) => list.map(e => e.row).join('') || '<small>На этот день ничего нет.</small>',
    action: () => '<span></span>',
    year: list => list.filter(e => e.k !== 'change').slice(0, 8).map(e => e.badge).join('') })
}
function supCard(x) {
  const T = supT(x), st = supState(x), id = esc(x.id), left = supLeft(x), due = supDue(x), unit = esc(x.unit), n = st.order ? diff(st.order, today()) : 0
  const pct = Math.min(100, 100 * left / (num(x.pack) || 1)), days = Math.round(supDays(x))
  const how = num(x.days) ? 'указано вручную' : `по расчёту: ${nice(num(x.use), 4)} ${unit} каждые ${daysText(Math.round(num(x.every)))}`
  const tag = st.k === 'out' ? '<span class="due late">закончилось</span>' : st.k === 'order' ? '<span class="due late">пора заказать</span>' : `<span class="due${n <= 14 ? ' soon' : ''}">через ${daysText(n)}</span>`
  return `<section class="card sup"><div class="row between"><h2 class="sec">${mk(T.icon, T.c)}${esc(x.name)}</h2><button class="mini" aria-label="Изменить: ${esc(x.name)}" data-sedit="${id}">${ic('pen')}</button></div>
    <div class="track ${st.k}" role="img" aria-label="Осталось ${Math.round(pct)}% упаковки"><span style="width:${pct}%"></span></div>
    <p><b>Осталось ≈ ${supAmount(x, left)}</b>${st.k === 'none' ? '' : st.n > 0 ? ` · хватит до ${dateLong(st.end)}, ещё ${daysText(st.n)}` : ' · по расчёту запас закончился'}</p>
    <small>В упаковке ${nice(num(x.pack), 4)} ${unit}${days ? ` · упаковки хватает на ${daysText(days)} (${how})` : ''}</small>
    ${st.k === 'none' ? '' : `<div class="item"><div><b>Заказать до ${dateLong(st.order)}</b><br><small>доставка до ${daysText(supLead(x))}</small></div>${tag}${supBtns(x)}</div>`}
    ${safeLink(x.link) ? '' : `<button class="link" data-sedit="${id}" data-focus="sLink" style="justify-self:start">Добавить ссылку на товар</button>`}
    ${due ? `<div class="item"><div><b>${due < today() ? 'Пора менять' : 'Следующая замена'}: ${fmt(due)}</b><br><small>каждые ${daysText(Math.round(num(x.every)))}, последняя — ${fmt(x.changed)}</small></div>${supDueTag(due)}<button class="btn small" data-schange="${id}">Поменяла сегодня</button></div>` : ''}
  </section>`
}
function viewCare() {
  const p = pet(), list = sups(p), alerts = supAlerts(p)
  main.innerHTML = `<div class="wrap headline"><small>${esc(p.name)}</small><div class="row between"><h1>Уход</h1><button class="btn main" data-act="addSup">Добавить расходник</button></div><p class="muted">Расходники: сколько осталось, на сколько хватит и когда заказывать, чтобы доставка успела.</p></div>
  <div class="wrap stack">
  ${alerts.map(a => `<div class="alert acts ${a.st.k === 'out' ? 'bad' : 'warn'}">${mk(supT(a.x).icon, a.st.k === 'out' ? '#1d1b16' : ORDER_C)}<p><b>${esc(a.x.name)}.</b> ${supAlertText(a)}</p>${supBtns(a.x)}</div>`).join('')}
  ${botStale() ? `<div class="card">${botStale()}</div>` : ''}
  ${list.length ? careCal(p) + `<div class="grid">${list.map(supCard).join('')}</div><small class="muted">Запас считается по времени: от остатка на день последней правки и срока, на который хватает упаковки. Если расход изменился, поправь остаток или срок в карточке.</small>` : `<div class="card"><h2>Что нужно докупать?</h2><p class="muted">Добавь пелёнки, наполнитель, корм, фильтры — PetOS посчитает, на сколько хватит упаковки, и покажет в календаре, когда заказывать.</p><div class="types">${supTypes()}</div>${p.species === 'cat' ? '<button class="btn main" data-act="supStarter" style="justify-self:start">Добавить сразу четыре: пелёнки, наполнитель, корм, фильтр</button><small class="muted">Создадутся карточки с типичными значениями и целой упаковкой в запасе. Остаток, сроки и ссылки потом поправь под себя.</small>' : ''}</div>`}
  </div>`
}
const supTypes = () => Object.entries(SUP).map(([k, T]) => `<button data-snew="${k}">${mk(T.icon, T.c)}<span>${T.t}</span></button>`).join('')
function supPick() { open('Что добавить?', `<div class="types">${supTypes()}</div>`) }
// Карточка «Расходники» на вкладке «Сегодня»: что пора заказать и что сегодня менять
function supToday(p) {
  const list = sups(p), t = today(), alerts = supAlerts(p), change = list.filter(x => supDue(x) && supDue(x) <= t), soon = list.map(x => ({ x, st: supState(x) })).filter(a => a.st.k === 'ok').sort((a, b) => a.st.order.localeCompare(b.st.order))[0]
  const rows = alerts.map(a => `<div class="item">${mk(supT(a.x).icon, a.st.k === 'out' ? END_C : ORDER_C)}<div><b>${esc(a.x.name)}</b><br><small>${supAlertText(a)}</small></div>${supBtns(a.x)}</div>`).join('') +
    change.map(x => `<div class="item">${mk(supT(x).icon, supT(x).c, true)}<div><b>${supDue(x) < t ? 'Пора менять' : 'Сегодня замена'}: ${esc(x.name)}</b>${supDue(x) < t ? `<br><small>по графику — ${fmt(supDue(x))}</small>` : ''}</div><button class="btn small" data-schange="${esc(x.id)}">Поменяла</button></div>`).join('')
  return `<div class="card"><div class="row between"><h2>Расходники</h2><button class="link" data-go="care">Все</button></div>${!list.length ? '<button class="empty" data-go="care">Пелёнки, наполнитель, корм, фильтры: добавь их, и PetOS подскажет, когда заказывать</button>' : (rows || `<p class="muted">Запасов хватает.${soon ? ` Ближайший заказ: ${esc(soon.x.name)} — до ${fmt(soon.st.order)}.` : ''}</p>`) + botStale()}</div>`
}
function supBuy(x) {
  open('Пополнить запас', `<form id="bForm"><p><b>${esc(x.name)}.</b> Сейчас осталось ≈ ${esc(supAmount(x))}, в упаковке ${nice(num(x.pack))} ${esc(x.unit)}.</p>
  <label>Сколько упаковок купила<input id="bN" inputmode="decimal" required maxlength="5" value="1"></label><small id="bMsg" class="formMsg" aria-live="polite"></small><button class="btn main">Добавить в запас</button></form>`)
  $('#bForm').onsubmit = e => {
    e.preventDefault()
    const n = num($('#bN').value)
    if (!n || n > 100) { $('#bMsg').textContent = 'Впиши число упаковок, например 1.'; return }
    x.left = supLeft(x) + n * num(x.pack); x.at = today()
    box.close(); commit(); toast(supEnd(x) ? 'Запас пополнен: хватит до ' + fmt(supEnd(x), { day: 'numeric', month: 'long', year: 'numeric' }) : 'Запас пополнен')
  }
}
// Расходник: сколько в упаковке, как расходуется, на сколько хватает, остаток, ссылка на товар
function supForm(x, kind, focusId) {
  const p = pet(), isNew = !x
  if (isNew) { const known = Object.hasOwn(SUP, kind), T = known ? SUP[kind] : SUP.other; x = { id: uid(), pet: p.id, kind: known ? kind : 'other', name: known && kind !== 'other' ? T.t : '', unit: T.unit, pack: T.pack || '', use: T.use || '', every: T.every || '', days: T.days || '', remind: !!T.remind, changed: today(), lead: 7, link: '' } }
  const T = supT(x), shown = isNew ? '' : (x.unit === 'шт' ? String(Math.ceil(supLeft(x) - 1e-9)) : nice(supLeft(x))), v = k => x[k] ? esc(exact(num(x[k]))) : ''
  open(`<span class="sec">${mk(T.icon, T.c)}${isNew ? esc(T.t) : esc(x.name)}</span>`, `<form id="sForm" novalidate>
  <label>Название<input id="sName" required maxlength="60" placeholder="Например, пелёнки 60×40" value="${esc(x.name)}"></label>
  <div class="two"><label>В упаковке<input id="sPack" inputmode="decimal" maxlength="9" placeholder="10" value="${v('pack')}"></label>
  <label>Единица<select id="sUnit">${UNITS.map(u => `<option ${x.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label></div>
  <div class="two"><label>Меняю или расходую каждые, дней<input id="sEvery" inputmode="numeric" maxlength="4" placeholder="7" value="${v('every')}"></label>
  <label>За один раз уходит<input id="sUse" inputmode="decimal" maxlength="9" placeholder="1" value="${v('use')}"></label></div>
  <label>Упаковки хватает на, дней<input id="sDays" inputmode="numeric" maxlength="5" placeholder="считается само" value="${v('days')}"><small id="sHint" aria-live="polite"></small></label>
  <label>Сейчас в запасе<input id="sLeft" inputmode="decimal" maxlength="9" placeholder="целая упаковка" value="${esc(shown)}"><small>${isNew ? 'Сколько осталось прямо сейчас. Пусто — целая упаковка.' : 'Оценка на сегодня. Исправь, если на самом деле осталось больше или меньше.'}</small></label>
  <label class="row"><input type="checkbox" id="sRemind" ${x.remind ? 'checked' : ''} style="width:24px;min-height:24px">Показывать в календаре дни замены</label>
  <label id="sChangedBox">Последняя замена<input id="sChanged" type="date" max="${today()}" value="${esc(x.changed)}"></label>
  <label>Ссылка на товар<input id="sLink" inputmode="url" maxlength="500" placeholder="https://ozon.ru/…" value="${esc(x.link)}"><small>По кнопке «Заказать» откроется эта страница.</small></label>
  <label>Доставка, дней<input id="sLead" inputmode="numeric" maxlength="2" value="${supLead(x)}"><small>За столько дней до конца запаса появится напоминание заказать.</small></label>
  <small id="sMsg" class="formMsg" role="alert"></small>
  <button class="btn main">Сохранить</button>${isNew ? '' : '<button type="button" class="btn ghost" id="sDel">Удалить</button>'}</form>`)
  const f = id => $('#' + id).value.trim(), every = () => Math.round(num(f('sEvery'))), auto = () => num(f('sPack')) && num(f('sUse')) && every() ? num(f('sPack')) / num(f('sUse')) * every() : 0
  const hint = () => {
    const a = auto(), u = f('sUnit')
    $('#sHint').textContent = num(f('sDays')) ? 'Указано вручную.' + (a ? ` По расчёту было бы ${daysText(Math.round(a))}.` : '') : a ? `По расчёту хватит на ${daysText(Math.round(a))}: ${nice(num(f('sPack')), 4)} ${u} ÷ ${nice(num(f('sUse')), 4)} ${u} × ${daysText(every())}. Впиши своё число, если знаешь точнее.` : 'Заполни расход выше, и срок посчитается сам. Или впиши, на сколько дней обычно хватает упаковки.'
    $('#sChangedBox').hidden = !$('#sRemind').checked
  }
  hint()
  if (['sLink', 'sLeft', 'sDays'].includes(focusId)) $('#' + focusId).focus()
  $('#sForm').oninput = e => { hint(); if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); e.target.removeAttribute('aria-describedby'); $('#sMsg').textContent = '' } }
  $('#sDel')?.addEventListener('click', () => { S.supplies = S.supplies.filter(y => y !== x); box.close(); commit(); toast('Удалено') })
  $('#sForm').onsubmit = e => {
    e.preventDefault()
    // Сообщение об ошибке ставим сразу под полем, чтобы его было видно без прокрутки
    const fail = (id, text) => { const el = $('#' + id), m = $('#sMsg'); m.textContent = text; el.closest('label').after(m); el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'sMsg'); el.focus(); m.scrollIntoView({ block: 'nearest' }) }
    const whole = id => /^\d+$/.test(f(id)) && +f(id) >= 1
    const name = f('sName'), pack = num(f('sPack')), days = num(f('sDays')), link = safeLink(f('sLink')), lead = f('sLead') === '' ? 7 : /^\d+$/.test(f('sLead')) ? +f('sLead') : -1, rawLeft = f('sLeft').replace(/\s/g, '').replace(',', '.')
    if (!name) return fail('sName', 'Впиши название.')
    if (!pack) return fail('sPack', 'Укажи, сколько в упаковке: число больше нуля.')
    if (f('sEvery') && !whole('sEvery')) return fail('sEvery', 'Впиши целое число дней, не меньше 1. Если расходуется несколько раз в день, впиши 1, а рядом — расход за день.')
    if (f('sUse') && !num(f('sUse'))) return fail('sUse', 'Расход — число больше нуля, например 1 или 0,05.')
    if (f('sDays') && !whole('sDays')) return fail('sDays', 'Впиши целое число дней, не меньше 1.')
    if (!days && !auto()) return fail('sDays', 'Укажи расход (каждые сколько дней и сколько уходит за раз) или на сколько дней хватает упаковки.')
    if (rawLeft !== '' && !(/^\d+(\.\d+)?$/.test(rawLeft) && +rawLeft < 1e7)) return fail('sLeft', 'Остаток — число, например 8 или 0,5.')
    if (f('sLink') && !link) return fail('sLink', 'Ссылка не похожа на адрес сайта.')
    if (!(lead >= 0 && lead <= 90)) return fail('sLead', 'Доставка — от 0 до 90 дней.')
    if ($('#sRemind').checked && !every()) return fail('sEvery', 'Чтобы показывать дни замены, укажи, каждые сколько дней меняешь.')
    // Остаток на сегодня считаем по прежним настройкам: новый расход действует с сегодняшнего дня, а не задним числом
    const cur = isNew ? 0 : supLeft(x), rate0 = isNew ? 0 : supRate(x), pack0 = num(x.pack), manual0 = num(x.days)
    let newDays = days ? Math.round(days) : ''
    // Упаковка стала другого размера, а срок задан вручную и не тронут: срок меняется пропорционально
    if (!isNew && manual0 && newDays === Math.round(manual0) && pack0 && pack !== pack0) newDays = Math.max(1, Math.round(manual0 * pack / pack0))
    Object.assign(x, { name, pack, unit: UNITS.includes(f('sUnit')) ? f('sUnit') : 'шт', use: num(f('sUse')) || '', every: every() || '', days: newDays, remind: $('#sRemind').checked, changed: isDay(f('sChanged')) && f('sChanged') <= today() ? f('sChanged') : today(), link, lead })
    if (isNew) { x.left = rawLeft === '' ? pack : +rawLeft; x.at = today(); S.supplies.push(x) }
    else if (f('sLeft') !== shown) { x.left = rawLeft === '' ? pack : +rawLeft; x.at = today() }
    else if (Math.abs(supRate(x) - rate0) > 1e-12) { x.left = cur; x.at = today() }
    box.close(); commit()
    if (newDays !== '' && days && newDays !== Math.round(days)) toast('Срок пересчитан под новую упаковку: ' + daysText(newDays))
  }
}

// ---------- болезни и питание ----------
function condForm(c) {
  const p = pet(), isNew = !c
  c ||= { id: uid(), pet: p.id, kind: 'chronic', name: '' }
  open(isNew ? 'Болезнь или особенность' : esc(c.name), `<form id="cForm">
  <label>Название<input id="cName" required maxlength="100" placeholder="Например, хроническая коронавирусная инфекция" value="${esc(c.name)}"></label>
  <div class="two"><label>Тип<select id="cKind">${Object.entries(COND).map(([k, [t]]) => `<option value="${k}" ${c.kind === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <label>Когда<input id="cWhen" maxlength="40" placeholder="С 2022 года, в 2023 году" value="${esc(c.when)}"></label></div>
  <label>Как проявляется и за чем следить<textarea id="cNotes" maxlength="600" placeholder="Рвота, обезвоживание; следить за стулом и водой">${esc(c.notes)}</textarea></label>
  <button class="btn main">Сохранить</button>${isNew ? '' : '<button type="button" class="btn ghost" id="cDel">Удалить</button>'}</form>`)
  $('#cDel')?.addEventListener('click', () => { S.conditions = S.conditions.filter(x => x !== c); box.close(); commit(); toast('Удалено') })
  $('#cForm').onsubmit = e => { e.preventDefault(); Object.assign(c, { name: $('#cName').value.trim(), kind: $('#cKind').value, when: $('#cWhen').value.trim(), notes: $('#cNotes').value.trim() }); if (!c.name) return; if (isNew) S.conditions.push(c); box.close(); commit() }
}
function dietForm() {
  const p = pet(), d = p.diet || {}
  open('Питание', `<form id="dForm">
  <label>Корм<input id="dFood" maxlength="120" placeholder="Например, лечебный корм Gastrointestinal" value="${esc(d.food)}"></label>
  <label>Режим и порции<input id="dMode" maxlength="120" placeholder="3 раза в день по 20 г" value="${esc(d.mode)}"></label>
  <label>Что нельзя давать<input id="dAvoid" maxlength="160" placeholder="Еда со стола, другие корма, лакомства" value="${esc(d.avoid)}"></label>
  <label>Заметки<textarea id="dNotes" maxlength="500" style="min-height:70px">${esc(d.notes)}</textarea></label>
  <button class="btn main">Сохранить</button></form>`)
  $('#dForm').onsubmit = e => { e.preventDefault(); p.diet = { food: $('#dFood').value.trim(), mode: $('#dMode').value.trim(), avoid: $('#dAvoid').value.trim(), notes: $('#dNotes').value.trim() }; box.close(); commit() }
}

function recordRow(r) {
  const T = HT[r.type], meta = [r.maker, r.batch ? 'серия ' + r.batch : '', r.dose ? 'доза ' + r.dose : '', r.result ? 'результат: ' + r.result : ''].filter(Boolean).map(esc).join(' · ')
  return `<div class="rec"><div><small>${dateLong(r.date)}</small><br><b>${esc(r.name || T.t)}</b>${meta ? `<br><small>${meta}</small>` : ''}${r.until ? `<br><small>${T.next || 'Следующий раз'}: ${dateLong(r.until)}</small>` : ''}
    ${r.clinic || r.vet ? `<br><small>${[r.clinic, r.vet ? 'врач ' + r.vet : ''].filter(Boolean).map(esc).join(', ')}</small>` : ''}${r.notes ? `<br><small>${esc(r.notes)}</small>` : ''}</div><button class="mini" aria-label="Изменить запись" data-redit="${esc(r.id)}">${ic('pen')}</button></div>`
}
function viewHealth() {
  const p = pet(), list = dueList(p), w = p.weights || [], all = recs(p), none = '<span class="muted">не указано</span>', diet = p.diet || {}, conds = S.conditions.filter(c => c.pet === p.id)
  const idRows = [['Номер чипа', p.chip], ['Дата чипирования', p.chipDate ? dateLong(p.chipDate) : ''], ['Место чипа', p.chipPlace], ['Клеймо (татуировка)', p.tattoo], ['Дата клеймения', p.tattooDate ? dateLong(p.tattooDate) : ''], ['Стерилизация', { yes: 'Да', no: 'Нет' }[p.neutered] || ''], ['Особые приметы', p.marks]]
  const who = [['Кличка', p.name], ['Вид и порода', [SPECIES[p.species], p.breed].filter(Boolean).join(', ')], ['Пол', p.sex === 'f' ? 'Самка' : p.sex === 'm' ? 'Самец' : ''], ['Дата рождения', p.birth ? dateLong(p.birth) : ''], ['Окрас', p.color], ['Владелец', S.owner.name], ['Адрес владельца', S.owner.address], ['Телефон', S.owner.phone]]
  const dl = rows => `<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b ? esc(b) : none}</dd></div>`).join('')}</dl>`
  main.innerHTML = `<div class="wrap headline"><small>${esc(p.name)}</small><div class="row between"><h1>Ветпаспорт</h1><button class="btn main" data-act="addRecord">Добавить запись</button></div><p class="muted">Болезни, питание, прививки, обработки и приёмы у врача с датами, препаратами, клиникой и врачом — как в международном ветеринарном паспорте.</p></div>
  <div class="wrap stack">${healthCal(p)}
  <div class="grid">
    <section class="card"><div class="row between"><h2 class="sec"><span class="mk" style="--c:#d92d20">${ic('pulse')}</span>Болезни и особенности здоровья</h2><button class="round small" aria-label="Добавить болезнь или особенность" data-act="addCond">+</button></div>
      ${conds.map(c => `<div class="rec"><div><span class="tag" style="--c:${(COND[c.kind] || COND.chronic)[1]}">${(COND[c.kind] || COND.chronic)[0]}</span> <b>${esc(c.name)}</b>${c.when ? `<br><small>${esc(c.when)}</small>` : ''}${c.notes ? `<br><small>${esc(c.notes)}</small>` : ''}</div><button class="mini" aria-label="Изменить" data-cedit="${esc(c.id)}">${ic('pen')}</button></div>`).join('') || '<small>Хронические и перенесённые болезни, аллергии. Пока ничего не записано.</small>'}</section>
    <section class="card passport"><div class="row between"><h2 class="sec"><span class="mk" style="--c:#2e9e4f">${ic('bowl')}</span>Питание</h2><button class="link" data-act="dietForm">Изменить</button></div>
      ${dl([['Корм', diet.food], ['Режим и порции', diet.mode], ['Нельзя давать', diet.avoid], ['Заметки', diet.notes]])}<small>Что и как питомец ест каждый день, отмечается на вкладке «Сегодня».</small></section>
    <div class="card"><div class="row between"><h2>Запланировано</h2><button class="round" aria-label="Запланировать процедуру" data-act="addHealth">+</button></div>
      ${list.map(h => `<div class="item">${mark(h.type, true)}<div><b>${esc(h.title)}</b><br><small>${[esc(HT[h.type].t), h.every ? 'каждые ' + h.every + ' ' + plural(h.every, 'день', 'дня', 'дней') : ''].filter(Boolean).join(' · ')}</small></div>${dueTag(h.due)}<button class="btn small" data-hdone="${esc(h.id)}">Готово</button><button class="mini" aria-label="Изменить" data-hedit="${esc(h.id)}">${ic('pen')}</button></div>`).join('') || '<button class="empty" data-act="addHealth">Запланируй прививку, обработку или визит к врачу</button>'}
      ${list.length ? '<button class="btn ghost" data-act="ics">Добавить напоминания в календарь</button>' : ''}
      ${botStale() || (!S.owner.synced && list.length ? '<button class="link" data-act="telegram" style="justify-self:start">Получать напоминания в Telegram</button>' : '')}
    </div>
  </div>
  <div class="grid">
    <div class="card passport"><div class="row between"><h2 class="sec"><span class="mk" style="--c:#1d1b16">${ic('paw')}</span>Животное и владелец</h2><button class="link" data-go="pet">Изменить</button></div>${dl(who)}</div>
    <div class="card passport"><div class="row between"><h2 class="sec"><span class="mk" style="--c:#1d1b16">${ic('chip')}</span>Идентификация</h2><button class="link" data-act="idForm">Изменить</button></div>${dl(idRows)}</div>
  </div>
  <div class="grid">${Object.entries(HT).map(([k, T]) => { const rows = all.filter(r => r.type === k); return `<section class="card" id="sec-${k}"><div class="row between"><h2 class="sec">${mark(k)}${T.t}</h2><button class="round small" aria-label="Добавить запись: ${T.t}" data-rtype="${k}">+</button></div>${rows.map(recordRow).join('') || '<small>Записей нет.</small>'}</section>` }).join('')}</div>
  <div class="grid">
    <div class="card"><div class="row between"><h2>Вес</h2><button class="round" aria-label="Записать вес" data-act="addWeight">+</button></div>
      ${w.length > 1 ? '<svg class="chart" id="chart" role="img" aria-label="График веса"></svg>' : ''}
      ${w.slice().reverse().slice(0, 6).map((x) => `<div class="item"><div>${dateLong(x.d)}</div><b>${String(x.kg).replace('.', ',')} кг</b><button class="mini" aria-label="Удалить запись веса" data-delw="${esc(x.d)}">${ic('trash')}</button></div>`).join('') || '<button class="empty" data-act="addWeight">Запиши первый вес — так будет видно, как он меняется</button>'}
    </div>
    <div class="card coral"><h2>Спросить Claude</h2><p>Вопрос о кормлении, поведении или уходе. Ответ учитывает вид, породу, возраст и вес питомца.</p><small>Это не замена ветеринару: при тревожных симптомах сразу обращайся в клинику.</small><button class="btn main" data-act="ask">Задать вопрос</button></div>
  </div></div>`
  if (w.length > 1) { const el = $('#chart'); new ResizeObserver(() => drawChart(el, w)).observe(el) }
}


function drawChart(el, w) {
  const W = el.clientWidth, H = 180, pts = w.slice(-12), min = Math.min(...pts.map(x => x.kg)), max = Math.max(...pts.map(x => x.kg)), r = max - min || 1
  const x = i => 30 + i * (W - 60) / (pts.length - 1), y = v => 20 + (1 - (v - min) / r) * (H - 60)
  el.setAttribute('viewBox', `0 0 ${W} ${H}`)
  el.innerHTML = `<polyline fill="none" stroke="var(--coral)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p, i) => x(i) + ',' + y(p.kg)).join(' ')}"/>` +
    pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="5" fill="var(--ink)"/>${i === 0 || i === pts.length - 1 || pts.length < 6 ? `<text x="${x(i)}" y="${y(p.kg) - 12}" text-anchor="middle">${esc(String(p.kg).replace('.', ','))}</text><text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(fmt(p.d, { day: 'numeric', month: 'short' }))}</text>` : ''}`).join('')
}

function viewTogether() {
  const p = pet(), keys = Array.from({ length: 7 }, (_, i) => shift(today(), i - 6)), mins = keys.map(k => walkMin(k, p)), top = Math.max(30, ...mins), total = mins.reduce((a, b) => a + b, 0)
  const pts = points(p), lvl = 1 + Math.floor(pts / 25), ideas = IDEAS[p.species] || IDEAS.other, start = Math.floor(Date.now() / 864e5) % ideas.length
  const moments = S.moments.filter(m => m.pet === p.id).sort((a, b) => b.d.localeCompare(a.d))
  main.innerHTML = `<div class="wrap headline"><small>${esc(p.name)} и ${esc(S.owner.name || 'ты')}</small><h1>Вместе</h1><p class="muted">Прогулки идут в зачёт и тебе: за неделю вы двигались вместе ${total} ${plural(total, 'минуту', 'минуты', 'минут')}.</p></div>
  <div class="wrap grid">
    <div class="card"><div class="row between"><h2>Прогулки за неделю</h2><b>${total} мин</b></div>
      <div class="bars">${keys.map((k, i) => `<div class="${k === today() ? 'today' : ''}"><b>${mins[i] || ''}</b><i style="height:${mins[i] ? 6 + 104 * mins[i] / top : 3}px"></i>${wd[asDate(k).getDay()]}</div>`).join('')}</div>
    </div>
    <div class="card"><h2>Уровень дружбы ${lvl}</h2><div class="track"><span style="width:${(pts % 25) * 4}%"></span></div><small>${pts} ${plural(pts, 'балл', 'балла', 'баллов')}. Балл за прогулку, отметку настроения и день с отметками самочувствия, два — за момент. Каждые 25 открывают новый уровень.</small></div>
    <div class="card coral"><h2>Чем заняться вместе</h2>${[0, 1, 2].map(j => ideas[(start + j) % ideas.length]).map(([t, d]) => `<div class="idea"><h3>${t}</h3><p>${d}</p><button class="btn small" data-idea="${esc(t)}">Сделали!</button></div>`).join('')}</div>
  </div>
  <div class="wrap headline"><div class="row between"><h2>Моменты</h2><button class="btn main" data-act="addMoment">Добавить момент</button></div></div>
  <div class="wrap moments">${moments.map(m => `<article class="moment">${m.photo ? `<img src="${esc(img(m.photo))}" alt="" loading="lazy">` : ''}<div><small>${fmt(m.d, { day: 'numeric', month: 'long', year: 'numeric' })}</small><p>${esc(m.text)}</p><button class="mini" aria-label="Удалить момент" data-delm="${esc(m.id)}">${ic('trash')}</button></div></article>`).join('') || '<button class="empty" data-act="addMoment">Первая прогулка в снегу, новый трюк, смешная поза во сне — сохрани здесь</button>'}</div>`
}

// Паспорт питомца: вкладка с его кличкой
function viewPet() {
  const p = pet(), w = lastWeight(p), next = dueList(p)[0], none = '<span class="muted">не указано</span>'
  const date = k => fmt(k, { day: 'numeric', month: 'long', year: 'numeric' })
  const rows = [['Кличка', esc(p.name)], ['Вид', SPECIES[p.species]], ['Порода', esc(p.breed)], ['Окрас', p.color ? `<span class="coatRow">${p.coat?.col ? swatch(p.coat) : ''}${esc(p.color)}</span>` : ''],
    ['Пол', p.sex === 'f' ? 'Девочка' : p.sex === 'm' ? 'Мальчик' : ''], ['Дата рождения', p.birth ? date(p.birth) : ''], ['Возраст', ageText(p.birth)], ['Вес', w ? String(w.kg).replace('.', ',') + ' кг · ' + date(w.d) : ''],
    ['Номер чипа', esc(p.chip)], ['Стерилизация', { yes: 'Да', no: 'Нет' }[p.neutered] || ''], ['Особые приметы', esc(p.marks)], ['Болезни', esc(S.conditions.filter(c => c.pet === p.id).map(c => c.name).join(', '))], ['Питание', esc(p.diet?.food)], ['Ветклиника', esc(p.vet)], ['Ближайшая процедура', next ? esc(next.title) + ' · ' + date(next.due) : ''], ['Особенности', esc(p.notes)], ['Владелец', esc(S.owner.name)], ['Телефон владельца', esc(S.owner.phone)]]
  main.innerHTML = `<section class="hero pass"><div class="wrap passIn">
    <button class="avaBtn" data-act="photo" aria-label="${p.photo ? 'Сменить фото' : 'Добавить фото'}">${ava(p, 168)}<span class="avaEdit">${p.photo ? 'Сменить фото' : 'Добавить фото'}</span></button>
    <div class="heroText"><small style="color:inherit">Паспорт питомца</small><h1>${esc(p.name)}</h1><p>${[SPECIES[p.species], p.breed, ageText(p.birth)].filter(Boolean).map(esc).join(' · ')}</p>
    <div class="row"><button class="btn ink" data-act="editPet">Изменить данные</button><button class="btn ghost dark" data-act="frame">Настроить рамку</button></div></div></div></section>
  <div class="wrap grid">
  <div class="card passport"><h2>Паспорт</h2><dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b || none}</dd></div>`).join('')}</dl></div>
  <div class="stack">
  <div class="card"><h2>Владелец</h2><form id="ownerForm">${ownerFields(S.owner, true)}<button class="btn">Сохранить</button></form>
    <div class="item"><div><b>Уведомления в Telegram</b><br><small>${S.owner.verified ? 'Номер подтверждён, напоминания приходят в чат с ботом.' : S.owner.synced ? 'Данные отправлены боту, номер ещё не подтверждён.' : 'Не подключены.'}</small></div><button class="btn main" data-act="telegram">${S.owner.synced ? 'Обновить' : 'Подключить'}</button></div></div>
  <div class="card"><h2>Данные</h2><p>Скачай копию, чтобы перенести данные на другое устройство или потом подключить к Life OS.</p>
    <div class="row"><button class="btn" data-act="backup">Сохранить копию</button><button class="btn ghost" data-act="restore">Восстановить из копии</button></div>
    <button class="link" data-act="delPet" style="justify-self:start">Удалить питомца из PetOS</button></div>
  </div></div>`
}

// Настройка рамки аватарки: стиль и цвет с живым образцом
function frame() {
  const p = pet(), f = { style: FRAMES[p.frame?.style] ? p.frame.style : 'solid', color: p.frame?.color || FRAME_COLORS[0][0] }
  const draw = focus => {
    open('Рамка аватарки', `<div class="stack"><div class="frPrev">${ava(p, 140, f)}</div>
    <div class="pick"><b>Стиль</b><div class="sws">${Object.entries(FRAMES).map(([k, t]) => `<button type="button" class="frOpt" data-fs="${k}" aria-pressed="${f.style === k}" aria-label="${t}" title="${t}">${ava(p, 50, { style: k, color: f.color })}</button>`).join('')}</div></div>
    ${f.style === 'none' || f.style === 'rainbow' ? '' : `<div class="pick"><b>Цвет</b><div class="sws">${FRAME_COLORS.map(([c, t]) => `<button type="button" class="dot" data-fc="${c}" style="background:${c}" aria-pressed="${f.color === c}" aria-label="${t}" title="${t}"></button>`).join('')}</div></div>`}
    <button class="btn main" id="frOk">Готово</button></div>`)
    if (focus) boxBody.querySelector(focus)?.focus()
    boxBody.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { f.style = b.dataset.fs; draw(`[data-fs="${f.style}"]`) })
    boxBody.querySelectorAll('[data-fc]').forEach(b => b.onclick = () => { f.color = b.dataset.fc; draw(`[data-fc="${f.color}"]`) })
    $('#frOk').onclick = () => { p.frame = { ...f }; box.close(); commit(); toast('Рамка сохранена') }
  }
  draw()
}

const CHANNELS = { sms: 'СМС', telegram: 'Telegram' }
const ownerFields = (o, full) => `<label>Имя владельца<input id="oName" maxlength="40" required autocomplete="name" value="${esc(o.name)}"></label>
  <div class="two"><label>Телефон владельца<input id="oPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required pattern="\\+?[0-9 \\(\\)\\-]{10,20}" placeholder="+7 900 000-00-00" value="${esc(o.phone)}"></label>
  <label>Куда присылать уведомления<select id="oCh">${Object.entries(CHANNELS).map(([k, v]) => `<option value="${k}" ${o.channel === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
  ${full ? `<label>Адрес владельца<input id="oAddr" maxlength="120" autocomplete="street-address" placeholder="Для ветпаспорта, необязательно" value="${esc(o.address)}"></label>` : ''}
  <small>${o.verified ? 'Номер подтверждён через Telegram.' : 'Подтвердить номер и включить напоминания можно после регистрации: вкладка с кличкой питомца → «Уведомления в Telegram». Рассылка по СМС пока не работает.'}</small>`
function readOwner() { const phone = $('#oPhone').value.trim(); if (phone.replace(/\D/g, '').slice(-10) !== S.owner.phone.replace(/\D/g, '').slice(-10)) S.owner.verified = false; Object.assign(S.owner, { name: $('#oName').value.trim(), phone, channel: $('#oCh').value }); if ($('#oAddr')) S.owner.address = $('#oAddr').value.trim() }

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
  Object.assign(p, data)
}

function welcome() {
  $('#nav').hidden = true; $('#pets').innerHTML = ''
  const p = { id: uid(), name: '', species: 'cat', care: [], weights: [] }
  main.innerHTML = `<section class="welcome"><div class="wrap heroIn"><div class="heroText"><h1>Уход за питомцем без забытых дел</h1><p>Кормления, прививки, вес и общие моменты — в одном месте. Начнём со знакомства.</p>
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


function addWalk(min = '') {
  const now = new Date(), day = today()
  open('Прогулка', `<form id="walkForm"><div class="two"><label>Минут<input id="wMin" type="number" min="1" max="600" required value="${min}"></label><label>Километров<input id="wKm" type="number" min="0" max="100" step="0.1"></label></div>
  <label>Время начала<input id="wT" type="time" value="${pad(now.getHours())}:${pad(now.getMinutes())}"></label><button class="btn main">Записать</button></form>`)
  $('#walkForm').onsubmit = e => { e.preventDefault(); const m = Math.round(+$('#wMin').value); if (!(m > 0)) return; const d = dayOf(day); d.walks.push({ min: m, t: $('#wT').value, km: $('#wKm').value ? +$('#wKm').value : 0 }); d.walks.sort((a, b) => a.t.localeCompare(b.t)); box.close(); commit(); toast('Прогулка записана') }
}

// Запланированная процедура (напоминание)
function healthForm(h) {
  const p = pet(), isNew = !h
  h ||= { id: uid(), pet: p.id, type: 'vaccine', title: '', due: today(), every: 365 }
  open(isNew ? 'Запланировать процедуру' : esc(h.title), `<form id="hForm">
  <label>Раздел<select id="hType">${Object.entries(HT).map(([k, T]) => `<option value="${k}" ${h.type === k ? 'selected' : ''}>${T.t}</option>`).join('')}</select></label>
  <label>Название<input id="hTitle" maxlength="80" placeholder="Например, комплексная прививка" value="${esc(h.title)}"></label>
  <div class="two"><label>Когда<input id="hDue" type="date" required value="${esc(h.due || today())}"></label>
  <label>Повторять<select id="hEvery">${[[0, 'Один раз'], [7, 'Раз в неделю'], [14, 'Раз в 2 недели'], [21, 'Раз в 3 недели'], [30, 'Раз в месяц'], [60, 'Раз в 2 месяца'], [90, 'Раз в 3 месяца'], [180, 'Раз в полгода'], [365, 'Раз в год']].map(([v, t]) => `<option value="${v}" ${+h.every === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
  <label>Заметки<textarea id="hNotes" maxlength="400" placeholder="Препарат, дозировка, клиника">${esc(h.notes)}</textarea></label>
  <button class="btn main">Сохранить</button>${isNew ? '' : '<button type="button" class="btn ghost" id="hDel">Удалить</button>'}</form>`)
  $('#hType').onchange = e => { $('#hEvery').value = String(HT[e.target.value].every || 0) }
  $('#hDel')?.addEventListener('click', () => { S.health = S.health.filter(x => x !== h); box.close(); commit(); toast('Удалено') })
  $('#hForm').onsubmit = e => {
    e.preventDefault()
    const type = $('#hType').value
    Object.assign(h, { type, title: $('#hTitle').value.trim() || HT[type].t, due: $('#hDue').value, every: +$('#hEvery').value, notes: $('#hNotes').value.trim() })
    if (isNew) S.health.push(h)
    box.close(); commit()
  }
}
// «Готово» у напоминания открывает запись в паспорт: остаётся дописать препарат, клинику и врача
function healthDone(id) {
  const h = S.health.find(x => x.id === id); if (!h) return
  recordForm(null, { type: h.type, name: h.title === HT[h.type].t ? '' : h.title, date: today(), until: h.every ? shift(today(), h.every) : '', plan: h.id })
}

// Выбор раздела для новой записи
function addRecord(date) {
  open('Что записать?', `<div class="types">${Object.entries(HT).map(([k, T]) => `<button data-rtype="${k}" ${date ? `data-rdate="${date}"` : ''}>${mark(k)}<span>${T.t}</span></button>`).join('')}</div>`)
}
// Запись в ветпаспорт: что, когда, чем, где и кто делал
function recordForm(r, preset = {}) {
  const p = pet(), isNew = !r
  r ||= { id: uid(), pet: p.id, type: 'vaccine', date: today(), ...preset }
  const T = HT[r.type], mine = recs(p), uniq = k => [...new Set(mine.map(x => x[k]).filter(Boolean))].slice(0, 12)
  const names = [...new Set([...(T.list || []), ...mine.filter(x => x.type === r.type).map(x => x.name).filter(Boolean)])].slice(0, 12)
  const opts = (id, list) => `<datalist id="${id}">${list.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`
  open(`<span class="sec">${mark(r.type)}${T.t}</span>`, `<form id="rForm">
  <div class="two"><label>Дата<input id="rDate" type="date" required max="${today()}" value="${esc(r.date)}"></label>
  <label>${T.next || 'Следующий раз'}<input id="rUntil" type="date" value="${esc(r.until)}"><small>Необязательно. Появится в «Запланировано»</small></label></div>
  <label>${T.name}<input id="rName" maxlength="100" list="rNames" placeholder="${esc(T.hint || '')}" value="${esc(r.name)}"></label>${opts('rNames', names)}
  ${T.f.length ? `<div class="two">${T.f.map(k => `<label>${HFIELDS[k]}<input id="r-${k}" maxlength="60" value="${esc(r[k])}"></label>`).join('')}</div>` : ''}
  <div class="two"><label>Клиника<input id="rClinic" maxlength="80" list="rClinics" value="${esc(r.clinic)}"></label><label>Врач<input id="rVet" maxlength="60" list="rVets" value="${esc(r.vet)}"></label></div>${opts('rClinics', uniq('clinic'))}${opts('rVets', uniq('vet'))}
  <label>Заметки<textarea id="rNotes" maxlength="500" style="min-height:70px">${esc(r.notes)}</textarea></label>
  <button class="btn main">Сохранить</button>${isNew ? '' : '<button type="button" class="btn ghost" id="rDel">Удалить запись</button>'}</form>`)
  $('#rDel')?.addEventListener('click', () => { S.records = S.records.filter(x => x !== r); box.close(); commit(); toast('Запись удалена') })
  $('#rForm').onsubmit = e => {
    e.preventDefault()
    const date = $('#rDate').value, until = $('#rUntil').value
    if (until && until <= date) { toast('Следующая дата должна быть позже даты процедуры'); return $('#rUntil').focus() }
    const plan = r.plan; delete r.plan
    Object.assign(r, { date, until, name: $('#rName').value.trim(), clinic: $('#rClinic').value.trim(), vet: $('#rVet').value.trim(), notes: $('#rNotes').value.trim() })
    for (const k of T.f) r[k] = $('#r-' + k).value.trim()
    if (isNew) S.records.push(r)
    // Напоминание: переносим то, из которого пришли, либо заводим новое на следующую дату
    const title = r.name || T.t, h = S.health.find(x => x.id === plan) || (isNew && until ? S.health.find(x => x.pet === p.id && x.type === r.type && x.title === title) : null)
    if (h) { h.due = until || (h.every ? shift(date, h.every) : null); if (!h.due) S.health = S.health.filter(x => x !== h) }
    else if (isNew && until) S.health.push({ id: uid(), pet: p.id, type: r.type, title, due: until, every: 0 })
    cals.health.at = date; cals.health.sel = date
    box.close(); commit(); toast('Записано в ветпаспорт')
  }
}
function idForm() {
  const p = pet()
  open('Идентификация', `<form id="iForm">
  <div class="two"><label>Номер чипа<input id="iChip" inputmode="numeric" maxlength="30" value="${esc(p.chip)}"></label><label>Дата чипирования<input id="iChipDate" type="date" max="${today()}" value="${esc(p.chipDate)}"></label></div>
  <label>Место чипа<input id="iChipPlace" maxlength="60" placeholder="Например, холка слева" value="${esc(p.chipPlace)}"></label>
  <div class="two"><label>Клеймо (татуировка)<input id="iTattoo" maxlength="30" value="${esc(p.tattoo)}"></label><label>Дата клеймения<input id="iTattooDate" type="date" max="${today()}" value="${esc(p.tattooDate)}"></label></div>
  <label>Стерилизация или кастрация<select id="iNeut"><option value="">Не указано</option><option value="yes" ${p.neutered === 'yes' ? 'selected' : ''}>Да</option><option value="no" ${p.neutered === 'no' ? 'selected' : ''}>Нет</option></select></label>
  <label>Особые приметы<textarea id="iMarks" maxlength="300" style="min-height:70px">${esc(p.marks)}</textarea></label>
  <button class="btn main">Сохранить</button></form>`)
  $('#iForm').onsubmit = e => { e.preventDefault(); Object.assign(p, { chip: $('#iChip').value.trim(), chipDate: $('#iChipDate').value, chipPlace: $('#iChipPlace').value.trim(), tattoo: $('#iTattoo').value.trim(), tattooDate: $('#iTattooDate').value, neutered: $('#iNeut').value, marks: $('#iMarks').value.trim() }); box.close(); commit() }
}


function addWeight() {
  const w = lastWeight(pet())
  open('Вес · ' + esc(pet().name), `<form id="wForm"><div class="two"><label>Килограммов<input id="kg" type="number" min="0.01" max="150" step="0.01" required value="${w ? w.kg : ''}"></label><label>Дата<input id="kgD" type="date" max="${today()}" value="${today()}" required></label></div><button class="btn main">Записать</button></form>`)
  $('#wForm').onsubmit = e => { e.preventDefault(); const kg = +(+$('#kg').value).toFixed(2), d = $('#kgD').value; if (!(kg > 0) || !d) return; const p = pet(); p.weights = (p.weights || []).filter(x => x.d !== d).concat({ d, kg }).sort((a, b) => a.d.localeCompare(b.d)); box.close(); commit() }
}

function note() {
  const day = today(), d = peek(day)
  open('Заметка дня', `<form id="nForm"><textarea id="nText" maxlength="1000" placeholder="Плохо ел утром, вечером всё хорошо">${esc(d.note)}</textarea><button class="btn main">Сохранить</button></form>`)
  $('#nForm').onsubmit = e => { e.preventDefault(); dayOf(day).note = $('#nText').value.trim(); box.close(); commit() }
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
  open('Фото · ' + esc(pet().name), `<div class="frPrev">${ava(pet(), 140)}</div><p class="muted">Фото обрежется по кругу, поэтому лучше выбрать снимок, где мордочка в центре.</p><label class="btn main">Выбрать фото<input type="file" accept="image/*" id="ph" hidden></label>${pet().photo ? '<button class="btn ghost" id="phDel">Вернуть рисунок</button>' : ''}<p class="muted" id="phMsg"></p>`)
  $('#phDel')?.addEventListener('click', () => { delete pet().photo; box.close(); commit() })
  $('#ph').onchange = async e => {
    $('#phMsg').textContent = 'Загружаем…'
    try { pet().photo = await storePhoto(e.target.files[0], 900); box.close(); commit() } catch { $('#phMsg').textContent = 'Не получилось открыть это фото. Попробуй JPEG или PNG.' }
  }
}
function addMoment(text = '') {
  open('Новый момент', `<form id="mForm"><textarea id="mText" maxlength="600" required placeholder="Что произошло?">${esc(text)}</textarea><label>Дата<input id="mD" type="date" max="${today()}" value="${today()}"></label><label>Фото, если есть<input type="file" accept="image/*" id="mPh"></label><small id="mMsg"></small><button class="btn main">Сохранить</button></form>`)
  $('#mForm').onsubmit = async e => {
    e.preventDefault()
    const f = $('#mPh').files[0], m = { id: uid(), pet: pet().id, d: $('#mD').value || today(), text: $('#mText').value.trim() }
    if (!m.text) return
    if (f) { $('#mMsg').textContent = 'Загружаем фото…'; try { m.photo = await storePhoto(f, 1200) } catch { $('#mMsg').textContent = 'Фото не загрузилось, сохраняю без него.' } }
    S.moments.push(m); box.close(); route = 'together'; commit(); toast('+2 к дружбе')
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
    const w = lastWeight(p), ctx = `Питомец: ${SPECIES[p.species]}${p.breed ? ', порода: ' + p.breed : ''}${p.color ? ', окрас: ' + p.color : ''}${p.sex ? ', ' + (p.sex === 'f' ? 'девочка' : 'мальчик') : ''}${p.birth ? ', возраст ' + ageText(p.birth) : ''}${w ? ', вес ' + w.kg + ' кг' : ''}${p.notes ? '. Особенности: ' + p.notes : ''}${S.conditions.some(c => c.pet === p.id) ? '. Болезни: ' + S.conditions.filter(c => c.pet === p.id).map(c => (COND[c.kind] || COND.chronic)[0].toLowerCase() + ' — ' + c.name + (c.when ? ' (' + c.when + ')' : '')).join('; ') : ''}${p.diet?.food ? '. Корм: ' + p.diet.food : ''}.`
    try {
      const r = await caps.sample.json(`Ты заботливый помощник хозяина домашнего животного. ${ctx}\nВопрос хозяина: ${q}\nОтветь по-русски, коротко и практично, 3–8 предложений, без markdown. Ты не ветеринар и не ставишь диагнозов. Если вопрос описывает симптомы, при которых нужно срочно к врачу (отравление, кровь, судороги, затруднённое дыхание, вздутие живота, отказ от еды и воды дольше суток, травма), поставь urgent=true. Ответь только JSON {"answer":"текст","urgent":false}.`, { modelTier: 'default' })
      out.innerHTML = ''
      if (r?.urgent === true) { const wEl = document.createElement('p'); wEl.className = 'warn'; wEl.textContent = 'Похоже, это повод срочно обратиться к ветеринару.' + (p.vet ? ' Твоя клиника: ' + p.vet : ''); out.append(wEl) }
      const a = document.createElement('p'); a.className = 'answer'; a.textContent = typeof r?.answer === 'string' ? r.answer.slice(0, 3000) : 'Не получилось получить ответ. Попробуй переформулировать вопрос.'; out.append(a)
    } catch { out.innerHTML = '<p class="muted">Claude сейчас недоступен. Попробуй чуть позже.</p>' }
  }
}

// ---------- Telegram-бот ----------
// Страница не может обращаться к боту по сети, поэтому данные передаёт сам владелец:
// копирует строку «PETOS1.…» и вставляет её в чат. Формат разбирает petos/bot/bot.js.
const b64u = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const botItems = () => [...S.health.filter(h => h.due && S.pets.some(p => p.id === h.pet)).map(h => [S.pets.findIndex(p => p.id === h.pet), h.title, h.due, h.every || 0, h.id]),
  ...S.supplies.filter(x => supEnd(x) && S.pets.some(p => p.id === x.pet)).map(x => [S.pets.findIndex(p => p.id === x.pet), 'Заказать: ' + x.name, supOrder(x), 0, 'o' + x.id])].sort((a, b) => a[2].localeCompare(b[2]))
const syncMark = () => { let x = 5381; for (const ch of JSON.stringify([botItems(), S.pets.map(p => [p.name, p.birth]), S.owner.phone])) x = (x * 33 ^ ch.charCodeAt(0)) >>> 0; return String(x) }
function botPayload() {
  const o = S.owner, items = botItems()
  o.nonce ||= Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')
  let tz = 'UTC'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { }
  const make = () => 'PETOS1.' + b64u(JSON.stringify({ v: 1, n: o.nonce, o: o.name, p: o.phone.replace(/\D/g, ''), tz, pets: S.pets.map(p => ({ n: p.name, b: p.birth || '' })), h: items }))
  let text = make()
  while (text.length > 3800 && items.length) { items.pop(); text = make() }   // сообщение в Telegram — не длиннее 4096 знаков
  return text
}
async function botCode() {
  const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(S.owner.nonce + ':' + S.owner.phone.replace(/\D/g, '').slice(-10)))), b => b.toString(16).padStart(2, '0')).join('')
  return String(parseInt(hex.slice(0, 8), 16) % 1e6).padStart(6, '0')
}
function telegram() {
  const o = S.owner, clean = v => (/^(?:https?:\/\/)?(?:t\.me\/|@)?([A-Za-z0-9_]{5,32})\/?$/.exec(v.trim()) || [])[1] || ''
  open('Уведомления в Telegram', `<div class="stack">
  <p>Бот напомнит о процедурах и о том, что пора заказать расходники: за неделю, за день и в нужный день. Заодно он подтвердит твой номер.</p>
  <label>Имя бота<input id="tgBot" maxlength="60" placeholder="@имя_бота" value="${o.bot ? '@' + esc(o.bot) : ''}"></label>
  <ol class="steps">
    <li><a id="tgLink" class="btn ghost" target="_blank" rel="noopener">Открыть бота</a><br><small>В Telegram нажми «Запустить».</small></li>
    <li><button type="button" class="btn main" id="tgCopy">Скопировать данные для бота</button><br><small>Вставь скопированное сообщением в чат с ботом.</small><textarea id="tgDump" hidden readonly aria-label="Данные для бота"></textarea></li>
    <li>В чате нажми «Подтвердить номер». Бот пришлёт код из шести цифр.<form id="tgForm" class="row"><input id="tgCode" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required placeholder="Код" style="flex:1 1 120px"><button class="btn">Подтвердить</button></form></li>
  </ol>
  <p id="tgMsg" class="muted" aria-live="polite">${o.verified ? 'Номер ' + esc(o.phone) + ' подтверждён.' : ''}</p>
  <small>PetOS не может сам связаться с ботом. Когда добавишь или изменишь процедуры или запасы, скопируй данные и отправь их боту ещё раз.</small></div>`)
  const link = () => { const n = clean($('#tgBot').value), a = $('#tgLink'); if (n) a.href = 'https://t.me/' + n; else a.removeAttribute('href'); a.style.opacity = n ? 1 : .5; return n }
  link()
  $('#tgBot').oninput = () => { const n = link(); if (n !== o.bot) { o.bot = n; save() } }
  $('#tgLink').onclick = e => { if (!link()) { e.preventDefault(); $('#tgMsg').textContent = 'Сначала впиши имя бота, например @my_petos_bot.' } }
  $('#tgCopy').onclick = () => {
    if (!o.phone) { $('#tgMsg').textContent = 'Сначала укажи телефон в профиле.'; return }
    const text = botPayload(), ok = () => { $('#tgMsg').textContent = 'Скопировано. Теперь вставь это в чат с ботом.' }
    const manual = () => { const t = $('#tgDump'); t.hidden = false; t.value = text; t.select(); $('#tgMsg').textContent = 'Выдели текст в поле, скопируй и вставь в чат с ботом.' }
    o.synced = syncMark(); save()
    try { navigator.clipboard.writeText(text).then(ok, manual) } catch { manual() }
  }
  $('#tgForm').onsubmit = async e => {
    e.preventDefault()
    if (!o.nonce) { $('#tgMsg').textContent = 'Сначала скопируй данные и отправь их боту.'; return }
    try {
      if ($('#tgCode').value.trim() !== await botCode()) { $('#tgMsg').textContent = 'Код не подошёл. Проверь, что бот получил последние скопированные данные.'; return }
      o.verified = true; o.channel = 'telegram'; box.close(); commit(); toast('Номер подтверждён')
    } catch { $('#tgMsg').textContent = 'В этом окне не получилось проверить код.' }
  }
}

// Файлы: календарь .ics и резервная копия JSON.
async function deliver(filename, data, mime) {
  if (caps.downloads) { try { await caps.downloads.save({ filename, data, mimeType: mime }); return toast('Файл готов') } catch { } }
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
    const prev = S
    try {
      const d = JSON.parse(await e.target.files[0].text()); if (!d || !Array.isArray(d.pets)) throw 0
      S = { ...blank(), ...d }; migrate(); if (!S.pets.length) throw 0
      for (const r of ['today', 'health', 'care', 'together', 'pet']) { route = r; render() }   // пробная отрисовка всех вкладок: если копия ломает страницу, откатываемся
      box.close(); commit(); toast('Данные восстановлены')
    }
    catch { S = prev; route = 'pet'; render(); $('#rMsg').textContent = 'Это не похоже на копию PetOS. Текущие данные не тронуты.'; return }
  }
}

// ---------- прогулка с таймером ----------
setInterval(() => { const el = $('#timer'); if (!el || !S.walking) return; const s = Math.floor((Date.now() - S.walking.start) / 1000); el.textContent = (s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60) }, 1000)

// ---------- события ----------
const actions = {
  newPet: () => editPet('add'), editPet: () => editPet(false), addSup: () => supPick(),
  supStarter: () => { const p = pet(); if (sups(p).length) return; for (const [k, link] of STARTER) { const T = SUP[k]; S.supplies.push({ id: uid(), pet: p.id, kind: k, name: T.t, unit: T.unit, pack: T.pack, use: T.use || '', every: T.every || '', days: T.days || '', left: T.pack, at: today(), remind: !!T.remind, changed: today(), link, lead: 7 }) } commit(); toast('Добавлено. Поправь остатки и сроки под себя') }, addWalk: () => addWalk(), note, addHealth: () => healthForm(), addRecord: () => addRecord(), idForm, trackSetup, dietForm, addCond: () => condForm(), addWeight, photo, addMoment: () => addMoment(), ask, ics, restore, telegram, frame,
  startWalk: () => { S.walking = { pet: pet().id, start: Date.now() }; commit() },
  cancelWalk: () => { S.walking = null; commit() },
  stopWalk: () => { const w = S.walking, m = Math.max(1, Math.round((Date.now() - w.start) / 6e4)), t = new Date(w.start), p = S.pets.find(x => x.id === w.pet) || pet(); S.walking = null; const d = dayOf(iso(t), p); d.walks.push({ min: m, t: pad(t.getHours()) + ':' + pad(t.getMinutes()) }); commit(); toast('Прогулка ' + m + ' мин записана') },
  backup: () => deliver('PetOS-' + today() + '.json', JSON.stringify(S, null, 1), 'application/json'),
  delPet: () => { const p = pet(); open('Удалить ' + esc(p.name) + '?', `<p>Удалятся профиль, отметки, процедуры, расходники и моменты этого питомца. Перед этим можно сохранить копию.</p><button class="btn main" id="yes">Удалить</button>`); $('#yes').onclick = () => { S.pets = S.pets.filter(x => x !== p); S.health = S.health.filter(h => h.pet !== p.id); S.records = S.records.filter(r => r.pet !== p.id); S.conditions = S.conditions.filter(c => c.pet !== p.id); S.supplies = S.supplies.filter(x => x.pet !== p.id); S.moments = S.moments.filter(m => m.pet !== p.id); for (const k in S.days) delete S.days[k][p.id]; if (S.walking?.pet === p.id) S.walking = null; S.cur = S.pets[0]?.id || null; box.close(); route = 'today'; commit() } }
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return
  const ds = t.dataset
  if (ds.r) { route = ds.r; location.hash = ds.r; render(); scrollTo(0, 0) }
  else if (ds.go) { route = ds.go; location.hash = ds.go; render(); scrollTo(0, 0) }
  else if (ds.pet) { S.cur = ds.pet; commit() }
  else if (ds.act && actions[ds.act]) actions[ds.act]()
  else if (ds.mood) { const d = dayOf(today()); d.mood = d.mood === +ds.mood ? 0 : +ds.mood; commit() }
  else if (ds.delwalk) { dayOf(today()).walks.splice(+ds.delwalk, 1); commit() }
  else if (ds.hdone) healthDone(ds.hdone)
  else if (ds.hedit) healthForm(S.health.find(h => h.id === ds.hedit))
  else if (ds.rtype) recordForm(null, { type: ds.rtype, date: ds.rdate || today() })
  else if (ds.redit) { const r = S.records.find(x => x.id === ds.redit); if (r) recordForm(r) }
  else if (ds.radd) addRecord(ds.radd)
  else if (ds.calmode) { cals[ds.cal].mode = ds.calmode; render(); document.querySelector(`[data-cal="${ds.cal}"][data-calmode="${ds.calmode}"]`)?.focus() }
  else if (ds.calstep) { const cal = cals[ds.cal], n = +ds.calstep, d = asDate(cal.at); if (!n) { cal.at = today(); cal.sel = cal.mode === 'month' ? today() : '' } else { if (cal.mode === 'week') d.setDate(d.getDate() + 7 * n); else if (cal.mode === 'month') d.setMonth(d.getMonth() + n, 1); else d.setFullYear(d.getFullYear() + n, d.getMonth(), 1); cal.at = iso(d) } render(); document.querySelector(`[data-cal="${ds.cal}"][data-calstep="${ds.calstep}"]`)?.focus() }
  else if (ds.calday) { const cal = cals[ds.cal]; cal.sel = cal.sel === ds.calday ? '' : ds.calday; cal.at = ds.calday; render(); document.querySelector(`[data-cal="${ds.cal}"][data-calday="${ds.calday}"]`)?.focus() }
  else if (ds.calmonth) { cals[ds.cal].mode = 'month'; cals[ds.cal].at = ds.calmonth; render(); document.querySelector(`[data-cal="${ds.cal}"][data-calmode="month"]`)?.focus() }
  else if (ds.track) {
    if (!trackOpt(ds.track, ds.v) || !isDay(ds.d) || ds.d > today()) return
    const inBox = !!t.closest('#box'), inCal = !!t.closest('.cal')
    if (!inBox && !inCal && ds.d !== today()) return render()   // страница пережила полночь: карточка «сегодня» устарела
    const sel = `[data-track="${ds.track}"][data-v="${ds.v}"][data-d="${ds.d}"]`, idx = [...document.querySelectorAll(sel)].indexOf(t), tr = dayOf(ds.d).track ||= {}
    const urgent = () => trackAlerts(pet()).filter(a => a.level !== 'note').map(a => a.text), before = urgent(), top = t.getBoundingClientRect().top
    if (tr[ds.track] === ds.v) delete tr[ds.track]; else tr[ds.track] = ds.v
    save(); render()
    const fresh = urgent().filter(x => !before.includes(x))
    if (inBox) trackBox(ds.d, fresh)
    const again = document.querySelectorAll(sel)[idx]
    if (again) { again.focus({ preventScroll: true }); if (!inBox) scrollBy(0, again.getBoundingClientRect().top - top) }   // кнопка остаётся под пальцем, даже если сверху появилось предупреждение
    const say = $('#say')
    if (say && !inBox) { say.textContent = ''; if (fresh.length) setTimeout(() => { say.textContent = fresh.join(' ') }, 50) }
  }
  else if (ds.trackday) trackBox(ds.trackday)
  else if (ds.sedit) { const x = S.supplies.find(x => x.id === ds.sedit); if (x) supForm(x, null, ds.focus) }
  else if (ds.snew) supForm(null, ds.snew)
  else if (ds.sbuy) { const x = S.supplies.find(x => x.id === ds.sbuy); if (x) supBuy(x) }
  else if (ds.schange) { const x = S.supplies.find(x => x.id === ds.schange); if (x) { x.changed = today(); commit(); toast('Отмечено. Следующая замена — ' + fmt(supDue(x))) } }
  else if (ds.cedit) { const c = S.conditions.find(x => x.id === ds.cedit); if (c) condForm(c) }
  else if (ds.delw) { const p = pet(); p.weights = p.weights.filter(x => x.d !== ds.delw); commit() }
  else if (ds.delm) { S.moments = S.moments.filter(m => m.id !== ds.delm); commit() }
  else if (ds.idea) addMoment(ds.idea + '. ')
})
document.addEventListener('submit', e => {
  if (e.target.id !== 'ownerForm') return
  e.preventDefault(); readOwner(); commit(); toast('Сохранено')
})
// Наступил новый день, а страница открыта: перерисовываем, чтобы «сегодня» было сегодняшним
const freshen = () => { if (document.visibilityState !== 'hidden' && today() !== shownDay && !box.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && ![...main.querySelectorAll('input,textarea')].some(el => el.type === 'checkbox' ? el.checked !== el.defaultChecked : el.value !== el.defaultValue)) render() }
document.addEventListener('visibilitychange', freshen); addEventListener('focus', freshen); addEventListener('pageshow', freshen); setInterval(freshen, 60000)
addEventListener('hashchange', () => { const r = location.hash.slice(1); if (r && r !== route) { route = r; render() } })
addEventListener('claude:export', e => e.detail?.setRows?.('#main', S.moments.map(m => ({ Дата: m.d, Питомец: S.pets.find(p => p.id === m.pet)?.name || '', Момент: m.text }))))

boot()
}
