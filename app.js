// 即现 App：启动页 → 登录 → 发现/详情/收藏/我的
const $ = (s) => document.querySelector(s)
const KEY_USER = 'jixian-app-user'
const KEY_SAVED = 'jixian-app-saved'

const user = () => JSON.parse(localStorage.getItem(KEY_USER) || 'null')
const saved = () => JSON.parse(localStorage.getItem(KEY_SAVED) || '{}')

let toastTimer, undoAction
function toast(msg, onUndo) {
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
  toastTimer = setTimeout(() => { t.classList.remove('on'); undoAction = null }, onUndo ? 3600 : 1800)
}

function pop(el) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  el.classList.remove('is-popping')
  void el.offsetWidth
  el.classList.add('is-popping')
}

const NAV_TITLES = { login: '登录', main: '即现' }
function screen(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === name))
  const nav = document.getElementById('navbar')
  if (name === 'splash') nav.classList.add('hide')
  else {
    nav.classList.remove('hide')
    document.getElementById('navTitle').textContent = NAV_TITLES[name] || '即现'
  }
  if (name !== 'splash') {
    const sp = document.getElementById('splash')
    if (sp && !sp.classList.contains('leaving')) {
      sp.classList.add('leaving')
      setTimeout(() => sp.remove(), 280)
    }
  }
}

/* ---------- 启动页 ---------- */
function splash() {
  screen('splash')
  let p = 0, done = false
  const bar = $('#splash .bar i')
  const finish = () => {
    if (done) return
    done = true
    clearInterval(tick)
    user() ? enterApp() : screen('login')
  }
  const tick = setInterval(() => {
    p += Math.random() * 28 + 18
    bar.style.width = Math.min(100, p) + '%'
    if (p >= 100) {
      clearInterval(tick)
      setTimeout(finish, 180)
    }
  }, 90)
  const sp = $('#splash')
  if (sp) sp.onclick = finish
}

/* ---------- 登录 ---------- */
let codeSent = false
let cooldown = 0

function sendCode() {
  const phone = $('#phone').value.trim()
  if (!/^1\d{10}$/.test(phone)) return showErr('请输入 11 位手机号')
  codeSent = true
  cooldown = 60
  const btn = $('#codeBtn')
  btn.disabled = true
  btn.textContent = cooldown + 's'
  showErr('')
  toast('验证码已发送（演示：任意 4 位数字）')
  const t = setInterval(() => {
    cooldown--
    btn.textContent = cooldown + 's'
    if (cooldown <= 0) { clearInterval(t); btn.disabled = false; btn.textContent = '获取验证码' }
  }, 1000)
}

function showErr(msg) { $('#loginErr').textContent = msg }

function doLogin(kind) {
  const phone = $('#phone').value.trim()
  if (kind === 'phone') {
    if (!codeSent) return showErr('请先获取验证码')
    if (!/^\d{4}$/.test($('#code').value.trim())) return showErr('验证码是 4 位数字')
    if (!/^1\d{10}$/.test(phone)) return showErr('请输入 11 位手机号')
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
  if (!logoutPending) {
    logoutPending = true
    const btn = $('#logoutBtn')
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
  $('#logoutBtn').classList.remove('confirming')
  $('#logoutBtn').querySelector('span').textContent = ''
  localStorage.removeItem(KEY_USER)
  screen('login')
  $('#phone').value = ''
  $('#code').value = ''
  showErr('')
}

/* ---------- 主界面 ---------- */
let tab = 'discover'
let filter = 'all'
let keyword = ''

function enterApp() {
  screen('main')
  renderTabs()
  renderGrid()
  renderProfile()
}

function renderTabs() {
  const defs = [['all', '全部'], ['image', '图片'], ['motion', '视频动效'], ['web', '网页交互']]
  $('#tabs').innerHTML = defs
    .map(([k, n]) => `<button data-k="${k}" class="${k === filter ? 'on' : ''}">${n}</button>`)
    .join('')
  document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = () => { filter = b.dataset.k; renderTabs(); renderGrid() }))
}

const mediaLabel = { image: '图片', motion: '视频动效', web: '网页交互' }

function filtered() {
  const k = keyword.trim().toLowerCase()
  return CASES.filter((c) => {
    if (filter !== 'all' && c.media !== filter) return false
    if (!k) return true
    return [c.title, c.english, c.author, c.tag, c.summary].join(' ').toLowerCase().includes(k)
  })
}

