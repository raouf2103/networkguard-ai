import React, { useState, useEffect, useRef } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Shield, AlertTriangle, Activity, Wifi, Bell, Settings, Server, Lock, Eye, ChevronUp, ChevronDown, LogOut, Menu, X } from 'lucide-react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './LandingPage';
import AgentPage from './AgentPage';
import MenacesPage from './MenacesPage';
import AppareilsPage from './AppareilsPage';
import RapportsPage from './RapportsPage';
import ParametresPage from './ParametresPage';
import SuperAdminDashboard from './SuperAdminDashboard';
import { apiFetch, apiLogout } from './api';
import { LanguageSwitcher, LOCALE_BY_LANG, useLanguage } from './i18n';
import useIsMobile from './useIsMobile';
import './App.css';

const THREAT_TYPE_COLORS = ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#0ea5e9', '#00ff88'];

function buildThreatTypeChart(threats) {
  const counts = {};
  threats.forEach((t) => {
    const key = t.threat_type || 'Unknown';
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.entries(counts)
    .slice(0, 6)
    .map(([name, value], index) => ({
      name: name.length > 24 ? `${name.slice(0, 24)}…` : name,
      value,
      color: THREAT_TYPE_COLORS[index % THREAT_TYPE_COLORS.length],
    }));
}

function Sidebar({ activeNav, setActiveNav, currentUser, onLogout, alertCount, t, isRtl, isMobile, open, onClose }) {
  const menuItems = [
    { id: 'dashboard', icon: <Activity size={18} />, label: t('sidebar.dashboard') },
    { id: 'threats', icon: <AlertTriangle size={18} />, label: t('sidebar.threats') },
    { id: 'devices', icon: <Server size={18} />, label: t('sidebar.devices') },
    { id: 'agent', icon: <Wifi size={18} />, label: t('sidebar.agent') },
    { id: 'reports', icon: <Eye size={18} />, label: t('sidebar.reports') },
    { id: 'settings', icon: <Settings size={18} />, label: t('sidebar.settings') },
  ];

  const hiddenTransform = isRtl ? 'translateX(100%)' : 'translateX(-100%)';
  const mobileStyle = {
    width: 260,
    zIndex: 1300,
    transform: open ? 'translateX(0)' : hiddenTransform,
    transition: 'transform 0.28s ease',
    boxShadow: open ? '0 0 40px rgba(0,0,0,0.6)' : 'none',
  };
  const rtlStyle = { left: 'auto', right: 0, borderRight: 'none', borderLeft: '1px solid #21262d' };

  const sidebarStyle = isMobile
    ? { ...styles.sidebar, ...mobileStyle, ...(isRtl ? rtlStyle : {}) }
    : { ...styles.sidebar, ...(isRtl ? rtlStyle : {}) };

  const selectItem = (id) => {
    setActiveNav(id);
    if (isMobile && onClose) onClose();
  };

  return (
    <>
      {isMobile && open && <div style={styles.backdrop} onClick={onClose} />}
      <div style={sidebarStyle}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}><img src="/networkguard-logo.png" alt="NetworkGuard logo" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 8 }} onError={(event) => { event.currentTarget.style.display = 'none'; }} /></div>
          <div>
            <div style={styles.logoText}>NetworkGuard</div>
            <div style={styles.logoSub}>AI Security</div>
          </div>
          {isMobile && (
            <button style={styles.sidebarCloseBtn} onClick={onClose} aria-label="Close menu">
              <X size={18} color="#aaa" />
            </button>
          )}
        </div>
        <nav style={styles.nav}>
          {menuItems.map(item => (
            <div key={item.id}
              style={{ ...styles.navItem, ...(activeNav === item.id ? styles.navItemActive : {}) }}
              onClick={() => selectItem(item.id)}>
              <span style={{ color: activeNav === item.id ? '#00ff88' : '#aaa' }}>{item.icon}</span>
              <span style={{ color: activeNav === item.id ? '#fff' : '#aaa', fontSize: 14 }}>{item.label}</span>
              {item.id === 'threats' && alertCount > 0 && <span style={styles.badge}>{alertCount}</span>}
            </div>
          ))}
        </nav>
        <div style={styles.sidebarBottom}>
          <div style={styles.userCard}>
            <div style={styles.avatar}>{currentUser?.name?.slice(0, 2).toUpperCase() || 'RA'}</div>
            <div>
              <div style={{ color: '#f0f0ff', fontSize: 13, fontWeight: 600 }}>{currentUser?.name || 'BOUALEM Raouf'}</div>
              <div style={{ color: '#00ff88', fontSize: 11 }}>{currentUser?.role || 'Administrator'}</div>
            </div>
          </div>
          <button style={styles.logoutBtn} onClick={onLogout}>
            <LogOut size={14} /> {t('sidebar.logout')}
          </button>
        </div>
      </div>
    </>
  );
}

