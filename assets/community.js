/* Staging community board. Publishable key only. PKCE is set because this supabase-js build defaults to implicit. */
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm'
import {
  PAGE_SIZE,
  STAGING_GAME_URL,
  FALLBACK_GAME,
  FALLBACK_BOARDS,
  IMAGE_TYPES,
  MAX_IMAGES,
  parseCommunityRoute,
  writePath,
  editPath,
  pageFromSearch,
  returnUrl,
  withPage,
  gamePath,
  boardPath,
  postPath,
  validateText,
  normalizeImageType,
  imageFileError,
  pathOwnedBy,
  isDisplayPath,
  safeErrorMessage,
  authorName,
  sameId,
  formatKst,
  wasEdited,
  esc,
  isStoryBoard,
  isCharacterId,
  STORY_TAKEN_COPY,
  LIVE_CARD_CSV,
  LIVE_NPC_CARD_CSV,
  assembleCardPool,
  cardImageUrls,
  isCardImageSrc,
  storyCardHtml,
  storyTitle,
  characterLabel,
  normalizeCharacterName,
  matchCharactersByName,
  isAvatarUrl,
  avatarInitial,
} from './community-core.js?v=cb20261129a'

const SUPABASE_URL = 'https://cuyqchmdcnsgzkwyclji.supabase.co'
const SUPABASE_KEY = 'sb_publishable_N3rWy8v7bsWu8CdgHJM0Hg_6dGqsKn-'
const BUCKET = 'community-images'
const PUBLIC_PREFIX = SUPABASE_URL + '/storage/v1/object/public/' + BUCKET + '/'
const LIST_COLS = 'id,board_id,game_id,board_slug,board_name,title,excerpt,thumb_path,image_count,like_count,comment_count,is_hidden,created_at,updated_at,author_id,author_nickname'
const DETAIL_COLS = 'id,board_id,game_id,board_slug,board_name,title,like_count,comment_count,is_hidden,created_at,updated_at,author_id,author_nickname,is_private,body,image_paths,author_avatar_url'
const COMMENT_COLS = 'id,post_id,body,is_hidden,created_at,updated_at,author_id,author_nickname,author_avatar_url'
const PROVIDERS = [
  { id: 'google', label: 'Google로 로그인' },
  { id: 'kakao', label: '카카오로 로그인' },
]

const mainEl = document.getElementById('cb-main')
mainEl.dataset.ready = '1'

if (!SUPABASE_URL.includes('cuyqchmdcnsgzkwyclji') || !SUPABASE_KEY.startsWith('sb_publishable_')) {
  showAlert('게시판 설정을 확인해 주세요.')
  throw new Error('community config')
}

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    detectSessionInUrl: true,
    autoRefreshToken: true,
    debug: false,
  },
  db: { schema: 'community' },
})

let session = null
let member = false
let admin = false
let nickname = ''
let busy = false
let catalogCache = null
let cardPoolPromise = null
let cardPool = null
let characterSeq = 0
let characterTimer = 0
let characterNameGen = 0
const CHARACTER_LOOKUP_DEBOUNCE = 250
const boardsCache = new Map()
const composer = { existing: [], files: [], original: [] }

document.addEventListener('contextmenu', (event) => {
  const target = event.target
  if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return
  event.preventDefault()
})
document.addEventListener('dragstart', (event) => {
  if (event.target && event.target.tagName === 'IMG') event.preventDefault()
})
const zoomDialog = document.getElementById('cb-zoom')
if (zoomDialog) {
  zoomDialog.addEventListener('click', (event) => {
    if (event.target === zoomDialog) zoomDialog.close()
  })
}

document.body.addEventListener('click', onClick)
document.body.addEventListener('submit', onSubmit)
document.body.addEventListener('change', onChange)
document.body.addEventListener('input', onInput)

boot().catch(() => {
  showAlert('게시판을 열지 못했어요. 새로고침해 주세요.')
  const loading = mainEl && mainEl.querySelector('.cb-loading')
  if (loading) loading.textContent = '게시판을 열지 못했어요. 새로고침해 주세요.'
})

async function boot() {
  const oauthError = oauthErrorFromLocation()
  const { data, error } = await sb.auth.getSession()
  session = !error && data ? data.session : null
  cleanOauthParams()
  if (session) await loadAccess()
  renderAuth()
  renderGate()
  if (oauthError) showAlert(safeErrorMessage({ message: oauthError }))
  await render()
}

function oauthErrorFromLocation() {
  const params = new URLSearchParams(location.search)
  return params.get('error_description') || params.get('error') || ''
}

function cleanOauthParams() {
  const current = location.origin + location.pathname + location.search
  const cleaned = returnUrl(location.href)
  if (cleaned !== current) history.replaceState(null, '', cleaned)
}

async function loadAccess() {
  const [memberRes, adminRes] = await Promise.all([
    sb.rpc('is_member'),
    sb.rpc('is_admin'),
  ])
  member = !memberRes.error && memberRes.data === true
  admin = !adminRes.error && adminRes.data === true
  nickname = ''
  if (!session.user) return
  const { data, error } = await sb.schema('public').from('profiles').select('nickname').eq('id', session.user.id).limit(1)
  if (!error && data && data[0] && typeof data[0].nickname === 'string') nickname = data[0].nickname.trim().slice(0, 40)
}

function renderAuth() {
  const el = document.getElementById('cb-auth')
  if (!session) {
    el.innerHTML = PROVIDERS.map((provider) => {
      const klass = provider.id === 'google' ? 'btn red' : 'btn ghost'
      return '<button type="button" class="' + klass + '" data-act="login" data-provider="' + provider.id + '">' + esc(provider.label) + '</button>'
    }).join('')
    return
  }
  const who = nickname ? esc(nickname) : '로그인됨'
  const badge = admin ? '<span class="cb-pill">운영</span>' : ''
  el.innerHTML = '<span class="cb-user">' + who + '</span>' + badge + '<button type="button" class="btn ghost" data-act="logout">로그아웃</button>'
}

function renderGate() {
  const el = document.getElementById('cb-gate')
  if (session && !member) {
    el.innerHTML = '<p class="cb-warn">로그인은 되어 있는데, 아직 게임 닉네임이 없어요. 글, 댓글, 좋아요, 신고는 게임에서 닉네임을 정한 뒤에 할 수 있어요. <a href="' + esc(STAGING_GAME_URL) + '" target="_blank" rel="noopener">게임에서 닉네임 정하기</a></p>'
    return
  }
  el.innerHTML = ''
}

async function render() {
  const route = parseCommunityRoute(location.pathname, location.search)
  const lead = document.querySelector('.cb-lead')
  if (lead) lead.hidden = route.name !== 'home'
  showAlert('')
  if (route.name === 'home') await viewHome()
  else if (route.name === 'game') await viewGame(route.gameId)
  else if (route.name === 'board') await viewBoard(route)
  else if (route.name === 'post') await viewPost(route)
  else if (route.name === 'write') await viewComposer(route, null)
  else if (route.name === 'edit') await viewComposer(route, route.postId)
  else viewMissing()
  lockImages(document)
  bindCardImages(document)
  bindAvatars(document)
}

async function viewHome() {
  setHeading('게시판', 'MBBS 게시판입니다. 어비스게이트를 비롯한 게임 게시판에서 소식을 나누세요.')
  setCanonical('/community')
  const cat = await loadCatalog()
  if (!cat.games.length) {
    mainEl.innerHTML = '<p class="cb-empty">아직 열린 게시판이 없어요.</p>'
    return
  }
  const blocks = await Promise.all(cat.games.map(async (game) => {
    const [boards, latest] = await Promise.all([boardsFor(game.id), fetchLatest(game.id)])
    if (!latest.error) latest.rows = await withStoryTitles(latest.rows)
    return { game, boards, latest }
  }))
  mainEl.innerHTML = (cat.fallback ? fallbackNote() : '') + blocks.map(gameBlock).join('')
}

