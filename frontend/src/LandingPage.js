import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowDown, ArrowRight, BadgeCheck, BarChart3, Bell, BrainCircuit,
  Check, ChevronUp, ExternalLink, Eye, EyeOff, FileText, Lock, LockKeyhole, Mail, Menu,
  MessageCircle, Network, Phone, Server, Settings, Shield, ShieldCheck, X, Wifi,
} from 'lucide-react';
import { API_BASE_URL, saveSession } from './api';
import { LOCALE_BY_LANG, LanguageSwitcher, useLanguage } from './i18n';
import './LandingPage.css';

const OWNER_PHONE = '+213540200728';
const OWNER_EMAIL = 'abderaoufboualem21@gmail.com';
const WHATSAPP_NUMBER = '213540200728';
const OWNER_PORTFOLIO = 'https://raouf2103.github.io/portfolio/';

// Smoothly animates a number from its previous value to the new target.
function CountUp({ value, suffix = '' }) {
  const numeric = Number(value);
  const valid = value !== null && value !== undefined && Number.isFinite(numeric);
  const [display, setDisplay] = useState(valid ? numeric : 0);
  const fromRef = useRef(valid ? numeric : 0);

  useEffect(() => {
    if (!valid) return undefined;
    const from = fromRef.current;
    const target = numeric;
    if (from === target) return undefined;
    const startedAt = performance.now();
    let frame;
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / 900);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (target - from) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [numeric, valid]);

  if (!valid) return <>--</>;
  return <>{Math.round(display).toLocaleString()}{suffix}</>;
}

function LiveClock({ locale }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      {now.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}
      {' · '}
      {now.toLocaleTimeString(locale)}
    </>
  );
}