const EMPTY_STATS = {
  threats_blocked: 0,
  devices_monitored: 0,
  active_alerts: 0,
  security_score: 0,
};

export default function App() {
  const { language, t, isRtl } = useLanguage();
  const [stats, setStats] = useState(EMPTY_STATS);
  const [trafficData, setTrafficData] = useState([]);
  const [threatTypes, setThreatTypes] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [devices, setDevices] = useState([]);
  const [activeNav, setActiveNav] = useState('dashboard');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [pulse, setPulse] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Agent auto-scan state
  const [agentAutoRefresh, setAgentAutoRefresh] = useState(() => {
    const saved = localStorage.getItem('agentAutoRefresh');
    return saved === 'true';
  });
  const [agentThreats, setAgentThreats] = useState([]);
  const [agentLastUpdate, setAgentLastUpdate] = useState(null);
  const [agentError, setAgentError] = useState(null);
  const agentIntervalRef = useRef(null);
  const agentLocale = LOCALE_BY_LANG[language] || 'fr-FR';

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const pulseTimer = setInterval(() => setPulse(p => !p), 2000);
    return () => clearInterval(pulseTimer);
  }, []);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      const user = JSON.parse(savedUser);
      setCurrentUser(user);
      setLoggedIn(true);
    }
  }, []);

  // Agent data fetching function
  const fetchAgentData = async () => {
    setAgentError(null);
    try {
      const res = await apiFetch(`/api/agent/realtime?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setAgentThreats(data.real_threats || []);
      setAgentLastUpdate(new Date().toLocaleTimeString(agentLocale));
    } catch (e) {
      console.error('Fetch error:', e);
      setAgentError(t('agent.backendError'));
    }
  };

  // Save auto-scan state to localStorage
  useEffect(() => {
    localStorage.setItem('agentAutoRefresh', agentAutoRefresh.toString());
  }, [agentAutoRefresh]);

  // Auto-scan interval logic
  useEffect(() => {
    if (agentAutoRefresh && loggedIn && currentUser?.role !== 'superadmin') {
      agentIntervalRef.current = setInterval(fetchAgentData, 10000);
      fetchAgentData();
      return () => {
        if (agentIntervalRef.current) clearInterval(agentIntervalRef.current);
      };
    }
    if (agentIntervalRef.current) {
      clearInterval(agentIntervalRef.current);
      agentIntervalRef.current = null;
    }
  }, [agentAutoRefresh, loggedIn, currentUser, language, t]);

  // Initial data fetch for agent
  useEffect(() => {
    if (loggedIn && currentUser?.role !== 'superadmin') {
      fetchAgentData();
    }
  }, [loggedIn, currentUser, language, t]);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const [statsRes, trafficRes, alertsRes, devicesRes, historyRes] = await Promise.all([
          apiFetch('/api/stats'),
          apiFetch('/api/traffic'),
          apiFetch('/api/alerts'),
          apiFetch('/api/devices'),
          apiFetch(`/api/threats/history?t=${Date.now()}`),
        ]);
        if (statsRes.ok) setStats(await statsRes.json());
        if (trafficRes.ok) {
          const traffic = await trafficRes.json();
          setTrafficData(traffic.traffic || []);
        }
        if (alertsRes.ok) {
          const alertData = await alertsRes.json();
          setAlerts(alertData.alerts || []);
        }
        if (devicesRes.ok) {
          const deviceData = await devicesRes.json();
          setDevices(deviceData.devices || []);
        }
        if (historyRes.ok) {
          const history = await historyRes.json();
          const chart = buildThreatTypeChart(history.threats || []);
          setThreatTypes(chart.length ? chart : [{ name: t('common.noData'), value: 1, color: '#334155' }]);
        }
      } catch (e) {
        // Backend offline — keep last known values
      }
    };
    if (loggedIn && currentUser?.role !== 'superadmin') {
      fetchDashboard();
      // Live refresh: pull fresh agent/agent-reported data every 10s so new
      // threats and devices appear without reloading the page.
      const interval = setInterval(fetchDashboard, 10000);
      const onFocus = () => fetchDashboard();
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onFocus);

      // Daily reload at 00:00 (local time): refresh the numbers at midnight,
      // then reschedule for the next day.
      let midnightTimer;
      const scheduleMidnightReload = () => {
        const now = new Date();
        const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
        midnightTimer = setTimeout(() => {
          fetchDashboard();
          scheduleMidnightReload();
        }, nextMidnight.getTime() - now.getTime());
      };
      scheduleMidnightReload();

      return () => {
        clearInterval(interval);
        clearTimeout(midnightTimer);
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('visibilitychange', onFocus);
      };
    }
  }, [loggedIn, currentUser, language, t]);

  const handleLogin = (user) => {
    setCurrentUser(user);
    setLoggedIn(true);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('last_login', Date.now().toString());
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
  };

  const handleLogout = async () => {
    await apiLogout();
    setLoggedIn(false);
    setCurrentUser(null);
  };

  if (!loggedIn) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LandingPage onLogin={handleLogin} loginOnLoad />} />
          <Route path="*" element={<LandingPage onLogin={handleLogin} />} />
        </Routes>
      </BrowserRouter>
    );
  }

  if (currentUser?.role === 'superadmin') {
    return (
      <>
        <LanguageSwitcher fixed />
        <SuperAdminDashboard />
      </>
    );
  }

  const renderContent = () => {
    switch(activeNav) {
      case 'agent': return <AgentPage 
        autoRefresh={agentAutoRefresh} 
        setAutoRefresh={setAgentAutoRefresh}
        threats={agentThreats}
        lastUpdate={agentLastUpdate}
        error={agentError}
        fetchData={fetchAgentData}
      />;
      case 'threats': return <MenacesPage />;
      case 'devices': return <AppareilsPage />;
      case 'reports': return <RapportsPage />;
      case 'settings': return <ParametresPage />;
      default:
        return (
          <>
            <div style={{ ...styles.topbar, ...(isMobile ? { flexDirection: 'column', alignItems: 'flex-start', gap: 12 } : {}) }}>
              <div>
                <div style={styles.pageTitle}>{t('dashboard.title')}</div>
                <div style={styles.pageSubtitle}>
                  {currentTime.toLocaleDateString(LOCALE_BY_LANG[language] || 'fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  {' — '}
                  {currentTime.toLocaleTimeString(LOCALE_BY_LANG[language] || 'fr-FR')}
                </div>
              </div>
              <div style={styles.topbarRight}>
                <div style={styles.statusBadge}>
                  <div style={{ ...styles.dot, background: pulse ? '#00ff88' : '#00cc66' }} />
                  {t('dashboard.protected')}
                </div>
                <div style={styles.iconBtn}>
                  <Bell size={18} color="#aaa" />
                  <span style={styles.notifDot} />
                </div>
              </div>
            </div>

            <div style={{ ...styles.statsGrid, ...(isMobile ? { gridTemplateColumns: 'repeat(2, 1fr)' } : {}) }}>
              {[
                { label: t('dashboard.threatsBlocked'), value: stats.threats_blocked, change: 'live', up: true, color: '#00ff88', icon: <Shield size={20} color="#00ff88" />, bg: 'rgba(0,255,136,0.08)' },
                { label: t('dashboard.monitoredDevices'), value: stats.devices_monitored, change: 'live', up: true, color: '#0ea5e9', icon: <Server size={20} color="#0ea5e9" />, bg: 'rgba(14,165,233,0.08)' },
                { label: t('dashboard.activeAlerts'), value: stats.active_alerts, change: stats.active_alerts > 0 ? '!' : 'ok', up: stats.active_alerts === 0, color: '#f59e0b', icon: <AlertTriangle size={20} color="#f59e0b" />, bg: 'rgba(245,158,11,0.08)' },
                { label: t('dashboard.securityScore'), value: `${stats.security_score}%`, change: 'AI', up: stats.security_score >= 80, color: '#8b5cf6', icon: <Lock size={20} color="#8b5cf6" />, bg: 'rgba(139,92,246,0.08)' },
              ].map((stat, i) => (
                <div key={i} style={styles.statCard}>
                  <div style={styles.statTop}>
                    <div style={{ ...styles.statIconBox, background: stat.bg }}>{stat.icon}</div>
                    <div style={{ ...styles.statChange, color: stat.up ? '#00ff88' : '#ef4444' }}>
                      {stat.up ? <ChevronUp size={14} /> : <ChevronDown size={14} />}{stat.change}
                    </div>
                  </div>
                  <div style={{ ...styles.statValue, color: stat.color }}>{stat.value}</div>
                  <div style={styles.statLabel}>{stat.label}</div>
                </div>
              ))}
            </div>

            <div style={{ ...styles.chartsRow, ...(isMobile ? { flexDirection: 'column' } : {}) }}>
              <div style={styles.chartCard}>
                <div style={styles.chartHeader}>
                  <div style={styles.chartTitle}>{t('dashboard.traffic')}</div>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={trafficData.length ? trafficData : [{ time: '--', normal: 0, threats: 0 }]}>
                    <defs>
                      <linearGradient id="normal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00ff88" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#00ff88" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="threats" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="time" stroke="#aaa" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#aaa" tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #21262d', borderRadius: 8, color: '#e6edf3', fontSize: 12 }} />
                    <Area type="monotone" dataKey="normal" stroke="#00ff88" strokeWidth={2} fill="url(#normal)" />
                    <Area type="monotone" dataKey="threats" stroke="#ef4444" strokeWidth={2} fill="url(#threats)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div style={{ ...styles.chartCard, ...(isMobile ? { flex: '1 1 auto', width: '100%' } : { flex: '0 0 280px' }) }}>
                <div style={styles.chartTitle}>{t('dashboard.threatTypes')}</div>
                <PieChart width={240} height={180}>
                  <Pie data={threatTypes} cx={115} cy={85} innerRadius={55} outerRadius={80} dataKey="value" strokeWidth={0}>
                    {threatTypes.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #21262d', borderRadius: 8, color: '#e6edf3', fontSize: 12 }} />
                </PieChart>
              </div>
            </div>

            <div style={{ ...styles.bottomRow, ...(isMobile ? { flexDirection: 'column' } : {}) }}>
              <div style={styles.alertCard}>
                <div style={styles.chartHeader}>
                  <div style={styles.chartTitle}>{t('dashboard.recentAlerts')}</div>
                </div>
                {alerts.length === 0 ? (
                  <div style={{ color: '#aaa', fontSize: 13, padding: '12px 0' }}>{t('dashboard.noAlerts')}</div>
                ) : alerts.map(alert => (
                  <div key={alert.id} style={styles.alertRow}>
                    <span style={{ fontSize: 16 }}>{alert.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ color: '#e6edf3', fontSize: 13 }}>{alert.message}</div>
                      <div style={{ color: '#aaa', fontSize: 11, marginTop: 2 }}>{alert.time}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div style={styles.alertCard}>
                <div style={styles.chartHeader}>
                  <div style={styles.chartTitle}>{t('dashboard.networkDevices')}</div>
                </div>
                {devices.length === 0 ? (
                  <div style={{ color: '#aaa', fontSize: 13, padding: '12px 0' }}>{t('dashboard.waitingAgent')}</div>
                ) : devices.map((dev, i) => (
                  <div key={i} style={styles.deviceRow}>
                    <div style={{ ...styles.deviceStatus, background: dev.status === 'safe' ? '#00ff88' : dev.status === 'warning' ? '#f59e0b' : '#ef4444' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ color: '#e6edf3', fontSize: 13, fontWeight: 600 }}>{dev.name}</div>
                      <div style={{ color: '#aaa', fontSize: 11 }}>{dev.ip} · {dev.os}</div>
                    </div>
                    <div style={{ color: dev.status === 'safe' ? '#00ff88' : dev.status === 'warning' ? '#f59e0b' : '#ef4444', fontSize: 11, fontWeight: 600 }}>
                      {dev.status === 'safe' ? t('dashboard.secure') : dev.status === 'warning' ? t('dashboard.caution') : t('dashboard.danger')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        );
    }
  };

  return (
    <>
      <LanguageSwitcher fixed />
      <div style={{ ...styles.app, ...(isMobile ? { flexDirection: 'column' } : {}) }}>
        {isMobile && (
          <div style={styles.mobileBar}>
            <button style={styles.mobileIconBtn} onClick={() => setSidebarOpen(true)} aria-label="Open menu">
              <Menu size={20} color="#e6edf3" />
            </button>
            <div style={styles.mobileBrand}>
              <Shield size={18} color="#00ff88" />
              <span>NetworkGuard <span style={{ color: '#00ff88' }}>AI</span></span>
            </div>
            <div style={{ width: 40 }} />
          </div>
        )}
        <Sidebar activeNav={activeNav} setActiveNav={setActiveNav} currentUser={currentUser} onLogout={handleLogout} alertCount={stats.active_alerts} t={t} isRtl={isRtl} isMobile={isMobile} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div style={{ ...styles.main, ...(isMobile ? { marginLeft: 0, marginRight: 0, padding: 16, paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' } : (isRtl ? { marginLeft: 0, marginRight: 240 } : {})) }}>
          {renderContent()}
        </div>
      </div>
    </>
  );
}

const styles = {
  app: { display: 'flex', minHeight: '100vh', background: '#0a0a0f', fontFamily: "'Inter', 'Segoe UI', sans-serif" },
  sidebar: { width: 240, background: '#0d1117', borderRight: '1px solid #21262d', display: 'flex', flexDirection: 'column', position: 'fixed', height: '100vh' },
  logo: { display: 'flex', alignItems: 'center', gap: 10, padding: '24px 20px', borderBottom: '1px solid #21262d' },
  logoIcon: { width: 36, height: 36, background: 'rgba(0,255,136,0.1)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(0,255,136,0.2)' },
  logoText: { color: '#e6edf3', fontWeight: 700, fontSize: 15 },
  logoSub: { color: '#00ff88', fontSize: 10, fontWeight: 600, letterSpacing: 1 },
  nav: { padding: '16px 12px', flex: 1 },
  navItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, cursor: 'pointer', marginBottom: 4 },
  navItemActive: { background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.15)' },
  badge: { marginLeft: 'auto', background: '#ef4444', color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 10 },
  sidebarBottom: { padding: '16px 12px', borderTop: '1px solid #21262d' },
  userCard: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 },
  avatar: { width: 34, height: 34, background: 'linear-gradient(135deg, #00ff88, #0ea5e9)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontWeight: 700, fontSize: 12 },
  logoutBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '8px', color: '#f87171', fontSize: 12, fontWeight: 600, cursor: 'pointer' },
  main: { flex: 1, marginLeft: 240, padding: '24px', overflowY: 'auto', minWidth: 0, boxSizing: 'border-box' },
  backdrop: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(2px)', zIndex: 1250 },
  sidebarCloseBtn: { marginLeft: 'auto', width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid #21262d', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  mobileBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 14px', paddingTop: 'calc(10px + env(safe-area-inset-top, 0px))', background: '#0d1117', borderBottom: '1px solid #21262d', position: 'sticky', top: 0, zIndex: 1100 },
  mobileBrand: { display: 'flex', alignItems: 'center', gap: 8, color: '#e6edf3', fontWeight: 700, fontSize: 15 },
  mobileIconBtn: { width: 40, height: 40, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid #21262d', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  topbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  pageTitle: { color: '#f0f0ff', fontSize: 22, fontWeight: 700 },
  pageSubtitle: { color: '#aaa', fontSize: 13, marginTop: 2 },
  topbarRight: { display: 'flex', alignItems: 'center', gap: 12 },
  statusBadge: { display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: 20, padding: '6px 14px', color: '#00ff88', fontSize: 13, fontWeight: 600 },
  dot: { width: 8, height: 8, borderRadius: '50%', transition: 'background 0.5s' },
  iconBtn: { position: 'relative', width: 36, height: 36, background: '#161b22', border: '1px solid #21262d', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' },
  notifDot: { position: 'absolute', top: 6, right: 6, width: 6, height: 6, background: '#ef4444', borderRadius: '50%' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 },
  statCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: '20px' },
  statTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  statIconBox: { width: 40, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  statChange: { display: 'flex', alignItems: 'center', fontSize: 12, fontWeight: 600 },
  statValue: { fontSize: 28, fontWeight: 800, marginBottom: 4, fontFamily: 'monospace' },
  statLabel: { color: '#aaa', fontSize: 13 },
  chartsRow: { display: 'flex', gap: 16, marginBottom: 20 },
  chartCard: { flex: 1, background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: '20px' },
  chartHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  chartTitle: { color: '#f0f0ff', fontSize: 15, fontWeight: 600 },
  bottomRow: { display: 'flex', gap: 16 },
  alertCard: { flex: 1, background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: '20px' },
  alertRow: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' },
  deviceRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' },
  deviceStatus: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
};
