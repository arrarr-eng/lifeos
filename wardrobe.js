// Гардероб: добавление вещи по фото или ссылке, автораспознавание и карточка вещи.
// Подключается после looks.js и color.js и заменяет editPiece и collection.

// Подкатегории. cat — индекс в cats из looks.js (по нему собираются образы); 7 — вещь не участвует в образах.
const W_GROUPS = [
  ['Верх', 0, ['Футболка', 'Поло', 'Топ', 'Рубашка', 'Блузка', 'Свитер', 'Водолазка', 'Лонгслив', 'Толстовка', 'Кардиган', 'Майка', 'Боди', 'Спортивный верх']],
  ['Верхняя одежда', 2, ['Куртка', 'Пальто', 'Пуховик', 'Шуба', 'Тренч', 'Жакет', 'Жилет']],
  ['Низ', 1, ['Джинсы', 'Брюки', 'Леггинсы', 'Спортивные штаны', 'Шорты', 'Юбка', 'Мини-юбка', 'Юбка макси']],
  ['Полный образ', 5, ['Платье', 'Мини-платье', 'Макси-платье', 'Комбинезон', 'Костюм']],
  ['Обувь', 3, ['Кроссовки', 'Ботинки', 'Ботильоны', 'Сапоги', 'Туфли на каблуке', 'Балетки', 'Лоферы', 'Сандалии', 'Спортивная обувь', 'Тапочки']],
  ['Сумки', 4, ['Сумка', 'Рюкзак', 'Клатч']],
  ['Аксессуары', 6, ['Солнцезащитные очки', 'Очки', 'Шляпа', 'Кепка', 'Шапка', 'Берет', 'Платок', 'Аксессуар для волос', 'Часы', 'Ожерелье', 'Серьги', 'Кольцо', 'Браслет', 'Другие украшения', 'Ремень', 'Шарф', 'Перчатки', 'Галстук', 'Разное']],
  ['Бельё и прочее', 7, ['Купальник', 'Бюстгальтер', 'Нижнее бельё', 'Носки', 'Колготки', 'Домашняя одежда']]
]
const W_SUBCAT = Object.create(null)
for (const [, cat, subs] of W_GROUPS) for (const s of subs) W_SUBCAT[s] = cat

// Цвета: название, hex для проверки по палитре, группа оттенков (tones из looks.js), фон для узоров.
const W_COLORS = [
  ['Чёрный', '#111111', 0], ['Коричневый', '#84441f', 1], ['Бежевый', '#cfbd8f', 0], ['Серый', '#888888', 0], ['Светло-серый', '#d2d2d2', 0], ['Белый', '#ffffff', 0],
  ['Молочный', '#fffdf0', 0], ['Голубой', '#bcdcee', 2], ['Синий', '#1f33dd', 2], ['Тёмно-синий', '#14336a', 0], ['Бирюзовый', '#449a8f', 2], ['Мятный', '#7adccb', 2],
  ['Салатовый', '#a8ec9b', 3], ['Зелёный', '#48a655', 3], ['Оливковый', '#827f24', 1], ['Жёлтый', '#f8dd4e', 3], ['Оранжевый', '#f0a737', 3], ['Красный', '#dc352d', 3],
  ['Бордовый', '#74232f', 1], ['Розовый', '#f4b4b4', 1], ['Сиреневый', '#cdaee6', 2], ['Фуксия', '#c530cb', 3], ['Серебристый', '#a9a9a9', 0, 'linear-gradient(135deg,#f2f2f2,#8d8d8d 55%,#dcdcdc)'], ['Золотистый', '#b8a36c', 1, 'linear-gradient(135deg,#eadcae,#a08a52 55%,#dccb97)'],
  ['Леопард', '', 1, 'radial-gradient(circle at 30% 30%,#2a1a0e 0 12%,transparent 13%),radial-gradient(circle at 70% 55%,#2a1a0e 0 11%,transparent 12%),radial-gradient(circle at 35% 78%,#2a1a0e 0 10%,transparent 11%),#d9b382'],
  ['Тигр', '', 1, 'repeating-linear-gradient(110deg,#d98a2b 0 6px,#2a1a0e 6px 9px)'],
  ['Зебра', '', 0, 'repeating-linear-gradient(110deg,#fff 0 5px,#111 5px 9px)'],
  ['Камуфляж', '', 1, 'radial-gradient(circle at 25% 30%,#4c5b3a 0 22%,transparent 23%),radial-gradient(circle at 70% 65%,#6b7551 0 24%,transparent 25%),#8a8f6c'],
  ['Камуфляж серый', '', 0, 'radial-gradient(circle at 25% 30%,#222 0 22%,transparent 23%),radial-gradient(circle at 70% 65%,#fff 0 24%,transparent 25%),#8d8d8d'],
  ['Разноцветный', '', 3, 'conic-gradient(#f33,#fd3,#5e5,#3dd,#44f,#e3e,#f33)']
]
const W_MATERIALS = [
  ['Хлопок', '#ece9e1'], ['Полиэстер', '#3f6fb4'], ['Нейлон', '#8d9992'], ['Деним', '#3b5a80'], ['Шерсть', '#7c7c7c'], ['Кашемир', '#cdbca8'], ['Шёлк', '#a51f38'], ['Лён', '#cdbfae'],
  ['Вискоза', '#b9a7c4'], ['Трикотаж', '#b7a99a'], ['Эластан', '#1c1c1c'], ['Акрил', '#8a6243'], ['Кожа', '#8a4b2f'], ['Экокожа', '#5b3a2c'], ['Замша', '#9a7250'], ['Мех', '#5a4030'],
  ['Искусственный мех', '#7a6654'], ['Бархат', '#4b2343'], ['Атлас', '#d9b7a6'], ['Твид', '#8c8474'], ['Пух', '#f0ebe0'], ['Металл', '#b5b5b5'], ['Другое', '#d8cdd4']
]
const W_SEASONS = ['Весна', 'Лето', 'Осень', 'Зима']