async function viewGame(gameId) {
  const cat = await loadCatalog()
  const game = findGame(cat, gameId)
  if (!game) return viewMissing()
  setHeading(game.name, game.name + ' 게시판')
  setCanonical(gamePath(game.id))
  const [boards, latest] = await Promise.all([boardsFor(game.id), fetchLatest(game.id)])
  if (!latest.error) latest.rows = await withStoryTitles(latest.rows)
  mainEl.innerHTML = crumbs([{ href: '/community', label: '게시판' }, { label: game.name }])
    + (boards.fallback || cat.fallback ? fallbackNote() : '')
    + gameBlock({ game, boards, latest }, { hideTitle: true })
}

async function viewBoard(route) {
  const found = await resolveBoard(route.gameId, route.boardSlug)
  if (!found) return viewMissing()
  const { game, board, pack } = found
  const page = pageFromSearch(location.search, 'page')
  setHeading(board.name_ko, game.name + ' ' + board.name_ko)
  setCanonical(boardPath(game.id, board.slug))
  const list = await fetchBoard(game, board, page)
  if (list.error) {
    mainEl.innerHTML = boardChrome(game, board, pack) + '<p class="cb-alert">' + esc(safeErrorMessage(list.error)) + '</p>'
    return
  }
  const rows = await withStoryTitles(list.rows)
  const hasNext = typeof list.count === 'number' ? page * PAGE_SIZE < list.count : rows.length === PAGE_SIZE
  mainEl.innerHTML = boardChrome(game, board, pack)
    + (rows.length ? '<div class="cb-list">' + rows.map((row) => rowHtml(row, { showBoard: false })).join('') + '</div>' : '<p class="cb-empty">아직 글이 없어요.</p>')
    + pagerHtml({
      page,
      count: list.count,
      hasNext,
      hrefFor: (n) => withPage(boardPath(game.id, board.slug), n, 'page'),
    })
}

async function viewPost(route) {
  const found = await resolveBoard(route.gameId, route.boardSlug)
  if (!found) return viewMissing()
  const { game, board, pack } = found
  const detail = await fetchPost(route.postId, { character: isStoryBoard(board) })
  if (detail.error) {
    setHeading('게시판')
    mainEl.innerHTML = '<p class="cb-alert">' + esc(safeErrorMessage(detail.error)) + '</p>'
    return
  }
  const post = detail.post
  if (!post || String(post.game_id) !== String(game.id) || String(post.board_slug) !== String(board.slug)) {
    return viewMissing()
  }
  setCanonical(postPath(game.id, board.slug, post.id))
  const page = pageFromSearch(location.search, 'cpage')
  const characterId = isCharacterId(post.character_id) ? String(post.character_id).trim() : ''
  const [comments, liked, more, storyCard] = await Promise.all([
    fetchComments(post.id, page),
    member ? fetchLiked(post.id) : Promise.resolve(false),
    fetchBoardPosts(game, board, 11),
    isStoryBoard(board) ? loadStoryCard(characterId) : Promise.resolve(null),
  ])
  const generated = storyCard && storyCard.card ? storyTitle(storyCard.card) : ''
  if (generated) post.title = generated
  if (more && more.rows) more.rows = await withStoryTitles(more.rows)
  setHeading(post.title, post.title)
  const commentRows = comments.rows || []
  const hasNext = typeof comments.count === 'number' ? page * PAGE_SIZE < comments.count : commentRows.length === PAGE_SIZE
  mainEl.innerHTML = '<div class="cb-read">'
    + sideNav(game, board, pack.boards)
    + '<div class="cb-read-main">'
    + crumbs([
      { href: '/community', label: '게시판' },
      { href: gamePath(game.id), label: game.name },
      { href: boardPath(game.id, board.slug), label: board.name_ko },
      { label: post.title },
    ])
    + (board.is_private ? privateNote() : '')
    + postHtml(post, game, board, liked, storyCard)
    + '<section><h2>댓글</h2>'
    + (comments.error ? '<p class="cb-alert">' + esc(safeErrorMessage(comments.error)) + '</p>' : '')
    + (commentRows.length ? '<ul class="cb-comments">' + commentRows.map((row) => commentHtml(row)).join('') + '</ul>' : '<p class="cb-empty">아직 댓글이 없어요.</p>')
    + pagerHtml({
      page,
      count: comments.count,
      hasNext,
      hrefFor: (n) => withPage(postPath(game.id, board.slug, post.id), n, 'cpage'),
    })
    + writeHint()
    + (member ? commentFormHtml(post.id) : '')
    + '</section>'
    + relatedHtml(game, board, more, post.id)
    + '</div></div>'
  refreshCounts()
}

async function viewComposer(route, postId) {
  resetComposer()
  const found = await resolveBoard(route.gameId, route.boardSlug)
  if (!found) return viewMissing()
  const { game, board, pack } = found
  const editing = postId != null
  setHeading(editing ? '글 수정' : '글쓰기', editing ? '글 수정' : board.name_ko + ' 글쓰기')
  setCanonical(editing ? editPath(game.id, board.slug, postId) : writePath(game.id, board.slug))
  const story = isStoryBoard(board)
  let post = null
  if (editing) {
    const detail = await fetchPost(postId, { character: story })
    post = detail.post
    if (detail.error || !post || String(post.game_id) !== String(game.id) || String(post.board_slug) !== String(board.slug)) {
      return viewMissing()
    }
    if (story) {
      if (!session || !admin) {
        mainEl.innerHTML = crumbs(boardCrumbs(game, board)) + '<p class="cb-note">캐릭터 스토리는 운영자만 수정할 수 있어요.</p>'
        return
      }
    } else if (!session || !sameId(post.author_id, session.user && session.user.id)) {
      mainEl.innerHTML = crumbs(boardCrumbs(game, board)) + '<p class="cb-note">이 글은 작성자만 수정할 수 있어요.</p>'
      return
    }
    composer.existing = Array.isArray(post.image_paths) ? post.image_paths.filter(isDisplayPath) : []
    composer.original = composer.existing.slice()
  }
  if (!session) {
    mainEl.innerHTML = crumbs(boardCrumbs(game, board)) + '<p class="cb-note">' + (story ? '캐릭터 스토리는 운영자만 쓸 수 있어요. 먼저 로그인해 주세요.' : '글을 쓰려면 위의 Google 또는 카카오 버튼으로 로그인해 주세요.') + '</p>'
    return
  }
  if (!member) {
    mainEl.innerHTML = crumbs(boardCrumbs(game, board)) + '<p class="cb-note">닉네임을 정하기 전에는 글을 쓸 수 없어요. 위의 안내를 따라 게임에서 닉네임을 정해 주세요.</p>'
    return
  }
  if (story && !admin) {
    mainEl.innerHTML = crumbs(boardCrumbs(game, board)) + '<p class="cb-note">캐릭터 스토리는 운영자만 쓸 수 있어요.</p>'
    return
  }
  if (pack.fallback || board.id == null) {
    mainEl.innerHTML = crumbs(boardCrumbs(game, board)) + '<p class="cb-note">게시판 번호를 불러오지 못해서 지금은 글을 저장할 수 없어요.</p>'
    return
  }
  mainEl.innerHTML = crumbs(boardCrumbs(game, board).concat([{ label: editing ? '수정' : '글쓰기' }]))
    + (board.is_private ? privateNote() : '')
    + composerFormHtml(game, board, post)
  renderPreviews()
  refreshCounts()
  if (story) {
    const form = mainEl.querySelector('form[data-form="post"]')
    if (form) checkCharacterField(form)
  }
}

function viewMissing() {
  setHeading('게시판', '페이지를 찾을 수 없습니다.')
  setCanonical('/community')
  mainEl.innerHTML = '<p class="cb-note">페이지를 찾을 수 없어요.</p><p><a class="btn red" href="/community">게시판으로</a></p>'
}

function gameBlock({ game, boards, latest }, opts) {
  const cards = (boards.boards || []).map((board) => {
    const href = boardPath(game.id, board.slug)
    const flag = board.is_private ? '<span class="cb-pill">비공개</span>' : ''
    return '<a class="cb-board" href="' + esc(href) + '"><b>' + esc(board.name_ko) + '</b>' + flag + '</a>'
  }).join('')
  let latestHtml = ''
  if (latest.error) latestHtml = '<p class="cb-alert">' + esc(safeErrorMessage(latest.error)) + '</p>'
  else if (!latest.rows.length) latestHtml = '<p class="cb-empty">아직 글이 없어요.</p>'
  else latestHtml = '<div class="cb-list">' + latest.rows.map((row) => rowHtml(row, { showBoard: true })).join('') + '</div>'
  const head = opts && opts.hideTitle
    ? ''
    : '<div class="cb-game-head"><h2>' + esc(game.name) + '</h2><a class="btn ghost" href="' + esc(gamePath(game.id)) + '">이 게임 게시판</a></div>'
  return '<section class="cb-game">' + head + '<div class="cb-boards">' + cards + '</div><h2>최신글</h2>' + latestHtml + '</section>'
}

