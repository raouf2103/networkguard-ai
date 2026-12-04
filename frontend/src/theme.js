// Shared cyber theme palette used by the landing page and the login page.
// Values are identical to the original Login3D theme — do not change.
export const getCyberColors = (dark) => ({
  bg: dark ? '#0a0a14' : '#f0f4fc',
  nav: dark ? 'rgba(5,5,20,0.95)' : 'rgba(255,255,255,0.95)',
  navBorder: dark ? 'rgba(0,255,200,0.2)' : 'rgba(0,180,216,0.2)',
  brand: dark ? '#e2e8ff' : '#0b1120',
  link: dark ? '#8a9bb5' : '#4b5565',
  h1: dark ? '#ffffff' : '#0b1120',
  desc: dark ? '#8a9bb5' : '#4b5565',
  card: dark ? 'rgba(15,25,45,0.85)' : 'rgba(255,255,255,0.9)',
  cardBorder: dark ? 'rgba(0,255,200,0.2)' : 'rgba(0,180,216,0.2)',
  primary: '#ff3b3b',
  secondary: '#00e5ff',
  accent: '#ffaa00',
  tertiary: '#9d4edd',
  quaternary: '#00ff88',
  btnBg: 'linear-gradient(135deg, #ff3b3b, #ffaa00)',
  inpBg: dark ? '#0f1422' : '#ffffff',
  inpBorder: dark ? '#2a2e42' : '#cbd5e1',
  inpColor: dark ? '#e2e8f0' : '#1e293b',
  lbl: dark ? '#94a3b8' : '#475569',
  cTitle: dark ? '#f8fafc' : '#0f172a',
  cSub: dark ? '#94a3b8' : '#64748b',
  hint: dark ? '#334155' : '#94a3b8',
  divider: 'linear-gradient(90deg,transparent,#ff3b3b,#00e5ff,transparent)',
  errBg: dark ? 'rgba(255,59,59,0.1)' : '#fee2e2',
  errBc: dark ? 'rgba(255,59,59,0.4)' : '#fecaca',
  statusPill: dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)',
  glowLine: 'linear-gradient(90deg,transparent,#ff3b3b,#00e5ff,#ffaa00,transparent)',
});

export const CYBER_BACKGROUND_IMAGE =
  'url(https://images.pexels.com/photos/5380642/pexels-photo-5380642.jpeg?auto=compress&cs=tinysrgb&w=1600)';
