#!/usr/bin/env node
// Telegram-бот PetOS: подтверждает номер владельца и присылает напоминания о процедурах.
// Без зависимостей, нужен Node.js 18+. Запуск: BOT_TOKEN=123:ABC node bot.js
//
// PetOS не может обращаться к боту по сети, поэтому данные приходят сообщением:
// владелец копирует в приложении строку «PETOS1.…» и вставляет её в чат.
const fs = require('fs'), path = require('path'), crypto = require('crypto')

const TOKEN = process.env.BOT_TOKEN
if (!TOKEN) { console.error('Нужен токен бота: BOT_TOKEN=... node bot.js'); process.exit(1) }
const API = (process.env.TELEGRAM_API || 'https://api.telegram.org') + '/bot' + TOKEN
const FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json')
const TICK = +process.env.TICK_MS || 60000, POLL = process.env.POLL_SEC === undefined ? 50 : +process.env.POLL_SEC

// ---------- хранение ----------
// chats[id] = { owner, phone, tz, time, nonce, verifiedPhone, lastSent, pets: [{n, b}], items: [{id, pet, title, due, every}] }
let db = { offset: 0, chats: {} }
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) } } catch { }
const save = () => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE) }

// ---------- Telegram ----------
async function call(method, body) {
  const r = await fetch(API + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout((POLL + 20) * 1000) })
  const j = await r.json()
  if (!j.ok) throw Error(method + ': ' + j.description)
  return j.result
}
const send = (chat, text, extra) => call('sendMessage', { chat_id: chat, text, ...extra }).catch(e => { console.error(e.message); return null })