function boardChrome(game, board, pack) {
  const story = isStoryBoard(board)
  const write = story && !admin
    ? '<p class="cb-note">캐릭터 스토리는 누구나 읽을 수 있어요. 새 글은 운영자만 등록해요.</p>'
    : '<a class="btn red" href="' + esc(writePath(game.id, board.slug)) + '">글쓰기</a>'
  return crumbs(boardCrumbs(game, board))
    + (pack.fallback ? fallbackNote() : '')
    + (board.is_private ? privateNote() : '')
    + (story ? '<p class="cb-help">캐릭터 하나당 글은 하나예요.</p>' : '')
    + '<div class="cb-toolbar"><h2>' + esc(board.name_ko) + '</h2>' + write + '</div>'
    + (story ? '' : writeHint())
}

function sideNav(game, board, boards) {
  const boardLinks = (boards || []).map((item) => {
    const current = String(item.slug) === String(board.slug)
    return '<a href="' + esc(boardPath(game.id, item.slug)) + '"' + (current ? ' aria-current="page"' : '') + '>' + esc(item.name_ko) + '</a>'
  }).join('')
  return '<nav class="cb-side" aria-label="게시판 이동">'
    + '<p class="cb-side-label">게시판</p>'
    + '<a href="/community">게시판 홈</a>'
    + boardLinks
    + '<p class="cb-side-label">사이트</p>'
    + '<a href="/#games">게임</a>'
    + '<a href="/#news">소식</a>'
    + '<a href="/#dex">도감</a>'
    + '<a href="/">허브</a>'
    + '</nav>'
}

function relatedHtml(game, board, more, postId) {
  const moreLink = '<p class="cb-more-link"><a class="btn ghost" href="' + esc(boardPath(game.id, board.slug)) + '">이 게시판 더 보기</a></p>'
  if (more.error) {
    return '<section class="cb-more"><h2>' + esc(board.name_ko) + ' 최신글</h2><p class="cb-alert">' + esc(safeErrorMessage(more.error)) + '</p>' + moreLink + '</section>'
  }
  const rows = (more.rows || []).filter((row) => String(row.id) !== String(postId)).slice(0, 10)
  const list = rows.length
    ? '<div class="cb-list">' + rows.map((row) => rowHtml(row, { showBoard: false })).join('') + '</div>'
    : '<p class="cb-empty">이 게시판의 다른 글이 없어요.</p>'
  return '<section class="cb-more"><h2>' + esc(board.name_ko) + ' 최신글</h2>' + list + moreLink + '</section>'
}

function boardCrumbs(game, board) {
  return [
    { href: '/community', label: '게시판' },
    { href: gamePath(game.id), label: game.name },
    { href: boardPath(game.id, board.slug), label: board.name_ko },
  ]
}

function rowHtml(row, opts) {
  const href = postPath(row.game_id, row.board_slug, row.id)
  const cardId = isCharacterId(row.character_id) ? String(row.character_id).trim() : ''
  const urls = cardId ? cardImageUrls(cardId) : null
  const thumb = urls ? urls.thumb : publicUrl(row.thumb_path)
  const excerpt = row.excerpt && row.excerpt !== row.title ? '<p class="cb-excerpt">' + esc(row.excerpt) + '</p>' : ''
  const thumbImg = urls
    ? '<img class="cb-thumb" src="' + esc(urls.thumb) + '" data-card-img="1" data-npc="' + esc(urls.npc) + '" data-thumb="' + esc(urls.portrait) + '" alt="" loading="lazy" draggable="false">'
    : '<img class="cb-thumb" src="' + esc(thumb) + '" alt="" loading="lazy" draggable="false">'
  return '<article class="cb-row' + (thumb ? '' : ' no-thumb') + (row.is_hidden ? ' is-hidden' : '') + '">'
    + (thumb ? '<a href="' + esc(href) + '">' + thumbImg + '</a>' : '')
    + '<div><a class="cb-title" href="' + esc(href) + '">' + esc(row.title) + '</a>' + excerpt
    + '<p class="cb-meta">' + metaBits(row, opts.showBoard) + '</p></div></article>'
}

function postHtml(post, game, board, liked, storyCard) {
  const uid = session && session.user && session.user.id
  const mine = sameId(post.author_id, uid)
  const story = isStoryBoard(board)
  const images = (Array.isArray(post.image_paths) ? post.image_paths : []).map(publicUrl).filter(Boolean)
  const actions = ['<button type="button" class="btn ' + (liked ? 'on' : 'ghost') + '" data-act="like" data-id="' + esc(post.id) + '" data-liked="' + (liked ? '1' : '0') + '" data-count="' + Number(post.like_count || 0) + '">좋아요 ' + Number(post.like_count || 0) + '</button>']
  actions.push('<button type="button" class="btn ghost" data-act="share" data-title="' + esc(post.title) + '" data-url="' + esc(location.origin + postPath(game.id, board.slug, post.id)) + '">공유</button>')
  if (member) actions.push('<button type="button" class="btn ghost" data-act="report" data-type="post" data-id="' + esc(post.id) + '">신고</button>')
  if (story ? admin : (member && mine)) actions.push('<a class="btn ghost" href="' + esc(editPath(game.id, board.slug, post.id)) + '">수정</a>')
  if (admin) {
    actions.push('<button type="button" class="btn ghost" data-act="' + (post.is_hidden ? 'unhide' : 'hide') + '" data-kind="post" data-id="' + esc(post.id) + '">' + (post.is_hidden ? '공개로 되돌리기' : '비공개로 전환') + '</button>')
  }
  if ((member && mine) || admin) actions.push('<button type="button" class="btn danger" data-act="del-post" data-id="' + esc(post.id) + '" data-next="' + esc(boardPath(game.id, board.slug)) + '">삭제</button>')
  return '<article class="cb-post' + (post.is_hidden ? ' is-hidden' : '') + '">'
    + '<div class="cb-who">' + avatarHtml(post.author_avatar_url, authorName(post)) + '<span>' + esc(authorName(post)) + '</span></div>'
    + '<p class="cb-meta">' + metaBits(post, false) + '</p>'
    + (post.is_hidden ? '<p class="cb-note">비공개 글이에요. 다른 회원에게는 보이지 않아요.</p>' : '')
    + (storyCard && storyCard.html ? storyCard.html : '')
    + '<div class="cb-body">' + esc(post.body || '') + '</div>'
    + (images.length ? '<div class="cb-imgs">' + images.map((src) => '<button type="button" data-act="zoom" data-src="' + esc(src) + '"><img src="' + esc(src) + '" alt="첨부 이미지" loading="lazy" draggable="false"></button>').join('') + '</div>' : '')
    + '<div class="cb-actions">' + actions.join('') + '</div></article>'
}

function commentHtml(row) {
  const uid = session && session.user && session.user.id
  const mine = sameId(row.author_id, uid)
  const actions = []
  if (member) actions.push('<button type="button" class="btn ghost" data-act="report" data-type="comment" data-id="' + esc(row.id) + '">신고</button>')
  if (member && mine) actions.push('<button type="button" class="btn ghost" data-act="edit-comment" data-id="' + esc(row.id) + '">수정</button>')
  if (admin) actions.push('<button type="button" class="btn ghost" data-act="' + (row.is_hidden ? 'unhide' : 'hide') + '" data-kind="comment" data-id="' + esc(row.id) + '">' + (row.is_hidden ? '공개로 되돌리기' : '비공개로 전환') + '</button>')
  if ((member && mine) || admin) actions.push('<button type="button" class="btn danger" data-act="del-comment" data-id="' + esc(row.id) + '">삭제</button>')
  return '<li class="cb-comment' + (row.is_hidden ? ' is-hidden' : '') + '" data-comment="' + esc(row.id) + '">'
    + '<div class="cb-who">' + avatarHtml(row.author_avatar_url, authorName(row)) + '<span>' + esc(authorName(row)) + '</span></div>'
    + '<p class="cb-meta">' + esc(formatKst(row.created_at)) + (wasEdited(row.created_at, row.updated_at) ? '<span class="cb-pill">수정됨</span>' : '') + (row.is_hidden ? '<span class="cb-pill">비공개</span>' : '') + '</p>'
    + (row.is_hidden ? '<p class="cb-help">비공개 댓글이에요. 다른 회원에게는 보이지 않아요.</p>' : '')
    + '<p class="cb-cbody">' + esc(row.body || '') + '</p>'
    + (actions.length ? '<div class="cb-actions">' + actions.join('') + '</div>' : '')
    + '</li>'
}

