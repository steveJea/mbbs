/* Pure helpers for the community board. No network, no secrets. */

export const PAGE_SIZE = 20

export const STAGING_GAME_URL = 'https://vr-tcg-staging.notcold.workers.dev/'

export const FALLBACK_GAME = {
  id: 'abyssgate',
  name: '어비스게이트',
  sort: 10,
  active: true,
}

export const FALLBACK_BOARDS = [
  { slug: 'free', name_ko: '자유게시판', sort: 10, is_private: false },
  { slug: 'story', name_ko: '캐릭터 스토리', sort: 15, is_private: false },
  { slug: 'guide', name_ko: '스토리공략 공유', sort: 20, is_private: false },
  { slug: 'bug', name_ko: '오류 제보', sort: 30, is_private: false },
  { slug: 'feedback', name_ko: '유저 의견', sort: 40, is_private: false },
  { slug: 'inquiry', name_ko: '기타 문의', sort: 50, is_private: true },
]

export const STORY_BOARD_SLUG = 'story'
export const STORY_TAKEN_COPY = '이미 등록된 캐릭터예요'
export const LIVE_CARD_ORIGIN = 'https://tcg.mbbs.kr'
export const LIVE_CARD_CSV = LIVE_CARD_ORIGIN + '/data/cards.csv'
export const LIVE_NPC_CARD_CSV = LIVE_CARD_ORIGIN + '/data/npc_cards.csv'

const GRADES = {
  NORMAL: { code: 'N', ko: '노멀', css: 'n' },
  RARE: { code: 'R', ko: '레어', css: 'r' },
  'HIGH RARE': { code: 'HR', ko: '하이 레어', css: 'hr' },
  'SUPER RARE': { code: 'SR', ko: '슈퍼 레어', css: 'sr' },
  'ULTRA RARE': { code: 'UR', ko: '울트라 레어', css: 'ur' },
  'MYTHIC RARE': { code: 'MR', ko: '미식 레어', css: 'mr' },
  'LEGENDARY RARE': { code: 'LR', ko: '레전더리 레어', css: 'lr' },
}

const CLASS_CSS = {
  FIRE: 'fire',
  WIND: 'wind',
  ICE: 'ice',
  DARK: 'dark',
  LIGHT: 'light',
  ABYSS: 'abyss',
  VOID: 'void',
}

const ROLES = {
  CHARGE: '돌격',
  CRUSH: '분쇄',
  DEFENSE: '방어',
  SUPPORT: '지원',
  DISTURB: '교란',
  FASCINATION: '매혹',
  OVERWHELMING: '압도',
  FURIOUS: '격노',
  PHENOMENAL: '경이',
  EXTERMINATE: '섬멸',
}

export const IMAGE_TYPES = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_IMAGES = 4

const SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/
const OAUTH_KEYS = ['code', 'state', 'error', 'error_description', 'error_code']

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]))
}

export function parseCommunityPath(pathname) {
  let path = String(pathname || '/')
  try {
    path = decodeURIComponent(path)
  } catch {
    return { name: 'missing' }
  }
  path = path.split('?')[0].split('#')[0]
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  if (path === '/community' || path === '/community.html' || path === '/community/index.html') {
    return { name: 'home' }
  }
  if (!path.startsWith('/community/')) return { name: 'missing' }
  const parts = path.slice('/community/'.length).split('/').filter(Boolean)
  if (parts.length === 1 && parts[0] === 'index.html') return { name: 'home' }
  if (parts.length > 4 || parts.some((part) => part.length > 80)) return { name: 'missing' }
  const [gameId, boardSlug, third, fourth] = parts
  if (!gameId || !SLUG.test(gameId)) return { name: 'missing' }
  if (!boardSlug) return { name: 'game', gameId }
  if (!SLUG.test(boardSlug)) return { name: 'missing' }
  if (!third) return { name: 'board', gameId, boardSlug }
  if (third === 'write' && !fourth) return { name: 'write', gameId, boardSlug }
  if (!/^[1-9]\d*$/.test(third)) return { name: 'missing' }
  const postId = Number(third)
  if (!Number.isSafeInteger(postId)) return { name: 'missing' }
  if (!fourth) return { name: 'post', gameId, boardSlug, postId }
  if (fourth === 'edit') return { name: 'edit', gameId, boardSlug, postId }
  return { name: 'missing' }
}