function renderGrid() {
  const list = filtered()
  const s = saved()
  $('#count').textContent = list.length + ' 个案例'
  if (!list.length) {
    $('#grid').innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="sym">○</div>没有匹配的案例<br />换个关键词或筛选条件</div>`
    return
  }
  $('#grid').innerHTML = list
    .map(
      (c) => `
    <div class="card" data-id="${c.id}">
      <div class="thumb">
        <img src="${c.cover}" alt="${c.title}" />
        <span class="badge">${mediaLabel[c.media]}</span>
        <button class="plus ${s[c.id] ? 'on' : ''}" data-save="${c.id}" aria-label="${s[c.id] ? '取消收藏' : '收藏'}">${s[c.id] ? '★' : '☆'}</button>
      </div>
      <div class="info">
        <h3>${c.title}</h3>
        <div class="by">${c.author}</div>
        <div class="tag">${c.tag}</div>
      </div>
    </div>`
    )
    .join('')
  document.querySelectorAll('.card').forEach((card) => (card.onclick = () => openDetail(card.dataset.id)))
  document.querySelectorAll('[data-save]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); toggleSave(b.dataset.save) }))
}

function syncSaveUI(id) {
  const s = saved()
  const on = !!s[id]
  document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach((b) => {
    b.classList.toggle('on', on)
    b.textContent = on ? '★' : '☆'
    b.setAttribute('aria-label', on ? '取消收藏' : '收藏')
    pop(b)
  })
  const saveBtn = $('#saveBtn')
  if (saveBtn && $('#detail').classList.contains('on')) {
    saveBtn.textContent = on ? '★ 已收藏' : '☆ 收藏'
    saveBtn.classList.toggle('on', on)
    pop(saveBtn)
  }
}

function toggleSave(id) {
  const s = saved()
  if (s[id]) {
    const prev = s[id]
    delete s[id]
    localStorage.setItem(KEY_SAVED, JSON.stringify(s))
    toast('已取消收藏', () => {
      const next = saved()
      next[id] = prev
      localStorage.setItem(KEY_SAVED, JSON.stringify(next))
      syncSaveUI(id)
      if (tab === 'saved') renderSaved()
      renderProfile()
    })
  } else {
    s[id] = { note: '', savedAt: new Date().toISOString() }
    localStorage.setItem(KEY_SAVED, JSON.stringify(s))
    toast('已收藏')
  }
  syncSaveUI(id)
  if (tab === 'saved') renderSaved()
  renderProfile()
}

function openDetail(id) {
  const c = CASES.find((x) => x.id === id)
  if (!c) return
  const s = saved()
  $('#dtitle').textContent = c.title
  $('#detailBody').innerHTML = `
    <div class="dcover"><img src="${c.cover.replace('-cover', '-cover')}" alt="${c.title}" /></div>
    <div class="dbody">
      <h2>${c.title}</h2>
      <div class="meta">${c.author} · ${mediaLabel[c.media]} · ${c.tag}</div>
      <p>${c.summary}</p>
      <h4>能拿到什么</h4>
      <div class="box">${c.delivery || '—'}<br /><span style="color:var(--muted)">${c.completeness || ''}</span></div>
      <h4>原始出处</h4>
      <div class="box" style="word-break:break-all">${c.source || '—'}</div>
      <h4>可跳转的资源</h4>
      ${(c.resources || []).map((r) => `<a class="linkrow" href="${r.url}" target="_blank" rel="noopener">${r.label}<span>${r.url.replace(/^https?:\/\//, '').slice(0, 46)}</span></a>`).join('') || '<div class="box">该案例未提供可跳转资源</div>'}
      <h4>输入 / 复跑状态</h4>
      <div class="box">${c.input || '—'}<br /><span style="color:var(--muted)">${c.verification || ''}</span></div>
      <h4>版权与许可</h4>
      <div class="box" style="color:var(--muted)">${c.rights || '—'}</div>
    </div>
    <div class="dactions">
      <button class="btn" id="openPrimary">${c.primary_label || '查看原始链接'}</button>
      <button class="btn save ${s[c.id] ? 'on' : ''}" id="saveBtn">${s[c.id] ? '★ 已收藏' : '☆ 收藏'}</button>
    </div>`
  $('#openPrimary').onclick = () => window.open(c.primary_url || (c.resources || [])[0]?.url || '#', '_blank', 'noopener')
  $('#saveBtn').onclick = () => toggleSave(c.id)
  $('#detail').classList.add('on')
  const db = $('#detailBody')
  if (db) db.scrollTop = 0
  document.getElementById('navTitle').textContent = '案例详情'
}

function renderSaved() {
  const s = saved()
  const list = CASES.filter((c) => s[c.id])
  if (!list.length) {
    $('#savedList').innerHTML = `<div class="empty"><div class="sym">☆</div>还没有收藏<br />在发现页点卡片右上角的 ☆</div>`
    return
  }
  $('#savedList').innerHTML = list
    .map(
      (c) => `
    <div class="item" data-id="${c.id}">
      <img src="${c.cover}" alt="${c.title}" />
      <div>
        <h3>${c.title}</h3>
        <p>${c.author}</p>
        <p>${s[c.id].note || '暂无备注'}</p>
        <button class="rm" data-rm="${c.id}">移出收藏</button>
      </div>
    </div>`
    )
    .join('')
  document.querySelectorAll('.item').forEach((item) => (item.onclick = () => openDetail(item.dataset.id)))
  document.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); toggleSave(b.dataset.rm) }))
}

function renderProfile() {
  const u = user() || {}
  $('#pname').textContent = u.name || '未登录'
  $('#pphone').textContent = u.phone ? u.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') : '未绑定手机号'
  const s = saved()
  $('#psaved').textContent = Object.keys(s).length + ' 个'
  $('#pall').textContent = CASES.length + ' 个'
}

const TAB_TITLES = { discover: '即现', saved: '我的收藏', me: '我的' }
function switchTab(name) {
  tab = name
  const t = TAB_TITLES[name]
  if (t) document.getElementById('navTitle').textContent = t
  document.querySelector('.topbar').style.display = name === 'discover' ? 'flex' : 'none'
  document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name))
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('on', p.id === 'page-' + name))
  if (name === 'saved') renderSaved()
  if (name === 'me') renderProfile()
}

/* ---------- 事件绑定 ---------- */
// ---------- 小程序形态：胶囊按钮 / 操作面板 / 下拉刷新 ----------
function openSheet() { document.getElementById('mask').classList.add('on'); document.getElementById('sheet').classList.add('on') }
function closeSheet() { document.getElementById('mask').classList.remove('on'); document.getElementById('sheet').classList.remove('on') }

function bindMiniProgram() {
  document.getElementById('navCapsule').onclick = openSheet
  document.getElementById('mask').onclick = closeSheet
  document.querySelectorAll('#sheet [data-act]').forEach((el) => {
    el.onclick = () => {
      const act = el.dataset.act
      closeSheet()
      if (act === 'cancel') return
      if (act === 'friend') toast('已转发给朋友（演示）')
      else if (act === 'moments') toast('已分享到朋友圈（演示）')
      else if (act === 'fav') toast('已收藏小程序')
      else if (act === 'home') toast('已添加到我的小程序')
    }
  })

  const sheet = document.getElementById('sheet')
  let sheetStartY = 0, sheetDrag = false, sheetDy = 0
  sheet.addEventListener('touchstart', (e) => {
    sheetStartY = e.touches[0].clientY; sheetDrag = true; sheetDy = 0
    sheet.style.transition = 'none'
  }, { passive: true })
  sheet.addEventListener('touchmove', (e) => {
    if (!sheetDrag) return
    sheetDy = Math.max(0, e.touches[0].clientY - sheetStartY)
    sheet.style.transform = `translateY(${sheetDy}px)`
  }, { passive: true })
  sheet.addEventListener('touchend', () => {
    if (!sheetDrag) return
    sheetDrag = false
    sheet.style.transition = ''
    sheet.style.transform = ''
    if (sheetDy > 68) closeSheet()
  })

  // 下拉刷新：滚动到顶部再向下拖动
  const ptr = document.getElementById('ptr')
  const body = document.querySelector('.body')
  let startY = 0, pulling = false, dist = 0
  body.addEventListener('touchstart', (e) => {
    if (body.scrollTop <= 0 && !document.getElementById('detail').classList.contains('on')) {
      startY = e.touches[0].clientY; pulling = true; dist = 0
    }
  }, { passive: true })
  body.addEventListener('touchmove', (e) => {
    if (!pulling) return
    dist = e.touches[0].clientY - startY
    if (dist > 0) {
      ptr.style.transform = `translate(-50%, ${Math.min(dist - 46, 0)}px)`
      if (dist > 60) ptr.classList.add('on')
      else ptr.classList.remove('on')
    }
  }, { passive: true })
  body.addEventListener('touchend', () => {
    if (!pulling) return
    pulling = false
    ptr.classList.remove('on')
    ptr.style.transform = 'translate(-50%, -46px)'
    if (dist > 60) {
      ptr.classList.add('on')
      toast('正在刷新…')
      setTimeout(() => {
        ptr.classList.remove('on')
        if (tab === 'discover') renderGrid()
        if (tab === 'saved') renderSaved()
        if (tab === 'me') renderProfile()
        toast('已更新')
      }, 900)
    }
  })
}

window.addEventListener('DOMContentLoaded', () => {
  $('#codeBtn').onclick = sendCode
  $('#loginBtn').onclick = () => doLogin('phone')
  $('#wechatBtn').onclick = () => doLogin('wechat')
  $('#guestBtn').onclick = guest
  $('#backBtn').onclick = () => {
    $('#detail').classList.remove('on')
    document.getElementById('navTitle').textContent = TAB_TITLES[tab] || '即现'
  }
  $('#search').oninput = (e) => {
    keyword = e.target.value
    $('#searchClear').hidden = !keyword.length
    renderGrid()
  }
  $('#searchClear').onclick = () => {
    keyword = ''
    $('#search').value = ''
    $('#searchClear').hidden = true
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
    toast('本地演示原型：不上传任何个人信息')
  }))
  document.querySelectorAll('#tabbar button').forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)))
  $('#logoutBtn').onclick = logout
  bindMiniProgram()
  $('#aboutBtn').onclick = () => toast('即现 v1.0 · 来源画廊 App 版')
  splash()
})
