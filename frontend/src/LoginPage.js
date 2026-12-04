import React, { useRef, useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield, Lock, User, Eye, EyeOff, Globe, Activity,
  Cpu, ArrowRight, Moon, Sun, Target, Server, Cloud, Terminal, LogIn,
} from 'lucide-react';
import { API_BASE_URL, saveSession } from './api';
import { useLanguage } from './i18n';
import { getCyberColors, CYBER_BACKGROUND_IMAGE } from './theme';

// ==================== LOGIN PAGE (separated from the landing page) ====================
export default function LoginPage({ onLogin }) {
  const { language, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [glitch, setGlitch] = useState(false);
  const [typed, setTyped] = useState('');
  const [dark, setDark] = useState(true);

  const bgRef = useRef(null);
  const colors = useMemo(() => getCyberColors(dark), [dark]);

  // Typing effect (same wording as the landing hero)
  useEffect(() => {
    const wordsByLanguage = {
      fr: ['NetworkGuard AI.', 'Cybersécurité IA.', 'Protection 24/7.', 'Intelligence totale.'],
      en: ['NetworkGuard AI.', 'AI Cybersecurity.', '24/7 Protection.', 'Total intelligence.'],
      ar: ['NetworkGuard AI.', 'أمن ذكي.', 'حماية 24/7.', 'ذكاء كامل.'],
    };
    const words = wordsByLanguage[language] || wordsByLanguage.fr;
    let ci = 0, del = false, wi = 0;
    const iv = setInterval(() => {
      const word = words[wi];
      if (!del) {
        ci++;
        setTyped(word.slice(0, ci));
        if (ci === word.length) del = true;
      } else {
        ci--;
        setTyped(word.slice(0, ci));
        if (ci === 0) { del = false; wi = (wi + 1) % words.length; }
      }
    }, del ? 30 : 70);
    return () => clearInterval(iv);
  }, [language]);

  // Subtle background zoom on scroll
  useEffect(() => {
    const handleScroll = () => {
      if (bgRef.current) {
        const scrollPercent = window.scrollY / (document.body.scrollHeight - window.innerHeight || 1);
        bgRef.current.style.transform = `scale(${1 + scrollPercent * 0.25})`;
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Parallax floating icons
  useEffect(() => {
    const icons = document.querySelectorAll('.floating-icon');
    if (!icons.length) return;
    const handleParallax = () => {
      const scrollPercent = window.scrollY / (document.body.scrollHeight - window.innerHeight || 1);
      icons.forEach((icon, i) => {
        const y = scrollPercent * 150 * (i % 2 === 0 ? 1 : -1);
        icon.style.transform = `translateY(${y}px)`;
      });
    };
    window.addEventListener('scroll', handleParallax);
    return () => window.removeEventListener('scroll', handleParallax);
  }, []);

  const go = async () => {
    setError('');
    if (!email || !password) {
      setGlitch(true); setTimeout(() => setGlitch(false), 350);
      setError(t('login.fillAll'));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'include',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const statusRes = await fetch(`${API_BASE_URL}/api/company/status`, {
          credentials: 'include',
        });
        const status = await statusRes.json();
        if (!statusRes.ok) {
          setError(status.detail || t('login.invalidSession'));
          setLoading(false);
          return;
        }
        if (!status.can_access) {
          const daysLeft = Number(status.days_left);
          const expiredDays = Number.isFinite(daysLeft) ? Math.abs(daysLeft) : 0;
          setError(t('login.expired', { days: expiredDays }));
          setLoading(false);
          return;
        }
        saveSession(data.user, null, data.refresh_token, data.csrf_token);
        onLogin(data.user);
      } else {
        setGlitch(true); setTimeout(() => setGlitch(false), 350);
        setError(data.detail || t('login.incorrect'));
      }
    } catch (e) {
      setGlitch(true); setTimeout(() => setGlitch(false), 350);
      setError(t('login.offline'));
    }
    setLoading(false);
  };

  return (
    <div style={{ fontFamily: "'Inter','Segoe UI',sans-serif", position: 'relative', overflow: 'hidden', minHeight: '100vh', background: colors.bg, transition: 'background 0.5s' }}>
      {/* CINEMATIC BACKGROUND */}
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '120%', zIndex: 0, overflow: 'hidden' }}>
        <div
          ref={bgRef}
          style={{
            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
            backgroundImage: CYBER_BACKGROUND_IMAGE,
            backgroundSize: 'cover', backgroundPosition: 'center',
            transformOrigin: 'center center', willChange: 'transform',
          }}
        />
        <div style={{ position: 'absolute', inset: 0, background: dark ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.5)', zIndex: 1 }} />
      </div>

      {/* Floating Icons with Parallax */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
        {[
          { Icon: Shield, x: '5%', y: '15%', size: 32, color: '#ff3b3b' },
          { Icon: Target, x: '88%', y: '75%', size: 28, color: '#00e5ff' },
          { Icon: Terminal, x: '15%', y: '80%', size: 30, color: '#ffaa00' },
          { Icon: Server, x: '92%', y: '20%', size: 34, color: '#9d4edd' },
          { Icon: Cloud, x: '45%', y: '5%', size: 26, color: '#00ff88' },
        ].map(({ Icon, x, y, size, color }, i) => (
          <div key={i} className="floating-icon" style={{ position: 'absolute', left: x, top: y, opacity: 0.2, filter: `drop-shadow(0 0 15px ${color})` }}>
            <Icon size={size} color={color} />
          </div>
        ))}
      </div>

      {/* Top bar */}
      <nav style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 60px', background: colors.nav, backdropFilter: 'blur(30px)', borderBottom: `1px solid ${colors.navBorder}` }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: `${colors.primary}18`, border: `1px solid ${colors.primary}40`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Shield size={22} color={colors.primary} /></div>
          <span style={{ fontWeight: 900, fontSize: 18, color: colors.brand }}>NetworkGuard</span>
          <div style={{ background: colors.btnBg, color: '#fff', fontSize: 10, fontWeight: 800, padding: '3px 10px', borderRadius: 8, letterSpacing: 1 }}>V2.0</div>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => setDark(!dark)} style={{ width: 38, height: 38, borderRadius: 12, background: `${colors.primary}10`, border: `1px solid ${colors.primary}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
            {dark ? <Sun size={18} color={colors.accent} /> : <Moon size={18} color={colors.link} />}
          </button>
          <Link to="/" style={{ color: colors.link, fontSize: 15, fontWeight: 600, textDecoration: 'none' }}>{t('nav.backHome')}</Link>
        </div>
      </nav>

      {/* Centered login card */}
      <main style={{ position: 'relative', zIndex: 1, minHeight: 'calc(100vh - 77px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 30px' }}>
        <div style={{ width: '100%', maxWidth: 500, display: 'flex', flexDirection: 'column', gap: 26 }}>
          {/* Headline (same style as landing hero) */}
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 46, fontWeight: 900, lineHeight: 1.1, letterSpacing: -1.5, marginBottom: 12 }}>
              <span style={{ color: colors.h1 }}>{t('hero.titlePrefix')} </span>
              <span style={{ background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary}, ${colors.accent})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                {typed}<span style={{ animation: 'blink 1s step-end infinite', WebkitTextFillColor: colors.primary }}>|</span>
              </span>
            </h1>
          </div>

          {/* Login Card */}
          <div style={{ background: colors.card, border: `1px solid ${colors.cardBorder}`, borderRadius: 32, padding: '32px 30px', backdropFilter: 'blur(40px)', boxShadow: dark ? '0 30px 80px rgba(0,0,0,0.5)' : '0 30px 80px rgba(0,0,0,0.1)', transform: glitch ? 'translateX(-5px) skewX(-1deg)' : 'none', transition: 'transform 0.1s', position: 'relative' }}>
            <div style={{ position: 'absolute', top: -1, left: '15%', right: '15%', height: 2, background: colors.glowLine, borderRadius: '50%' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
              <div style={{ width: 48, height: 48, borderRadius: 20, background: `${colors.primary}18`, border: `1px solid ${colors.primary}30`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Shield size={24} color={colors.primary} /></div>
              <div><div style={{ fontWeight: 800, fontSize: 18, color: colors.cTitle }}>{t('login.title')}</div><div style={{ fontSize: 12, color: colors.cSub }}>{t('login.subtitle')}</div></div>
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5, background: `${colors.secondary}15`, border: `1px solid ${colors.secondary}30`, borderRadius: 20, padding: '5px 12px', color: colors.secondary, fontSize: 11, fontWeight: 700 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: colors.secondary, animation: 'pulse 1.5s infinite' }} /> {t('login.secured')}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
              {[
                { ico: <Activity size={10} />, txt: t('login.aiActive'), col: colors.secondary },
                { ico: <Cpu size={10} />, txt: t('login.scans'), col: colors.accent },
                { ico: <Globe size={10} />, txt: t('login.online'), col: colors.primary },
              ].map((p, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, border: `1px solid ${p.col}40`, borderRadius: 20, padding: '5px 12px', fontSize: 11, fontWeight: 700, color: p.col, background: `${p.col}10` }}>
                  {p.ico}<span>{p.txt}</span>
                </div>
              ))}
            </div>
            <div style={{ height: 1, background: colors.divider, marginBottom: 20 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div><label style={{ fontSize: 13, fontWeight: 600, color: colors.lbl, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}><User size={12} /> {t('login.email')}</label><input style={{ width: '100%', background: colors.inpBg, border: `1px solid ${colors.inpBorder}`, borderRadius: 14, padding: '14px 16px', color: colors.inpColor, fontSize: 14, fontFamily: 'inherit', transition: 'all 0.3s' }} type="email" placeholder="admin@networkguard.dz" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></div>
              <div><label style={{ fontSize: 13, fontWeight: 600, color: colors.lbl, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}><Lock size={12} /> {t('login.password')}</label><div style={{ position: 'relative' }}><input style={{ width: '100%', background: colors.inpBg, border: `1px solid ${colors.inpBorder}`, borderRadius: 14, padding: '14px 44px 14px 16px', color: colors.inpColor, fontSize: 14, fontFamily: 'inherit' }} type={showPass ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /><div style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', cursor: 'pointer' }} onClick={() => setShowPass(!showPass)}>{showPass ? <EyeOff size={16} color={colors.lbl} /> : <Eye size={16} color={colors.lbl} />}</div></div></div>
              {error && <div style={{ background: colors.errBg, border: `1px solid ${colors.errBc}`, borderRadius: 12, padding: '12px 16px', color: '#ff4444', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>⚠ {error}</div>}
              <button style={{ background: colors.btnBg, border: 'none', borderRadius: 16, padding: '16px', color: '#fff', fontSize: 15, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', boxShadow: `0 12px 35px ${colors.primary}60`, transition: 'all 0.2s' }} onClick={go} disabled={loading}>
                {loading ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}><div style={{ height: 4, width: '100%', borderRadius: 2, background: 'linear-gradient(90deg,rgba(255,255,255,0.3),#fff,rgba(255,255,255,0.3))', backgroundSize: '200% 100%', animation: 'shimmer 1s linear infinite' }} /><span style={{ fontSize: 12, letterSpacing: 1 }}>{t('login.verifying')}</span></div> : <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><LogIn size={16} /> {t('login.submit')} <ArrowRight size={16} /></span>}
              </button>
            </div>
            <div style={{ textAlign: 'center', marginTop: 18, color: colors.hint, fontSize: 11 }}>{t('login.demoHint')}</div>
          </div>
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input::placeholder { color: #64748b; }
        input:focus { outline: none; border-color: #ff3b3b !important; box-shadow: 0 0 0 3px rgba(255,59,59,0.2) !important; }
        button:hover { filter: brightness(1.05); transform: translateY(-2px); transition: all 0.2s; }
        button:active { transform: translateY(0); }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        @keyframes shimmer { 0%{background-position:-300% center} 100%{background-position:300% center} }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.3;transform:scale(1.3)} }
        .floating-icon { transition: transform 0.2s ease-out; }
      `}</style>
    </div>
  );
}