export function pageFromSearch(search, key = 'page') {
  const params = new URLSearchParams(typeof search === 'string' ? search : '')
  const raw = params.get(key) || ''
  if (!/^[1-9]\d*$/.test(raw)) return 1
  const page = Number(raw)
  if (!Number.isSafeInteger(page) || page > 500) return 1
  return page
}

export function returnUrl(href) {
  const url = new URL(href)
  for (const key of OAUTH_KEYS) url.searchParams.delete(key)
  url.hash = ''
  const qs = url.searchParams.toString()
  return url.origin + url.pathname + (qs ? '?' + qs : '')
}

export function withPage(path, page, key = 'page') {
  const url = new URL(path, 'https://mbbs.kr')
  if (!page || page <= 1) url.searchParams.delete(key)
  else url.searchParams.set(key, String(page))
  return url.pathname + url.search
}

export function gamePath(gameId) {
  return '/community?game=' + encodeURIComponent(gameId)
}

export function boardPath(gameId, boardSlug) {
  return gamePath(gameId) + '&board=' + encodeURIComponent(boardSlug)
}

export function postPath(gameId, boardSlug, postId) {
  return boardPath(gameId, boardSlug) + '&post=' + encodeURIComponent(String(postId))
}

export function writePath(gameId, boardSlug) {
  return boardPath(gameId, boardSlug) + '&write=1'
}

export function editPath(gameId, boardSlug, postId) {
  return postPath(gameId, boardSlug, postId) + '&edit=1'
}

export function parseCommunityRoute(pathname, search) {
  let path = String(pathname || '/')
  try {
    path = decodeURIComponent(path)
  } catch {
    return { name: 'missing' }
  }
  path = path.split('?')[0].split('#')[0]
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  if (path.startsWith('/community/') && path !== '/community/index.html') return parseCommunityPath(path)
  if (path !== '/community' && path !== '/community.html' && path !== '/community/index.html') {
    return { name: 'missing' }
  }
  const params = new URLSearchParams(typeof search === 'string' ? search : '')
  const gameId = params.get('game') || ''
  const boardSlug = params.get('board') || ''
  const postRaw = params.get('post') || ''
  if (!gameId) return { name: 'home' }
  if (!SLUG.test(gameId)) return { name: 'missing' }
  if (!boardSlug) return { name: 'game', gameId }
  if (!SLUG.test(boardSlug)) return { name: 'missing' }
  if (params.get('write') === '1') return { name: 'write', gameId, boardSlug }
  if (!postRaw) return { name: 'board', gameId, boardSlug }
  if (!/^[1-9]\d*$/.test(postRaw)) return { name: 'missing' }
  const postId = Number(postRaw)
  if (!Number.isSafeInteger(postId)) return { name: 'missing' }
  if (params.get('edit') === '1') return { name: 'edit', gameId, boardSlug, postId }
  return { name: 'post', gameId, boardSlug, postId }
}

export function validateText(value, { min = 1, max, empty }) {
  const text = String(value ?? '').replace(/\r\n/g, '\n').trim()
  if (text.length < min) return { ok: false, error: empty }
  if (text.length > max) return { ok: false, error: max + '자까지 쓸 수 있어요.' }
  return { ok: true, value: text }
}

export function normalizeImageType(file) {
  let type = String((file && file.type) || '').toLowerCase()
  if (type === 'image/jpg' || type === 'image/pjpeg') type = 'image/jpeg'
  if (!IMAGE_TYPES[type] && file && file.name) {
    const name = String(file.name).toLowerCase()
    if (name.endsWith('.webp')) type = 'image/webp'
    else if (name.endsWith('.jpg') || name.endsWith('.jpeg')) type = 'image/jpeg'
    else if (name.endsWith('.png')) type = 'image/png'
    else if (name.endsWith('.gif')) type = 'image/gif'
  }
  return type
}