function commentFormHtml(postId) {
  return '<form data-form="comment" data-post="' + esc(postId) + '"><label class="cb-field">댓글<textarea name="body" required maxlength="2000" rows="4"></textarea><span class="cb-count"><span data-count>0</span>/2000</span></label><p class="cb-help">댓글은 10분에 20개까지 올릴 수 있어요.</p><button class="btn red" type="submit">댓글 등록</button></form>'
}

function composerFormHtml(game, board, post) {
  const editing = !!post
  const title = editing ? esc(post.title || '') : ''
  const body = editing ? esc(post.body || '') : ''
  const story = isStoryBoard(board)
  const titleField = story
    ? '<label class="cb-field">제목<input name="title" required maxlength="100" readonly value="' + title + '"><span class="cb-help">제목은 [등급] 이름으로 고정돼요.</span></label>'
    : '<label class="cb-field">제목<input name="title" required maxlength="100" value="' + title + '"><span class="cb-count"><span data-count>0</span>/100</span></label>'
  const characterValue = editing && isCharacterId(post.character_id) ? esc(String(post.character_id).trim()) : ''
  const character = story
    ? '<label class="cb-field">캐릭터<input name="character_id" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="40" required value="' + characterValue + '" placeholder="캐릭터 아이디 또는 이름" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cb-char-picks"><span class="cb-help">아이디 5자리 또는 이름을 입력하면 카드 정보가 채워져요. 같은 이름이 여러 등급이면 목록에서 고르세요. 한 캐릭터에 글은 하나예요.</span></label>'
      + '<ul id="cb-char-picks" class="cb-char-picks" data-character-picks role="listbox" hidden></ul>'
      + '<p class="cb-character-status cb-alert" data-character-status role="status" hidden></p>'
      + '<div data-character-preview></div>'
    : ''
  return '<form data-form="post" data-mode="' + (editing ? 'edit' : 'create') + '" data-board="' + esc(board.id) + '" data-post="' + (editing ? esc(post.id) : '') + '" data-game="' + esc(game.id) + '" data-slug="' + esc(board.slug) + '">'
    + character
    + titleField
    + '<label class="cb-field">내용<textarea name="body" required maxlength="10000">' + body + '</textarea><span class="cb-count"><span data-count>0</span>/10000</span></label>'
    + '<label class="cb-field">이미지<input id="cb-files" type="file" accept="image/webp,image/jpeg,image/png,image/gif" multiple><span class="cb-help">webp, jpeg, png, gif · 최대 4장 · 장당 5MB. 글은 10분에 5개까지 올릴 수 있어요.</span></label>'
    + '<div id="cb-previews" class="cb-previews"></div>'
    + '<div class="cb-actions"><button class="btn red" type="submit">' + (editing ? '저장' : '등록') + '</button><a class="btn ghost" href="' + esc(editing ? postPath(game.id, board.slug, post.id) : boardPath(game.id, board.slug)) + '">취소</a></div>'
    + '</form>'
}

function metaBits(row, showBoard) {
  const bits = []
  if (showBoard && row.board_name) bits.push(esc(row.board_name))
  bits.push(esc(authorName(row)))
  bits.push('좋아요 ' + Number(row.like_count || 0))
  bits.push('댓글 ' + Number(row.comment_count || 0))
  const when = formatKst(row.created_at)
  if (when) bits.push(esc(when))
  if (wasEdited(row.created_at, row.updated_at)) bits.push('<span class="cb-pill">수정됨</span>')
  if (row.is_hidden) bits.push('<span class="cb-pill">비공개</span>')
  return bits.join('<span aria-hidden="true"> · </span>')
}

function avatarHtml(url, name) {
  const letter = '<span class="cb-avatar cb-avatar-letter" aria-hidden="true">' + esc(avatarInitial(name)) + '</span>'
  if (!isAvatarUrl(url)) return letter
  return '<span class="cb-avatar-wrap" data-avatar>'
    + '<img class="cb-avatar" src="' + esc(url) + '" alt="" data-avatar-img hidden draggable="false">'
    + letter
    + '</span>'
}

function pagerHtml({ page, count, hasNext, hrefFor }) {
  if (page <= 1 && !hasNext) return ''
  const pages = typeof count === 'number' ? Math.max(1, Math.ceil(count / PAGE_SIZE)) : null
  const prev = page > 1 ? '<a class="btn ghost" href="' + esc(hrefFor(page - 1)) + '">이전</a>' : '<span class="btn ghost is-off">이전</span>'
  const next = hasNext ? '<a class="btn ghost" href="' + esc(hrefFor(page + 1)) + '">다음</a>' : '<span class="btn ghost is-off">다음</span>'
  const label = pages ? page + ' / ' + pages : String(page)
  return '<nav class="cb-pager" aria-label="페이지">' + prev + '<span class="cb-page-n">' + esc(label) + '</span>' + next + '</nav>'
}

function privateNote() {
  return '<p class="cb-note">비공개 게시판이에요. 글은 작성자와 운영자만 볼 수 있어요.</p>'
}

function writeHint() {
  if (member || session) return ''
  return '<p class="cb-note">글을 쓰려면 로그인해 주세요.</p>'
}

function fallbackNote() {
  return '<p class="cb-fallback">게시판 목록을 잠시 불러오지 못해서 기본 게시판을 보여 드려요. 글 저장은 목록이 돌아온 뒤에 할 수 있어요.</p>'
}

function crumbs(items) {
  return '<nav class="cb-crumbs" aria-label="경로">' + items.map((item, index) => {
    if (!item.href || index === items.length - 1) return '<span>' + esc(item.label) + '</span>'
    return '<a href="' + esc(item.href) + '">' + esc(item.label) + '</a><span aria-hidden="true">/</span>'
  }).join('') + '</nav>'
}

function setHeading(text, description) {
  document.getElementById('cb-title-text').textContent = text
  document.title = text + ' — MBBS.KR'
  if (!description) return
  const meta = document.querySelector('meta[name="description"]')
  if (meta) meta.setAttribute('content', description)
  const og = document.querySelector('meta[property="og:title"]')
  if (og) og.setAttribute('content', text + ' — MBBS.KR')
}

function setCanonical(path) {
  const href = 'https://mbbs.kr' + path
  const link = document.querySelector('link[rel="canonical"]')
  if (link) link.setAttribute('href', href)
  const og = document.querySelector('meta[property="og:url"]')
  if (og) og.setAttribute('content', href)
}

async function loadCatalog() {
  if (catalogCache) return catalogCache
  const { data, error } = await sb.from('games').select('id,name,sort,active').eq('active', true).order('sort', { ascending: true }).limit(50)
  if (error || !Array.isArray(data)) catalogCache = { fallback: true, games: [FALLBACK_GAME] }
  else catalogCache = { fallback: false, games: data }
  return catalogCache
}

async function boardsFor(gameId) {
  if (boardsCache.has(gameId)) return boardsCache.get(gameId)
  const { data, error } = await sb.from('boards').select('id,game_id,slug,name_ko,sort,is_private').eq('game_id', gameId).order('sort', { ascending: true }).limit(50)
  const pack = error || !Array.isArray(data)
    ? { fallback: true, boards: FALLBACK_BOARDS.map((board) => Object.assign({ game_id: gameId }, board)) }
    : { fallback: false, boards: data }
  boardsCache.set(gameId, pack)
  return pack
}

