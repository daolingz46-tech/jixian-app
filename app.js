// 即现 App：启动页 → 登录 → 发现/详情/收藏/我的
const $ = (s) => document.querySelector(s)
const KEY_USER = 'jixian-app-user'
const KEY_SAVED = 'jixian-app-saved'
const KEY_THEME = 'jixian-app-theme'

const user = () => {
  try { return JSON.parse(localStorage.getItem(KEY_USER) || 'null') } catch { return null }
}
const saved = () => {
  try { return JSON.parse(localStorage.getItem(KEY_SAVED) || '{}') } catch { return {} }
}
const prefersReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))

const SVG_BOOKMARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>'
const SVG_BOOKMARK_ON = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>'
const SVG_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
const SVG_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

let toastTimer, undoAction
function toast(msg, onUndo, durationMs) {
  const t = $('#toast')
  undoAction = onUndo
  if (onUndo) {
    t.innerHTML = ''
    const span = document.createElement('span')
    span.textContent = msg
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'toast-undo'
    btn.textContent = '撤销'
    btn.onclick = () => {
      const act = undoAction
      undoAction = null
      t.classList.remove('on')
      act?.()
    }
    t.append(span, btn)
  } else {
    t.textContent = msg
  }
  t.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { t.classList.remove('on'); undoAction = null }, durationMs || (onUndo ? 3800 : 2000))
}

function pop(el) {
  if (!el || prefersReduced() || typeof el.animate !== 'function') return
  el.getAnimations().forEach((a) => a.cancel())
  el.animate(
    [{ transform: 'scale(0.86)' }, { transform: 'scale(1.12)', offset: 0.55 }, { transform: 'scale(1)' }],
    { duration: 260, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
  )
}

async function copyText(text, btn) {
  let ok = false
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); ok = true }
  } catch {}
  if (!ok) {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.cssText = 'position:fixed;left:-9999px;opacity:0'
      document.body.appendChild(ta)
      ta.select()
      ok = document.execCommand('copy')
      ta.remove()
    } catch {}
  }
  if (!ok) return toast('复制失败，请长按手动复制')
  if (btn) {
    btn.classList.add('is-copied')
    btn.innerHTML = SVG_CHECK + '<span>已复制</span>'
    pop(btn)
    clearTimeout(btn._copyTimer)
    btn._copyTimer = setTimeout(() => {
      btn.classList.remove('is-copied')
      btn.innerHTML = SVG_COPY + '<span>复制</span>'
    }, 1600)
  }
  toast('已复制到剪贴板')
}

/* ---------- 外观主题（跟随系统 / 浅色 / 深色） ---------- */
const THEME_MODES = ['auto', 'light', 'dark']
const THEME_LABELS = { auto: '跟随系统', light: '浅色', dark: '深色' }
const darkMedia = matchMedia('(prefers-color-scheme: dark)')

function getThemePref() {
  try {
    const v = localStorage.getItem(KEY_THEME)
    return THEME_MODES.includes(v) ? v : 'auto'
  } catch { return 'auto' }
}
function applyTheme(pref, animate = false) {
  const resolved = pref === 'auto' ? (darkMedia.matches ? 'dark' : 'light') : pref
  if (animate && !prefersReduced()) {
    document.documentElement.classList.add('theme-animating')
    setTimeout(() => document.documentElement.classList.remove('theme-animating'), 260)
  }
  document.documentElement.dataset.theme = resolved
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = resolved === 'dark' ? '#141d19' : '#f8f9f6'
  const label = $('#themeLabel')
  if (label) label.textContent = THEME_LABELS[pref] || '跟随系统'
}
function cycleTheme() {
  const cur = getThemePref()
  const next = THEME_MODES[(THEME_MODES.indexOf(cur) + 1) % THEME_MODES.length]
  try { localStorage.setItem(KEY_THEME, next) } catch {}
  applyTheme(next, true)
  toast('外观已切换：' + THEME_LABELS[next])
}