// ---------- даты ----------
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s))
const dayNum = k => Date.parse(k + 'T00:00:00Z') / 864e5
const addDays = (k, n) => new Date((dayNum(k) + n) * 864e5).toISOString().slice(0, 10)
const human = k => +k.slice(8) + ' ' + MONTHS[+k.slice(5, 7) - 1] + (k.slice(0, 4) === String(new Date().getFullYear()) ? '' : ' ' + k.slice(0, 4))
const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, l = m % 10; return m > 10 && m < 20 ? c : l === 1 ? a : l > 1 && l < 5 ? b : c }
const validTz = tz => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true } catch { return false } }
// Текущие дата и время в часовом поясе владельца
function localNow(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: validTz(tz) ? tz : 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

// ---------- данные из PetOS ----------
const last10 = s => String(s || '').replace(/\D/g, '').slice(-10)
// Код подтверждения: приложение считает его так же и сверяет. Это не секрет, а способ
// передать в PetOS, что бот проверил номер через Telegram.
const vcode = (nonce, phone) => String(parseInt(crypto.createHash('sha256').update(nonce + ':' + last10(phone)).digest('hex').slice(0, 8), 16) % 1e6).padStart(6, '0')
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : ''
// Сообщение пользователя — недоверенные данные: проверяем каждый тип и обрезаем длины.
function parsePayload(text) {
  const m = /PETOS1\.([A-Za-z0-9_-]{10,6000})/.exec(text || '')
  if (!m) return null
  let d
  try { d = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')) } catch { return null }
  if (!d || d.v !== 1 || !Array.isArray(d.pets) || !Array.isArray(d.h)) return null
  const pets = d.pets.slice(0, 20).map(p => ({ n: str(p?.n, 30) || 'Питомец', b: isDate(p?.b) ? p.b : '' }))
  const items = d.h.slice(0, 100).filter(h => Array.isArray(h) && isDate(h[2]) && str(h[1], 80))
    .map(h => ({ pet: Number.isInteger(h[0]) && pets[h[0]] ? h[0] : 0, title: str(h[1], 80), due: h[2], every: Number.isInteger(h[3]) && h[3] > 0 && h[3] <= 3650 ? h[3] : 0, id: str(h[4], 16).replace(/[^A-Za-z0-9]/g, '') || crypto.randomBytes(4).toString('hex') }))
  return { nonce: str(d.n, 32), owner: str(d.o, 40), phone: str(d.p, 16).replace(/\D/g, ''), tz: validTz(str(d.tz, 64)) ? str(d.tz, 64) : 'UTC', pets, items }
}

const petName = (c, i) => c.pets[i.pet]?.n || 'Питомец'
const itemLine = (c, i) => `${petName(c, i)}: ${i.title}`
function whenText(d) { return d < 0 ? `просрочено на ${-d} ${plural(-d, 'день', 'дня', 'дней')}` : d === 0 ? 'сегодня' : d === 1 ? 'завтра' : `через ${d} ${plural(d, 'день', 'дня', 'дней')}` }
function listText(c, limit = 10) {
  const today = localNow(c.tz).date, list = [...c.items].sort((a, b) => a.due.localeCompare(b.due)).slice(0, limit)
  return list.length ? list.map(i => `• ${human(i.due)} — ${itemLine(c, i)} (${whenText(dayNum(i.due) - dayNum(today))})`).join('\n') : 'Запланированных процедур нет.'
}
const contactKeyboard = { reply_markup: { keyboard: [[{ text: 'Подтвердить номер', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } }
const HELP = 'Команды:\n/list — ближайшие процедуры\n/time 09:00 — во сколько присылать напоминания\n/stop — удалить мои данные и отключить напоминания\n\nЧтобы обновить данные, скопируй их в PetOS (вкладка с кличкой питомца → «Уведомления в Telegram») и пришли сюда сообщением.'

// ---------- входящие ----------
async function onMessage(msg) {
  if (msg.chat?.type !== 'private') return
  const id = msg.chat.id, c = db.chats[id], text = msg.text || ''

  if (msg.contact) {
    if (!c) return send(id, 'Сначала пришли данные из PetOS: вкладка с кличкой питомца → «Уведомления в Telegram» → «Скопировать данные для бота».')
    if (msg.contact.user_id !== msg.from?.id) return send(id, 'Нужен твой собственный номер: нажми кнопку «Подтвердить номер».', contactKeyboard)
    if (!c.phone || last10(msg.contact.phone_number) !== last10(c.phone)) return send(id, 'Номер в Telegram не совпадает с номером в PetOS. Напоминания всё равно будут приходить в этот чат, но номер останется неподтверждённым. Исправь номер в профиле PetOS и пришли данные ещё раз.', { reply_markup: { remove_keyboard: true } })
    c.verifiedPhone = last10(c.phone)
    return send(id, `Номер подтверждён. Код для PetOS: ${vcode(c.nonce, c.phone)}\n\nВведи его в приложении, чтобы там тоже появилась отметка.`, { reply_markup: { remove_keyboard: true } })
  }

  const data = parsePayload(text)
  if (data) {
    const chat = db.chats[id] = { time: '09:00', ...c, ...data }
    if (chat.verifiedPhone !== last10(chat.phone)) delete chat.verifiedPhone
    const head = `Данные получены${chat.owner ? ', ' + chat.owner : ''}. Питомцев: ${chat.pets.length}, процедур с датой: ${chat.items.length}.\nНапоминания приходят в ${chat.time} (${chat.tz}): за неделю, за день и в день процедуры.\n\n${listText(chat, 5)}`
    if (chat.verifiedPhone) return send(id, head + `\n\nНомер уже подтверждён. Код для PetOS: ${vcode(chat.nonce, chat.phone)}`)
    return send(id, head + (chat.phone ? '\n\nОсталось подтвердить номер: нажми кнопку ниже.' : ''), chat.phone ? contactKeyboard : undefined)
  }
  if (/PETOS1\./.test(text)) return send(id, 'Не получилось прочитать данные. Скопируй их в PetOS ещё раз целиком и пришли одним сообщением.')

  const cmd = (/^\/([a-z]+)/.exec(text) || [])[1]
  if (cmd === 'start') return send(id, 'Привет! Я присылаю напоминания о прививках, обработках и визитах к ветеринару из PetOS.\n\n1. Открой PetOS: вкладка с кличкой питомца → «Уведомления в Telegram».\n2. Нажми «Скопировать данные для бота».\n3. Вставь скопированное сюда сообщением.')
  if (cmd === 'help') return send(id, HELP)
  if (!c) return send(id, 'Я пока не знаю твоих питомцев. Пришли данные из PetOS: вкладка с кличкой питомца → «Уведомления в Telegram» → «Скопировать данные для бота».')
  if (cmd === 'list') return send(id, listText(c))
  if (cmd === 'stop') { delete db.chats[id]; return send(id, 'Данные удалены, напоминаний больше не будет. Чтобы включить их снова, пришли данные из PetOS.', { reply_markup: { remove_keyboard: true } }) }
  if (cmd === 'time') {
    const t = /(\d{1,2})[:.](\d\d)/.exec(text) || /\s(\d{1,2})\s*$/.exec(text)
    if (!t || +t[1] > 23 || +(t[2] || 0) > 59) return send(id, 'Напиши время так: /time 09:00')
    c.time = String(t[1]).padStart(2, '0') + ':' + (t[2] || '00')
    return send(id, 'Буду присылать напоминания в ' + c.time + ' (' + c.tz + ').')
  }
  return send(id, HELP)
}

async function onCallback(q) {
  const id = q.message?.chat?.id, c = db.chats[id], m = /^done:(\w+)$/.exec(q.data || '')
  const item = c && m && c.items.find(i => i.id === m[1])
  if (!item) return call('answerCallbackQuery', { callback_query_id: q.id, text: 'Эта процедура уже отмечена или удалена.' }).catch(() => { })
  const today = localNow(c.tz).date
  let text
  if (item.every) { item.due = addDays(today, item.every); text = `Отмечено: ${itemLine(c, item)}. Следующий раз — ${human(item.due)}.` }
  else { c.items = c.items.filter(i => i !== item); text = `Отмечено: ${itemLine(c, item)}.` }
  await call('answerCallbackQuery', { callback_query_id: q.id, text: 'Готово' }).catch(() => { })
  return send(id, text + '\nНе забудь отметить это и в PetOS (раздел «Здоровье» или «Уход»), чтобы даты совпадали.')
}

// ---------- ежедневные напоминания ----------
// Раз в сутки, в выбранное время: за 7 дней, за день, в день процедуры; просрочку — три дня подряд, потом раз в неделю.
function digest(c, today) {
  const rows = c.items.map(i => [dayNum(i.due) - dayNum(today), i]).filter(([d]) => d === 7 || d === 1 || d === 0 || d < 0 && (d >= -3 || d % 7 === 0)).sort((a, b) => a[0] - b[0])
  const lines = rows.map(([d, i]) => `• ${itemLine(c, i)} — ${whenText(d)}${d > 0 ? ', ' + human(i.due) : ''}`)
  for (const p of c.pets) if (p.b && p.b.slice(5) === today.slice(5) && p.b < today) { const y = +today.slice(0, 4) - +p.b.slice(0, 4); lines.push(`• Сегодня день рождения: ${p.n}, ${y} ${plural(y, 'год', 'года', 'лет')}!`) }
  if (!lines.length) return null
  const buttons = rows.filter(([d]) => d <= 0).slice(0, 8).map(([, i]) => [{ text: 'Сделано: ' + itemLine(c, i).slice(0, 40), callback_data: 'done:' + i.id }])
  return { text: 'Напоминания PetOS\n\n' + lines.join('\n'), extra: buttons.length ? { reply_markup: { inline_keyboard: buttons } } : undefined }
}
async function tick() {
  let changed = false
  for (const [id, c] of Object.entries(db.chats)) {
    const now = localNow(c.tz)
    if (c.lastSent === now.date || now.time < (c.time || '09:00')) continue
    c.lastSent = now.date; changed = true
    const d = digest(c, now.date)
    if (d) await send(id, d.text, d.extra)
  }
  if (changed) save()
}

// ---------- запуск ----------
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function main() {
  console.log('PetOS bot запущен, чатов: ' + Object.keys(db.chats).length)
  setInterval(() => tick().catch(e => console.error(e.message)), TICK)
  for (; ;) {
    try {
      const updates = await call('getUpdates', { offset: db.offset, timeout: POLL, allowed_updates: ['message', 'callback_query'] })
      for (const u of updates) {
        db.offset = u.update_id + 1
        try { if (u.message) await onMessage(u.message); else if (u.callback_query) await onCallback(u.callback_query) } catch (e) { console.error(e.message) }
      }
      if (updates.length) { save(); await tick().catch(e => console.error(e.message)) }
    } catch (e) { console.error(e.message); await sleep(5000) }
  }
}
if (require.main === module) main()
module.exports = { parsePayload, vcode, digest }
