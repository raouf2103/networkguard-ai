import React, { useRef, useState, useEffect, useMemo } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Shield, Lock, User, Eye, EyeOff, Zap, Globe, Activity,
  Cpu, Wifi, ChevronRight, Moon, Sun, X, Play, ArrowRight,
  ShieldCheck, LogIn, Mail, Phone,
  BarChart2, Bell, Server, Cloud, Terminal, Target
} from 'lucide-react';
import { API_BASE_URL, saveSession } from './api';
import { useLanguage } from './i18n';

gsap.registerPlugin(ScrollTrigger);

// ==================== THEME COLORS ====================
const getCyberColors = (dark) => ({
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

// ==================== STAT COUNTER ====================
function StatCounter({ end, suffix, label, start }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start) return;
    let v = 0;
    const step = end / (1000 / 16);
    const iv = setInterval(() => {
      v += step;
      if (v >= end) {
        setCount(end);
        clearInterval(iv);
      } else {
        setCount(Math.floor(v));
      }
    }, 16);
    return () => clearInterval(iv);
  }, [end, start]);
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 48, fontWeight: 900, color: '#ff3b3b' }}>{count.toLocaleString()}{suffix}</div>
      <div style={{ color: '#8a9bb5', marginTop: 8 }}>{label}</div>
    </div>
  );
}