/* ---------- 屏幕与启动页 ---------- */
const NAV_TITLES = { login: '登录', main: '即现' }
function screen(name) {
  document.querySelectorAll('.screen').forEach((s) => {
    if (s.id === 'splash') return
    s.classList.toggle('on', s.id === name)
  })
  const nav = $('#navbar')
  if (name === 'splash') {
    nav.classList.add('hide')
  } else {
    nav.classList.remove('hide')
    $('#navTitle').textContent = NAV_TITLES[name] || '即现'
    const sp = $('#splash')
    if (sp && !sp.classList.contains('leaving')) {
      sp.classList.add('leaving')
      setTimeout(() => sp.remove(), prefersReduced() ? 0 : 280)
    }
  }
}

function splash() {
  const tip = $('#splashTip')
  if (tip) tip.textContent = `正在加载 ${CASES.length} 个有来源的案例…`
  // 老用户无需等待假进度条，直接进入主界面
  if (user()) {
    enterApp()
    return
  }
  screen('splash')
  let p = 0, done = false
  const bar = $('#splash .bar i')
  const finish = () => {
    if (done) return
    done = true
    clearInterval(tick)
    screen('login')
  }
  const tick = setInterval(() => {
    p += Math.random() * 32 + 22
    if (bar) bar.style.transform = `scaleX(${Math.min(1, p / 100)})`
    if (p >= 100) {
      clearInterval(tick)
      setTimeout(finish, 140)
    }
  }, 80)
  const sp = $('#splash')
  if (sp) sp.onclick = finish
}

/* ---------- 登录 ---------- */
let cooldown = 0, cooldownTimer
function showErr(msg, fieldId) {
  $('#loginErr').textContent = msg
  document.querySelectorAll('.field.is-error').forEach((f) => f.classList.remove('is-error'))
  if (msg && fieldId) {
    const field = $('#' + fieldId)
    if (field) {
      void field.offsetWidth
      field.classList.add('is-error')
      field.querySelector('input')?.focus()
    }
  }
}

function sendCode() {
  const phone = $('#phone').value.trim()
  if (!/^1\d{10}$/.test(phone)) return showErr('请输入 11 位手机号', 'phoneField')
  cooldown = 60
  const btn = $('#codeBtn')
  btn.disabled = true
  btn.textContent = cooldown + 's'
  showErr('')
  toast('验证码已发送，请输入任意 4 位数字')
  $('#code').focus()
  clearInterval(cooldownTimer)
  cooldownTimer = setInterval(() => {
    cooldown--
    btn.textContent = cooldown + 's'
    if (cooldown <= 0) {
      clearInterval(cooldownTimer)
      btn.disabled = false
      btn.textContent = '获取验证码'
    }
  }, 1000)
}

function doLogin(kind) {
  const phone = $('#phone').value.trim()
  if (kind === 'phone') {
    if (!/^1\d{10}$/.test(phone)) return showErr('请输入 11 位手机号', 'phoneField')
    if (!/^\d{4}$/.test($('#code').value.trim())) return showErr('请输入 4 位数字验证码', 'codeField')
  }
  const name = kind === 'wechat' ? '微信用户' : '用户 ' + phone.slice(-4)
  localStorage.setItem(KEY_USER, JSON.stringify({ phone: phone || '138****8888', name, at: Date.now() }))
  toast('登录成功')
  enterApp()
}

function guest() {
  localStorage.setItem(KEY_USER, JSON.stringify({ phone: '', name: '游客', at: Date.now(), guest: true }))
  enterApp()
}

let logoutPending = false, logoutTimer
function logout() {
  const btn = $('#logoutBtn')
  if (!logoutPending) {
    logoutPending = true
    btn.classList.add('confirming')
    btn.querySelector('span').textContent = '再点一次确认退出'
    clearTimeout(logoutTimer)
    logoutTimer = setTimeout(() => {
      logoutPending = false
      btn.classList.remove('confirming')
      btn.querySelector('span').textContent = ''
    }, 3000)
    return
  }
  clearTimeout(logoutTimer)
  logoutPending = false
  btn.classList.remove('confirming')
  btn.querySelector('span').textContent = ''
  localStorage.removeItem(KEY_USER)
  closeDetail(true)
  screen('login')
  $('#phone').value = ''
  $('#code').value = ''
  showErr('')
}

/* ---------- 主界面 ---------- */
let tab = 'discover'
let filter = 'all'
let keyword = ''
let currentDetailId = null
const scrollByTab = { discover: 0, saved: 0, me: 0 }

