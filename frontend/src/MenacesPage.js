import React, { useState, useEffect } from 'react';
import { Shield, RefreshCw, Filter } from 'lucide-react';
import { apiFetch } from './api';
import { useLanguage } from './i18n';

const FILTERS = ['all', 'critical', 'warning', 'info', 'safe'];

export default function MenacesPage() {
  const { t } = useLanguage();
  const [threats, setThreats] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState(null);

  const fetchThreats = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/threats/history?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setThreats(data.threats || []);
    } catch (err) {
      console.error('Fetch error:', err);
      setError(t('threats.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThreats();
  }, []);

  useEffect(() => {
    if (filter === 'all') setFiltered(threats);
    else setFiltered(threats.filter((item) => item.threat_level === filter));
  }, [filter, threats]);

  const getLevelColor = (level) => {
    if (level === 'critical') return '#ef4444';
    if (level === 'warning') return '#f59e0b';
    if (level === 'info') return '#0ea5e9';
    return '#00ff88';
  };

  const counts = {
    all: threats.length,
    critical: threats.filter((item) => item.threat_level === 'critical').length,
    warning: threats.filter((item) => item.threat_level === 'warning').length,
    info: threats.filter((item) => item.threat_level === 'info').length,
    safe: threats.filter((item) => item.threat_level === 'safe').length,
  };

  const filterLabel = (f) => (f === 'all' ? t('common.all') : t(`level.${f}`));

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>{t('threats.title')}</div>
          <div style={s.sub}>{t('threats.subtitle')}</div>
        </div>
        <button style={s.btnPrimary} onClick={fetchThreats} disabled={loading}>
          <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          {loading ? t('common.loading') : t('common.refresh')}
        </button>
      </div>

      {error && <div style={s.errorMsg}>⚠ {error}</div>}

      <div style={s.statsRow}>
        <div style={{ ...s.statCard, borderColor: '#0ea5e9' }}><div style={{ color: '#0ea5e9', fontSize: 32, fontWeight: 800 }}>{counts.all}</div><div style={{ color: '#aaa' }}>{t('common.total')}</div></div>
        <div style={{ ...s.statCard, borderColor: '#ef4444' }}><div style={{ color: '#ef4444', fontSize: 32, fontWeight: 800 }}>{counts.critical}</div><div style={{ color: '#aaa' }}>{t('level.critical')}</div></div>
        <div style={{ ...s.statCard, borderColor: '#f59e0b' }}><div style={{ color: '#f59e0b', fontSize: 32, fontWeight: 800 }}>{counts.warning}</div><div style={{ color: '#aaa' }}>{t('level.warning')}</div></div>
        <div style={{ ...s.statCard, borderColor: '#00ff88' }}><div style={{ color: '#00ff88', fontSize: 32, fontWeight: 800 }}>{counts.safe}</div><div style={{ color: '#aaa' }}>{t('level.safe')}</div></div>
      </div>

      <div style={s.filterRow}>
        <Filter size={14} color="#aaa" />
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ ...s.filterBtn, background: filter === f ? 'rgba(0,255,136,0.1)' : 'transparent', borderColor: filter === f ? '#00ff88' : '#333', color: filter === f ? '#00ff88' : '#aaa' }}>
            {filterLabel(f)}
            <span style={{ marginLeft: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: '1px 6px', fontSize: 10 }}>{counts[f]}</span>
          </button>
        ))}
      </div>

      <div style={s.card}>
        <div style={s.tableHead}>
          <span>{t('threats.colId')}</span><span>{t('threats.colIp')}</span><span>{t('threats.colDstIp', 'Dst IP')}</span><span>{t('threats.colType')}</span><span>{t('threats.colLevel')}</span><span>{t('threats.colPort')}</span><span>{t('threats.colScore')}</span><span>{t('threats.colDate')}</span>
        </div>
        {filtered.length === 0 ? (
          <div style={s.empty}>
            <Shield size={40} color="rgba(0,255,136,0.2)" />
            <div style={{ color: '#aaa', marginTop: 12 }}>{t('threats.noThreats')}</div>
          </div>
        ) : (
          filtered.map((item, i) => (
            <div key={i} style={{ ...s.tableRow, background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)' }}>
              <span style={{ color: '#aaa', fontFamily: 'monospace' }}>#{item.id}</span>
              <span style={{ color: '#00ccff', fontFamily: 'monospace', fontWeight: 600 }}>{item.ip}</span>
              <span style={{ color: '#ff9900', fontFamily: 'monospace', fontWeight: 500 }}>{item.dst_ip || '—'}</span>
              <span style={{ color: '#e0e0ff' }}>{item.threat_type}</span>
              <span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: getLevelColor(item.threat_level) + '15', border: '1px solid ' + getLevelColor(item.threat_level) + '40', borderRadius: 20, padding: '2px 8px', color: getLevelColor(item.threat_level), fontSize: 11, fontWeight: 700 }}>
                  {t(`level.${item.threat_level}`).toUpperCase()}
                </div>
              </span>
              <span style={{ color: '#aaa', fontFamily: 'monospace' }}>{item.port}</span>
              <span style={{ color: item.anomaly_score < 0 ? '#ef4444' : '#00ff88', fontFamily: 'monospace' }}>{item.anomaly_score}</span>
              <span style={{ color: '#aaa', fontSize: 11 }}>{item.detected_at?.slice(0, 19)}</span>
            </div>
          ))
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
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title: { color: '#f0f0ff', fontSize: 22, fontWeight: 700, marginBottom: 4 },
  sub: { color: '#aaa', fontSize: 13 },
  btnPrimary: { display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '9px 18px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  errorMsg: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 12, padding: '12px 16px', color: '#f87171', marginBottom: 16 },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 20 },
  statCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20, textAlign: 'center' },
  filterRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  filterBtn: { display: 'flex', alignItems: 'center', border: '1px solid', borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', background: 'transparent' },
  card: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20 },
  tableHead: { display: 'grid', gridTemplateColumns: '60px 140px 140px 1fr 120px 80px 100px 160px', gap: 8, padding: '10px 0', borderBottom: '1px solid #21262d', color: '#aaa', fontSize: 11, fontWeight: 700, letterSpacing: 0.5 },
  tableRow: { display: 'grid', gridTemplateColumns: '60px 140px 140px 1fr 120px 80px 100px 160px', gap: 8, padding: '12px 8px', borderBottom: '1px solid rgba(255,255,255,0.03)', fontSize: 12, alignItems: 'center' },
  empty: { textAlign: 'center', padding: '60px 0' },
};
