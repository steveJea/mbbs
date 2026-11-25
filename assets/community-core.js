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
  { slug: 'guide', name_ko: '스토리공략 공유', sort: 20, is_private: false },
  { slug: 'bug', name_ko: '오류 제보', sort: 30, is_private: false },
  { slug: 'feedback', name_ko: '유저 의견', sort: 40, is_private: false },
  { slug: 'inquiry', name_ko: '기타 문의', sort: 50, is_private: true },
]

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
  if (/payload too large|exceeded the maximum|entity too large|mime type|invalid mime/i.test(msg)) {
    return '이미지는 webp, jpeg, png, gif만 올릴 수 있고, 한 장에 5MB, 글당 4장까지예요.'
  }
  if (status === 429 || code === '429' || /rate limit|too many requests/i.test(msg) || /너무 많|잠시 후|작성 제한|제한을 초과/.test(msg)) {
    if (isPublicKorean(msg)) return msg
    return '잠시 후 다시 시도해 주세요. 글은 10분에 5개, 댓글은 10분에 20개까지 올릴 수 있어요.'
  }
  if (code === '42501' || code === 'PGRST301' || status === 401 || status === 403 || /row-level security|permission denied|jwt expired|not authorized/i.test(msg)) {
    return '이 작업을 할 권한이 없어요. 로그인하고, 게임에서 닉네임을 정한 뒤에 쓸 수 있어요.'
  }
  if (code === '23505') return '이미 처리된 요청이에요.'
  if (code === '23514' || code === '22001') return '글자 수 제한을 확인해 주세요.'
  if (isPublicKorean(msg)) return msg
  return '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

function isPublicKorean(msg) {
  return /[가-힣]/.test(msg) && msg.length <= 180 && !/token|jwt|bearer|api[_ ]?key|password|secret/i.test(msg)
}