export function imageFileError(file, usedCount) {
  if (usedCount >= MAX_IMAGES) return '이미지는 글당 4장까지예요.'
  const type = normalizeImageType(file)
  if (!IMAGE_TYPES[type]) return '이미지는 webp, jpeg, png, gif만 올릴 수 있어요.'
  const size = Number(file && file.size) || 0
  if (size <= 0) return '빈 파일은 올릴 수 없어요.'
  if (size > MAX_IMAGE_BYTES) return '이미지는 한 장에 5MB까지예요.'
  return ''
}

export function isDisplayPath(path) {
  if (typeof path !== 'string') return false
  if (!path || path.length > 300) return false
  if (path.includes('..') || path.includes('\\') || path.startsWith('/') || path.includes('://')) return false
  const slash = path.indexOf('/')
  if (slash <= 0 || path.indexOf('/', slash + 1) !== -1) return false
  const name = path.slice(slash + 1)
  return name !== '.' && name !== '..' && /^[^/?#]+$/.test(name)
}

export function pathOwnedBy(path, uid) {
  if (!uid || typeof path !== 'string' || typeof uid !== 'string') return false
  if (!isDisplayPath(path)) return false
  const slash = path.indexOf('/')
  if (path.slice(0, slash) !== uid) return false
  return /^[A-Za-z0-9._-]{1,120}$/.test(path.slice(slash + 1))
}

export function authorName(row) {
  const name = row && row.author_nickname
  if (typeof name === 'string' && name.trim()) return name.trim()
  return '탈퇴한 회원'
}

export function sameId(a, b) {
  if (a == null || b == null) return false
  return String(a).toLowerCase() === String(b).toLowerCase()
}

export function formatKst(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function wasEdited(created, updated) {
  const start = new Date(created).getTime()
  const end = new Date(updated).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false
  return end - start > 2000
}

export function safeErrorMessage(error) {
  const code = error && error.code ? String(error.code) : ''
  const status = Number(error && (error.status || error.statusCode)) || 0
  const msg = String((error && (error.message || error.error_description || error.msg)) || '')
  if (/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\./.test(msg) || /service_role/i.test(msg) || /\bsb_(secret|publishable)_/i.test(msg)) {
    return '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
  if (isPublicKorean(msg)) return msg
  if (/payload too large|exceeded the maximum|entity too large|mime type|invalid mime/i.test(msg)) {
    return '이미지는 webp, jpeg, png, gif만 올릴 수 있고, 한 장에 5MB, 글당 4장까지예요.'
  }
  if (status === 429 || code === '429' || /rate limit|too many requests/i.test(msg) || /너무 많|잠시 후|작성 제한|제한을 초과/.test(msg)) {
    return '잠시 후 다시 시도해 주세요. 글은 10분에 5개, 댓글은 10분에 20개까지 올릴 수 있어요.'
  }
  if (code === '42501' || code === 'PGRST301' || status === 401 || status === 403 || /row-level security|permission denied|jwt expired|not authorized/i.test(msg)) {
    return '이 작업을 할 권한이 없어요. 로그인하고, 게임에서 닉네임을 정한 뒤에 쓸 수 있어요.'
  }
  if (code === '23505') return '이미 처리된 요청이에요.'
  if (code === '23514' || code === '22001') return '글자 수 제한을 확인해 주세요.'
  return '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

export function isStoryBoard(board) {
  return !!(board && String(board.slug) === STORY_BOARD_SLUG)
}

export function isCharacterId(value) {
  return /^\d{5}$/.test(String(value || '').trim())
}

export function parseCsv(text) {
  const rows = []
  let row = []
  let cur = ''
  let quoted = false
  const src = String(text || '').replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"'
          i += 1
        } else quoted = false
      } else cur += ch
      continue
    }
    if (ch === '"') {
      quoted = true
      continue
    }
    if (ch === ',') {
      row.push(cur)
      cur = ''
      continue
    }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1
      row.push(cur)
      if (row.some((cell) => cell.length)) rows.push(row)
      row = []
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.length || row.length) {
    row.push(cur)
    if (row.some((cell) => cell.length)) rows.push(row)
  }
  return rows
}