function enterApp() {
  screen('main')
  const heroCount = $('#heroCount')
  if (heroCount) heroCount.textContent = CASES.length + ' 个案例'
  renderTabs()
  renderGrid()
  renderProfile()
}

const mediaLabel = { image: '图片', motion: '视频动效', web: '网页交互' }

function renderTabs() {
  const defs = [['all', '全部'], ['image', '图片'], ['motion', '视频动效'], ['web', '网页交互']]
  $('#tabs').innerHTML = defs
    .map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === filter}" data-k="${k}" class="${k === filter ? 'on' : ''}">${n}</button>`)
    .join('')
  document.querySelectorAll('#tabs button').forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.k === filter && filter !== 'all' ? 'all' : b.dataset.k
      renderTabs()
      renderGrid()
    }
  })
}

function filtered() {
  const k = keyword.trim().toLowerCase()
  return CASES.filter((c) => {
    if (filter !== 'all' && c.media !== filter) return false
    if (!k) return true
    return [c.title, c.english, c.author, c.tag, c.summary].join(' ').toLowerCase().includes(k)
  })
}

function bindImages(root) {
  root.querySelectorAll('img').forEach((img) => {
    if (img.complete && img.naturalWidth > 0) return
    img.classList.add('is-loading')
    img.addEventListener('load', () => img.classList.remove('is-loading'), { once: true })
    img.addEventListener('error', () => { img.classList.remove('is-loading'); img.classList.add('is-broken') }, { once: true })
  })
}