function findGame(cat, gameId) {
  return cat.games.find((game) => String(game.id) === String(gameId)) || null
}

async function resolveBoard(gameId, boardSlug) {
  const cat = await loadCatalog()
  const game = findGame(cat, gameId)
  if (!game) return null
  const pack = await boardsFor(game.id)
  const board = pack.boards.find((item) => String(item.slug) === String(boardSlug))
  if (!board) return null
  return { game, board, pack }
}

function listColumns(withCharacter) {
  return withCharacter ? LIST_COLS + ',character_id' : LIST_COLS
}

function missingCharacterColumn(error) {
  if (!error) return false
  const msg = String(error.message || '') + ' ' + String(error.details || '')
  return /character_id/.test(msg) && (error.code === '42703' || error.code === 'PGRST204' || /does not exist|schema cache/i.test(msg))
}

async function fetchLatest(gameId) {
  const run = (columns) => sb.from('post_list').select(columns).eq('game_id', gameId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE)
  let res = await run(listColumns(true))
  if (missingCharacterColumn(res.error)) res = await run(LIST_COLS)
  if (res.error) return { error: res.error, rows: [] }
  return { error: null, rows: res.data || [] }
}

async function fetchBoardPosts(game, board, limit) {
  const run = (columns) => {
    let query = sb.from('post_list').select(columns)
    if (board.id != null) query = query.eq('board_id', board.id)
    else query = query.eq('game_id', game.id).eq('board_slug', board.slug)
    return query.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit)
  }
  let res = await run(listColumns(isStoryBoard(board)))
  if (missingCharacterColumn(res.error)) res = await run(LIST_COLS)
  if (res.error) return { error: res.error, rows: [] }
  return { error: null, rows: res.data || [] }
}

async function fetchBoard(game, board, page) {
  const from = (page - 1) * PAGE_SIZE
  const run = (columns) => {
    let query = sb.from('post_list').select(columns, { count: 'exact' })
    if (board.id != null) query = query.eq('board_id', board.id)
    else query = query.eq('game_id', game.id).eq('board_slug', board.slug)
    return query.order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, from + PAGE_SIZE - 1).limit(PAGE_SIZE)
  }
  let res = await run(listColumns(isStoryBoard(board)))
  if (missingCharacterColumn(res.error)) res = await run(LIST_COLS)
  if (res.error) return { error: res.error, rows: [], count: null }
  return { error: null, rows: res.data || [], count: res.count }
}

async function fetchPost(postId, opts) {
  const columns = opts && opts.character ? DETAIL_COLS + ',character_id' : DETAIL_COLS
  let res = await sb.from('post_detail').select(columns).eq('id', postId).limit(1)
  if (opts && opts.character && missingCharacterColumn(res.error)) {
    res = await sb.from('post_detail').select(DETAIL_COLS).eq('id', postId).limit(1)
  }
  if (res.error) return { error: res.error, post: null }
  return { error: null, post: res.data && res.data[0] ? res.data[0] : null }
}

async function fetchComments(postId, page) {
  const from = (page - 1) * PAGE_SIZE
  const { data, error, count } = await sb.from('comment_list').select(COMMENT_COLS, { count: 'exact' }).eq('post_id', postId).order('created_at', { ascending: true }).order('id', { ascending: true }).range(from, from + PAGE_SIZE - 1).limit(PAGE_SIZE)
  if (error) return { error, rows: [], count: null }
  return { error: null, rows: data || [], count }
}

async function fetchLiked(postId) {
  const { data, error } = await sb.from('likes').select('post_id').eq('post_id', postId).limit(1)
  if (error) return false
  return !!(data && data.length)
}

function publicUrl(path) {
  if (!isDisplayPath(path)) return ''
  const { data } = sb.storage.from(BUCKET).getPublicUrl(path)
  const url = data && data.publicUrl
  if (!url || url.indexOf(PUBLIC_PREFIX) !== 0) return ''
  return url
}

function ensureMember() {
  if (!session) {
    showAlert('로그인한 뒤에 할 수 있어요.')
    document.getElementById('cb-auth').scrollIntoView({ block: 'center' })
    return false
  }
  if (!member) {
    showAlert('게임에서 닉네임을 정한 뒤에 할 수 있어요.')
    document.getElementById('cb-gate').scrollIntoView({ block: 'center' })
    return false
  }
  return true
}

async function onClick(event) {
  const button = event.target.closest('[data-act]')
  if (!button || button.disabled) return
  const act = button.dataset.act
  if (act === 'login') {
    event.preventDefault()
    await signIn(button)
    return
  }
  if (act === 'logout') {
    event.preventDefault()
    await signOut()
    return
  }
  if (act === 'zoom') {
    event.preventDefault()
    const img = button.querySelector('img')
    openZoom((img && (img.currentSrc || img.src)) || button.dataset.src || '')
    return
  }
  if (act === 'share') {
    event.preventDefault()
    await shareLink(button.dataset.url || location.href, button.dataset.title || document.title)
    return
  }
  if (act === 'report') {
    event.preventDefault()
    openReport(button.dataset.type, button.dataset.id)
    return
  }
  if (act === 'report-close' || act === 'zoom-close') {
    event.preventDefault()
    const dialog = button.closest('dialog')
    if (dialog) dialog.close()
    return
  }
  if (act === 'edit-comment') {
    event.preventDefault()
    if (!ensureMember()) return
    beginCommentEdit(button)
    return
  }
  if (act === 'edit-comment-cancel') {
    event.preventDefault()
    location.reload()
    return
  }
  if (act === 'drop-existing' || act === 'drop-file') {
    event.preventDefault()
    dropPreview(act, button.dataset.key)
    return
  }
  if (act === 'pick-character') {
    event.preventDefault()
    if (busy) return
    const form = button.closest('form')
    const input = form && form.elements.character_id
    const id = String(button.dataset.id || '').trim()
    if (!form || !input || !isCharacterId(id)) return
    input.dataset.resolvedId = id
    input.dataset.resolvedQuery = normalizeCharacterName(input.value)
    checkCharacterField(form)
    return
  }
  if (busy) return
  if (act === 'like') {
    event.preventDefault()
    await toggleLike(button)
    return
  }
  if (act === 'hide' || act === 'unhide') {
    event.preventDefault()
    await setHidden(button, act === 'hide')
    return
  }
  if (act === 'del-post' || act === 'del-comment') {
    event.preventDefault()
    await removeRow(button)
  }
}

async function onSubmit(event) {
  const form = event.target
  if (!(form instanceof HTMLFormElement) || !form.dataset.form) return
  event.preventDefault()
  if (busy) return
  busy = true
  form.querySelectorAll('button[type="submit"]').forEach((node) => { node.disabled = true })
  try {
    if (form.dataset.form === 'post') await submitPost(form)
    else if (form.dataset.form === 'comment') await submitComment(form)
    else if (form.dataset.form === 'comment-edit') await submitCommentEdit(form)
    else if (form.dataset.form === 'report') await submitReport(form)
  } finally {
    busy = false
    form.querySelectorAll('button[type="submit"]').forEach((node) => { node.disabled = false })
  }
}

function onChange(event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement) || input.type !== 'file' || input.id !== 'cb-files') return
  const errors = []
  Array.from(input.files || []).forEach((file) => {
    const type = normalizeImageType(file)
    const err = imageFileError({ type, size: file.size, name: file.name }, composer.existing.length + composer.files.length)
    if (err) {
      errors.push(err)
      return
    }
    composer.files.push({ file, type, url: URL.createObjectURL(file), key: crypto.randomUUID() })
  })
  input.value = ''
  if (errors.length) showAlert(errors[0])
  else showAlert('')
  renderPreviews()
}

function onInput(event) {
  const field = event.target
  if (!field || !field.form) return
  if (field.name === 'character_id') {
    if (!busy) scheduleCharacterCheck(field.form, field)
    return
  }
  if (!field.maxLength || field.maxLength < 0) return
  const box = field.parentElement && field.parentElement.querySelector('[data-count]')
  if (box) box.textContent = String(field.value.length)
}

