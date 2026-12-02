/* =============================================
   THEME LIST - the single place themes are listed.
   Used by the site (theme switcher) AND the admin (default theme picker).
   To add a theme: add a [data-theme="id"] block in css/themes.css,
   then one line here. scripts/validate.ps1 checks the two stay in sync.
   ============================================= */
window.PORTFOLIO_THEMES = [
  { id: 'dark',      label: 'Dark',   title: 'Dark',        accent: '#6c63ff', bg: '#07070f' },
  { id: 'cyber',     label: 'Cyber',  title: 'Cyberpunk',   accent: '#00ffcc', bg: '#030a08' },
  { id: 'retro',     label: 'Retro',  title: 'Retro Amber', accent: '#f59e0b', bg: '#090800' },
  { id: 'blood',     label: 'Blood',  title: 'Blood Moon',  accent: '#ef4444', bg: '#0a0404' },
  { id: 'ocean',     label: 'Ocean',  title: 'Deep Ocean',  accent: '#0ea5e9', bg: '#040a14' },
  { id: 'synthwave', label: 'Synth',  title: 'Synthwave',   accent: '#ff2e97', bg: '#120024' },
  { id: 'matrix',    label: 'Matrix', title: 'Matrix',      accent: '#00ff41', bg: '#000800' },
  { id: 'toxic',     label: 'Toxic',  title: 'Toxic',       accent: '#aaff00', bg: '#0a0f00' },
  { id: 'gold',      label: 'Gold',   title: 'Royal Gold',  accent: '#e6b800', bg: '#0a0800' },
  { id: 'mono',      label: 'Noir',   title: 'Noir',        accent: '#cccccc', bg: '#0a0a0a' },
  // multi-colour palettes (three accents)
  { id: 'sunset',    label: 'Sunset', title: 'Outrun Sunset', accent: '#ff3d7f', bg: '#170b2b', swatch: ['#ff3d7f', '#ffb347', '#b072f0'] },
  { id: 'vapor',     label: 'Vapor',  title: 'Vaporwave',     accent: '#ff71ce', bg: '#120d2b', swatch: ['#ff71ce', '#01cdfe', '#05ffa1'] },
  { id: 'aurora',    label: 'Aurora', title: 'Aurora',        accent: '#14b8a6', bg: '#04131c', swatch: ['#14b8a6', '#a78bfa', '#4ade80'] },
  { id: 'nightcity', label: 'Night',  title: 'Night City',    accent: '#ff003c', bg: '#0a0612', swatch: ['#ff003c', '#fcee0a', '#00f0ff'] },
  { id: 'dracula',   label: 'Dracula', title: 'Dracula',      accent: '#bd93f9', bg: '#1e1f29', swatch: ['#bd93f9', '#ff79c6', '#50fa7b'] },
  // distinct looks: light themes and non-neon palettes
  { id: 'paper',     label: 'Paper',  title: 'Paper (light)',  accent: '#d62839', bg: '#f3ede1', swatch: ['#d62839', '#1f4fd1', '#e0a100'] },
  { id: 'candy',     label: 'Candy',  title: 'Candy (light)',  accent: '#e8407f', bg: '#fff3f7', swatch: ['#e8407f', '#0f9e8e', '#e09a00'] },
  { id: 'arctic',    label: 'Arctic', title: 'Arctic (light)', accent: '#0d47a1', bg: '#eef4fa', swatch: ['#0d47a1', '#0088b8', '#6a3fd1'] },
  { id: 'blueprint', label: 'Blueprint', title: 'Blueprint',   accent: '#ffffff', bg: '#0b3a8c', swatch: ['#0b3a8c', '#ffffff', '#ffd23f'] },
  { id: 'desert',    label: 'Desert', title: 'Desert',         accent: '#e2733d', bg: '#1d1712', swatch: ['#e2733d', '#b5c260', '#ecc06b'] }
];
