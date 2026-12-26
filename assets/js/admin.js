// 운영자 · 링크 등록
// Turns a dropped article or YouTube link into the site's own markup and commits it
// to GitHub with the owner's token, which stays in this browser's localStorage only.
(() => {
  const OWNER = 'studioground', REPO = 'studioground.github.io', BRANCH = 'main';
  const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
  const KEY = 'sg_admin_token';
  const $ = (id) => document.getElementById(id);

  // ---------- helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } },
    clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } },
  };
  const say = (el, text, kind) => { el.textContent = text; el.className = 'state' + (kind ? ' ' + kind : ''); };
  const log = (html) => { const li = document.createElement('li'); li.innerHTML = html; $('log').prepend(li); };

  const b64ToText = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
  const textToB64 = (text) => { const bytes = new TextEncoder().encode(text); let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); }); return btoa(bin); };

  async function gh(path, opts = {}) {
    const token = store.get();
    if (!token) throw new Error('먼저 1번에서 GitHub 열쇠를 저장하세요.');
    const res = await fetch(API + path, { ...opts, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, ...(opts.headers || {}) } });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(`GitHub ${res.status}: ${body.message || res.statusText}`);
    }
    return res.json();
  }
  async function getFile(path) {
    const j = await gh(`/contents/${encodeURI(path)}?ref=${BRANCH}`);
    return { sha: j.sha, text: b64ToText(j.content) };
  }
  async function putFile(path, text, sha, message) {
    const j = await gh(`/contents/${encodeURI(path)}`, { method: 'PUT', body: JSON.stringify({ message, content: textToB64(text), sha, branch: BRANCH }) });
    return j.commit && j.commit.html_url;
  }
  // Swap the inside of <!-- admin:name --> … <!-- /admin:name --> using fn(block).
  function editBlock(text, name, fn) {
    const re = new RegExp(`(<!-- admin:${name} -->)([\\s\\S]*?)(<!-- /admin:${name} -->)`);
    const m = text.match(re);
    if (!m) throw new Error(`이 파일에서 ${name} 자리를 찾지 못했습니다.`);
    const next = fn(m[2]);
    if (next === m[2]) throw new Error('바뀐 내용이 없습니다.');
    return text.replace(re, `$1${next}$3`);
  }

  // ---------- token ----------
  const tokenState = $('token-state');
  async function checkToken() {
    if (!store.get()) { say(tokenState, '아직 연결되지 않았습니다.'); return; }
    try {
      const j = await gh('');
      if (j.permissions && j.permissions.push) say(tokenState, `연결됨 · ${j.full_name}에 올릴 수 있습니다.`, 'ok');
      else say(tokenState, '열쇠는 맞지만 이 저장소에 올릴 권한이 없습니다.', 'err');
    } catch (e) { say(tokenState, e.message, 'err'); }
  }
  $('token-save').addEventListener('click', () => {
    const v = $('token').value.trim();
    if (!v) { say(tokenState, '열쇠를 입력하세요.', 'err'); return; }
    store.set(v); $('token').value = ''; checkToken();
  });
  $('token-clear').addEventListener('click', () => { store.clear(); say(tokenState, '이 브라우저에서 열쇠를 지웠습니다.'); });
  checkToken();

  // ---------- link intake ----------
  const SOURCES = {
    'cinejin.co.kr': '씨네진', 'gosiweek.com': '고시위크', 'news.naver.com': '네이버 뉴스', 'n.news.naver.com': '네이버 뉴스',
    'yna.co.kr': '연합뉴스', 'hankyung.com': '한국경제', 'mk.co.kr': '매일경제', 'chosun.com': '조선일보', 'joongang.co.kr': '중앙일보',
    'donga.com': '동아일보', 'hani.co.kr': '한겨레', 'khan.co.kr': '경향신문', 'sedaily.com': '서울경제', 'edaily.co.kr': '이데일리',
    'newsis.com': '뉴시스', 'news1.kr': '뉴스1', 'cine21.com': '씨네21', 'maxmovie.com': '맥스무비', 'starnewskorea.com': '스타뉴스',
    'sportsseoul.com': '스포츠서울', 'osen.co.kr': 'OSEN', 'xportsnews.com': '엑스포츠뉴스', 'series.naver.com': '네이버 시리즈',
  };
  const ytId = (u) => {
    try {
      const url = new URL(u);
      const h = url.hostname.replace(/^www\.|^m\./, '');
      if (h === 'youtu.be') return { id: url.pathname.slice(1, 12), short: false };
      if (h.endsWith('youtube.com')) {
        if (url.pathname.startsWith('/shorts/')) return { id: url.pathname.split('/')[2], short: true };
        if (url.searchParams.get('v')) return { id: url.searchParams.get('v'), short: false };
      }
    } catch (e) { /* not a URL */ }
    return null;
  };
  const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`; };
  let current = null;

  function take(raw) {
    const u = (raw || '').trim().split(/\s+/)[0];
    let url;
    try { url = new URL(u); } catch (e) { say($('kind'), '링크(https://…)를 넣어 주세요.', 'err'); return; }
    if (!/^https?:$/.test(url.protocol)) { say($('kind'), 'http 또는 https 링크만 받습니다.', 'err'); return; }
    $('url').value = url.href;
    const yt = ytId(url.href);
    $('article-box').hidden = !!yt; $('yt-box').hidden = !yt;
    if (yt && /^[\w-]{11}$/.test(yt.id)) {
      current = { kind: 'yt', url: url.href, ...yt };
      say($('kind'), yt.short ? '유튜브 쇼츠 링크입니다.' : '유튜브 영상 링크입니다.', 'ok');
      $('y-where').value = yt.short ? 'short' : 'main';
      setThumb(yt.id, yt.short);
      fetch(`https://noembed.com/embed?url=${encodeURIComponent(url.href)}`).then((r) => r.json()).then((j) => {
        if (j && j.title && !$('y-title').value) $('y-title').value = j.title;
      }).catch(() => {});
      return;
    }
    current = { kind: 'article', url: url.href };
    const host = url.hostname.replace(/^www\.|^m\./, '');
    say($('kind'), `기사 링크입니다 · ${host}`, 'ok');
    if (!$('a-date').value) $('a-date').value = today();
    $('a-src').value = SOURCES[host] || SOURCES[url.hostname] || host;
    renderPreview();
  }
  function setThumb(id, short) {
    const img = $('y-thumb');
    current.thumb = `https://i.ytimg.com/vi/${id}/${short ? 'hqdefault' : 'maxresdefault'}.jpg`;
    img.onload = () => { // maxres is missing for some uploads: YouTube then sends a 120px placeholder
      if (!short && img.naturalWidth <= 120) { current.thumb = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; img.src = current.thumb; }
    };
    img.src = current.thumb;
  }

  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); take(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')); });
  document.addEventListener('paste', (e) => {
    if (e.target && e.target.id && e.target.id !== 'url') return; // let other fields paste normally
    const t = e.clipboardData && e.clipboardData.getData('text/plain');
    if (t && /^https?:\/\//.test(t.trim())) { e.preventDefault(); take(t); }
  });
  $('url').addEventListener('change', () => take($('url').value));

  // ---------- article ----------
  function articleRow() {
    const [cat, label] = $('a-cat').value.split('|');
    const date = $('a-date').value.trim() || today();
    const title = $('a-title').value.trim();
    const sub = $('a-sub').value.trim();
    const src = $('a-src').value.trim();
    const subText = [sub, src && `${src}.`].filter(Boolean).join(' ');
    return `<li class="row" data-cat="${esc(cat)}"><a href="${esc(current.url)}" target="_blank" rel="noopener noreferrer"><span class="row-date">${esc(date)}</span><span class="row-cat">${esc(label)}</span><span class="row-title">${esc(title)}${subText ? `<span class="row-sub">${esc(subText)}</span>` : ''}</span><span class="row-ar" aria-hidden="true">↗</span><span class="sr-only">(새 창)</span></a></li>`;
  }
  function renderPreview() { if (current && current.kind === 'article') $('a-preview').innerHTML = articleRow(); }
  ['a-date', 'a-cat', 'a-title', 'a-sub', 'a-src'].forEach((id) => $(id).addEventListener('input', renderPreview));

  const addTop = (block, li, keepCount) => {
    const open = block.indexOf('<ul class="rows">');
    if (open < 0) throw new Error('소식 목록을 찾지 못했습니다.');
    const at = open + '<ul class="rows">'.length;
    let next = block.slice(0, at) + '\n' + li + block.slice(at);
    if (keepCount) { // home shows a fixed number of rows: drop the oldest
      const rows = next.match(/<li class="row"[\s\S]*?<\/li>/g) || [];
      if (rows.length > keepCount) next = next.replace(rows[rows.length - 1], '').replace(/\n\s*\n(\s*<\/ul>)/, '\n$1');
    }
    return next;
  };

  async function publishNews(li, toHome, label) {
    const out = [];
    const notes = await getFile('notes.html');
    out.push(await putFile('notes.html', editBlock(notes.text, 'notes', (b) => addTop(b, li)), notes.sha, `소식 추가: ${label}`));
    if (toHome) {
      const home = await getFile('index.html');
      const count = (home.text.match(/<!-- admin:notes -->([\s\S]*?)<!-- \/admin:notes -->/) || ['', ''])[1].match(/<li class="row"/g);
      out.push(await putFile('index.html', editBlock(home.text, 'notes', (b) => addTop(b, li, count ? count.length : 4)), home.sha, `홈 소식 추가: ${label}`));
    }
    return out;
  }

  async function run(btn, task) {
    btn.disabled = true;
    try { await task(); } catch (e) { log(`<span class="err">실패 · ${esc(e.message)}</span>`); } finally { btn.disabled = false; }
  }
  const linkList = (urls) => urls.filter(Boolean).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">기록 보기</a>`).join(' · ');

  $('a-publish').addEventListener('click', () => run($('a-publish'), async () => {
    if (!current || current.kind !== 'article') throw new Error('먼저 기사 링크를 넣으세요.');
    if (!$('a-title').value.trim()) throw new Error('제목을 적어 주세요.');
    const title = $('a-title').value.trim();
    const urls = await publishNews(articleRow(), $('a-home').checked, title);
    log(`올림 · 소식 「${esc(title)}」 ${linkList(urls)}`);
  }));

  // ---------- YouTube ----------
  function swapFigure(block, cls, html) {
    const re = new RegExp(`<figure class="yt ${cls}">[\\s\\S]*?<\\/figure>`);
    if (!re.test(block)) throw new Error('영상 칸을 찾지 못했습니다.');
    return block.replace(re, html);
  }
  function wideFigure(id, eyebrow, title, line, playLabel) {
    return `<figure class="yt yt--wide">
        <a class="yt-play" href="https://www.youtube.com/watch?v=${id}" data-yt="${id}" target="_blank" rel="noopener noreferrer" aria-label="${esc(playLabel)}">
          <img src="${esc(current.thumb)}" alt="${esc(title)}" width="1280" height="720" loading="lazy">
          <span class="yt-btn" aria-hidden="true">▶</span>
        </a>
        <figcaption>${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}<strong>${esc(title)}</strong>${line ? `<span>${esc(line)}</span>` : ''}</figcaption>
      </figure>`;
  }
  function tallFigure(id, title, playLabel) {
    return `<figure class="yt yt--tall">
          <a class="yt-play" href="https://www.youtube.com/shorts/${id}" data-yt="${id}" target="_blank" rel="noopener noreferrer" aria-label="${esc(playLabel)}">
            <img src="${esc(current.thumb)}" alt="${esc(title)}" width="405" height="720" loading="lazy">
            <span class="yt-btn" aria-hidden="true">▶</span>
          </a>
          <figcaption><span class="eyebrow">SHORTS</span><span>${esc(title)}</span></figcaption>
        </figure>`;
  }

  $('y-publish').addEventListener('click', () => run($('y-publish'), async () => {
    if (!current || current.kind !== 'yt') throw new Error('먼저 유튜브 링크를 넣으세요.');
    const title = $('y-title').value.trim();
    if (!title) throw new Error('제목을 적어 주세요.');
    const where = $('y-where').value, id = current.id;
    const eyebrow = $('y-eyebrow').value.trim(), line = $('y-line').value.trim();
    const titles = { 'index.html': title, 'en/index.html': $('y-title-en').value.trim() || title, 'ja/index.html': $('y-title-ja').value.trim() || title };
    const play = { 'index.html': '여기서 재생', 'en/index.html': 'Play here', 'ja/index.html': 'ここで再生' };
    const urls = [];
    if (where !== 'news') {
      for (const path of Object.keys(titles)) {
        const f = await getFile(path);
        const t = titles[path];
        const ko = path === 'index.html';
        const next = editBlock(f.text, 'watch', (b) => (where === 'main'
          ? swapFigure(b, 'yt--wide', wideFigure(id, eyebrow, t, ko ? line : '', `${t} ${play[path]}`))
          : swapFigure(b, 'yt--tall', tallFigure(id, t, `${t} ${play[path]}`))));
        urls.push(await putFile(path, next, f.sha, `${where === 'main' ? '메인 영상' : '쇼츠'} 교체: ${title}`));
      }
    }
    if ($('y-news').checked || where === 'news') {
      const li = `<li class="row" data-cat="production"><a href="${esc(current.url)}" target="_blank" rel="noopener noreferrer"><span class="row-date">${esc(today())}</span><span class="row-cat">영상</span><span class="row-title">${esc(title)} 공개${line ? `<span class="row-sub">${esc(line)}. 유튜브 시네마숲.</span>` : ''}</span><span class="row-ar" aria-hidden="true">↗</span><span class="sr-only">(새 창)</span></a></li>`;
      urls.push(...await publishNews(li, true, title));
    }
    log(`올림 · 영상 「${esc(title)}」 ${linkList(urls)}`);
  }));

  // ---------- creative lab members ----------
  // Each member is <article class="person…" data-person="id" [hidden]> in lab.html, en/lab.html and ja/lab.html.
  const LAB = [['lab.html', '한국어'], ['en/lab.html', 'English'], ['ja/lab.html', '日本語']];
  let labFiles = null; // { path: { sha, text } }
  let labPeople = [];  // [{ id, name, hidden, langs: { path: { work, bio, works[] } } }]
  const articleRe = (id) => new RegExp(`<article class="person[^"]*" data-person="${id}"[^>]*>[\\s\\S]*?<\\/article>`);

  function readMembers(path, text) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return [...doc.querySelectorAll('article[data-person]')].map((a) => ({
      id: a.dataset.person,
      hidden: a.hasAttribute('hidden'),
      name: (a.querySelector('h3') && a.querySelector('h3').childNodes[0].textContent.trim()) || a.dataset.person,
      work: a.querySelector('.person-work') ? a.querySelector('.person-work').textContent.trim() : null,
      bio: a.querySelector('.person-bio') ? a.querySelector('.person-bio').textContent.trim() : '',
      works: [...a.querySelectorAll('.person-works li')].map((li) => li.textContent.trim()),
    }));
  }

  function field(label, value, onInput, rows) {
    const wrap = document.createElement('label');
    wrap.textContent = label;
    const t = document.createElement('textarea');
    t.rows = rows || 2; t.value = value;
    t.addEventListener('input', () => { t.classList.toggle('changed', t.value !== value); onInput(t.value); });
    wrap.append(t);
    return wrap;
  }


  // Filmography: one row per work, each with 빼기, plus 작품 추가 at the end.
  function worksEditor(L) {
    if (!L.worksNew) L.worksNew = L.works.slice();
    const wrap = document.createElement('div'); wrap.className = 'works-ed';
    const head = document.createElement('p'); head.className = 'works-head'; head.textContent = '필모그래피';
    const rows = document.createElement('div'); rows.className = 'works-rows';
    const mark = () => wrap.classList.toggle('changed', L.worksNew.join('\n') !== L.works.join('\n'));
    const draw = () => {
      rows.textContent = '';
      L.worksNew.forEach((w, i) => {
        const r = document.createElement('div'); r.className = 'works-row';
        const inp = document.createElement('input'); inp.value = w; inp.setAttribute('aria-label', `필모그래피 ${i + 1}`);
        inp.addEventListener('input', () => { L.worksNew[i] = inp.value; mark(); });
        const up = document.createElement('button'); up.type = 'button'; up.className = 'ghost'; up.textContent = '↑'; up.setAttribute('aria-label', '위로'); up.disabled = i === 0;
        up.addEventListener('click', () => { [L.worksNew[i - 1], L.worksNew[i]] = [L.worksNew[i], L.worksNew[i - 1]]; draw(); mark(); });
        const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost'; del.textContent = '빼기';
        del.addEventListener('click', () => { L.worksNew.splice(i, 1); draw(); mark(); });
        r.append(inp, up, del); rows.append(r);
      });
    };
    const add = document.createElement('button'); add.type = 'button'; add.textContent = '+ 작품 추가';
    add.addEventListener('click', () => { L.worksNew.push(''); draw(); mark(); rows.lastChild && rows.lastChild.querySelector('input').focus(); });
    draw();
    wrap.append(head, rows, add);
    return wrap;
  }

  function renderLab() {
    const list = $('lab-list'); list.textContent = '';
    labPeople.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'lab-card' + (p.hidden ? ' is-hidden' : '');
      const top = document.createElement('div'); top.className = 'lab-top';
      const name = document.createElement('span'); name.className = 'lab-name'; name.textContent = p.name;
      const id = document.createElement('small'); id.textContent = p.id; name.append(id);
      const hide = document.createElement('label'); hide.className = 'lab-hide';
      const box = document.createElement('input'); box.type = 'checkbox'; box.checked = p.hidden;
      box.addEventListener('change', () => { p.hidden = box.checked; card.classList.toggle('is-hidden', box.checked); });
      hide.append(box, document.createTextNode('사이트에서 숨기기'));
      top.append(name, hide); card.append(top);
      LAB.forEach(([path, langName]) => {
        const L = p.langs[path]; if (!L) return;
        const d = document.createElement('details');
        const s = document.createElement('summary'); s.textContent = `${langName} 문구 고치기`; d.append(s);
        if (L.work !== null) d.append(field('대표작 표기', L.work, (v) => { L.workNew = v; }, 1));
        d.append(field('소개', L.bio, (v) => { L.bioNew = v; }, 2));
        d.append(worksEditor(L));
        card.append(d);
      });
      list.append(card);
    });
    $('lab-save').hidden = false;
  }

  $('lab-load').addEventListener('click', () => run($('lab-load'), async () => {
    say($('lab-state'), '불러오는 중…');
    labFiles = {}; const byId = {};
    for (const [path] of LAB) {
      const f = await getFile(path); labFiles[path] = f;
      readMembers(path, f.text).forEach((m) => {
        const p = byId[m.id] || (byId[m.id] = { id: m.id, name: m.name, hidden: m.hidden, hidden0: m.hidden, langs: {} });
        if (path === 'lab.html') p.name = m.name;
        p.langs[path] = { work: m.work, bio: m.bio, works: m.works };
      });
    }
    labPeople = Object.values(byId);
    renderLab();
    say($('lab-state'), `창작진 ${labPeople.length}명을 불러왔습니다. 고친 칸은 빨갛게 표시됩니다.`, 'ok');
  }));

  function patchArticle(art, p, L) {
    let a = art.replace(/(<article class="person[^"]*" data-person="[^"]+")( hidden)?>/, (m, head) => `${head}${p.hidden ? ' hidden' : ''}>`);
    if (L) {
      if (L.workNew !== undefined && L.workNew !== L.work) a = a.replace(/(<p class="person-work">)[\s\S]*?(<\/p>)/, `$1${esc(L.workNew)}$2`);
      if (L.bioNew !== undefined && L.bioNew !== L.bio) a = a.replace(/(<p class="person-bio">)[\s\S]*?(<\/p>)/, `$1${esc(L.bioNew)}$2`);
      const W = (L.worksNew || []).map((x) => x.trim()).filter(Boolean);
      if (L.worksNew && W.join('\n') !== L.works.join('\n')) a = a.replace(/(<ul class="person-works">)[\s\S]*?(<\/ul>)/, `$1${W.map((w) => `<li>${esc(w)}</li>`).join('')}$2`);
    }
    return a;
  }

  $('lab-save').addEventListener('click', () => run($('lab-save'), async () => {
    if (!labFiles) throw new Error('먼저 창작진을 불러오세요.');
    const urls = [], names = [];
    for (const [path] of LAB) {
      const fresh = await getFile(path); // re-read so a change made elsewhere is not overwritten
      let text = fresh.text;
      labPeople.forEach((p) => {
        const re = articleRe(p.id);
        const m = text.match(re); if (!m) return;
        const next = patchArticle(m[0], p, p.langs[path]);
        if (next !== m[0]) { text = text.replace(m[0], next); if (!names.includes(p.name)) names.push(p.name); }
      });
      if (text !== fresh.text) urls.push(await putFile(path, text, fresh.sha, `크리에이티브 랩 수정: ${names.join(', ')}`));
    }
    if (!urls.length) throw new Error('바뀐 내용이 없습니다.');
    log(`올림 · 크리에이티브 랩 「${esc(names.join(', '))}」 ${linkList(urls)}`);
    say($('lab-state'), '올렸습니다. 1~2분 뒤 사이트에 보입니다. 다시 고치려면 불러오기를 한 번 더 누르세요.', 'ok');
    labFiles = null; $('lab-save').hidden = true; $('lab-list').textContent = '';
  }));
})();
