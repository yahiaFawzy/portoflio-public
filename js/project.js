/* =============================================
   Case study page.
   Which project: <meta name="pf-project"> (generated case-<id>.html on the
   live site) or ?id=<id> (local preview / project.html).
   ============================================= */
(async function () {
  const data = await loadPortfolioData();
  applyLang(pickLang(data));
  applyFxLevel(data);
  initTheme(data?.meta?.theme, data?.meta?.themes);
  buildThemeSwitcher();
  setupLangToggle(data);
  setupMobileMenu();

  const id = document.querySelector('meta[name="pf-project"]')?.content
          || new URLSearchParams(location.search).get('id');
  const projects = (data && data.projects) || [];
  const idx = projects.findIndex(p => p && (p.id === id || slugId(p.id) === slugId(id)));
  const p = projects[idx];
  const meta = (data && data.meta) || {};

  renderFooter(meta);

  const root = document.getElementById('case');
  if (!p) {
    root.innerHTML = `<div class="case-missing"><p>${esc(t('case.notFound'))}</p><p><a class="btn btn-ghost" href="index.html#projects">${esc(t('case.back'))}</a></p></div>`;
    return;
  }
  const cs = p.caseStudy || {};
  const name = tr(meta, 'name');
  document.title = `${tr(p, 'title')}${name ? ' — ' + name : ''}`;

  const { items, videoLink } = projectMedia(p);
  const hero = items[0];
  const shots = items.filter(i => i.type === 'image');

  const facts = [
    ['case.client', tr(cs, 'client')], ['case.year', p.year], ['case.duration', tr(cs, 'duration')], ['case.team', tr(cs, 'team')]
  ].filter(([, v]) => v);
  const sections = [
    ['case.overview', tr(p, 'description')], ['case.challenge', tr(cs, 'challenge')],
    ['case.role', tr(cs, 'role')], ['case.solution', tr(cs, 'solution')]
  ].filter(([, v]) => v && String(v).trim());
  const results = (cs.results || []).filter(r => r && (r.value || tr(r, 'label')));

  const links = [];
  const play = safeUrl(p.playUrl), code = safeUrl(p.codeUrl);
  if (safeUrl(p.webglUrl)) links.push(`<a href="#case-media" class="btn btn-primary btn-play-browser">${esc(t('play.inBrowser'))}</a>`);
  if (play) links.push(`<a href="${esc(play)}" class="btn ${links.length ? 'btn-ghost' : 'btn-primary'}" target="_blank" rel="noopener">${esc(playLabel(play))}</a>`);
  const ios = safeUrl(p.appStoreUrl);
  if (ios) links.push(`<a href="${esc(ios)}" class="btn ${links.length ? 'btn-ghost' : 'btn-primary'}" target="_blank" rel="noopener">${esc(t('proj.appStore'))}</a>`);
  if (code) links.push(`<a href="${esc(code)}" class="btn btn-ghost" target="_blank" rel="noopener">${esc(t('proj.viewCode'))}</a>`);
  if (videoLink) links.push(`<a href="${esc(videoLink)}" class="btn btn-ghost" target="_blank" rel="noopener">${esc(t('proj.watch'))}</a>`);

  // previous / next among projects that have a case study
  const withCase = projects.filter(hasCaseStudy);
  const ci = withCase.indexOf(p);
  const prev = ci > 0 ? withCase[ci - 1] : null;
  const next = ci >= 0 && ci < withCase.length - 1 ? withCase[ci + 1] : null;

  root.innerHTML = `
    <header class="case-hero">
      <a class="case-back" href="index.html#projects">${esc(t('case.back'))}</a>
      <p class="case-eyebrow">${esc(t('case.eyebrow'))}${tr(p, 'genre') ? ' · ' + esc(tr(p, 'genre')) : ''}</p>
      <h1 class="case-title">${esc(tr(p, 'title'))}</h1>
      ${tr(cs, 'summary') ? `<p class="case-summary">${esc(tr(cs, 'summary'))}</p>` : ''}
      ${facts.length ? `<div class="case-facts">${facts.map(([k, v]) => `<div class="case-fact"><small>${esc(t(k))}</small><span>${esc(v)}</span></div>`).join('')}</div>` : ''}
      ${links.length ? `<div class="case-links">${links.join('')}</div>` : ''}
    </header>

    <div class="case-media" id="case-media" style="background:${safeBg(p.gradient)}">
      ${hero ? mediaHTML(hero) : '<div class="case-media-empty"></div>'}
    </div>

    <div class="case-body">
      <article>
        ${sections.map(([k, v]) => `<section class="case-section"><h2>${esc(t(k))}</h2><p>${esc(v)}</p></section>`).join('')}
        ${results.length ? `<section class="case-section"><h2>${esc(t('case.results'))}</h2>
          <div class="case-results">${results.map(r => `<div class="case-result"><strong>${esc(r.value)}</strong><span>${esc(tr(r, 'label'))}</span></div>`).join('')}</div></section>` : ''}
        ${shots.length ? `<section class="case-section"><h2>${esc(t('case.gallery'))}</h2>
          <div class="case-gallery">${shots.map(s => `<button type="button" data-src="${esc(s.src)}"><img src="${esc(s.src)}" alt="" loading="lazy" /></button>`).join('')}</div></section>` : ''}
      </article>
      <aside class="case-aside">
        ${(p.tags || []).length ? `<div><p class="case-eyebrow">${esc(t('case.tech'))}</p><div class="tags">${p.tags.map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div></div>` : ''}
      </aside>
    </div>

    ${prev || next ? `<nav class="case-nav">
      ${prev ? `<a href="${esc(caseUrl(prev))}"><small>${esc(t('case.prev'))}</small>${esc(tr(prev, 'title'))}</a>` : '<span></span>'}
      ${next ? `<a href="${esc(caseUrl(next))}"><small>${esc(t('case.next'))}</small>${esc(tr(next, 'title'))}</a>` : ''}
    </nav>` : ''}`;

  if (PRERENDER) { markPrerendered(); return; }   // (a missing project is never marked -> deploy keeps the plain page)

  // "Play in browser": scroll to the player and start it
  root.addEventListener('click', e => {
    if (!e.target.closest('.btn-play-browser')) return;
    e.preventDefault();
    document.getElementById('case-media').scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.querySelector('#case-media .webgl-start')?.click();
  });

  // screenshot lightbox
  const lb = document.getElementById('lightbox');
  root.addEventListener('click', e => {
    const b = e.target.closest('.case-gallery button');
    if (!b) return;
    lb.querySelector('img').src = b.dataset.src;
    lb.hidden = false;
  });
  lb.addEventListener('click', () => { lb.hidden = true; lb.querySelector('img').src = ''; });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') lb.click(); });
})();

function setupMobileMenu() {
  const hamburger = document.querySelector('.hamburger');
  const navLinks = document.querySelector('.nav-links');
  if (!hamburger || !navLinks) return;
  hamburger.addEventListener('click', () => navLinks.classList.toggle('open'));
}