// ==================== FEATURE CARD ====================
function FeatureCard({ icon: Icon, title, desc, index, dark }) {
  const ref = useRef(null);
  const colors = useMemo(() => getCyberColors(dark), [dark]);
  useEffect(() => {
    gsap.fromTo(ref.current,
      { opacity: 0, y: 60, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.8, delay: index * 0.15, scrollTrigger: { trigger: ref.current, start: 'top 85%' } }
    );
  }, [index]);
  return (
    <div ref={ref} style={{
      background: colors.card,
      backdropFilter: 'blur(20px)',
      borderRadius: 28,
      padding: '32px 28px',
      border: `1px solid ${colors.cardBorder}`,
      transition: 'transform 0.4s ease, box-shadow 0.4s ease',
      transform: 'translateY(0)',
    }}
    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-10px)'; e.currentTarget.style.boxShadow = '0 20px 40px rgba(0,0,0,0.2)'; }}
    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}
    >
      <div style={{
        width: 56, height: 56, borderRadius: 18, background: `${colors.primary}18`,
        border: `1px solid ${colors.primary}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20,
      }}>
        <Icon size={26} color={colors.primary} />
      </div>
      <h3 style={{ color: colors.brand, fontSize: 20, fontWeight: 800, marginBottom: 12 }}>{title}</h3>
      <p style={{ color: colors.link, fontSize: 15, lineHeight: 1.6 }}>{desc}</p>
    </div>
  );
}

// ==================== HOW IT WORKS STEP ====================
function HowItWorksStep({ icon: Icon, title, desc, dark, index }) {
  const ref = useRef(null);
  const colors = useMemo(() => getCyberColors(dark), [dark]);
  useEffect(() => {
    gsap.fromTo(ref.current,
      { opacity: 0, scale: 0.8, rotateY: 30 },
      { opacity: 1, scale: 1, rotateY: 0, duration: 0.7, delay: index * 0.12, scrollTrigger: { trigger: ref.current, start: 'top 85%' } }
    );
  }, [index]);
  return (
    <div ref={ref} style={{ textAlign: 'center', width: 220 }}>
      <div style={{
        width: 90, height: 90, borderRadius: '50%', background: `${colors.secondary}15`,
        border: `2px solid ${colors.secondary}50`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 20px', boxShadow: `0 0 30px ${colors.secondary}20`,
        transition: 'transform 0.3s',
      }}
      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05)'}
      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
      >
        <Icon size={36} color={colors.secondary} />
      </div>
      <h3 style={{ color: colors.brand, fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{title}</h3>
      <p style={{ color: colors.link, fontSize: 14 }}>{desc}</p>
    </div>
  );
}

// ==================== TESTIMONIAL CARD ====================
function TestimonialCard({ quote, author, dark, index }) {
  const ref = useRef(null);
  const colors = useMemo(() => getCyberColors(dark), [dark]);
  useEffect(() => {
    gsap.fromTo(ref.current,
      { opacity: 0, x: -40 },
      { opacity: 1, x: 0, duration: 0.7, delay: index * 0.1, scrollTrigger: { trigger: ref.current, start: 'top 85%' } }
    );
  }, [index]);
  return (
    <div ref={ref} style={{
      flex: '1 1 280px', maxWidth: 350, background: colors.card, border: `1px solid ${colors.cardBorder}`,
      borderRadius: 24, padding: 28, backdropFilter: 'blur(20px)',
      transition: 'all 0.3s',
    }}
    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-8px)'; e.currentTarget.style.boxShadow = '0 20px 40px rgba(0,0,0,0.2)'; }}
    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}
    >
      <p style={{ color: colors.link, fontStyle: 'italic', fontSize: 15, lineHeight: 1.6, marginBottom: 16 }}>“{quote}”</p>
      <strong style={{ color: colors.primary }}>– {author}</strong>
    </div>
  );
}

// ==================== MODALS ====================
function DemoModal({ dark, onClose }) {
  const colors = useMemo(() => getCyberColors(dark), [dark]);
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(15px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={onClose}>
      <div style={{ width: 480, borderRadius: 32, padding: '40px 36px', background: colors.card, border: `1px solid ${colors.cardBorder}`, position: 'relative' }} onClick={e => e.stopPropagation()}>
        <button onClick={onClose} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', cursor: 'pointer', color: colors.link }}><X size={20} /></button>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: colors.btnBg, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 12px 35px ${colors.primary}70` }}>
            <Play size={32} color="#fff" />
          </div>
        </div>
        <h3 style={{ color: colors.brand, textAlign: 'center', fontSize: 24, fontWeight: 800, marginBottom: 12 }}>Démo NetworkGuard AI</h3>
        <p style={{ color: colors.link, textAlign: 'center', fontSize: 15, marginBottom: 24 }}>Découvrez comment notre IA détecte et neutralise les menaces en temps réel.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 28 }}>
          {['Détection en temps réel', 'Alertes SMS / Email', 'Dashboard intuitif', 'Rapports IA'].map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, background: `${colors.primary}12`, color: colors.primary, borderRadius: 20, padding: '6px 14px', fontSize: 12, fontWeight: 700, border: `1px solid ${colors.primary}30` }}>
              <ShieldCheck size={14} /> {f}
            </div>
          ))}
        </div>
        <button onClick={onClose} style={{ width: '100%', background: colors.btnBg, border: 'none', borderRadius: 16, padding: '16px', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', boxShadow: `0 12px 30px ${colors.primary}50` }}><Zap size={18} /> Essayer gratuitement</button>
      </div>
    </div>
  );
}