const wColor = name => W_COLORS.find(c => c[0] === name)
const wSwatch = c => `<span class="wSw" style="background:${c[3] || c[1]}" title="${esc(c[0])}"></span>`
const wOwn = id => closet.items.find(x => x.id === id)
const wCheck = () => '<span class="wTick">' + ic('check') + '</span>'

// Сезоны → старое поле temp, по которому фильтруются образы.
function wTemp(seasons) {
  if (!seasons?.length || seasons.length > 2) return 0
  if (seasons.every(s => s === 3)) return 1
  if (seasons.every(s => s === 1)) return 3
  if (seasons.every(s => s === 0 || s === 2)) return 2
  return 0
}
function wSeasons(x) { return x.seasons || [[], [3], [0, 2], [1]][x.temp || 0] }

// Фото вещей запрашиваются один раз за сеанс.
const wPics = new Map()
const _picture = picture
picture = function (id, data) {
  if (data !== undefined) { wPics.delete(id); return _picture(id, data) }
  if (!wPics.has(id)) wPics.set(id, _picture(id).catch(e => { wPics.delete(id); throw e }))
  return wPics.get(id)
}

/* ---------- добавление ---------- */

function addPiece() {
  openBox('Новая вещь', `<button class="wDrop" id="wPick">${ic('dress')}<b>Выбрать фото</b><small>Одно или несколько. Лучше всего — вещь на светлом фоне.</small></button>
<input hidden type="file" id="wFiles" accept="image/*" multiple>
<label>Ссылка на вещь<input type="url" id="wUrl" inputmode="url" placeholder="https://"></label>
${(aiAvailable||webSearchAvailable)?'<label><input id="wAI" type="checkbox"> Разрешить отправку фото или публичной ссылки в OpenAI для распознавания</label>':''}<small>Есть и ссылка, и фото? Сначала вставь ссылку, потом выбери фото. Ссылка сохранится в карточке. При подключённом веб-поиске можно попытаться найти название, бренд и цену. Не добавляй приватные ссылки с токенами. Картинку с сайта загрузить нельзя — добавь снимок или скриншот товара.</small>
<small id="wMsg" role="status"></small>
<button class="primary" id="wGo">Добавить по ссылке</button>
<div class="row wAlt"><button class="soft" onclick="wBlank()">Заполнить вручную</button><button class="soft" onclick="gridImport()">Скриншот сетки Fits</button></div>`)
  const url = () => $('#wUrl').value.trim()
  const bad = () => { if (url() && !urlOk(url())) { $('#wMsg').textContent = 'Проверь ссылку: она должна начинаться с https://'; return true } }
  $('#wPick').onclick = () => { if (!bad()) $('#wFiles').click() }
  $('#wFiles').onchange = e => { if (e.target.files.length) wAdd([...e.target.files], url(), $('#wAI')?.checked) }
  $('#wGo').onclick = () => { if (bad()) return; if (!url()) return $('#wMsg').textContent = 'Вставь ссылку или выбери фото.'; wAdd([], url(), $('#wAI')?.checked) }
}