function cardNumber(value) {
  const text = String(value || '').trim()
  if (!/^-?\d+$/.test(text)) return null
  const n = Number(text)
  return Number.isSafeInteger(n) ? n : null
}

const CARD_HEADER_ALIAS = {
  id: 'id',
  name: 'name',
  region: 'region',
  grade: 'grade',
  class: 'class',
  attribute: 'attribute',
  power: 'power',
  hp: 'HP',
  atk: 'ATK',
  def: 'DEF',
  cost: 'cost',
}

function canonicalCardHeader(name) {
  const raw = String(name || '').trim()
  return CARD_HEADER_ALIAS[raw.toLowerCase()] || raw
}

export function parseCardsCsv(text) {
  const table = parseCsv(text)
  const cards = new Map()
  if (!table.length) return { ok: false, error: 'empty', cards }
  const header = table[0].map((cell) => canonicalCardHeader(cell))
  const idx = {}
  header.forEach((name, i) => { idx[name] = i })
  const required = ['id', 'name', 'region', 'grade', 'class', 'attribute', 'power', 'HP', 'ATK', 'DEF', 'cost']
  if (required.some((name) => idx[name] == null)) return { ok: false, error: 'header', cards }
  for (let r = 1; r < table.length; r++) {
    const line = table[r]
    const id = String(line[idx.id] || '').trim()
    if (!isCharacterId(id)) continue
    cards.set(id, {
      id,
      name: String(line[idx.name] || '').trim(),
      region: String(line[idx.region] || '').trim(),
      grade: String(line[idx.grade] || '').trim(),
      class: String(line[idx.class] || '').trim(),
      attribute: String(line[idx.attribute] || '').trim(),
      power: cardNumber(line[idx.power]),
      hp: cardNumber(line[idx.HP]),
      atk: cardNumber(line[idx.ATK]),
      def: cardNumber(line[idx.DEF]),
      cost: cardNumber(line[idx.cost]),
    })
  }
  if (!cards.size) return { ok: false, error: 'empty', cards }
  return { ok: true, cards }
}

/* cards.csv wins when the same id is in both files. npc_cards.csv adds an `npc`
   column and may use different header case; parseCardsCsv maps the shared columns. */
export function mergeCardPools(primary, extra) {
  const cards = new Map()
  const put = (card, id) => {
    const key = String(id || (card && card.id) || '').trim()
    if (!isCharacterId(key) || !card) return
    cards.set(key, card)
  }
  if (primary && typeof primary.forEach === 'function') primary.forEach((card, id) => put(card, id))
  if (extra && typeof extra.forEach === 'function') {
    extra.forEach((card, id) => {
      const key = String(id || (card && card.id) || '').trim()
      if (!cards.has(key)) put(card, id)
    })
  }
  return cards
}

export function assembleCardPool(playerText, npcText) {
  const parsed = parseCardsCsv(playerText)
  if (!parsed.ok) return { ok: false, error: parsed.error || 'cards', cards: parsed.cards }
  let extra = new Map()
  if (npcText != null && String(npcText).trim()) {
    const npc = parseCardsCsv(npcText)
    if (npc.ok) extra = npc.cards
  }
  const cards = mergeCardPools(parsed.cards, extra)
  if (!cards.size) return { ok: false, error: 'empty', cards }
  return { ok: true, cards }
}