function PricingModal({ dark, onClose }) {
  const colors = useMemo(() => getCyberColors(dark), [dark]);
  const plans = [
    { name: 'Basic', price: '8 000', unit: 'DA/mois', color: '#00e5ff', features: ['Surveillance réseau', 'Alertes email', '5 appareils', 'Rapports hebdo'] },
    { name: 'Pro', price: '14 000', unit: 'DA/mois', color: '#ff3b3b', hot: true, features: ['IA complète', 'Alertes SMS + Email', '25 appareils', 'Rapports temps réel', 'Support prioritaire'] },
    { name: 'Enterprise', price: '30 000', unit: 'DA/mois', color: '#ffaa00', features: ['Tout inclus', 'Appareils illimités', 'API accès', 'Support 24/7', 'Personnalisation'] },
  ];
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(15px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={onClose}>
      <div style={{ width: 900, maxWidth: '95vw', borderRadius: 32, padding: '40px 36px', background: colors.nav, border: `1px solid ${colors.navBorder}`, position: 'relative' }} onClick={e => e.stopPropagation()}>
        <button onClick={onClose} style={{ position: 'absolute', top: 24, right: 24, background: 'none', border: 'none', cursor: 'pointer', color: colors.link }}><X size={22} /></button>
        <h3 style={{ color: colors.brand, textAlign: 'center', fontSize: 28, fontWeight: 900, marginBottom: 8 }}>Tarifs de lancement</h3>
        <p style={{ color: colors.link, textAlign: 'center', fontSize: 15, marginBottom: 32 }}>Accessibles pour toutes les PME algériennes</p>
        <div style={{ display: 'flex', gap: 20, justifyContent: 'center', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {plans.map((p, i) => (
            <div key={i} style={{ flex: '1 1 220px', minWidth: 220, borderRadius: 24, padding: '28px 24px', background: colors.card, border: `1px solid ${p.color}40`, boxShadow: p.hot ? `0 0 40px ${p.color}30` : 'none', transform: p.hot ? 'scale(1.05)' : 'none', position: 'relative', transition: 'all 0.3s' }}>
              {p.hot && <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', color: '#fff', fontSize: 10, fontWeight: 800, padding: '4px 16px', borderRadius: 20, letterSpacing: 1, background: p.color }}>POPULAIRE</div>}
              <div style={{ fontSize: 14, fontWeight: 800, color: p.color, textTransform: 'uppercase', marginBottom: 10 }}>{p.name}</div>
              <div style={{ marginBottom: 18 }}><span style={{ fontSize: 32, fontWeight: 900, color: colors.brand }}>{p.price}</span><span style={{ color: '#8892b0', fontSize: 13 }}> {p.unit}</span></div>
              {p.features.map((f, j) => (
                <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: colors.link, marginBottom: 10 }}><ShieldCheck size={14} color={p.color} /> {f}</div>
              ))}
              <button style={{ width: '100%', border: 'none', borderRadius: 12, padding: '13px', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', marginTop: 20, fontFamily: 'inherit', background: `linear-gradient(135deg, ${p.color}, ${p.color}cc)`, boxShadow: `0 8px 25px ${p.color}40` }}>Choisir {p.name}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==================== MAIN COMPONENT (LUXURY CINEMATIC - FIXED) ====================
export default function Login3D({ onLogin }) {
  const { language, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [glitch, setGlitch] = useState(false);
  const [typed, setTyped] = useState('');
  const [dark, setDark] = useState(true);
  const [showDemo, setShowDemo] = useState(false);
  const [showPricing, setShowPricing] = useState(false);
  const [statsInView, setStatsInView] = useState(false);

  const heroRef = useRef(null);
  const featuresRef = useRef(null);
  const statsRef = useRef(null);
  const howRef = useRef(null);
  const testimonialsRef = useRef(null);
  const bgRef = useRef(null);

  // Typing effect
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

  // SMOOTH ZOOM ON BACKGROUND using scroll event (no ScrollTrigger issues)
  useEffect(() => {
    const handleScroll = () => {
      if (bgRef.current) {
        const scrollPercent = window.scrollY / (document.body.scrollHeight - window.innerHeight);
        const scale = 1 + scrollPercent * 0.25; // zoom max 25%
        bgRef.current.style.transform = `scale(${scale})`;
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Parallax effect for floating icons (safe)
  useEffect(() => {
    const icons = document.querySelectorAll('.floating-icon');
    if (!icons.length) return;
    const handleParallax = () => {
      const scrollPercent = window.scrollY / (document.body.scrollHeight - window.innerHeight);
      icons.forEach((icon, i) => {
        const y = scrollPercent * 150 * (i % 2 === 0 ? 1 : -1);
        icon.style.transform = `translateY(${y}px)`;
      });
    };
    window.addEventListener('scroll', handleParallax);
    return () => window.removeEventListener('scroll', handleParallax);
  }, []);

  // Hero fade in
  useEffect(() => {
    gsap.fromTo(heroRef.current,
      { opacity: 0, y: 50 },
      { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: heroRef.current, start: 'top 80%' } }
    );
  }, []);

  // Observe stats section to trigger counters
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) setStatsInView(true);
      });
    }, { threshold: 0.3 });
    if (statsRef.current) observer.observe(statsRef.current);
    return () => observer.disconnect();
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

  const scrollTo = (ref) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const colors = useMemo(() => getCyberColors(dark), [dark]);

  return (
    <div style={{ fontFamily: "'Inter','Segoe UI',sans-serif", position: 'relative', overflow: 'hidden', minHeight: '100vh', transition: 'background 0.5s' }}>
      {/* CINEMATIC BACKGROUND - SINGLE HIGH-QUALITY IMAGE WITH ZOOM (no ScrollTrigger) */}
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '120%', zIndex: 0, overflow: 'hidden' }}>
        <div
          ref={bgRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundImage: 'url(https://images.pexels.com/photos/5380642/pexels-photo-5380642.jpeg?auto=compress&cs=tinysrgb&w=1600)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
        />
        <div style={{ position: 'absolute', inset: 0, background: dark ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.5)', zIndex: 1 }} />
      </div>

      {/* Floating Icons with Parallax (using class .floating-icon) */}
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

      {/* Navigation */}
      <nav style={{ position: 'sticky', top: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 60px', background: colors.nav, backdropFilter: 'blur(30px)', borderBottom: `1px solid ${colors.navBorder}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => scrollTo(heroRef)}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: `${colors.primary}18`, border: `1px solid ${colors.primary}40`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Shield size={22} color={colors.primary} /></div>
          <span style={{ fontWeight: 900, fontSize: 18, color: colors.brand }}>NetworkGuard</span>
          <div style={{ background: colors.btnBg, color: '#fff', fontSize: 10, fontWeight: 800, padding: '3px 10px', borderRadius: 8, letterSpacing: 1 }}>V2.0</div>
        </div>
        <div style={{ display: 'flex', gap: 32, alignItems: 'center' }}>
          {[
            { label: t('nav.features'), ref: featuresRef },
            { label: t('nav.stats'), ref: statsRef },
            { label: t('nav.how'), ref: howRef },
            { label: t('nav.pricing'), action: () => setShowPricing(true) },
            { label: t('nav.testimonials'), ref: testimonialsRef },
          ].map((item, i) => (
            <span key={i} onClick={() => item.ref ? scrollTo(item.ref) : item.action?.()} style={{ color: colors.link, fontSize: 15, cursor: 'pointer', fontWeight: 500, transition: 'color 0.2s' }} onMouseEnter={e => e.target.style.color = colors.primary} onMouseLeave={e => e.target.style.color = colors.link}>
              {item.label}
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          <button onClick={() => setDark(!dark)} style={{ width: 38, height: 38, borderRadius: 12, background: `${colors.primary}10`, border: `1px solid ${colors.primary}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
            {dark ? <Sun size={18} color={colors.accent} /> : <Moon size={18} color={colors.link} />}
          </button>
          <span style={{ color: colors.link, fontSize: 15, cursor: 'pointer', fontWeight: 600 }} onClick={() => scrollTo(heroRef)}>{t('nav.login')}</span>
          <button onClick={() => setShowPricing(true)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: colors.btnBg, color: '#fff', fontSize: 14, fontWeight: 700, padding: '10px 24px', borderRadius: 14, cursor: 'pointer', boxShadow: `0 6px 25px ${colors.primary}60`, border: 'none', fontFamily: 'inherit' }}>
            <Zap size={16} /> {t('nav.demoFree')}
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main style={{ position: 'relative', zIndex: 1 }}>
        {/* Hero Section */}
        <section ref={heroRef} style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 60px', gap: 40 }}>
          <div style={{ flex: 1, maxWidth: 560 }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 28 }}>
              {[
                { ico: <Activity size={12} />, txt: t('hero.systemActive'), color: colors.secondary },
                { ico: <Cpu size={12} />, txt: t('hero.aiVersion'), color: colors.primary },
                { ico: <Wifi size={12} />, txt: t('hero.uptime'), color: colors.accent },
              ].map((t, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, background: `${t.color}15`, border: `1px solid ${t.color}40`, borderRadius: 20, padding: '6px 14px', fontSize: 12, fontWeight: 700, color: t.color }}>
                  {t.ico}<span>{t.txt}</span>
                </div>
              ))}
            </div>
            <h1 style={{ fontSize: 68, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2.5, marginBottom: 24 }}>
              <span style={{ color: colors.h1 }}>{t('hero.titlePrefix')}</span><br />
              <span style={{ background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary}, ${colors.accent})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                {typed}<span style={{ animation: 'blink 1s step-end infinite', WebkitTextFillColor: colors.primary }}>|</span>
              </span>
            </h1>
            <p style={{ fontSize: 17, color: colors.desc, lineHeight: 1.8, marginBottom: 36 }}>{t('hero.description')}</p>
            <div style={{ display: 'flex', gap: 32, marginBottom: 36 }}>
              {[
                { v: 1542, suf: '+', l: t('hero.smeProtected'), col: colors.primary },
                { v: 99.8, suf: '%', l: t('hero.aiPrecision'), col: colors.accent },
                { v: '< 50', suf: 'ms', l: t('hero.detection'), col: colors.secondary },
                { v: 24, suf: '/7', l: t('hero.monitoring'), col: colors.tertiary },
              ].map((st, i) => (
                <div key={i}>
                  <div style={{ fontSize: 32, fontWeight: 900, letterSpacing: -1, color: st.col }}>{typeof st.v === 'number' ? (st.v).toLocaleString() : st.v}{st.suf}</div>
                  <div style={{ fontSize: 12, color: colors.lbl, marginTop: 4, fontWeight: 600 }}>{st.l}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button onClick={() => setShowPricing(true)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: colors.btnBg, color: '#fff', fontSize: 15, fontWeight: 700, padding: '15px 32px', borderRadius: 16, cursor: 'pointer', boxShadow: `0 12px 35px ${colors.primary}50`, border: 'none' }}>
                <Zap size={18} /> {t('hero.startFree')}
              </button>
              <button onClick={() => setShowDemo(true)} style={{ display: 'flex', alignItems: 'center', gap: 8, color: colors.link, fontSize: 15, fontWeight: 600, padding: '15px 28px', borderRadius: 16, border: `1px solid ${colors.navBorder}`, background: colors.statusPill, cursor: 'pointer' }}>
                {t('hero.viewDemo')} <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Login Card */}
          <div style={{ width: 400, flexShrink: 0, background: colors.card, border: `1px solid ${colors.cardBorder}`, borderRadius: 32, padding: '32px 30px', backdropFilter: 'blur(40px)', boxShadow: dark ? '0 30px 80px rgba(0,0,0,0.5)' : '0 30px 80px rgba(0,0,0,0.1)', transform: glitch ? 'translateX(-5px) skewX(-1deg)' : 'none', transition: 'transform 0.1s', position: 'relative' }}>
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
        </section>

        {/* Features Section */}
        <section ref={featuresRef} style={{ padding: '120px 60px' }}>
          <h2 style={{ textAlign: 'center', fontSize: 42, fontWeight: 800, color: colors.brand, marginBottom: 16 }}>{t('features.title')}</h2>
          <p style={{ textAlign: 'center', color: colors.link, maxWidth: 650, margin: '0 auto 70px', fontSize: 17 }}>{t('features.subtitle')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 30 }}>
            {[
              { icon: Target, title: t('features.proactive.title'), desc: t('features.proactive.desc') },
              { icon: Bell, title: t('features.alerts.title'), desc: t('features.alerts.desc') },
              { icon: Cpu, title: t('features.ai.title'), desc: t('features.ai.desc') },
              { icon: Shield, title: t('features.layers.title'), desc: t('features.layers.desc') },
              { icon: Lock, title: t('features.encryption.title'), desc: t('features.encryption.desc') },
              { icon: BarChart2, title: t('features.reports.title'), desc: t('features.reports.desc') },
            ].map((feat, i) => <FeatureCard key={i} {...feat} index={i} dark={dark} />)}
          </div>
        </section>

        {/* Stats Section */}
        <section ref={statsRef} style={{ padding: '100px 60px', background: dark ? 'rgba(5,5,20,0.6)' : 'rgba(240,244,252,0.6)', backdropFilter: 'blur(20px)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-around', gap: 50 }}>
            <StatCounter end={1542} suffix="+" label={t('hero.smeProtected')} start={statsInView} />
            <StatCounter end={99.8} suffix="%" label={t('hero.aiPrecision')} start={statsInView} />
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 32, fontWeight: 900, color: colors.secondary }}>&lt; 50ms</div><div style={{ color: colors.lbl, marginTop: 8 }}>{t('hero.uptime')}</div></div>
            <StatCounter end={24} suffix="/7" label={t('hero.monitoring')} start={statsInView} />
          </div>
        </section>

        {/* How it works */}
        <section ref={howRef} style={{ padding: '120px 60px' }}>
          <h2 style={{ textAlign: 'center', color: colors.brand, fontSize: 36, fontWeight: 800, marginBottom: 60 }}>{t('how.title')}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 50 }}>
            {[
              { icon: User, title: t('how.signup.title'), desc: t('how.signup.desc') },
              { icon: Server, title: t('how.devices.title'), desc: t('how.devices.desc') },
              { icon: Shield, title: t('how.protect.title'), desc: t('how.protect.desc') },
              { icon: Bell, title: t('how.alerts.title'), desc: t('how.alerts.desc') },
            ].map((step, i) => <HowItWorksStep key={i} {...step} dark={dark} index={i} />)}
          </div>
        </section>

        {/* Testimonials */}
        <section ref={testimonialsRef} style={{ padding: '100px 60px', background: dark ? 'rgba(5,5,20,0.6)' : 'rgba(240,244,252,0.6)', backdropFilter: 'blur(20px)' }}>
          <h2 style={{ textAlign: 'center', color: colors.brand, marginBottom: 50, fontSize: 36, fontWeight: 800 }}>{t('testimonials.title')}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 30 }}>
            {[
              { quote: 'NetworkGuard a sauvé notre infrastructure lors d\'une attaque DDoS.', author: 'CTO, Algerian Cloud' },
              { quote: 'Simple, efficace et abordable – l\'IA détecte tout.', author: 'Responsable sécurité, Banque X' },
              { quote: 'Le support est réactif et les rapports très clairs.', author: 'CEO, Startup Cyb' },
            ].map((t, i) => <TestimonialCard key={i} {...t} dark={dark} index={i} />)}
          </div>
        </section>

        {/* Footer */}
        <footer style={{ padding: '50px 60px', borderTop: `1px solid ${colors.navBorder}`, background: colors.nav, backdropFilter: 'blur(20px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 30 }}>
            <div><div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}><Shield size={22} color={colors.primary} /><span style={{ fontWeight: 800, fontSize: 18, color: colors.brand }}>NetworkGuard</span></div><p style={{ color: colors.link }}>{t('footer.rights')}</p></div>
            <div style={{ display: 'flex', gap: 40 }}><div><h4 style={{ color: colors.brand, marginBottom: 14 }}>{t('footer.product')}</h4><p style={{ color: colors.link, cursor: 'pointer', marginBottom: 8 }}>{t('nav.features')}</p><p style={{ color: colors.link, cursor: 'pointer' }}>{t('nav.pricing')}</p></div><div><h4 style={{ color: colors.brand, marginBottom: 14 }}>{t('footer.company')}</h4><p style={{ color: colors.link, cursor: 'pointer', marginBottom: 8 }}>{t('footer.about')}</p><p style={{ color: colors.link, cursor: 'pointer' }}>{t('footer.blog')}</p></div><div><h4 style={{ color: colors.brand, marginBottom: 14 }}>{t('footer.contact')}</h4><div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}><Mail size={14} /> contact@networkguard.dz</div><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={14} /> +213 555 12 34 56</div></div></div>
          </div>
        </footer>
      </main>

      {showDemo && <DemoModal dark={dark} onClose={() => setShowDemo(false)} />}
      {showPricing && <PricingModal dark={dark} onClose={() => setShowPricing(false)} />}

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
        html { scroll-behavior: smooth; }
        .floating-icon {
          transition: transform 0.2s ease-out;
        }
      `}</style>
    </div>
  );
}