async function signIn(button) {
  const provider = button.dataset.provider
  if (provider !== 'google' && provider !== 'kakao') return
  const { data } = await sb.auth.getSession()
  if (data.session) return
  button.disabled = true
  const { error } = await sb.auth.signInWithOAuth({
    provider,
    options: { redirectTo: returnUrl(location.href) },
  })
  if (error) {
    button.disabled = false
    showAlert(safeErrorMessage(error))
  }
}

async function signOut() {
  await sb.auth.signOut({ scope: 'local' })
  location.assign('/community')
}

async function submitPost(form) {
  if (!ensureMember()) return
  const story = form.dataset.slug === 'story'
  let characterId = ''
  let storyCard = null
  if (story) {
    if (!admin) return showAlert('캐릭터 스토리는 운영자만 쓸 수 있어요.')
    clearTimeout(characterTimer)
    characterNameGen += 1
    const gate = await checkCharacterField(form, { commit: true })
    if (!gate.ok) {
      if (gate.error) showAlert(gate.error)
      return
    }
    characterId = gate.id
    storyCard = gate.card
    if (form.elements.character_id) form.elements.character_id.value = gate.id
  }
  const titleSource = story ? storyTitle(storyCard) : form.elements.title.value
  if (story && !titleSource) return showAlert('캐릭터 이름을 확인하지 못해서 제목을 만들 수 없어요.')
  if (story && form.elements.title) form.elements.title.value = titleSource
  const title = validateText(titleSource, { min: 1, max: 100, empty: '제목을 입력해 주세요.' })
  if (!title.ok) return showAlert(title.error)
  const body = validateText(form.elements.body.value, { min: 1, max: 10000, empty: '내용을 입력해 주세요.' })
  if (!body.ok) return showAlert(body.error)
  const uid = session.user.id
  if (composer.existing.length + composer.files.length > MAX_IMAGES) return showAlert('이미지는 글당 4장까지예요.')
  if (composer.existing.some((path) => !pathOwnedBy(path, uid))) return showAlert('이미지 경로가 계정과 맞지 않아 저장할 수 없어요.')
  const boardId = Number(form.dataset.board)
  if (!Number.isSafeInteger(boardId)) return showAlert('게시판 번호를 불러오지 못해서 저장할 수 없어요.')
  let uploaded = []
  try {
    uploaded = await uploadAll(composer.files, uid)
  } catch (error) {
    showAlert(safeErrorMessage(error))
    return
  }
  const imagePaths = composer.existing.concat(uploaded)
  const editing = form.dataset.mode === 'edit'
  const payload = { title: title.value, body: body.value, image_paths: imagePaths }
  if (story) payload.character_id = characterId
  const write = editing
    ? sb.from('posts').update(payload).eq('id', Number(form.dataset.post))
    : sb.from('posts').insert(Object.assign({ board_id: boardId }, payload)).select('id').limit(1)
  const { data, error } = await write
  if (error) {
    await removeQuiet(uploaded)
    if (story && error.code === '23505') {
      await checkCharacterField(form, { commit: true })
      showAlert(STORY_TAKEN_COPY)
      return
    }
    showAlert(story ? storySaveError(error) : safeErrorMessage(error))
    return
  }
  const dropped = composer.original.filter((path) => imagePaths.indexOf(path) === -1 && pathOwnedBy(path, uid))
  await removeQuiet(dropped)
  const nextId = editing ? Number(form.dataset.post) : data && data[0] && data[0].id
  const next = nextId ? postPath(form.dataset.game, form.dataset.slug, nextId) : boardPath(form.dataset.game, form.dataset.slug)
  location.assign(next)
}

async function submitComment(form) {
  if (!ensureMember()) return
  const body = validateText(form.elements.body.value, { min: 1, max: 2000, empty: '댓글을 입력해 주세요.' })
  if (!body.ok) return showAlert(body.error)
  const postId = Number(form.dataset.post)
  const { error } = await sb.from('comments').insert({ post_id: postId, body: body.value })
  if (error) return showAlert(safeErrorMessage(error))
  const { count } = await sb.from('comment_list').select('id', { count: 'exact' }).eq('post_id', postId).limit(1)
  const total = typeof count === 'number' ? count : 1
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const route = parseCommunityRoute(location.pathname, location.search)
  location.assign(withPage(postPath(route.gameId, route.boardSlug, postId), last, 'cpage'))
}

async function submitCommentEdit(form) {
  if (!ensureMember()) return
  const body = validateText(form.elements.body.value, { min: 1, max: 2000, empty: '댓글을 입력해 주세요.' })
  if (!body.ok) return showAlert(body.error)
  const { error } = await sb.from('comments').update({ body: body.value }).eq('id', Number(form.dataset.id))
  if (error) return showAlert(safeErrorMessage(error))
  location.reload()
}

async function submitReport(form) {
  if (!ensureMember()) return
  const reason = validateText(form.elements.reason.value, { min: 1, max: 500, empty: '신고 이유를 입력해 주세요.' })
  const dialog = document.getElementById('cb-report')
  const errorEl = dialog.querySelector('[data-report-error]')
  if (!reason.ok) {
    errorEl.hidden = false
    errorEl.textContent = reason.error
    return
  }
  const type = dialog.dataset.type
  const id = Number(dialog.dataset.id)
  if ((type !== 'post' && type !== 'comment') || !Number.isSafeInteger(id)) return
  const { error } = await sb.from('reports').insert({ target_type: type, target_id: id, reason: reason.value })
  if (error) {
    errorEl.hidden = false
    errorEl.textContent = safeErrorMessage(error)
    return
  }
  dialog.close()
  errorEl.hidden = true
  toast('신고를 접수했어요. 감사합니다.')
}

async function toggleLike(button) {
  if (!ensureMember()) return
  busy = true
  button.disabled = true
  const postId = Number(button.dataset.id)
  const liked = button.dataset.liked === '1'
  try {
    const result = liked
      ? await sb.from('likes').delete().eq('post_id', postId)
      : await sb.from('likes').insert({ post_id: postId })
    if (result.error && result.error.code === '23505') {
      paintLike(button, true, false)
      return
    }
    if (result.error) {
      showAlert(safeErrorMessage(result.error))
      return
    }
    paintLike(button, !liked, true)
  } finally {
    busy = false
    button.disabled = false
  }
}

function paintLike(button, liked, adjust) {
  const current = Number(button.dataset.count || 0)
  let count = current
  if (adjust && liked && button.dataset.liked !== '1') count = current + 1
  if (adjust && !liked && button.dataset.liked === '1') count = Math.max(0, current - 1)
  button.dataset.liked = liked ? '1' : '0'
  button.dataset.count = String(count)
  button.classList.toggle('on', liked)
  button.classList.toggle('ghost', !liked)
  button.textContent = '좋아요 ' + count
}

async function setHidden(button, hidden) {
  if (!admin) return
  const noun = button.dataset.kind === 'comment' ? '댓글' : '글'
  if (!confirm(hidden ? '이 ' + noun + '을 비공개로 전환할까요?' : '이 ' + noun + '을 다시 공개할까요?')) return
  busy = true
  const table = button.dataset.kind === 'comment' ? 'comments' : 'posts'
  const { error } = await sb.from(table).update({ is_hidden: hidden }).eq('id', Number(button.dataset.id))
  busy = false
  if (error) return showAlert(safeErrorMessage(error))
  location.reload()
}

async function removeRow(button) {
  const comment = button.dataset.act === 'del-comment'
  if (!confirm(comment ? '이 댓글을 지울까요?' : '이 글을 지울까요? 댓글도 함께 지워질 수 있어요.')) return
  busy = true
  const table = comment ? 'comments' : 'posts'
  const { error } = await sb.from(table).delete().eq('id', Number(button.dataset.id))
  busy = false
  if (error) return showAlert(safeErrorMessage(error))
  if (comment) location.reload()
  else location.assign(button.dataset.next || '/community')
}

async function uploadAll(files, uid) {
  const paths = []
  try {
    for (const item of files) {
      const ext = IMAGE_TYPES[item.type]
      const path = uid + '/' + crypto.randomUUID() + '.' + ext
      const { error } = await sb.storage.from(BUCKET).upload(path, item.file, {
        contentType: item.type,
        upsert: false,
      })
      if (error) throw error
      paths.push(path)
    }
    return paths
  } catch (error) {
    await removeQuiet(paths)
    throw error
  }
}

