import React, { useState, useEffect, useRef } from 'react';
import { Activity, Cpu, AlertTriangle, Shield, RefreshCw, Database, CheckCircle, XCircle, Key, Copy, Server } from 'lucide-react';
import { apiFetch } from './api';
import { LOCALE_BY_LANG, useLanguage } from './i18n';

export default function AgentPage() {
  const { language, t } = useLanguage();
  const [threats, setThreats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [error, setError] = useState(null);
  const [tokenLabel, setTokenLabel] = useState('PC Principal');
  const [newToken, setNewToken] = useState('');
  const [registeredAgents, setRegisteredAgents] = useState([]);
  const [tokenLoading, setTokenLoading] = useState(false);
  const intervalRef = useRef(null);
  const locale = LOCALE_BY_LANG[language] || 'fr-FR';

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/agent/realtime?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setThreats(data.real_threats || []);
      setLastUpdate(new Date().toLocaleTimeString(locale));
    } catch (err) {
      console.error('Fetch error:', err);
      setError(t('agent.backendError'));
    } finally {
      setLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const res = await apiFetch('/api/agent/registered');
      if (res.ok) {
        const data = await res.json();
        setRegisteredAgents(data.agents || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const createEnrollmentToken = async () => {
    setTokenLoading(true);
    setError(null);
    setNewToken('');
    try {
      const res = await apiFetch('/api/agent/enrollment-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: tokenLabel, expires_hours: 72 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Token creation failed');
      setNewToken(data.enrollment_token);
      await fetchAgents();
    } catch (err) {
      setError(err.message || t('agent.backendError'));
    } finally {
      setTokenLoading(false);
    }
  };

  const copyToken = async () => {
    if (!newToken) return;
    try {
      await navigator.clipboard.writeText(newToken);
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    if (autoRefresh) {
      intervalRef.current = setInterval(fetchData, 10000);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [autoRefresh, language]);

  useEffect(() => {
    fetchData();
    fetchAgents();
  }, [language]);

  const getLevelColor = (level) => {
    if (level === 'critical') return '#ff4d4d';
    if (level === 'warning') return '#ffaa00';
    if (level === 'info') return '#00ccff';
    return '#00ff88';
  };

  const getLevelBg = (level) => {
    if (level === 'critical') return 'rgba(255,77,77,0.15)';
    if (level === 'warning') return 'rgba(255,170,0,0.15)';
    if (level === 'info') return 'rgba(0,204,255,0.15)';
    return 'rgba(0,255,136,0.15)';
  };

  const getLevelLabel = (level) => {
    const key = `level.${level}`;
    const translated = t(key);
    return translated !== key ? translated.toUpperCase() : level?.toUpperCase();
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>{t('agent.title')}</div>
          <div style={s.sub}>
            {lastUpdate ? t('agent.lastUpdate', { time: lastUpdate }) : t('agent.waiting')}
          </div>
        </div>
        <div style={s.actions}>
          <button
            style={{ ...s.btn, background: autoRefresh ? 'rgba(0,255,136,0.15)' : 'rgba(255,255,255,0.05)', borderColor: autoRefresh ? '#00ff88' : '#333', color: autoRefresh ? '#00ff88' : '#ccc' }}
            onClick={() => setAutoRefresh((prev) => !prev)}
          >
            <Activity size={14} />
            {autoRefresh ? t('agent.autoOn') : t('agent.autoOff')}
          </button>
          <button style={s.btnPrimary} onClick={fetchData} disabled={loading}>
            <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            {loading ? t('agent.refreshing') : t('common.refresh')}
          </button>
        </div>
      </div>

      {error && (
        <div style={s.errorMsg}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      <div style={s.enrollCard}>
        <div style={s.cardTitle}>
          <Key size={16} color="#00ff88" />
          {t('agent.enrollTitle')}
        </div>
        <p style={s.enrollHelp}>{t('agent.enrollHelp')}</p>
        <div style={s.enrollRow}>
          <input
            style={s.enrollInput}
            value={tokenLabel}
            onChange={(e) => setTokenLabel(e.target.value)}
            placeholder={t('agent.devicePlaceholder')}
          />
          <button style={s.btnPrimary} onClick={createEnrollmentToken} disabled={tokenLoading}>
            {tokenLoading ? t('agent.creating') : t('agent.createToken')}
          </button>
        </div>
        {newToken && (
          <div style={s.tokenBox}>
            <div style={s.tokenLabel}>{t('agent.copyOnce')}</div>
            <div style={s.tokenValue}>{newToken}</div>
            <button style={s.btn} onClick={copyToken}><Copy size={14} /> {t('agent.copy')}</button>
          </div>
        )}
        {registeredAgents.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ ...s.cardTitle, marginBottom: 8 }}>
              <Server size={14} /> {t('agent.registered', { count: registeredAgents.length })}
            </div>
            {registeredAgents.slice(0, 5).map((a) => (
              <div key={a.id} style={s.agentRow}>
                <span style={{ color: '#e0e0ff' }}>{a.hostname}</span>
                <span style={{ color: '#00ccff', fontFamily: 'monospace' }}>{a.ip}</span>
                <span style={{ color: '#aaa', fontSize: 11 }}>{a.last_seen_at?.slice(0, 16)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={s.statsGrid}>
        <div style={s.statCard}>
          <div style={s.statIcon}><Activity size={20} color="#00ccff" /></div>
          <div style={s.statValue}>{threats.length}</div>
          <div style={s.statLabel}>{t('agent.events')}</div>
        </div>
        <div style={s.statCard}>
          <div style={s.statIcon}><AlertTriangle size={20} color="#ff4d4d" /></div>
          <div style={s.statValue}>{threats.filter((item) => item.threat_level === 'critical').length}</div>
          <div style={s.statLabel}>{t('agent.criticalThreats')}</div>
        </div>
        <div style={s.statCard}>
          <div style={s.statIcon}><Cpu size={20} color="#ffaa00" /></div>
          <div style={s.statValue}>{threats.filter((item) => item.threat_level === 'warning').length}</div>
          <div style={s.statLabel}>{t('agent.warnings')}</div>
        </div>
        <div style={s.statCard}>
          <div style={s.statIcon}><Shield size={20} color="#00ff88" /></div>
          <div style={s.statValue}>{threats.filter((item) => item.threat_level === 'safe').length}</div>
          <div style={s.statLabel}>{t('agent.normalTraffic')}</div>
        </div>
      </div>

      <div style={s.summaryCard}>
        <div style={s.summaryIcon}><Database size={18} color="#a855f7" /></div>
        <div style={{ flex: 1 }}>
          <div style={s.summaryTitle}>{t('agent.aiTitle')}</div>
          <div style={s.summaryText}>
            {threats.length === 0
              ? t('agent.noThreats')
              : t('agent.eventsCount', { count: threats.length })}
          </div>
        </div>
        <div style={{ ...s.summaryBadge, background: threats.filter((item) => item.threat_level === 'critical').length > 0 ? 'rgba(255,77,77,0.15)' : 'rgba(0,255,136,0.15)', color: threats.filter((item) => item.threat_level === 'critical').length > 0 ? '#ff4d4d' : '#00ff88', borderColor: threats.filter((item) => item.threat_level === 'critical').length > 0 ? 'rgba(255,77,77,0.3)' : 'rgba(0,255,136,0.3)' }}>
          {threats.filter((item) => item.threat_level === 'critical').length > 0 ? <XCircle size={14} /> : <CheckCircle size={14} />}
          {threats.filter((item) => item.threat_level === 'critical').length > 0 ? t('agent.activeThreats') : t('agent.systemHealthy')}
        </div>
      </div>

      <div style={s.card}>
        <div style={s.cardTitle}>
          <AlertTriangle size={16} color="#ff4d4d" />
          {t('agent.recentEvents')}
        </div>
        {threats.length === 0 ? (
          <div style={s.empty}>
            <Shield size={40} color="rgba(0,255,136,0.2)" />
            <div style={{ color: '#aaa', marginTop: 12 }}>{t('agent.noAgentData')}</div>
          </div>
        ) : (
          <div style={s.table}>
            <div style={s.tableHead}>
              <span>{t('agent.colLevel')}</span>
              <span>{t('agent.colType')}</span>
              <span>{t('agent.colIp')}</span>
              <span>{t('agent.colPort')}</span>
              <span>{t('agent.colPkts')}</span>
              <span>{t('agent.colTime')}</span>
            </div>
            {threats.map((item, i) => (
              <div key={i} style={{ ...s.tableRow, background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)' }}>
                <span>
                  <span style={{ ...s.levelBadge, background: getLevelBg(item.threat_level), color: getLevelColor(item.threat_level), borderColor: getLevelColor(item.threat_level) + '40' }}>
                    {getLevelLabel(item.threat_level)}
                  </span>
                </span>
                <span style={{ color: '#e0e0ff' }}>{item.threat_type}</span>
                <span style={{ color: '#00ccff', fontFamily: 'monospace' }}>{item.ip}</span>
                <span style={{ color: '#aaa', fontFamily: 'monospace' }}>{item.port}</span>
                <span style={{ color: item.packets > 5000 ? '#ff4d4d' : '#ffaa00' }}>{item.packets}</span>
                <span style={{ color: '#aaa', fontSize: 11 }}>{item.detected_at?.slice(0, 19)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { 0%{transform:rotate(0deg)} 100%{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
}

const s = {
  page: { padding: 24, background: '#0a0a0f', minHeight: '100vh' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 },
  title: { color: '#f0f0ff', fontSize: 20, fontWeight: 700, marginBottom: 4 },
  sub: { color: '#aaa', fontSize: 13 },
  actions: { display: 'flex', gap: 10 },
  btn: { display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', color: '#ccc' },
  btnPrimary: { display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '8px 16px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 16 },
  statCard: { background: '#111', border: '1px solid #222', borderRadius: 12, padding: 20, textAlign: 'center' },
  statIcon: { width: 44, height: 44, borderRadius: 12, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' },
  statValue: { fontSize: 28, fontWeight: 800, marginBottom: 4, fontFamily: 'monospace', color: '#fff' },
  statLabel: { color: '#aaa', fontSize: 12 },
  summaryCard: { display: 'flex', alignItems: 'center', gap: 14, background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.2)', borderRadius: 12, padding: '16px 20px', marginBottom: 16 },
  summaryIcon: { width: 40, height: 40, borderRadius: 10, background: 'rgba(168,85,247,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  summaryTitle: { color: '#a855f7', fontSize: 12, fontWeight: 700, marginBottom: 4, letterSpacing: 0.5 },
  summaryText: { color: '#ddd', fontSize: 14 },
  summaryBadge: { display: 'flex', alignItems: 'center', gap: 6, border: '1px solid', borderRadius: 20, padding: '6px 14px', fontSize: 12, fontWeight: 700, flexShrink: 0 },
  card: { background: '#111', border: '1px solid #222', borderRadius: 12, padding: 20, marginTop: 16 },
  cardTitle: { display: 'flex', alignItems: 'center', gap: 8, color: '#f0f0ff', fontSize: 15, fontWeight: 600, marginBottom: 16 },
  table: { width: '100%', overflowX: 'auto' },
  tableHead: { display: 'grid', gridTemplateColumns: '90px 160px 130px 70px 80px 160px', gap: 8, padding: '8px 0', borderBottom: '1px solid #222', color: '#aaa', fontSize: 11, fontWeight: 700, letterSpacing: 0.5 },
  tableRow: { display: 'grid', gridTemplateColumns: '90px 160px 130px 70px 80px 160px', gap: 8, padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: 12, alignItems: 'center' },
  levelBadge: { fontSize: 10, fontWeight: 700, border: '1px solid', borderRadius: 20, padding: '3px 10px', display: 'inline-block' },
  empty: { textAlign: 'center', padding: '60px 0', color: '#aaa' },
  errorMsg: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 12, padding: '12px 16px', color: '#f87171', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 },
  enrollCard: { background: 'rgba(0,255,136,0.05)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: 12, padding: 20, marginBottom: 16 },
  enrollHelp: { color: '#aaa', fontSize: 13, lineHeight: 1.6, marginBottom: 14 },
  enrollRow: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  enrollInput: { flex: 1, minWidth: 220, background: '#0a0a0f', border: '1px solid #333', borderRadius: 8, padding: '10px 12px', color: '#fff', fontFamily: 'inherit' },
  tokenBox: { marginTop: 14, background: '#0a0a0f', border: '1px dashed rgba(0,255,136,0.4)', borderRadius: 10, padding: 14 },
  tokenLabel: { color: '#00ff88', fontSize: 12, fontWeight: 700, marginBottom: 8 },
  tokenValue: { color: '#fff', fontFamily: 'monospace', fontSize: 13, wordBreak: 'break-all', marginBottom: 10 },
  agentRow: { display: 'flex', gap: 16, flexWrap: 'wrap', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: 12 },
};