function wBlank() {
  const item = wNew()
  closet.items.push(item); demo = false; syncState(); piece(item.id)
}
function wNew(extra) { return { id: crypto.randomUUID(), name: 'Новая вещь', cat: 7, tone: 0, ctx: 0, temp: 0, status: 0, added: today(), ...extra } }

async function wAdd(files, url, useAI=false) {
  files = files.slice(0, 10)
  const jobs = files.length ? files : [null], made = []
  let failed = 0
  openBox('Добавляю', '<div class="wBusy"><img id="wPrev" alt="" hidden><p id="wStage" role="status">Готовлю…</p></div>')
  const stage = t => { const el = $('#wStage'); if (el) el.textContent = t }
  for (const [n, file] of jobs.entries()) {
    const count = jobs.length > 1 ? ' · ' + (n + 1) + ' из ' + jobs.length : ''
    const item = wNew(url && jobs.length === 1 ? { url } : {})
    let blob = null
    if (file) {
      try {
        stage('Сохраняю фото' + count)
        const data = crop(await fileImage(file))
        if ($('#wPrev')) { $('#wPrev').src = data; $('#wPrev').hidden = false }
        await picture(item.id, data); item.img = true
        blob = await (await fetch(data)).blob()
      } catch { failed++; continue }
    }
    closet.items.push(item); demo = false; made.push(item); syncState()
    stage((file ? 'Определяю вещь, цвет и материал' : 'Ищу вещь по ссылке') + count)
    const info = useAI ? await wRecognize(blob, item.url) : null
    wApply(item, info)
    if (!info && file) await wLocalColor(item, file)
    syncState()
  }
  if (!made.length) { openBox('Не получилось', '<p>Не удалось сохранить фото. Попробуй JPEG или PNG.</p><button class="primary" onclick="addPiece()">Попробовать ещё раз</button>'); return }
  filter = -1; view = 1; lockId = ''
  if (made.length === 1) { render(); piece(made[0].id) }
  else { modal.close(); render(); notify('Добавлено вещей — ' + made.length + (failed ? '. Не сохранилось — ' + failed : '') + '. Открой карточку, чтобы проверить.') }
}

// Спрашиваем Claude: по фото — что это за вещь, по ссылке — название, бренд и цену.
async function wRecognize(blob, url) {
  let s = null, lim = null
  try { s = (await window.__lifeCaps)?.sample; lim = s ? await s.limits?.() : null } catch { }
  if (!s) return null
  const lists = `Категории: ${Object.keys(W_SUBCAT).join(', ')}.
Цвета: ${W_COLORS.map(c => c[0]).join(', ')}.
Материалы: ${W_MATERIALS.map(m => m[0]).join(', ')}.
Сезоны: ${W_SEASONS.join(', ')}.`
  const shape = `"name":"короткое название по-русски, 2–4 слова, первое слово с заглавной буквы","category":"одно значение из списка категорий","colors":["1–2 значения из списка цветов, основной первым"],"hex":"#rrggbb основного цвета вещи","materials":["0–2 значения из списка материалов"],"seasons":["когда это носят, значения из списка сезонов"],"brand":"бренд или пустая строка"`
  const out = {}
  if (blob && lim?.images === true) {
    try {
      const r = await s.json(`На фото вещь для гардероба: одежда, обувь или аксессуар. Если вещей несколько, опиши самую заметную. Материал называй, только если он уверенно виден, бренд — только если виден логотип или надпись. Ответь только JSON без пояснений: {${shape}}.
${lists}`, { images: [blob], modelTier: 'default' })
      if (r && typeof r === 'object') Object.assign(out, r, { source: 'photo' })
    } catch { }
  }
  if (url && lim?.webSearch) {
    try {
      const publicURL=new URL(url);publicURL.search='';publicURL.hash='';if(publicURL.protocol!=='https:'||publicURL.username||publicURL.password)throw Error('link');
      const r = await s.json(`Найди в интернете страницу товара по ссылке ${publicURL.href}. Это вещь для гардероба. Ничего не выдумывай: чего нет на странице или в результатах поиска, оставь пустым. Если товар найти не удалось, верни {"found":false}. Иначе ответь только JSON без пояснений: {"found":true,${shape},"price":"цена с валютой, как на сайте, или пустая строка"}.
${lists}`, { webSearch: true, modelTier: 'default' })
      if (r?.found) {
        // Цвет по фото точнее описания на сайте; название, бренд и цена — наоборот.
        for (const k of ['name', 'brand', 'price']) if (r[k]) out[k] = r[k]
        for (const k of ['category', 'colors', 'hex', 'materials', 'seasons']) if (out[k] == null || out[k].length === 0) out[k] = r[k]
        out.source = out.source || 'link'; out.sources=r.sources
      } else if (!out.source) out.missed = true
    } catch { }
  }
  return out.source || out.missed ? out : null
}