async function removeQuiet(paths) {
  const own = (paths || []).filter((path) => session && session.user && pathOwnedBy(path, session.user.id))
  if (!own.length) return
  await sb.storage.from(BUCKET).remove(own)
}

function resetComposer() {
  composer.files.forEach((item) => URL.revokeObjectURL(item.url))
  composer.existing = []
  composer.files = []
  composer.original = []
}

function renderPreviews() {
  const box = document.getElementById('cb-previews')
  if (!box) return
  box.replaceChildren()
  composer.existing.forEach((path) => box.append(previewFigure(publicUrl(path), '첨부 이미지', 'drop-existing', path)))
  composer.files.forEach((item) => box.append(previewFigure(item.url, '올릴 이미지', 'drop-file', item.key)))
}

function previewFigure(src, alt, act, key) {
  const figure = document.createElement('figure')
  const img = document.createElement('img')
  img.alt = alt
  img.draggable = false
  if (src) img.src = src
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'btn ghost'
  button.dataset.act = act
  button.dataset.key = key
  button.textContent = '빼기'
  figure.append(img, button)
  return figure
}

function dropPreview(act, key) {
  if (act === 'drop-existing') composer.existing = composer.existing.filter((path) => path !== key)
  if (act === 'drop-file') {
    const item = composer.files.find((file) => file.key === key)
    if (item) URL.revokeObjectURL(item.url)
    composer.files = composer.files.filter((file) => file.key !== key)
  }
  renderPreviews()
}

function beginCommentEdit(button) {
  const item = button.closest('[data-comment]')
  if (!item || item.querySelector('form')) return
  const body = item.querySelector('.cb-cbody')
  const text = body ? body.textContent : ''
  const form = document.createElement('form')
  form.dataset.form = 'comment-edit'
  form.dataset.id = item.dataset.comment
  const label = document.createElement('label')
  label.className = 'cb-field'
  label.append('댓글')
  const area = document.createElement('textarea')
  area.name = 'body'
  area.required = true
  area.maxLength = 2000
  area.rows = 4
  area.value = text
  const count = document.createElement('span')
  count.className = 'cb-count'
  const num = document.createElement('span')
  num.dataset.count = '1'
  num.textContent = String(text.length)
  count.append(num, '/2000')
  label.append(area, count)
  const actions = document.createElement('div')
  actions.className = 'cb-actions'
  const save = document.createElement('button')
  save.className = 'btn red'
  save.type = 'submit'
  save.textContent = '저장'
  const cancel = document.createElement('button')
  cancel.className = 'btn ghost'
  cancel.type = 'button'
  cancel.dataset.act = 'edit-comment-cancel'
  cancel.textContent = '취소'
  actions.append(save, cancel)
  form.append(label, actions)
  if (body) body.replaceWith(form)
  area.focus()
}

function openReport(type, id) {
  if (type !== 'post' && type !== 'comment') return
  if (!/^[1-9]\d*$/.test(String(id))) return
  if (!ensureMember()) return
  const dialog = document.getElementById('cb-report')
  dialog.dataset.type = type
  dialog.dataset.id = String(id)
  const area = dialog.querySelector('textarea')
  area.value = ''
  const errorEl = dialog.querySelector('[data-report-error]')
  errorEl.hidden = true
  errorEl.textContent = ''
  const count = dialog.querySelector('[data-count]')
  if (count) count.textContent = '0'
  dialog.showModal()
}

function openZoom(src) {
  const stored = src && src.indexOf(PUBLIC_PREFIX) === 0
  if (!stored && !isCardImageSrc(src)) return
  const img = document.getElementById('cb-zoom-img')
  img.src = src
  img.draggable = false
  document.getElementById('cb-zoom').showModal()
}

function lockImages(root) {
  const scope = root || document
  scope.querySelectorAll('img').forEach((img) => { img.draggable = false })
}

async function shareLink(url, title) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch (error) {
      if (error && error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    toast('링크를 복사했어요.')
  } catch {
    toast('링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요.')
  }
}

function loadNpcCardText() {
  return fetch(LIVE_NPC_CARD_CSV, { credentials: 'omit', cache: 'no-store' })
    .then(async (res) => (res.ok ? res.text() : ''))
    .catch(() => '')
}

function loadCardPool() {
  // Live host only. Read cards.csv and npc_cards.csv, then merge them.
  // A shared id keeps the cards.csv row. If npc_cards.csv fails, player lookup still works.
  // Do not use the staging card host.
  if (!cardPoolPromise) {
    cardPoolPromise = fetch(LIVE_CARD_CSV, { credentials: 'omit', cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('cards')
        const playerText = await res.text()
        const npcText = await loadNpcCardText()
        const assembled = assembleCardPool(playerText, npcText)
        if (!assembled.ok) throw new Error('cards')
        cardPool = assembled.cards
        return assembled.cards
      })
      .catch((error) => {
        cardPoolPromise = null
        cardPool = null
        throw error
      })
  }
  return cardPoolPromise
}

async function loadStoryCard(characterId) {
  const id = isCharacterId(characterId) ? String(characterId).trim() : ''
  if (!id) return null
  let card = null
  let failed = false
  try {
    card = (await loadCardPool()).get(id) || null
  } catch {
    failed = true
  }
  return { html: storyCardHtml(card, id, failed), card }
}

async function withStoryTitles(rows) {
  const list = Array.isArray(rows) ? rows : []
  if (!list.some((row) => isCharacterId(row && row.character_id))) return list
  let pool
  try {
    pool = await loadCardPool()
  } catch {
    return list
  }
  return list.map((row) => {
    const id = isCharacterId(row.character_id) ? String(row.character_id).trim() : ''
    const card = id ? pool.get(id) : null
    const generated = card ? storyTitle(card) : ''
    return generated ? Object.assign({}, row, { title: generated }) : row
  })
}

function storySaveError(error) {
  const raw = String((error && (error.message || error.details)) || '')
  if (/character_id/i.test(raw) && /permission denied/i.test(raw)) {
    return '캐릭터 ID를 저장할 권한이 없어 등록되지 않았어요.'
  }
  return safeErrorMessage(error)
}

function characterDigits(value) {
  return String(value || '').trim().replace(/\s+/g, '')
}

function clearGeneratedTitle(form) {
  const title = form.elements.title
  if (title && title.readOnly) title.value = ''
}

function scheduleCharacterCheck(form, field) {
  clearTimeout(characterTimer)
  const token = ++characterNameGen
  const raw = String(field.value || '').trim()
  const digits = characterDigits(raw)
  if (!raw || /^\d+$/.test(digits)) {
    checkCharacterField(form)
    return
  }
  const valueNow = field.value
  const afterPool = (pool) => {
    if (token !== characterNameGen || field.value !== valueNow) return
    const match = pool ? matchCharactersByName(pool, valueNow) : { kind: 'none' }
    if (match.kind === 'exact' || match.kind === 'choose') {
      if (!busy) checkCharacterField(form)
      return
    }
    characterTimer = setTimeout(() => {
      if (token !== characterNameGen || busy || field.value !== valueNow) return
      checkCharacterField(form)
    }, CHARACTER_LOOKUP_DEBOUNCE)
  }
  if (cardPool) afterPool(cardPool)
  else loadCardPool().then(afterPool).catch(() => afterPool(null))
}

