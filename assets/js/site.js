// 스튜디오그라운드 — shared behaviour. Loaded with defer; no inline scripts (CSP script-src 'self').
(() => {
  'use strict';
  const root = document.documentElement;

  // Mobile menu
  const burger = document.querySelector('.burger');
  if (burger) {
    const close = () => { root.classList.remove('nav-open'); burger.setAttribute('aria-expanded', 'false'); };
    burger.addEventListener('click', () => {
      const open = root.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', String(open));
    });
    document.querySelectorAll('.menu a').forEach((a) => a.addEventListener('click', close));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    matchMedia('(min-width: 961px)').addEventListener('change', (e) => { if (e.matches) close(); });
  }

  // Muted background films: autoplay unless the visitor prefers reduced motion,
  // with a visible pause/play control.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('video[data-autoplay]').forEach((v) => {
    const btn = document.querySelector(`[data-video="${v.id}"]`);
    const L = document.documentElement.lang;
    const sync = () => { if (btn) btn.textContent = L === 'en' ? (v.paused ? '▶ Play' : '❚❚ Pause') : L === 'ja' ? (v.paused ? '▶ 再生' : '❚❚ 一時停止') : (v.paused ? '▶ 재생' : '❚❚ 일시정지'); };
    // Optional loop window (seconds) so the film never opens on its blank first frames.
    const a = parseFloat(v.dataset.start || '0'), b = parseFloat(v.dataset.end || '0');
    if (a || b) {
      const seek = () => { try { v.currentTime = a; } catch (e) { /* not seekable yet */ } };
      if (v.readyState >= 1) seek(); else v.addEventListener('loadedmetadata', seek, { once: true });
      v.addEventListener('timeupdate', () => { if ((b && v.currentTime >= b) || v.currentTime < a - 0.5) v.currentTime = a; });
    }
    // Reveal the film over its still only once real frames past the start point are playing.
    v.addEventListener('timeupdate', () => { if (!v.paused && v.currentTime >= a) v.classList.add('is-live'); });
    if (!still) v.play().catch(() => {});
    v.addEventListener('play', sync);
    v.addEventListener('pause', sync);
    sync();
    if (btn) btn.addEventListener('click', () => { if (v.paused) v.play().catch(() => {}); else v.pause(); });
  });

  // News filter chips
  const chips = document.querySelectorAll('.chip[data-filter]');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    document.querySelectorAll('.rows [data-cat]').forEach((row) => {
      row.hidden = f !== 'all' && row.dataset.cat !== f;
    });
  }));

  // YouTube: no request to YouTube until the visitor presses play (privacy-enhanced domain).
  document.querySelectorAll('a.yt-play[data-yt]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const box = document.createElement('div');
    box.className = 'yt-play';
    const f = document.createElement('iframe');
    // 영어·일본어 페이지에서는 그 언어 자막을 켜서 연다 (유튜브에 해당 언어 자막 트랙이 있어야 함)
    const lang = (document.documentElement.lang || 'ko').slice(0, 2);
    const cc = lang === 'ko' ? '' : '&hl=' + lang + '&cc_lang_pref=' + lang + '&cc_load_policy=1';
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(a.dataset.yt) + '?autoplay=1&rel=0&playsinline=1' + cc;
    f.title = a.getAttribute('aria-label') || 'YouTube';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    box.appendChild(f);
    a.replaceWith(box);
    f.focus();
  }));
})();

// 모바일 메뉴 바: 현재 페이지 메뉴가 보이도록 가로 위치를 맞춘다
(() => {
  const cur = document.querySelector('.menu a[aria-current="page"]');
  const bar = document.querySelector('.menu');
  if (cur && bar && bar.scrollWidth > bar.clientWidth) {
    bar.scrollLeft = Math.max(0, cur.offsetLeft - bar.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2);
  }
})();