export function cardImageUrls(id) {
  const key = String(id || '').trim()
  if (!isCharacterId(key)) return null
  return {
    portrait: LIVE_CARD_ORIGIN + '/img/bt_img/' + key + '.webp',
    npc: LIVE_CARD_ORIGIN + '/img/npc/' + key + '.webp',
    thumb: LIVE_CARD_ORIGIN + '/img/thumb/' + key + '.webp',
  }
}

export function gradeInfo(value) {
  const key = String(value || '').trim().toUpperCase()
  return GRADES[key] || { code: '', ko: '', css: '' }
}

export function classCode(value) {
  const key = String(value || '').trim().toUpperCase()
  return CLASS_CSS[key] ? key : ''
}

export function classCss(value) {
  return CLASS_CSS[classCode(value)] || ''
}

export function roleLabel(value) {
  const key = String(value || '').trim().toUpperCase()
  return ROLES[key] || ''
}

export function displayRegion(value) {
  const name = String(value || '').trim()
  if (!name || name === '중구') return name
  if (name.endsWith('구')) return name.slice(0, -1)
  return name
}

export function storyTitle(card) {
  const grade = gradeInfo(card && card.grade)
  const name = String((card && card.name) || '').trim()
  if (!name) return ''
  return grade.code ? '[' + grade.code + '] ' + name : name
}

export function characterLabel(card) {
  const head = storyTitle(card)
  const cls = classCode(card && card.class)
  return cls && head ? head + ' · ' + cls : head
}

const AWAKENED_PREFIX = /^\s*\[\s*각성\s*\]\s*/i

export const CHARACTER_SUGGEST_LIMIT = 8

export function normalizeCharacterName(value) {
  return String(value ?? '').normalize('NFKC').replace(/\s+/g, '').toLowerCase()
}

export function characterCoreName(value) {
  const text = String(value ?? '').normalize('NFKC').replace(AWAKENED_PREFIX, '')
  return normalizeCharacterName(text)
}

function characterRows(cards) {
  const list = []
  const push = (card) => {
    if (!card || card.id == null || card.name == null) return
    if (!String(card.id).trim() || !String(card.name).trim()) return
    list.push(card)
  }
  if (cards instanceof Map) cards.forEach(push)
  else if (Array.isArray(cards)) cards.forEach(push)
  return list
}

function compactCharacterName(value) {
  return normalizeCharacterName(value).replace(/[\[\]]/g, '')
}

/* 이름 비교는 앞뒤·가운데 공백과 대소문자를 무시한다.
   [각성] 은 같은 이름의 다른 등급이라, 그 이름만 치면 목록에서 고른다. */
export function matchCharactersByName(cards, query) {
  const q = normalizeCharacterName(query)
  const list = characterRows(cards)
  if (!q) return { kind: 'empty', cards: [] }
  const exact = list.filter((card) => normalizeCharacterName(card.name) === q)
  const sameCore = list.filter((card) => characterCoreName(card.name) === q)
  const compact = list.filter((card) => compactCharacterName(card.name) === q)
  if (sameCore.length > 1) return { kind: 'choose', cards: sameCore }
  if (exact.length > 1) return { kind: 'choose', cards: exact }
  if (exact.length === 1) return { kind: 'exact', cards: exact }
  if (compact.length === 1) return { kind: 'exact', cards: compact }
  if (compact.length > 1) return { kind: 'choose', cards: compact }
  if (sameCore.length === 1) return { kind: 'exact', cards: sameCore }
  const ranked = []
  for (const card of list) {
    const full = normalizeCharacterName(card.name)
    const core = characterCoreName(card.name)
    const folded = compactCharacterName(card.name)
    const starts = full.startsWith(q) || core.startsWith(q) || folded.startsWith(q)
    const hit = starts || full.includes(q) || core.includes(q) || folded.includes(q)
    if (!hit) continue
    ranked.push({ card, starts })
  }
  ranked.sort((a, b) => Number(b.starts) - Number(a.starts))
  const picked = ranked.slice(0, CHARACTER_SUGGEST_LIMIT).map((row) => row.card)
  if (!picked.length) return { kind: 'none', cards: [] }
  return { kind: 'partial', cards: picked }
}

