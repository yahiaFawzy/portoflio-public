/* =============================================
   Home page entry point.
   Shared helpers (t, tr, esc, safeUrl, theme, language...) -> js/common.js
   Feature code -> js/home/: sections.js (rendering), effects.js (boot screen,
   animations, sound), contact.js, modal.js (project window), search.js (Ctrl+K)
   ============================================= */

/* Effects + language from the embedded data (read synchronously so the boot
   screen and RTL are right before data.json arrives; deploy keeps it in sync). */
const EARLY = readEmbeddedData();
applyLang(pickLang(EARLY));
applyFxLevel(EARLY);
/* Pre-render mode (scripts/deploy.ps1 opens the page headless with ?prerender=1 and saves
   the result): render the content only - no boot screen, animations or visitor state. */
const boot = PRERENDER ? { end() {}, returning: false } : runBoot(effectsOf(EARLY).boot);

(async function () {
  const data = await loadPortfolioData(EARLY);
  const lang = pickLang(data);
  if (lang !== LANG) applyLang(lang);
  applyFxLevel(data);
  const fx = effectsOf(data);
  if (fx.boot === 'off' || (fx.boot === 'first-visit' && boot.returning)) boot.end();
  initTheme(data?.meta?.theme, data?.meta?.themes);
  buildThemeSwitcher(() => unlock('palette-swap', '🎨', t('achv.palette')));
  setupLangToggle(data, () => rerender(data));
  if (data) render(data);
  if (PRERENDER) { markPrerendered(); return; }
  setup(data, fx);
})();

/* language switched: render the content again in place. Scroll animations have already
   played, so the new content is shown in its final state (bars filled, counters done). */
function rerender(data) {
  if (!data) return;
  closeModal();
  render(data);
  document.querySelectorAll('.project-card, .skill-category, .contact-link, .contact-copy-wrap, #tm-track').forEach(el => el.classList.add('reveal', 'visible'));
  document.querySelectorAll('.tl-item').forEach(el => el.classList.add('visible'));
  document.querySelectorAll('.skill-pip[data-on="1"], .skill-ring').forEach(p => p.classList.add('on'));
  document.querySelectorAll('.stat-num').forEach(n => { n.textContent = n.dataset.target + '+'; });
  window._typewriterReset = true;   // start typing the new language's titles
}

function setup(data, fx) {
  setupNav();
  setupMobileNav();
  startTypewriter();
  setupReveal();
  setupTimelineReveal();
  setupSkillBars();
  setupCounters();
  setupCopyButtons();
  setupContactForm();
  setupActiveNav();
  setupCanvasBg();
  if (fx.cursor) setupCursor();
  setupKonami();
  setupAchievements();
  setupSound();
  setupTilt();
  setupModal();
  setupSearch(data);
  if (fx.miniGame) setupMiniGame(fx.gameLevel, fx.gameRaise);
}