async function checkCharacterField(form, opts) {
  const commit = !!(opts && opts.commit)
  const status = form.querySelector('[data-character-status]')
  const preview = form.querySelector('[data-character-preview]')
  const picks = form.querySelector('[data-character-picks]')
  const input = form.elements.character_id
  if (!status || !preview || !input) return { ok: false, error: '캐릭터 아이디 또는 이름을 입력해 주세요.' }
  const raw = String(input.value || '').trim()
  const digits = characterDigits(raw)
  const seq = ++characterSeq
  const stale = () => !commit && seq !== characterSeq
  const paintText = (message) => {
    if (stale()) return
    status.hidden = !message
    status.replaceChildren()
    if (message) status.append(document.createTextNode(message))
  }
  const paintPreview = (card) => {
    if (stale()) return
    const id = card && isCharacterId(card.id) ? String(card.id).trim() : ''
    preview.innerHTML = id ? storyCardHtml(card, id, false) : ''
    bindCardImages(preview)
  }
  const clearPicks = () => {
    if (stale()) return
    if (picks) {
      picks.hidden = true
      picks.replaceChildren()
    }
    input.setAttribute('aria-expanded', 'false')
  }
  const paintPicks = (cards, selectedId) => {
    if (stale() || !picks) return
    picks.replaceChildren()
    if (!cards.length) {
      picks.hidden = true
      input.setAttribute('aria-expanded', 'false')
      return
    }
    cards.forEach((card) => {
      const item = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'cb-char-pick' + (String(card.id) === selectedId ? ' is-on' : '')
      button.dataset.act = 'pick-character'
      button.dataset.id = String(card.id)
      button.setAttribute('role', 'option')
      button.setAttribute('aria-selected', String(card.id) === selectedId ? 'true' : 'false')
      button.textContent = characterLabel(card) || String(card.name || '')
      item.append(button)
      picks.append(item)
    })
    picks.hidden = false
    input.setAttribute('aria-expanded', 'true')
  }
  const queryKey = normalizeCharacterName(raw)
  if (input.dataset.resolvedQuery && input.dataset.resolvedQuery !== queryKey) {
    delete input.dataset.resolvedId
    delete input.dataset.resolvedQuery
  }
  const confirmCharacter = async (card, flags) => {
    if (!(flags && flags.keepPicks)) clearPicks()
    const id = String(card.id).trim()
    paintText('확인 중이에요.')
    const boardId = Number(form.dataset.board)
    const currentId = Number(form.dataset.post)
    if (!Number.isSafeInteger(boardId)) {
      const message = '게시판 번호를 불러오지 못해서 확인할 수 없어요.'
      paintText(message)
      paintPreview(card)
      return { ok: false, error: message }
    }
    let query = sb.from('posts').select('id,title').eq('board_id', boardId).eq('character_id', id).limit(1)
    if (Number.isSafeInteger(currentId) && currentId > 0) query = query.neq('id', currentId)
    const found = await query
    if (stale()) return { ok: false, error: '' }
    if (found.error) {
      const message = /permission denied/i.test(String(found.error.message || ''))
        ? '캐릭터 ID를 확인하거나 저장할 권한이 없어 등록할 수 없어요.'
        : missingCharacterColumn(found.error)
        ? '캐릭터 ID를 저장할 준비가 아직 안 됐어요.'
        : '이미 등록됐는지 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
      paintText(message)
      paintPreview(card)
      return { ok: false, error: message }
    }
    const taken = found.data && found.data[0]
    if (taken) {
      if (!stale()) {
        status.hidden = false
        status.replaceChildren()
        status.append(document.createTextNode(STORY_TAKEN_COPY))
        status.append(document.createTextNode(' '))
        const link = document.createElement('a')
        link.href = postPath(form.dataset.game, 'story', taken.id)
        link.textContent = storyTitle(card) || (taken.title ? String(taken.title) : '이 글 보기')
        status.append(link)
        paintPreview(card)
      }
      return { ok: false, error: STORY_TAKEN_COPY, taken: true }
    }
    paintText('')
    paintPreview(card)
    const title = form.elements.title
    const generated = storyTitle(card)
    if (title && generated && !stale()) {
      title.value = generated
      title.readOnly = true
    }
    return { ok: true, id, card }
  }
  if (/^\d+$/.test(digits)) {
    clearPicks()
    delete input.dataset.resolvedId
    delete input.dataset.resolvedQuery
    if (!isCharacterId(digits)) {
      const message = '캐릭터 ID는 5자리 숫자예요.'
      paintText(digits.length >= 5 ? message : '')
      if (!stale()) preview.replaceChildren()
      return { ok: false, error: message }
    }
    paintText('확인 중이에요.')
    let pool
    try {
      pool = await loadCardPool()
    } catch {
      if (stale()) return { ok: false, error: '' }
      const message = '캐릭터 목록을 불러오지 못해서 ID를 확인할 수 없어요.'
      paintText(message)
      if (!stale()) preview.replaceChildren()
      return { ok: false, error: message }
    }
    if (stale()) return { ok: false, error: '' }
    const card = pool.get(digits)
    if (!card) {
      const message = '카드 목록에 없는 캐릭터예요.'
      paintText(message)
      if (!stale()) preview.replaceChildren()
      return { ok: false, error: message }
    }
    return confirmCharacter(card)
  }
  if (!raw) {
    clearPicks()
    delete input.dataset.resolvedId
    delete input.dataset.resolvedQuery
    paintText('')
    if (!stale()) preview.replaceChildren()
    return { ok: false, error: '캐릭터 아이디 또는 이름을 입력해 주세요.' }
  }
  let pool
  try {
    pool = await loadCardPool()
  } catch {
    if (stale()) return { ok: false, error: '' }
    clearPicks()
    const message = '캐릭터 목록을 불러오지 못해서 이름을 확인할 수 없어요.'
    paintText(message)
    if (!stale()) preview.replaceChildren()
    return { ok: false, error: message }
  }
  if (stale()) return { ok: false, error: '' }
  const match = matchCharactersByName(pool, raw)
  if (match.kind === 'exact' && match.cards[0]) {
    clearPicks()
    return confirmCharacter(match.cards[0])
  }
  if (match.kind === 'choose' || match.kind === 'partial') {
    const selected = String(input.dataset.resolvedId || '')
    const chosen = match.cards.find((card) => String(card.id) === selected) || null
    paintPicks(match.cards, chosen ? String(chosen.id) : '')
    if (chosen) return confirmCharacter(chosen, { keepPicks: true })
    const message = match.kind === 'choose'
      ? '같은 이름이 여러 등급이에요. 목록에서 골라 주세요.'
      : '목록에서 캐릭터를 골라 주세요.'
    paintText(match.kind === 'choose' || commit ? message : '')
    if (!stale()) preview.replaceChildren()
    if (!stale()) clearGeneratedTitle(form)
    return { ok: false, error: message }
  }
  clearPicks()
  const message = '카드 목록에 없는 캐릭터예요.'
  paintText(message)
  if (!stale()) preview.replaceChildren()
  if (!stale()) clearGeneratedTitle(form)
  return { ok: false, error: message }
}

function bindAvatars(root) {
  const scope = root || document
  scope.querySelectorAll('[data-avatar]').forEach((wrap) => {
    if (wrap.dataset.bound === '1') return
    wrap.dataset.bound = '1'
    const img = wrap.querySelector('[data-avatar-img]')
    const letter = wrap.querySelector('.cb-avatar-letter')
    if (!img || !letter) return
    const showPhoto = () => {
      img.hidden = false
      letter.hidden = true
    }
    const showLetter = () => {
      img.remove()
      letter.hidden = false
    }
    img.draggable = false
    img.addEventListener('load', showPhoto)
    img.addEventListener('error', showLetter)
    if (img.complete) {
      if (img.naturalWidth > 0) showPhoto()
      else showLetter()
    }
  })
}

function bindCardImages(root) {
  const scope = root || document
  scope.querySelectorAll('img[data-card-img]').forEach((img) => {
    if (img.dataset.bound === '1') return
    img.dataset.bound = '1'
    img.draggable = false
    const chain = [img.getAttribute('src'), img.dataset.npc, img.dataset.thumb].filter((url, index, all) => url && all.indexOf(url) === index)
    let step = 0
    img.addEventListener('error', () => {
      step += 1
      if (step < chain.length) img.src = chain[step]
    })
  })
}

function showAlert(message) {
  const el = document.getElementById('cb-alert')
  if (!message) {
    el.hidden = true
    el.textContent = ''
    return
  }
  el.hidden = false
  el.textContent = message
  el.scrollIntoView({ block: 'nearest' })
}

let toastTimer = 0
function toast(message) {
  const el = document.getElementById('cb-toast')
  el.hidden = false
  el.textContent = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { el.hidden = true }, 2800)
}

function refreshCounts() {
  document.querySelectorAll('#cb-main textarea, #cb-main input[maxlength]:not([name="character_id"]), #cb-report textarea').forEach((field) => {
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