function renderGrid() {
  const list = filtered()
  const s = saved()
  $('#count').textContent = list.length + ' 个案例'
  if (!list.length) {
    $('#grid').innerHTML = `<div class="empty"><div class="sym">○</div>没有匹配的案例<br />换个关键词或重置筛选<br /><button type="button" class="empty-btn" id="resetFiltersBtn">重置筛选</button></div>`
    $('#resetFiltersBtn').onclick = () => {
      filter = 'all'
      keyword = ''
      $('#search').value = ''
      $('#searchClear').classList.remove('is-visible')
      $('#searchClear').tabIndex = -1
      renderTabs()
      renderGrid()
    }
    return
  }
  $('#grid').innerHTML = list
    .map((c) => `
    <div class="card" data-id="${c.id}">
      <div class="thumb">
        <img src="${c.cover}" alt="${c.title}" loading="lazy" decoding="async" />
        <span class="badge">${mediaLabel[c.media] || c.media}</span>
        <button type="button" class="plus ${s[c.id] ? 'on' : ''}" data-save="${c.id}" aria-pressed="${!!s[c.id]}" aria-label="${s[c.id] ? '取消收藏' : '收藏'}">${s[c.id] ? SVG_BOOKMARK_ON : SVG_BOOKMARK}</button>
      </div>
      <div class="info">
        <h3>${c.title}</h3>
        <div class="by">${c.author}</div>
        <div class="tag">${c.tag}</div>
      </div>
    </div>`)
    .join('')
  bindImages($('#grid'))
  document.querySelectorAll('.card').forEach((card) => (card.onclick = () => openDetail(card.dataset.id)))
  document.querySelectorAll('[data-save]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); toggleSave(b.dataset.save) }))
}

function syncSaveUI(id) {
  const s = saved()
  const on = !!s[id]
  document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach((b) => {
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', String(on))
    b.innerHTML = on ? SVG_BOOKMARK_ON : SVG_BOOKMARK
    b.setAttribute('aria-label', on ? '取消收藏' : '收藏')
    pop(b)
  })
  const saveBtn = $('#saveBtn')
  if (saveBtn && currentDetailId === id && $('#detail').classList.contains('on')) {
    saveBtn.innerHTML = (on ? SVG_BOOKMARK_ON : SVG_BOOKMARK) + `<span>${on ? '已收藏' : '收藏'}</span>`
    saveBtn.classList.toggle('on', on)
    pop(saveBtn)
  }
}

function toggleSave(id, itemEl) {
  const s = saved()
  if (s[id]) {
    const prev = s[id]
    const hasNote = !!(prev.note && prev.note.trim())
    const finishRemove = () => {
      const cur = saved()
      delete cur[id]
      localStorage.setItem(KEY_SAVED, JSON.stringify(cur))
      toast(
        hasNote ? '已移出收藏（含备注）' : '已移出收藏',
        () => {
          const next = saved()
          next[id] = prev
          localStorage.setItem(KEY_SAVED, JSON.stringify(next))
          syncSaveUI(id)
          if (tab === 'saved') renderSaved()
          renderProfile()
        },
        hasNote ? 5500 : 3800
      )
      syncSaveUI(id)
      if (tab === 'saved') renderSaved()
      renderProfile()
    }
    if (itemEl && !prefersReduced()) {
      itemEl.classList.add('is-removing')
      setTimeout(finishRemove, 180)
      return
    }
    finishRemove()
  } else {
    s[id] = { note: '', savedAt: new Date().toISOString() }
    localStorage.setItem(KEY_SAVED, JSON.stringify(s))
    toast('已加入收藏')
    syncSaveUI(id)
    if (tab === 'saved') renderSaved()
    renderProfile()
  }
}

function openDetail(id) {
  const c = CASES.find((x) => x.id === id)
  if (!c) return
  currentDetailId = id
  const s = saved()
  $('#dtitle').textContent = c.title
  const mediaHtml = c.video
    ? `<video controls playsinline preload="metadata" poster="${c.cover}"><source src="${c.video}" type="video/mp4" /></video>`
    : `<img id="detailImg" src="${c.cover}" alt="${c.title}" />`
  const resources = c.resources || []
  const sourceUrl = c.source_url || ''
  $('#detailBody').innerHTML = `
    <div class="dcover">${mediaHtml}</div>
    ${c.motion_preview ? `<button type="button" class="motion-toggle" id="motionToggle" aria-pressed="false">播放官方动态预览 ▶</button>` : ''}
    <div class="dbody">
      <h2>${c.title}</h2>
      <div class="meta">${c.author} · ${mediaLabel[c.media] || c.media} · ${c.tag}</div>
      <p>${c.summary}</p>
      <h4>能拿到什么</h4>
      <div class="box">${c.delivery || '—'}${c.completeness ? `<br /><span style="color:var(--muted)">${c.completeness}</span>` : ''}</div>
      <h4>原始出处 ${sourceUrl ? `<button type="button" class="copy-btn" data-copy="${sourceUrl.replace(/"/g, '&quot;')}">${SVG_COPY}<span>复制</span></button>` : ''}</h4>
      <div class="box" style="word-break:break-all">${c.source || '—'}</div>
      ${resources.length ? `<h4>可跳转的资源</h4>` + resources.map((r) => `
        <div class="linkrow-wrap">
          <a class="linkrow" href="${r.url}" target="_blank" rel="noopener">${r.label}<span>${r.url.replace(/^https?:\/\//, '').slice(0, 44)}</span></a>
          <button type="button" class="copy-btn" data-copy="${r.url.replace(/"/g, '&quot;')}" aria-label="复制链接">${SVG_COPY}<span>复制</span></button>
        </div>`).join('') : ''}
      <h4>输入 / 复跑状态</h4>
      <div class="box">${c.input || '—'}${c.verification ? `<br /><span style="color:var(--muted)">${c.verification}</span>` : ''}</div>
      <h4>版权与许可</h4>
      <div class="box" style="color:var(--muted)">${c.rights || '—'}</div>
    </div>
    <div class="dactions">
      <button type="button" class="btn" id="openPrimary">${c.primary_label || '查看原始链接'}</button>
      <button type="button" class="btn save ${s[c.id] ? 'on' : ''}" id="saveBtn">${s[c.id] ? SVG_BOOKMARK_ON : SVG_BOOKMARK}<span>${s[c.id] ? '已收藏' : '收藏'}</span></button>
    </div>`
  bindImages($('#detailBody'))
  const motionBtn = $('#motionToggle')
  if (motionBtn && c.motion_preview) {
    motionBtn.onclick = () => {
      const on = motionBtn.getAttribute('aria-pressed') === 'true'
      const img = $('#detailImg')
      if (img) img.src = on ? c.cover : c.motion_preview
      motionBtn.setAttribute('aria-pressed', String(!on))
      motionBtn.textContent = on ? '播放官方动态预览 ▶' : '停止动态预览 ■'
    }
  }
  $('#detailBody').querySelectorAll('[data-copy]').forEach((btn) => {
    btn.onclick = () => copyText(btn.dataset.copy, btn)
  })
  $('#openPrimary').onclick = () => window.open(c.primary_url || resources[0]?.url || '#', '_blank', 'noopener')
  $('#saveBtn').onclick = () => toggleSave(c.id)
  const detailEl = $('#detail')
  detailEl.setAttribute('aria-hidden', 'false')
  detailEl.classList.add('on')
  $('#main').classList.add('detail-open')
  const db = $('#detailBody')
  if (db) db.scrollTop = 0
  $('#navTitle').textContent = '案例详情'
}

function closeDetail(instant = false) {
  const detailEl = $('#detail')
  if (!detailEl.classList.contains('on')) return
  detailEl.querySelectorAll('video').forEach((v) => v.pause())
  if (instant) {
    detailEl.style.transition = 'none'
    $('#mainBody').style.transition = 'none'
    $('.topbar').style.transition = 'none'
  }
  detailEl.classList.remove('on')
  detailEl.setAttribute('aria-hidden', 'true')
  $('#main').classList.remove('detail-open')
  $('#navTitle').textContent = TAB_TITLES[tab] || '即现'
  if (instant) {
    requestAnimationFrame(() => {
      detailEl.style.transition = ''
      $('#mainBody').style.transition = ''
      $('.topbar').style.transition = ''
    })
  }
}

function renderSaved() {
  const s = saved()
  const list = CASES.filter((c) => s[c.id])
  if (!list.length) {
    $('#savedList').innerHTML = `<div class="empty"><div class="sym">☆</div>还没有收藏<br />在发现页点卡片右上角书签即可收藏<br /><button type="button" class="empty-btn" id="goDiscoverBtn">去发现案例</button></div>`
    $('#goDiscoverBtn').onclick = () => switchTab('discover')
    return
  }
  $('#savedList').innerHTML = list
    .map((c) => `
    <div class="item" data-id="${c.id}">
      <img src="${c.cover}" alt="${c.title}" loading="lazy" decoding="async" />
      <div>
        <h3>${c.title}</h3>
        <p>${c.author}</p>
        <input type="text" class="item-note" data-note="${esc(c.id)}" value="${esc(s[c.id].note || '')}" placeholder="添加备注（自动保存）" aria-label="${esc(c.title)}的备注" />
        <div class="item-foot">
          <button type="button" class="rm" data-rm="${c.id}">移出收藏</button>
          <span class="item-saved-hint" aria-live="polite">已保存</span>
        </div>
      </div>
    </div>`)
    .join('')
  bindImages($('#savedList'))
  document.querySelectorAll('.item').forEach((item) => {
    item.onclick = () => openDetail(item.dataset.id)
  })
  document.querySelectorAll('.item-note').forEach((input) => {
    input.onclick = (e) => e.stopPropagation()
    input.oninput = (e) => {
      const id = input.dataset.note
      const cur = saved()
      if (!cur[id]) return
      cur[id].note = e.target.value
      localStorage.setItem(KEY_SAVED, JSON.stringify(cur))
      const hint = input.closest('.item')?.querySelector('.item-saved-hint')
      if (hint) {
        hint.classList.add('on')
        clearTimeout(hint._t)
        hint._t = setTimeout(() => hint.classList.remove('on'), 1500)
      }
    }
  })
  document.querySelectorAll('[data-rm]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation()
      toggleSave(b.dataset.rm, b.closest('.item'))
    }
  })
}

function renderProfile() {
  const u = user() || {}
  $('#pname').textContent = u.name || '未登录'
  $('#pphone').textContent = u.phone ? u.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') : '未绑定手机号'
  const s = saved()
  $('#psaved').textContent = Object.keys(s).length + ' 个'
  $('#pall').textContent = CASES.length + ' 个'
  applyTheme(getThemePref(), false)
}

const TAB_TITLES = { discover: '即现', saved: '我的收藏', me: '我的' }
function switchTab(name) {
  const body = $('#mainBody')
  if (body) scrollByTab[tab] = body.scrollTop
  tab = name
  const t = TAB_TITLES[name]
  if (t) $('#navTitle').textContent = t
  $('.topbar').style.display = name === 'discover' ? 'flex' : 'none'
  document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name))
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('on', p.id === 'page-' + name))
  if (name === 'saved') renderSaved()
  if (name === 'me') renderProfile()
  if (body) requestAnimationFrame(() => { body.scrollTop = scrollByTab[name] || 0 })
}

/* ---------- 小程序形态：胶囊按钮 / 操作面板 / 手势跟手 / 下拉刷新 ---------- */
function openSheet() {
  $('#mask').classList.add('on')
  $('#sheet').classList.add('on')
  $('#sheet').setAttribute('aria-hidden', 'false')
}
function closeSheet() {
  const mask = $('#mask'), sheet = $('#sheet')
  mask.style.opacity = ''
  sheet.style.transform = ''
  mask.classList.remove('on')
  sheet.classList.remove('on')
  sheet.setAttribute('aria-hidden', 'true')
}

function bindMiniProgram() {
  $('#navCapsule').onclick = openSheet
  $('#mask').onclick = closeSheet
  document.querySelectorAll('#sheet [data-act]').forEach((el) => {
    el.onclick = () => {
      const act = el.dataset.act
      closeSheet()
      if (act === 'cancel') return
      if (act === 'friend') copyText(location.href)
      else if (act === 'moments') copyText(`即现 · 来源画廊：找到好作品，也找到它的源头 ${location.href}`)
      else if (act === 'fav') toast('已收藏当前页面')
      else if (act === 'home') toast('点击浏览器分享菜单即可添加到主屏幕')
    }
  })

  // #sheet 下拉手势跟手 + 遮罩透明度实时联动
  const sheet = $('#sheet')
  const mask = $('#mask')
  let sheetStartY = 0, sheetDrag = false, sheetDy = 0, sheetStartTime = 0
  sheet.addEventListener('touchstart', (e) => {
    sheetStartY = e.touches[0].clientY
    sheetStartTime = performance.now()
    sheetDrag = true
    sheetDy = 0
    sheet.style.transition = 'none'
    mask.style.transition = 'none'
  }, { passive: true })
  sheet.addEventListener('touchmove', (e) => {
    if (!sheetDrag) return
    sheetDy = Math.max(0, e.touches[0].clientY - sheetStartY)
    const h = Math.max(180, sheet.offsetHeight)
    const progress = 1 - Math.min(1, sheetDy / h)
    sheet.style.transform = `translateY(${sheetDy}px)`
    mask.style.opacity = String(progress)
  }, { passive: true })
  sheet.addEventListener('touchend', () => {
    if (!sheetDrag) return
    sheetDrag = false
    const dt = Math.max(1, performance.now() - sheetStartTime)
    const velocity = sheetDy / dt
    const h = Math.max(180, sheet.offsetHeight)
    sheet.style.transition = ''
    mask.style.transition = ''
    if (sheetDy > h * 0.3 || velocity > 0.45) {
      closeSheet()
    } else {
      sheet.style.transform = ''
      mask.style.opacity = ''
    }
  })

  // #detail 左边缘右滑跟手返回 + 背景视差联动
  const detail = $('#detail')
  const mainBody = $('#mainBody')
  const topbar = $('.topbar')
  let edgeDrag = false, edgeStartX = 0, edgeDx = 0, edgeStartTime = 0
  detail.addEventListener('touchstart', (e) => {
    if (!detail.classList.contains('on')) return
    const x = e.touches[0].clientX
    const rect = detail.getBoundingClientRect()
    if (x - rect.left <= 32) {
      edgeDrag = true
      edgeStartX = x
      edgeDx = 0
      edgeStartTime = performance.now()
      detail.style.transition = 'none'
      mainBody.style.transition = 'none'
      topbar.style.transition = 'none'
    }
  }, { passive: true })
  detail.addEventListener('touchmove', (e) => {
    if (!edgeDrag) return
    edgeDx = Math.max(0, e.touches[0].clientX - edgeStartX)
    const w = Math.max(300, detail.offsetWidth)
    const p = Math.min(1, edgeDx / w)
    detail.style.transform = `translateX(${edgeDx}px)`
    const shift = -20 * (1 - p)
    const op = 0.78 + 0.22 * p
    mainBody.style.transform = `translateX(${shift}px)`
    mainBody.style.opacity = String(op)
    topbar.style.transform = `translateX(${shift}px)`
    topbar.style.opacity = String(op)
  }, { passive: true })
  detail.addEventListener('touchend', () => {
    if (!edgeDrag) return
    edgeDrag = false
    const dt = Math.max(1, performance.now() - edgeStartTime)
    const velocity = edgeDx / dt
    const w = Math.max(300, detail.offsetWidth)
    detail.style.transition = ''
    mainBody.style.transition = ''
    topbar.style.transition = ''
    detail.style.transform = ''
    mainBody.style.transform = ''
    mainBody.style.opacity = ''
    topbar.style.transform = ''
    topbar.style.opacity = ''
    if (edgeDx > w * 0.3 || velocity > 0.45) closeDetail()
  })

  // 下拉刷新：橡皮筋阻尼 + 刷新态真实可见停留
  const ptr = $('#ptr')
  let startY = 0, pulling = false, dist = 0
  mainBody.addEventListener('touchstart', (e) => {
    if (mainBody.scrollTop <= 0 && !detail.classList.contains('on')) {
      startY = e.touches[0].clientY
      pulling = true
      dist = 0
      ptr.style.transition = 'none'
    }
  }, { passive: true })
  mainBody.addEventListener('touchmove', (e) => {
    if (!pulling) return
    dist = e.touches[0].clientY - startY
    if (dist > 0) {
      const damped = 54 * (1 - Math.exp(-dist / 120))
      ptr.style.transform = `translate(-50%, ${damped - 44}px)`
      ptr.style.opacity = String(Math.min(1, damped / 34))
    }
  }, { passive: true })
  mainBody.addEventListener('touchend', () => {
    if (!pulling) return
    pulling = false
    ptr.style.transition = ''
    if (dist > 64) {
      ptr.classList.add('on')
      ptr.style.opacity = '1'
      ptr.style.transform = 'translate(-50%, 10px)'
      setTimeout(() => {
        if (tab === 'discover') renderGrid()
        if (tab === 'saved') renderSaved()
        if (tab === 'me') renderProfile()
        ptr.classList.remove('on')
        ptr.style.opacity = ''
        ptr.style.transform = 'translate(-50%, -64px)'
        toast('已更新')
      }, 320)
    } else {
      ptr.classList.remove('on')
      ptr.style.opacity = ''
      ptr.style.transform = 'translate(-50%, -64px)'
    }
  })
}

function updateClock() {
  const d = new Date()
  const el = $('#clock')
  if (el) el.textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')
}

window.addEventListener('DOMContentLoaded', () => {
  updateClock()
  setInterval(updateClock, 15000)

  darkMedia.addEventListener('change', () => {
    if (getThemePref() === 'auto') applyTheme('auto', true)
  })
  applyTheme(getThemePref(), false)

  $('#codeBtn').onclick = sendCode
  $('#loginBtn').onclick = () => doLogin('phone')
  $('#wechatBtn').onclick = () => doLogin('wechat')
  $('#guestBtn').onclick = guest
  $('#backBtn').onclick = () => closeDetail()
  $('#search').oninput = (e) => {
    keyword = e.target.value
    const hasVal = keyword.length > 0
    $('#searchClear').classList.toggle('is-visible', hasVal)
    $('#searchClear').tabIndex = hasVal ? 0 : -1
    renderGrid()
  }
  $('#searchClear').onclick = () => {
    keyword = ''
    $('#search').value = ''
    $('#searchClear').classList.remove('is-visible')
    $('#searchClear').tabIndex = -1
    $('#search').focus()
    renderGrid()
  }
  $('#ava').onclick = () => switchTab('me')
  $('#phone').oninput = () => showErr('')
  $('#code').oninput = () => showErr('')
  $('#phone').onkeydown = (e) => { if (e.key === 'Enter') sendCode() }
  $('#code').onkeydown = (e) => { if (e.key === 'Enter') doLogin('phone') }
  document.querySelectorAll('.legal a').forEach((a) => (a.onclick = (e) => {
    e.preventDefault()
    toast('本地体验模式：不上传任何个人信息')
  }))
  document.querySelectorAll('#tabbar button, #page-me [data-tab]').forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)))
  $('#themeBtn').onclick = cycleTheme
  $('#logoutBtn').onclick = logout
  $('#aboutBtn').onclick = () => toast('即现 v1.1 · 来源画廊 App 版')
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#sheet').classList.contains('on')) closeSheet()
      else if ($('#detail').classList.contains('on')) closeDetail()
    }
  })
  bindMiniProgram()
  splash()
})
