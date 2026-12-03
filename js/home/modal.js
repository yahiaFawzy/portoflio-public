/* =============================================
   Home page: project window (playable game / video / cover / gallery)
   ============================================= */

function setupModal() {
  const grid = document.getElementById('projects-grid');
  const overlay = document.getElementById('modal-overlay');
  const closeBtn = document.getElementById('modal-close');
  if (!grid || !overlay) return;

  grid.addEventListener('click', e => {
    const card = e.target.closest('.project-card');
    if (card) openModal(+card.dataset.idx);
  });
  grid.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.project-card');
    if (!card) return;
    e.preventDefault();
    openModal(+card.dataset.idx);
  });
  document.getElementById('modal-gallery').addEventListener('click', e => {
    const th = e.target.closest('.mg-thumb');
    if (!th) return;
    selectModalItem(+th.dataset.i);
  });
  document.getElementById('modal-links').addEventListener('click', e => {
    const b = e.target.closest('.btn-play-browser');
    if (!b) return;
    e.preventDefault();
    selectModalItem(0);   // the game is always the first item
    document.querySelector('#modal-media .webgl-start')?.click();
  });
  closeBtn?.addEventListener('click', closeModal);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

function selectModalItem(i) {
  showModalItem((window._modalItems || [])[i]);
  document.querySelectorAll('#modal-gallery .mg-thumb').forEach(x => x.classList.toggle('active', +x.dataset.i === i));
}

function showModalItem(item) {
  const media = document.getElementById('modal-media');
  if (media) media.innerHTML = mediaHTML(item);
}

function openModal(idx) {
  const p = (window._projects || [])[idx];
  const overlay = document.getElementById('modal-overlay');
  if (!p || !overlay) return;

  const { items, videoLink } = projectMedia(p);
  window._modalItems = items;

  const thumb = document.getElementById('modal-thumb');
  thumb.style.background = safeBg(p.gradient);
  thumb.classList.toggle('has-media', items.length > 0);
  showModalItem(items[0]);

  const gallery = document.getElementById('modal-gallery');
  if (items.length > 1) {
    gallery.hidden = false;
    gallery.innerHTML = items.map((it, i) => {
      const active = i === 0 ? ' active' : '';
      if (it.type === 'image') return `<button class="mg-thumb${active}" data-i="${i}" aria-label="${esc(t('proj.shot'))} ${i + 1}"><img src="${esc(it.src)}" alt="" loading="lazy" /></button>`;
      if (it.type === 'webgl') return `<button class="mg-thumb mg-video mg-game${active}" data-i="${i}" aria-label="${esc(t('play.inBrowser'))}">&#127918;</button>`;
      return `<button class="mg-thumb mg-video${active}" data-i="${i}" aria-label="${esc(t('proj.video'))}">&#9654;</button>`;
    }).join('');
  } else { gallery.hidden = true; gallery.innerHTML = ''; }

  setText('modal-genre', tr(p, 'genre') || '');
  setText('modal-year', p.year ? `· ${p.year}` : '');
  setText('modal-title', tr(p, 'title') || '');
  setText('modal-desc', tr(p, 'description') || '');
  document.getElementById('modal-tags').innerHTML = (p.tags || []).map(x => `<span class="tag">${esc(x)}</span>`).join('');

  const links = [];
  const play = safeUrl(p.playUrl), code = safeUrl(p.codeUrl);
  let primaryUsed = false;
  const cls = () => { const c = primaryUsed ? 'btn-ghost' : 'btn-primary'; primaryUsed = true; return c; };
  if (safeUrl(p.webglUrl)) links.push(`<a href="#" class="btn ${cls()} btn-play-browser">${esc(t('play.inBrowser'))}</a>`);
  if (hasCaseStudy(p)) links.push(`<a href="${esc(caseUrl(p))}" class="btn ${cls()}">${esc(t('proj.readCase'))}</a>`);
  if (play) links.push(`<a href="${esc(play)}" class="btn ${cls()}" target="_blank" rel="noopener">${esc(playLabel(play))}</a>`);
  const ios = safeUrl(p.appStoreUrl);
  if (ios) links.push(`<a href="${esc(ios)}" class="btn ${cls()}" target="_blank" rel="noopener">${esc(t('proj.appStore'))}</a>`);
  if (code) links.push(`<a href="${esc(code)}" class="btn btn-ghost" target="_blank" rel="noopener">${esc(t('proj.viewCode'))}</a>`);
  if (videoLink) links.push(`<a href="${esc(videoLink)}" class="btn btn-ghost" target="_blank" rel="noopener">${esc(t('proj.watch'))}</a>`);
  document.getElementById('modal-links').innerHTML = links.join('');

  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  blip(880, 0.05);
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay || !overlay.classList.contains('open')) return;
  if (document.fullscreenElement) document.exitFullscreen?.();
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  showModalItem(null); // stops any playing video or game
}