function TrafficAreaChart({ points, emptyLabel }) {
  const width = 340;
  const height = 116;
  const padX = 4;
  const padY = 10;
  const series = points.slice(-12);

  if (series.length === 0) {
    return <div className="preview-chart-empty">{emptyLabel}</div>;
  }

  const max = Math.max(
    1,
    ...series.map((point) => Number(point.normal || 0) + Number(point.threats || 0))
  );
  const stepX = series.length > 1 ? (width - padX * 2) / (series.length - 1) : 0;
  const xAt = (index) => padX + index * stepX;
  const yAt = (value) => height - padY - (value / max) * (height - padY * 2);
  const pathFor = (key) => series
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${xAt(index).toFixed(1)},${yAt(Number(point[key] || 0)).toFixed(1)}`)
    .join(' ');
  const areaFor = (key) => `${pathFor(key)} L${xAt(series.length - 1).toFixed(1)},${height - padY} L${padX},${height - padY} Z`;

  return (
    <svg className="preview-area" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="ngAreaNormal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ngAreaThreat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.22, 0.5, 0.78].map((ratio) => (
        <line
          key={ratio}
          x1={padX}
          x2={width - padX}
          y1={padY + ratio * (height - padY * 2)}
          y2={padY + ratio * (height - padY * 2)}
          className="preview-area-grid"
        />
      ))}
      <path className="preview-area-fill" d={areaFor('normal')} fill="url(#ngAreaNormal)" />
      <path className="preview-area-fill" d={areaFor('threats')} fill="url(#ngAreaThreat)" />
      <path className="preview-area-line preview-area-line-normal" d={pathFor('normal')} fill="none" />
      <path className="preview-area-line preview-area-line-threat" d={pathFor('threats')} fill="none" />
    </svg>
  );
}

function DonutChart({ segments, centerValue, centerLabel }) {
  const size = 112;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, segment) => sum + Number(segment.value || 0), 0);

  let offset = 0;
  return (
    <div className="preview-donut">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={stroke}
        />
        {total > 0 && segments.map((segment) => {
          const fraction = Number(segment.value || 0) / total;
          const length = fraction * circumference;
          const dash = `${length} ${circumference - length}`;
          const rotation = (offset / total) * 360 - 90;
          offset += Number(segment.value || 0);
          return (
            <circle
              key={segment.name}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={stroke}
              strokeLinecap="butt"
              strokeDasharray={dash}
              transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
              className="preview-donut-segment"
            />
          );
        })}
      </svg>
      <div className="preview-donut-center">
        <b>{centerValue}</b>
        <small>{centerLabel}</small>
      </div>
    </div>
  );
}

function Brand({ onClick }) {
  return (
    <a className="brand-lockup" href="#home" onClick={onClick} aria-label="NetworkGuard AI, accueil">
      <span className="brand-mark"><Shield size={21} strokeWidth={2.2} /></span>
      <span className="brand-name">NetworkGuard <b>AI</b></span>
    </a>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="section-heading reveal">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

function LoginDialog({ onClose, onLogin, t }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const emailRef = useRef(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(t('login.fillAll'));
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.detail || t('login.incorrect'));
        return;
      }

      const statusResponse = await fetch(`${API_BASE_URL}/api/company/status`, {
        credentials: 'include',
      });
      const status = await statusResponse.json();
      if (!statusResponse.ok) {
        setError(status.detail || t('login.invalidSession'));
        return;
      }
      if (!status.can_access) {
        const days = Math.abs(Number(status.days_left) || 0);
        setError(t('login.expired', { days }));
        return;
      }

      saveSession(data.user, null, data.refresh_token, data.csrf_token);
      onLogin(data.user);
    } catch {
      setError(t('login.offline'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog login-dialog" role="dialog" aria-modal="true" aria-labelledby="login-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label={t('common.close')}>
          <X size={19} />
        </button>
        <div className="dialog-icon"><LockKeyhole size={22} /></div>
        <span className="eyebrow">{t('login.dialogEyebrow')}</span>
        <h2 id="login-title">{t('login.title')}</h2>
        <p className="dialog-intro">{t('login.heroSubtitle')}</p>

        <form className="login-form" onSubmit={submit}>
          <label htmlFor="login-email">{t('login.email')}</label>
          <input
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder={t('login.emailPlaceholder')}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="login-password">{t('login.password')}</label>
          <div className="password-field">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
              onClick={() => setShowPassword((value) => !value)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="button button-primary login-submit" type="submit" disabled={loading}>
            {loading ? t('login.verifying') : t('login.submit')}
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>
        <p className="login-note">{t('login.demoHint')}</p>
      </section>
    </div>
  );
}

function ContactDialog({ plan, onClose, t }) {
  const message = plan
    ? t('contact.whatsappPlanMessage', { plan })
    : t('contact.whatsappMessage');
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  const emailSubject = plan
    ? t('contact.emailSubjectPlan', { plan })
    : t('contact.emailSubject');
  const emailUrl = `mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(emailSubject)}`;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog contact-dialog" role="dialog" aria-modal="true" aria-labelledby="contact-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label={t('common.close')}>
          <X size={19} />
        </button>
        <div className="dialog-icon"><MessageCircle size={22} /></div>
        <span className="eyebrow">{t('contact.eyebrow')}</span>
        <h2 id="contact-title">{t('contact.title')}</h2>
        <p className="dialog-intro">
          {plan ? t('contact.planIntro', { plan }) : t('contact.intro')}
        </p>
        <div className="contact-actions">
          <a className="contact-option whatsapp-option" href={whatsappUrl} target="_blank" rel="noreferrer">
            <MessageCircle size={19} />
            <span><b>{t('contact.whatsapp')}</b><small>{t('contact.whatsappHint')}</small></span>
            <ArrowRight size={16} />
          </a>
          <a className="contact-option" href={`tel:${OWNER_PHONE}`}>
            <Phone size={19} />
            <span><b>{t('contact.call')}</b><small>{OWNER_PHONE}</small></span>
            <ArrowRight size={16} />
          </a>
          <a className="contact-option" href={emailUrl}>
            <Mail size={19} />
            <span><b>{t('contact.email')}</b><small>{OWNER_EMAIL}</small></span>
            <ArrowRight size={16} />
          </a>
          <a className="contact-option" href={OWNER_PORTFOLIO} target="_blank" rel="noreferrer">
            <ExternalLink size={19} />
            <span><b>{t('contact.portfolio')}</b><small>{t('contact.portfolioHint')}</small></span>
            <ArrowRight size={16} />
          </a>
        </div>
        <p className="contact-disclaimer">{t('contact.noPayment')}</p>
      </section>
    </div>
  );
}

export default function LandingPage({ onLogin, loginOnLoad = false }) {
  const { t, isRtl, language } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [loginOpen, setLoginOpen] = useState(loginOnLoad || location.pathname === '/login');
  const [contactOpen, setContactOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [livePreview, setLivePreview] = useState({
    status: 'loading', stats: null, traffic: [], types: [], devices: null, signals: [],
  });

  useEffect(() => {
    if (loginOnLoad || location.pathname === '/login') setLoginOpen(true);
  }, [loginOnLoad, location.pathname]);

  useEffect(() => {
    const modalOpen = loginOpen || contactOpen;
    if (!modalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setLoginOpen(false);
        setContactOpen(false);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [loginOpen, contactOpen]);

  useEffect(() => {
    const revealItems = document.querySelectorAll('.reveal');
    if (
      !('IntersectionObserver' in window)
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      revealItems.forEach((item) => item.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();

    const refreshPreview = async () => {
      try {
        // Public aggregate endpoints: platform-wide totals only, no tenant-private data.
        const [statsResponse, trafficResponse, typesResponse, devicesResponse, signalsResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/public/stats`, { cache: 'no-store', signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/public/traffic`, { cache: 'no-store', signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/public/threat-types`, { cache: 'no-store', signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/public/device-health`, { cache: 'no-store', signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/public/recent-signals`, { cache: 'no-store', signal: controller.signal }),
        ]);

        if (!statsResponse.ok) throw new Error('Preview data unavailable');

        const stats = await statsResponse.json();
        const trafficData = trafficResponse.ok ? await trafficResponse.json() : {};
        const typesData = typesResponse.ok ? await typesResponse.json() : {};
        const devicesData = devicesResponse.ok ? await devicesResponse.json() : null;
        const signalsData = signalsResponse.ok ? await signalsResponse.json() : {};

        if (mounted) {
          setLivePreview({
            status: 'live',
            stats,
            traffic: Array.isArray(trafficData.traffic) ? trafficData.traffic : [],
            types: Array.isArray(typesData.types) ? typesData.types : [],
            devices: devicesData,
            signals: Array.isArray(signalsData.signals) ? signalsData.signals : [],
          });
        }
      } catch (error) {
        if (mounted && error.name !== 'AbortError') {
          setLivePreview({ status: 'unavailable', stats: null, traffic: [], types: [], devices: null, signals: [] });
        }
      }
    };

    refreshPreview();
    const refreshTimer = window.setInterval(refreshPreview, 30000);
    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(refreshTimer);
    };
  }, []);

  const closeLogin = () => {
    setLoginOpen(false);
    if (location.pathname === '/login') navigate('/', { replace: true });
  };

  const openLogin = () => {
    setMenuOpen(false);
    setLoginOpen(true);
  };

  const openContact = (plan = '') => {
    setSelectedPlan(plan);
    setContactOpen(true);
  };

  const goToSection = (id) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Mobile nav: close on Escape and when the viewport grows back to desktop.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    const onResize = () => { if (window.innerWidth > 760) setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  const plans = [
    { id: 'basic', name: t('pricing.basic'), price: '19,900', description: t('pricing.starterDesc'), devices: 'pricing.devicesBasic', features: ['pricing.featureRealtime', 'pricing.featureAlerts', 'pricing.featureEmail', 'pricing.featureSupport'] },
    { id: 'professional', name: t('pricing.professional'), price: '29,900', description: t('pricing.teamDesc'), devices: 'pricing.devicesPro', featured: true, features: ['pricing.featurePlusBasic', 'pricing.featureAnalysis', 'pricing.featureReports', 'pricing.featurePrioritySupport'] },
    { id: 'enterprise', name: t('pricing.enterprise'), price: '39,900', description: t('pricing.organizationDesc'), devices: 'pricing.devicesEnterprise', features: ['pricing.featurePlusPro', 'pricing.featureMultiSite', 'pricing.featureEmailThreat', 'pricing.featureOnboarding'] },
  ];
  const chartPoints = livePreview.traffic.slice(-12);
  const previewStatusLabel = {
    loading: t('hero.previewLoading'),
    live: t('hero.previewLive'),
    login: t('hero.previewSignIn'),
    unavailable: t('hero.previewUnavailable'),
  }[livePreview.status];

  const locale = LOCALE_BY_LANG[language] || 'fr-FR';
  const hasThreatTypes = livePreview.types.length > 0;
  const donutSegments = hasThreatTypes
    ? livePreview.types.slice(0, 5).map((type, index) => ({
      name: type.name,
      value: Number(type.value || 0),
      color: ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#0ea5e9'][index % 5],
    }))
    : livePreview.devices
      ? [
        { name: t('dashboard.secure'), value: livePreview.devices.safe || 0, color: '#22d3ee' },
        { name: t('dashboard.caution'), value: livePreview.devices.warning || 0, color: '#f59e0b' },
        { name: t('dashboard.danger'), value: livePreview.devices.danger || 0, color: '#ef4444' },
      ].filter((segment) => segment.value > 0)
      : [];
  const donutTitle = hasThreatTypes ? t('dashboard.threatTypes') : t('dashboard.networkDevices');
  const donutCenterValue = hasThreatTypes
    ? livePreview.types.reduce((sum, type) => sum + Number(type.value || 0), 0)
    : (livePreview.devices?.total ?? '--');
  const deviceTotal = livePreview.devices?.total || 0;
  const deviceHealth = [
    { key: 'safe', label: t('dashboard.secure'), value: livePreview.devices?.safe || 0, color: '#22d3ee' },
    { key: 'warning', label: t('dashboard.caution'), value: livePreview.devices?.warning || 0, color: '#f59e0b' },
    { key: 'danger', label: t('dashboard.danger'), value: livePreview.devices?.danger || 0, color: '#ef4444' },
  ];

  return (
    <div className={`site-shell${isRtl ? ' is-rtl' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <header className="site-header">
        <div className="header-inner">
          <Brand onClick={(event) => { event.preventDefault(); goToSection('home'); }} />

          <button
            className="mobile-menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          {menuOpen && <div className="nav-backdrop" aria-hidden="true" onClick={() => setMenuOpen(false)} />}

          <nav className={`main-nav${menuOpen ? ' menu-open' : ''}`} aria-label={t('nav.main')}>
            <button type="button" onClick={() => goToSection('platform')}>{t('nav.features')}</button>
            <button type="button" onClick={() => goToSection('how')}>{t('nav.how')}</button>
            <button type="button" onClick={() => goToSection('audience')}>{t('nav.audience')}</button>
            <button type="button" onClick={() => goToSection('pricing')}>{t('nav.pricing')}</button>
            <button className="mobile-nav-login" type="button" onClick={openLogin}>{t('nav.login')}</button>
          </nav>

          <div className="header-actions">
            <LanguageSwitcher />
            <button className="button button-primary header-login" type="button" onClick={openLogin}>
              <LockKeyhole size={16} /> {t('nav.login')}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-glow hero-glow-one" aria-hidden="true" />
          <div className="hero-glow hero-glow-two" aria-hidden="true" />
          <div className="hero-glow hero-glow-three" aria-hidden="true" />
          <div className="hero-layout page-width">
            <div className="hero-copy reveal">
              <span className="eyebrow"><span className="status-dot" />{t('hero.eyebrow')}</span>
              <h1 className="hero-brand-title">NetworkGuard <b>AI</b></h1>
              <p className="hero-headline">{t('hero.titleLead')} <span>{t('hero.titleAccent')}</span></p>
              <p className="hero-description">{t('hero.description')}</p>
              <div className="hero-actions">
                <button className="button button-primary button-large" type="button" onClick={openLogin}>
                  {t('hero.startFree')} <ArrowRight size={18} />
                </button>
                <button className="button button-secondary button-large" type="button" onClick={() => goToSection('platform')}>
                  {t('hero.viewDemo')} <ArrowDown size={17} />
                </button>
              </div>
              <div className="hero-trust-note">
                <ShieldCheck size={17} />
                <span>{t('hero.note')}</span>
              </div>
            </div>

            <div className="product-preview reveal" aria-label={t('hero.previewLabel')}>
              <div className="preview-window">
                <div className="preview-topbar">
                  <span className="preview-brand-mark"><Shield size={15} /></span>
                  <div className="preview-brand-text"><b>NetworkGuard AI</b><small>AI Security</small></div>
                  <span className={`preview-indicator preview-indicator-${livePreview.status}`}><i />{livePreview.status === 'live' ? t('hero.previewLive') : previewStatusLabel}</span>
                </div>
                <div className="preview-content">
                  <div className="preview-sidebar">
                    <span className="preview-nav-active" title={t('sidebar.dashboard')}><Activity size={16} /></span>
                    <span className="preview-nav-item" title={t('sidebar.threats')}><AlertTriangle size={16} /></span>
                    <span className="preview-nav-item" title={t('sidebar.devices')}><Server size={16} /></span>
                    <span className="preview-nav-item" title={t('sidebar.agent')}><Wifi size={16} /></span>
                    <span className="preview-nav-item" title={t('sidebar.reports')}><FileText size={16} /></span>
                    <span className="preview-nav-item" title={t('sidebar.settings')}><Settings size={16} /></span>
                  </div>
                  <div className="preview-main">
                    <div className="preview-head">
                      <div>
                        <b>{t('dashboard.title')}</b>
                        <small><LiveClock locale={locale} /></small>
                      </div>
                      <div className="preview-head-right">
                        <span className="preview-protected"><span className="preview-protected-dot" />{t('dashboard.protected')}</span>
                        <span className="preview-bell"><Bell size={14} /><i /></span>
                      </div>
                    </div>

                    {/* KPI cards — mirrors the real dashboard */}
                    <div className="preview-kpi-grid">
                      <div className="preview-kpi preview-kpi-threats">
                        <div className="preview-kpi-top">
                          <span className="preview-kpi-icon"><Shield size={15} /></span>
                          <span className="preview-kpi-change up"><ChevronUp size={10} />live</span>
                        </div>
                        <div className="preview-kpi-value"><CountUp value={livePreview.stats?.threats_blocked} /></div>
                        <div className="preview-kpi-label">{t('dashboard.threatsBlocked')}</div>
                      </div>
                      <div className="preview-kpi preview-kpi-devices">
                        <div className="preview-kpi-top">
                          <span className="preview-kpi-icon"><Server size={15} /></span>
                          <span className="preview-kpi-change up"><ChevronUp size={10} />live</span>
                        </div>
                        <div className="preview-kpi-value"><CountUp value={livePreview.stats?.devices_monitored} /></div>
                        <div className="preview-kpi-label">{t('dashboard.monitoredDevices')}</div>
                      </div>
                      <div className="preview-kpi preview-kpi-alerts">
                        <div className="preview-kpi-top">
                          <span className="preview-kpi-icon"><AlertTriangle size={15} /></span>
                          <span className={`preview-kpi-change ${livePreview.stats?.active_alerts > 0 ? 'down' : 'up'}`}>
                            <ChevronUp size={10} />{livePreview.stats?.active_alerts > 0 ? '!' : 'ok'}
                          </span>
                        </div>
                        <div className="preview-kpi-value"><CountUp value={livePreview.stats?.active_alerts} /></div>
                        <div className="preview-kpi-label">{t('dashboard.activeAlerts')}</div>
                      </div>
                      <div className="preview-kpi preview-kpi-score">
                        <div className="preview-kpi-top">
                          <span className="preview-kpi-icon"><Lock size={15} /></span>
                          <span className="preview-kpi-change up">AI</span>
                        </div>
                        <div className="preview-kpi-value"><CountUp value={livePreview.stats?.security_score} suffix="%" /></div>
                        <div className="preview-kpi-label">{t('dashboard.securityScore')}</div>
                      </div>
                    </div>

                    {/* Charts row — traffic area + breakdown donut */}
                    <div className="preview-charts-row">
                      <div className="preview-chart-card preview-chart-main">
                        <div className="preview-card-head">
                          <span>{t('dashboard.traffic')}</span>
                          <span className="preview-legend">
                            <i className="legend-normal" />{t('hero.previewMode')}
                          </span>
                        </div>
                        <div className="preview-area-wrap">
                          <TrafficAreaChart
                            points={chartPoints}
                            emptyLabel={livePreview.status === 'live' ? t('hero.previewNoTraffic') : t('hero.previewLoading')}
                          />
                        </div>
                      </div>
                      <div className="preview-chart-card preview-chart-side">
                        <div className="preview-card-head"><span>{donutTitle}</span></div>
                        <DonutChart
                          segments={donutSegments}
                          centerValue={donutCenterValue}
                          centerLabel={t('hero.previewDevices')}
                        />
                      </div>
                    </div>

                    {/* Bottom row — recent signals + device health */}
                    <div className="preview-bottom-row">
                      <div className="preview-mini-card">
                        <div className="preview-card-head"><span>{t('dashboard.recentAlerts')}</span></div>
                        {livePreview.signals.length > 0 ? (
                          <ul className="preview-signal-list">
                            {livePreview.signals.slice(0, 3).map((signal, index) => (
                              <li key={`${signal.type}-${index}`}>
                                <span className={`preview-signal-dot level-${signal.level}`} />
                                <span className="preview-signal-name">{signal.type}</span>
                                <span className="preview-signal-time">{signal.time}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="preview-empty-text">{livePreview.status === 'live' ? t('dashboard.noAlerts') : t('hero.previewLoading')}</p>
                        )}
                      </div>
                      <div className="preview-mini-card">
                        <div className="preview-card-head"><span>{t('dashboard.networkDevices')}</span></div>
                        {deviceTotal > 0 ? (
                          <>
                            <div className="preview-health-bar">
                              {deviceHealth.map((segment) => segment.value > 0 && (
                                <span
                                  key={segment.key}
                                  className="preview-health-seg"
                                  style={{ '--seg': `${(segment.value / deviceTotal) * 100}%`, background: segment.color }}
                                />
                              ))}
                            </div>
                            <div className="preview-health-legend">
                              {deviceHealth.map((segment) => (
                                <span key={segment.key}>
                                  <i style={{ background: segment.color }} />{segment.value}
                                </span>
                              ))}
                            </div>
                          </>
                        ) : (
                          <p className="preview-empty-text">{livePreview.status === 'live' ? t('dashboard.waitingAgent') : t('hero.previewLoading')}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="preview-footnote">
                  <span className={`preview-footnote-dot ${livePreview.stats?.ai_status === 'active' ? 'is-active' : ''}`} />
                  {livePreview.stats?.ai_status === 'active' ? t('hero.previewAiActive') : t('hero.previewAiHeuristic')}
                  <span className="preview-footnote-sep" />
                  {t('hero.previewDataScope')}
                </div>
              </div>
              <div className="preview-orbit orbit-one" aria-hidden="true" />
              <div className="preview-orbit orbit-two" aria-hidden="true" />
            </div>
          </div>
          <div className="hero-bottom page-width">
            <span>{t('hero.builtFor')}</span>
            <span className="hero-bottom-line" />
            <span>{t('hero.localMarket')}</span>
          </div>
        </section>

        <section className="content-section problem-section" id="about">
          <div className="page-width">
            <SectionHeading
              eyebrow={t('problem.eyebrow')}
              title={t('problem.title')}
              description={t('problem.description')}
            />
            <div className="problem-grid">
              {[
                { icon: Eye, title: t('problem.visibilityTitle'), text: t('problem.visibilityDesc') },
                { icon: BarChart3, title: t('problem.complexityTitle'), text: t('problem.complexityDesc') },
                { icon: Shield, title: t('problem.reactionTitle'), text: t('problem.reactionDesc') },
              ].map(({ icon: Icon, title, text }, index) => (
                <article className="problem-card reveal" key={title} style={{ '--delay': `${index * 90}ms` }}>
                  <span className="card-icon"><Icon size={21} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section platform-section" id="platform">
          <div className="page-width">
            <SectionHeading
              eyebrow={t('platform.eyebrow')}
              title={t('platform.title')}
              description={t('platform.description')}
            />
            <div className="feature-grid">
              {[
                { icon: Wifi, title: t('overview.agentTitle'), text: t('overview.agentDesc') },
                { icon: Activity, title: t('overview.dashboardTitle'), text: t('overview.dashboardDesc') },
                { icon: BrainCircuit, title: t('overview.reviewTitle'), text: t('overview.reviewDesc') },
                { icon: BarChart3, title: t('features.reports.title'), text: t('features.reports.desc') },
              ].map(({ icon: Icon, title, text }, index) => (
                <article className="feature-card reveal" key={title} style={{ '--delay': `${index * 90}ms` }}>
                  <span className="card-icon"><Icon size={21} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section process-section" id="how">
          <div className="page-width">
            <SectionHeading
              eyebrow={t('how.eyebrow')}
              title={t('how.title')}
              description={t('how.description')}
            />
            <div className="process-grid">
              {[
                { icon: Server, step: '01', title: t('how.devices.title'), text: t('how.devices.desc') },
                { icon: Network, step: '02', title: t('how.signup.title'), text: t('how.signup.desc') },
                { icon: BrainCircuit, step: '03', title: t('how.protect.title'), text: t('how.protect.desc') },
                { icon: ShieldCheck, step: '04', title: t('how.alerts.title'), text: t('how.alerts.desc') },
              ].map(({ icon: Icon, step, title, text }, index) => (
                <article className="process-step reveal" key={step} style={{ '--delay': `${index * 90}ms` }}>
                  <span className="step-number">{step}</span>
                  <span className="process-icon"><Icon size={20} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section audience-section" id="audience">
          <div className="page-width audience-layout">
            <div className="audience-copy reveal">
              <SectionHeading
                eyebrow={t('audience.eyebrow')}
                title={t('audience.title')}
                description={t('audience.description')}
              />
              <button className="text-link" type="button" onClick={() => goToSection('contact')}>
                {t('audience.contactCta')} <ArrowRight size={16} />
              </button>
            </div>
            <div className="audience-list reveal">
              {[
                t('audience.smb'),
                t('audience.clinics'),
                t('audience.schools'),
                t('audience.it'),
              ].map((label, index) => (
                <div className="audience-row" key={label}>
                  <span className="audience-index">0{index + 1}</span>
                  <span>{label}</span>
                  <ArrowRight size={16} />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="content-section pricing-section" id="pricing">
          <div className="page-width">
            <SectionHeading
              eyebrow={t('pricing.eyebrow')}
              title={t('pricing.title')}
              description={t('pricing.description')}
            />
            <div className="pricing-grid">
              {plans.map((plan, index) => (
                <article className={`pricing-card reveal${plan.featured ? ' pricing-card-featured' : ''}`} key={plan.id} style={{ '--delay': `${index * 90}ms` }}>
                  {plan.featured && <span className="plan-label">{t('pricing.recommended')}</span>}
                  <h3>{plan.name}</h3>
                  <p className="plan-description">{plan.description}</p>
                  <div className="plan-price"><span>{plan.price}</span><small>{t('pricing.perMonth')}</small></div>
                  <div className="plan-devices">
                    <Server size={13} />
                    {t(plan.devices)}
                  </div>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}><Check size={16} />{t(feature)}</li>
                    ))}
                  </ul>
                  <button className={`button ${plan.featured ? 'button-primary' : 'button-secondary'} plan-cta`} type="button" onClick={() => openContact(plan.name)}>
                    {t('pricing.choose')} <ArrowRight size={16} />
                  </button>
                </article>
              ))}
            </div>
            <p className="pricing-footnote">{t('pricing.disclaimer')}</p>
          </div>
        </section>

        <section className="content-section maturity-section" id="startup">
          <div className="page-width maturity-layout">
            <div className="maturity-copy reveal">
              <span className="eyebrow">{t('startup.eyebrow')}</span>
              <h2>{t('startup.title')}</h2>
              <p>{t('startup.description')}</p>
              <span className="development-badge"><span className="status-dot" />{t('startup.status')}</span>
            </div>
            <div className="maturity-points reveal">
              <div><BadgeCheck size={19} /><span><b>{t('startup.productTitle')}</b><small>{t('startup.productText')}</small></span></div>
              <div><Network size={19} /><span><b>{t('startup.marketTitle')}</b><small>{t('startup.marketText')}</small></span></div>
              <div><ShieldCheck size={19} /><span><b>{t('startup.nextTitle')}</b><small>{t('startup.nextText')}</small></span></div>
            </div>
          </div>
        </section>

        <section className="contact-banner" id="contact">
          <div className="page-width contact-banner-inner reveal">
            <div>
              <span className="eyebrow">{t('contact.bannerEyebrow')}</span>
              <h2>{t('contact.bannerTitle')}</h2>
              <p>{t('contact.bannerText')}</p>
            </div>
            <button className="button button-light" type="button" onClick={() => openContact()}>
              {t('contact.bannerCta')} <ArrowRight size={17} />
            </button>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-width footer-main">
          <div className="footer-brand">
            <Brand onClick={(event) => { event.preventDefault(); goToSection('home'); }} />
            <p>{t('footer.tagline')}</p>
            <a className="footer-founder" href={OWNER_PORTFOLIO} target="_blank" rel="noreferrer">
              {t('footer.founder')} <ExternalLink size={13} />
            </a>
          </div>
          <div className="footer-nav">
            <b>{t('footer.product')}</b>
            <button type="button" onClick={() => goToSection('platform')}>{t('nav.features')}</button>
            <button type="button" onClick={() => goToSection('how')}>{t('nav.how')}</button>
            <button type="button" onClick={() => goToSection('pricing')}>{t('nav.pricing')}</button>
          </div>
          <div className="footer-contact">
            <b>{t('footer.contact')}</b>
            <a href={`tel:${OWNER_PHONE}`}><Phone size={15} />{OWNER_PHONE}</a>
            <a href={`mailto:${OWNER_EMAIL}`}><Mail size={15} />{OWNER_EMAIL}</a>
            <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer"><MessageCircle size={15} />WhatsApp</a>
          </div>
        </div>
        <div className="page-width footer-bottom">
          <span>{t('footer.rights')}</span>
          <span>{t('footer.location')}</span>
        </div>
      </footer>

      {loginOpen && <LoginDialog onClose={closeLogin} onLogin={onLogin} t={t} />}
      {contactOpen && <ContactDialog plan={selectedPlan} onClose={() => setContactOpen(false)} t={t} />}
    </div>
  );
}