const AVATAR_HOST_SUFFIXES = ['googleusercontent.com', 'kakaocdn.net']
const AVATAR_HOSTS = new Set([
  'pbs.twimg.com',
  'cuyqchmdcnsgzkwyclji.supabase.co',
  'htarwisgkkphutxxnuak.supabase.co',
])

export function isAvatarUrl(url) {
  if (!url || typeof url !== 'string') return false
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    if (AVATAR_HOSTS.has(host)) return true
    return AVATAR_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith('.' + suffix))
  } catch {
    return false
  }
}

export function avatarInitial(name) {
  const text = String(name || '').trim()
  if (!text) return '?'
  return Array.from(text)[0]
}

export function isCardImageSrc(src) {
  if (!src || typeof src !== 'string') return false
  try {
    const url = new URL(src)
    return url.origin === LIVE_CARD_ORIGIN && /^\/img\/(bt_img|npc|thumb)\/\d{5}\.webp$/.test(url.pathname)
  } catch {
    return false
  }
}

export function storyStatsHtml(card) {
  const items = [
    ['ATK', card && card.atk],
    ['DEF', card && card.def],
    ['HP', card && card.hp],
    ['전투력', card && card.power],
    ['COST', card && card.cost],
  ]
  const cells = items.filter((item) => typeof item[1] === 'number').map(([label, value]) => {
    return '<div><dt>' + esc(label) + '</dt><dd>' + esc(String(value)) + '</dd></div>'
  }).join('')
  if (!cells) return ''
  return '<dl class="cb-stats">' + cells + '</dl>'
}

export function storyCardHtml(card, characterId, failed) {
  const urls = cardImageUrls(characterId)
  if (!urls) return ''
  const label = card ? characterLabel(card) : '캐릭터 ' + String(characterId || '')
  const grade = card ? gradeInfo(card.grade) : null
  const code = card ? classCode(card.class) : ''
  const css = card ? classCss(card.class) : ''
  const gradeClass = grade && /^(n|r|hr|sr|ur|mr|lr)$/.test(grade.css) ? ' class="gr gr-' + grade.css + '"' : ''
  const gradeHtml = grade && grade.code ? '<em' + gradeClass + '>[' + esc(grade.code) + ']</em> ' : ''
  const classHtml = code ? ' · <span' + (css ? ' class="el el-' + css + '"' : '') + '>' + esc(code) + '</span>' : ''
  const bits = card ? [grade && grade.ko, roleLabel(card.attribute), displayRegion(card.region)].filter(Boolean) : []
  const info = card
    ? '<p class="cb-story-label">' + gradeHtml + esc(card.name) + classHtml + '</p>'
      + (bits.length ? '<p class="cb-story-sub">' + esc(bits.join(' · ')) + '</p>' : '')
      + storyStatsHtml(card)
    : '<p class="cb-story-label">' + esc(label) + '</p><p class="cb-help">'
      + (failed ? '카드 목록을 불러오지 못해서 스탯을 보여 주지 못해요.' : '카드 목록에 없는 캐릭터예요.')
      + '</p>'
  return '<section class="cb-story" aria-label="' + esc(label) + '">'
    + '<button type="button" class="cb-story-portrait" data-act="zoom" data-src="' + esc(urls.portrait) + '">'
    + '<img alt="' + esc(card && card.name ? card.name : '캐릭터 초상') + '" draggable="false" data-card-img="1" src="' + esc(urls.portrait) + '" data-npc="' + esc(urls.npc) + '" data-thumb="' + esc(urls.thumb) + '">'
    + '</button><div class="cb-story-info">' + info + '</div></section>'
}

function isPublicKorean(msg) {
  return /[가-힣]/.test(msg) && msg.length <= 180 && !/token|jwt|bearer|api[_ ]?key|password|secret/i.test(msg)
}