// Ответ Claude — недоверенные данные: берём только значения из своих списков и обрезаем строки.
function wApply(item, info) {
  if (!info) return
  const text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : ''
  const list = v => Array.isArray(v) ? v.filter(s => typeof s === 'string') : []
  if (info.missed) { item.auto = 'missed'; return }
  if (text(info.name, 90)) item.name = text(info.name, 90)
  if (Object.hasOwn(W_SUBCAT, info.category)) { item.sub = info.category; item.cat = W_SUBCAT[info.category] }
  const colors = list(info.colors).filter(wColor).slice(0, 3)
  if (colors.length) { item.colors = colors; item.tone = wColor(colors[0])[2]; item.hex = wColor(colors[0])[1] }
  if (/^#[0-9a-f]{6}$/i.test(info.hex || '')) item.hex = info.hex.toLowerCase()
  const mats = list(info.materials).filter(m => W_MATERIALS.some(x => x[0] === m)).slice(0, 3)
  if (mats.length) item.materials = mats
  const seasons = [...new Set(list(info.seasons).map(s => W_SEASONS.indexOf(s)).filter(i => i >= 0))].sort()
  if (seasons.length) { item.seasons = seasons; item.temp = wTemp(seasons) }
  if (text(info.brand, 60)) item.brand = text(info.brand, 60)
  if (text(info.price, 40)) item.price = text(info.price, 40)
  item.auto = info.source
  if(Array.isArray(info.sources))item.sources=info.sources.filter(x=>typeof x==='string'&&urlOk(x)).slice(0,4)
}

// Без Claude определяем хотя бы цвет: средний по центру кадра, ближайший из списка.
async function wLocalColor(item, file) {
  try {
    const hex = await photoHex(file)
    const best = W_COLORS.filter(c => c[1] && !c[3]).reduce((m, c) => { const d = dE(hex, c[1]); return d < m.d ? { d, c } : m }, { d: 1e9, c: null }).c
    item.hex = hex; item.colors = [best[0]]; item.tone = best[2]; item.auto = 'color'
  } catch { }
}

/* ---------- карточка вещи ---------- */

const W_AUTO = {
  photo: 'Заполнено автоматически по фото. Проверь категорию, цвет и материал.',
  link: 'Заполнено автоматически по ссылке. Проверь данные и добавь фото.',
  color: 'Цвет определён по фото. Остальное заполни вручную: распознавание сейчас недоступно.',
  missed: 'По ссылке ничего не нашлось. Заполни карточку вручную.'
}

function piece(id) {
  const x = wOwn(id); if (!x) return
  const colors = (x.colors || []).map(wColor).filter(Boolean)
  const seasons = wSeasons(x)
  const row = (act, label, value) => `<button class="wRow" data-act="${act}"><span>${label}</span><span class="wVal">${value}</span><i>›</i></button>`
  openBox('Моя вещь', `<div class="wHero">${x.img ? `<img data-picture="${x.id}" alt="">` : `<span class="noimg">${ic('dress')}Нет фото</span>`}</div>
<button class="soft wPhotoBtn" id="wNewPic">${x.img ? 'Заменить фото' : 'Добавить фото'}</button><input hidden type="file" id="wPic" accept="image/*">
${W_AUTO[x.auto] ? `<p class="wNote">${W_AUTO[x.auto]}</p>` : ''}
<label>Название<input id="wName" maxlength="90" value="${esc(x.name || '')}"></label>
<div class="wList">
${row('cat', 'Категория', esc(x.sub || cats[x.cat] || 'Выбрать'))}
${row('color', 'Цвет', colors.length ? colors.map(wSwatch).join('') + '<em>' + esc(colors.map(c => c[0]).join(', ')) + '</em>' : x.hex ? `<span class="wSw" style="background:${esc(x.hex)}"></span>` : 'Выбрать')}
${row('mat', 'Материал', esc((x.materials || []).join(', ') || 'Выбрать'))}
${row('season', 'Сезон', esc(seasons.map(i => W_SEASONS[i]).join(' · ') || 'Любой'))}
</div>
<div class="wList wForm">
<label>Бренд<input id="wBrand" maxlength="60" value="${esc(x.brand || '')}" placeholder="Добавить бренд"></label>
<label>Теги<input id="wTags" maxlength="120" value="${esc((x.tags || []).join(', '))}" placeholder="Через запятую: офис, отпуск"></label>
<label>Ссылка<input type="url" id="wLink" inputmode="url" value="${esc(x.url || '')}" placeholder="https://"></label>
<div class="wTwo"><label>Цена<input id="wPrice" maxlength="40" value="${esc(x.price || '')}" placeholder="12 990 ₽"></label><label>Дата покупки<input type="date" id="wBought" value="${esc(x.bought || x.boughtOn || '')}"></label></div>
<label>Заметка<textarea id="wMemo" maxlength="600" placeholder="Добавить заметку…">${esc(x.memo || '')}</textarea></label>
</div>
${x.url && urlOk(x.url) ? storeLink(x.url, 'Открыть страницу товара') : ''}
${x.sources?.length?'<small>Источники поиска: '+x.sources.map((link,i)=>storeLink(link,'Источник '+(i+1))).join(' · ')+'</small>':''}
<details class="wMore"><summary>Для подбора образов</summary><div class="stack">
<div class="fields">${field('Состояние', 'wStatus', cond, x.status)}${field('Осадки','wRain',['Не указано','Беречь от дождя','Подходит для дождя'],x.rain||0)}</div>
<fieldset class="wardrobeContexts"><legend>Куда подходит вещь</legend>${contexts.map((label,i)=>`<label><input type="checkbox" name="wearContext" value="${i}" ${garmentContexts(x).includes(i)?'checked':''}> ${label}</label>`).join('')}</fieldset>
${field('Крой', 'wCut', cuts, x.cut || 0)}
<label>Проверить состояние<input type="date" id="wReview" value="${esc(x.reviewOn||'')}"></label>
<small>Носила: ${wearStats(x,closet.worn).count} раз${wearStats(x,closet.worn).last?' · '+fmt(wearStats(x,closet.worn).last):''}</small>
${hexField(x)}
</div></details>
<small id="wWarn" role="status"></small>
<button class="primary" id="wLook">Создать образ с этой вещью</button>
<button id="wDel">Удалить вещь</button>`)
  paint()
  const edited = () => { delete x.auto; syncState() }
  const bind = (sel, prop, fn = v => v.trim()) => { $(sel).onchange = e => { x[prop] = fn(e.target.value); edited() } }
  $('#wName').onchange = e => { const v = e.target.value.trim(); if (v) { x.name = v; edited() } else e.target.value = x.name }
  bind('#wBrand', 'brand'); bind('#wPrice', 'price'); bind('#wBought', 'bought'); bind('#wMemo', 'memo')
  bind('#wTags', 'tags', v => [...new Set(v.split(',').map(t => t.trim()).filter(Boolean))].slice(0, 12))
  bind('#wRain', 'rain', Number); bind('#wReview','reviewOn');
  document.querySelectorAll('input[name=wearContext]').forEach(e=>e.onchange=()=>{if(e.checked)document.querySelectorAll('input[name=wearContext]').forEach(o=>{if(o!==e&&(+e.value===0||+o.value===0))o.checked=false});x.contexts=[...document.querySelectorAll('input[name=wearContext]:checked')].map(e=>+e.value);if(!x.contexts.length)x.contexts=[0];x.ctx=x.contexts[0];edited()}); bind('#wStatus', 'status', Number); bind('#wCut', 'cut', Number)
  $('#wLink').onchange = e => {
    const v = e.target.value.trim()
    if (v && !urlOk(v)) return $('#wWarn').textContent = 'Ссылка должна начинаться с https://'
    $('#wWarn').textContent = ''; x.url = v; edited()
  }
  const hex = () => { x.hex = $('#hexOn').checked ? $('#hex').value : ''; hexVerdict(); edited() }
  $('#hex').onchange = () => { $('#hexOn').checked = true; hex() }
  $('#hexOn').onchange = hex
  document.querySelectorAll('.hexBox .sw').forEach(b => b.addEventListener('click', hex))
  hexVerdict()
  for (const b of document.querySelectorAll('.wRow')) b.onclick = () => ({ cat: wPickCat, color: wPickColor, mat: wPickMat, season: wPickSeason })[b.dataset.act](x)
  $('#wNewPic').onclick = () => $('#wPic').click()
  $('#wPic').onchange = async e => {
    const f = e.target.files[0]; if (!f) return
    try { await picture(x.id, crop(await fileImage(f))); x.img = true; edited(); piece(id) }
    catch { $('#wWarn').textContent = 'Не удалось сохранить фото. Попробуй JPEG или PNG.' }
  }
  $('#wLook').onclick = () => {
    if (x.cat === 7) return $('#wWarn').textContent = 'Эта категория не участвует в образах.'
    lockId = id; demo = false; version++; modal.close(); switchView(0); notify('Образы собраны вокруг этой вещи')
  }
  $('#wDel').onclick = () => openBox('Удалить вещь?', `<p>${esc(x.name)}</p><button class="primary" onclick="dropPiece('${id}')">Удалить из гардероба</button><button class="soft" onclick="piece('${id}')">Оставить</button>`)
}

// Списки выбора. «Готово» сохраняет и возвращает в карточку.
function wSheet(x, title, body, apply) {
  openBox(title, body + '<div class="row wDone"><button class="soft" id="wClear">Очистить выбор</button><button class="primary" id="wOk">Готово</button></div>')
  const chosen = () => [...document.querySelectorAll('.wOpt[aria-pressed=true]')].map(b => b.dataset.v)
  document.querySelectorAll('.wOpt').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'))
  $('#wClear').onclick = () => document.querySelectorAll('.wOpt').forEach(b => b.setAttribute('aria-pressed', false))
  $('#wOk').onclick = () => { apply(chosen()); delete x.auto; syncState(); piece(x.id) }
  const q = $('#wFind')
  if (q) q.oninput = () => {
    const s = q.value.trim().toLowerCase()
    document.querySelectorAll('.wOpt').forEach(b => b.hidden = !b.dataset.v.toLowerCase().includes(s))
    document.querySelectorAll('.wGroup').forEach(g => g.hidden = ![...g.querySelectorAll('.wOpt')].some(b => !b.hidden))
  }
}
const wOpt = (value, on, inner) => `<button class="wOpt" data-v="${esc(value)}" aria-pressed="${!!on}">${inner}${wCheck()}</button>`

function wPickCat(x) {
  openBox('Категория', `<input id="wFind" type="search" placeholder="Поиск категории" aria-label="Поиск категории">${W_GROUPS.map(([g, , subs]) => `<div class="wGroup"><h3>${g}</h3>${subs.map(s => wOpt(s, x.sub === s, `<span>${s}</span>`)).join('')}</div>`).join('')}<button class="soft" id="wBack">Назад</button>`)
  $('#wBack').onclick = () => piece(x.id)
  document.querySelectorAll('.wOpt').forEach(b => b.onclick = () => { x.sub = b.dataset.v; x.cat = W_SUBCAT[x.sub]; delete x.auto; syncState(); piece(x.id) })
  $('#wFind').oninput = e => {
    const s = e.target.value.trim().toLowerCase()
    document.querySelectorAll('.wOpt').forEach(b => b.hidden = !b.dataset.v.toLowerCase().includes(s))
    document.querySelectorAll('.wGroup').forEach(g => g.hidden = ![...g.querySelectorAll('.wOpt')].some(b => !b.hidden))
  }
}
function wPickColor(x) {
  wSheet(x, 'Цвет', `<div class="wColors">${W_COLORS.map(c => `<button class="wOpt" data-v="${c[0]}" aria-pressed="${(x.colors || []).includes(c[0])}" aria-label="${c[0]}" title="${c[0]}" style="background:${c[3] || c[1]}"></button>`).join('')}</div><small>До трёх цветов. Первый в списке считается основным.</small>`, names => {
    // порядок: сначала уже выбранные, потом новые — основной цвет не меняется случайно
    const keep = (x.colors || []).filter(n => names.includes(n)), all = [...keep, ...names.filter(n => !keep.includes(n))].slice(0, 3)
    x.colors = all
    if (all.length) { const c = wColor(all[0]); x.tone = c[2]; if (c[1] && all[0] !== keep[0]) x.hex = c[1] }
  })
}
function wPickMat(x) {
  wSheet(x, 'Материал', `<input id="wFind" type="search" placeholder="Поиск материала" aria-label="Поиск материала"><div class="wGroup">${W_MATERIALS.map(m => wOpt(m[0], (x.materials || []).includes(m[0]), `<span class="wSw sq" style="background:${m[1]}"></span><span>${m[0]}</span>`)).join('')}</div>`, names => { x.materials = names.slice(0, 4) })
}
function wPickSeason(x) {
  const now = wSeasons(x)
  wSheet(x, 'Сезон', `<div class="wGroup">${W_SEASONS.map((s, i) => wOpt(String(i), now.includes(i), `<span>${s}</span>`)).join('')}</div><small>Без выбора вещь подходит для любой погоды.</small>`, v => { x.seasons = v.map(Number).sort(); x.temp = wTemp(x.seasons) })
}

/* ---------- замены в стилисте ---------- */

editPiece = function (id) { return wOwn(id) ? piece(id) : addPiece() }

const _dropPiece = dropPiece
dropPiece = function (id) { wPics.delete(id); _dropPiece(id) }

collection = function () {
  const groups = ['Все', ...cats, 'Прочее']
  const items = closet.items.filter(x => (filter < 0 || x.cat === filter) && (!statusFilter || checkDue(x,today()) === (statusFilter===1?'review':'replace')))
  const line = x => [x.sub || cats[x.cat], x.brand].filter(Boolean).join(' · ')
  $('#sty').innerHTML = `<div class="card"><div class="row"><h2>Мои вещи · ${closet.items.length}</h2><button class="primary" onclick="addPiece()">＋ Добавить</button></div>
<p class="space">Добавь фото или ссылку — Life OS определит примерный цвет; при подключённом ИИ и согласии — также категорию и материал. В карточке всё можно поправить.</p>
${closet.items.length ? `<div class="fields"><label>Состояние<select onchange="statusFilter=+this.value;stylist()">${options(["Все вещи","Проверить","Заменить"],statusFilter)}</select></label></div><input id="wSearch" type="search" placeholder="Поиск по названию, бренду, тегам" aria-label="Поиск по гардеробу">
<div class="wChips">${groups.map((g, i) => closet.items.some(x => i === 0 || x.cat === i - 1) ? `<button class="${filter === i - 1 ? 'chosen' : ''}" onclick="filter=${i - 1};stylist()">${g}</button>` : '').join('')}</div>` : ''}
<div class="catalog">${items.map(x => `<button onclick="editPiece('${x.id}')" data-q="${esc([x.name, x.sub, x.brand, ...(x.tags || []), ...(x.colors || []), ...(x.materials || [])].filter(Boolean).join(' ').toLowerCase())}">${photo(x)}<span>${esc(x.name)}</span><small>${esc(line(x))}${checkDue(x,today()) ? ' · ' + (checkDue(x,today())==='review'?'Проверить':'Заменить') : ''} · Носила: ${wearStats(x,closet.worn).count}</small></button>`).join('')}<button class="new" onclick="addPiece()">＋ Добавить вещь</button></div>
${closet.items.length ? '<button class="primary" onclick="demo=false;lockId=\'\';switchView(0)">Составить образы</button>' : ''}</div>`
  const q = $('#wSearch')
  if (q) q.oninput = () => { const s = q.value.trim().toLowerCase(); document.querySelectorAll('.catalog [data-q]').forEach(b => b.hidden = !b.dataset.q.includes(s)) }
}

// Закрыли карточку — обновляем гардероб под ней.
modal.addEventListener('close', () => { if (tab === 4 && view === 1 && !$('header').hidden) setTimeout(() => { if (!modal.open) stylist() }) })
