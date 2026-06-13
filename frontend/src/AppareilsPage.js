import React, { useState, useEffect } from 'react';
import { RefreshCw, Monitor } from 'lucide-react';
import { apiFetch } from './api';
import { useLanguage } from './i18n';

export default function AppareilsPage() {
  const { t } = useLanguage();
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/devices');
      const data = await res.json();
      setDevices(data.devices || []);
    } catch (e) {
      console.log('offline');
    }
    setLoading(false);
  };

  useEffect(() => { fetchDevices(); }, []);

  const getColor = (status) => {
    if (status === 'danger') return '#ef4444';
    if (status === 'warning') return '#f59e0b';
    return '#00ff88';
  };

  const getLabel = (status) => {
    if (status === 'danger') return t('dashboard.danger');
    if (status === 'warning') return t('dashboard.caution');
    return t('dashboard.secure');
  };

  const getAction = (status) => {
    if (status === 'danger') return t('devices.urgent');
    if (status === 'warning') return t('devices.monitor');
    return t('devices.noAction');
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>{t('devices.title')}</div>
          <div style={s.sub}>{t('devices.subtitle')}</div>
        </div>
        <button style={s.btn} onClick={fetchDevices} disabled={loading}>
          <RefreshCw size={14} />
          {t('common.refresh')}
        </button>
      </div>

      <div style={s.stats}>
        <div style={s.statCard}><div style={s.statValue}>{devices.length}</div><div style={s.statLabel}>{t('common.total')}</div></div>
        <div style={s.statCard}><div style={s.statValue}>{devices.filter((d) => d.status === 'safe').length}</div><div style={s.statLabel}>{t('dashboard.secure')}</div></div>
        <div style={s.statCard}><div style={s.statValue}>{devices.filter((d) => d.status === 'warning').length}</div><div style={s.statLabel}>{t('dashboard.caution')}</div></div>
        <div style={s.statCard}><div style={s.statValue}>{devices.filter((d) => d.status === 'danger').length}</div><div style={s.statLabel}>{t('dashboard.danger')}</div></div>
      </div>

      <div style={s.grid}>
        {devices.map((dev, i) => (
          <div key={i} style={{ ...s.card, borderColor: getColor(dev.status) + '30' }}>
            <div style={s.cardHead}>
              <div style={{ ...s.iconBox, background: getColor(dev.status) + '15' }}>
                <Monitor size={20} color={getColor(dev.status)} />
              </div>
              <div style={{ ...s.statusBadge, background: getColor(dev.status) + '15', color: getColor(dev.status), borderColor: getColor(dev.status) + '40' }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: getColor(dev.status) }} />
                {getLabel(dev.status)}
              </div>
            </div>
            <div style={s.devName}>{dev.name}</div>
            <div style={s.devIp}>{dev.ip}</div>
            <div style={s.details}>
              <div style={s.detailRow}><span style={{ color: '#aaa', fontSize: 11 }}>{dev.os}</span></div>
              <div style={s.detailRow}><span style={{ color: '#aaa', fontSize: 11 }}>{t('devices.connected')}</span></div>
            </div>
            <div style={{ ...s.actionBtn, background: getColor(dev.status) + '10', borderColor: getColor(dev.status) + '30', color: getColor(dev.status) }}>
              {getAction(dev.status)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const s = {
  page: { padding: 24, background: '#0a0a0f', minHeight: '100vh' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title: { color: '#f0f0ff', fontSize: 22, fontWeight: 700, marginBottom: 4 },
  sub: { color: '#aaa', fontSize: 13 },
  btn: { display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: 8, padding: '9px 18px', color: '#ccc', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 20 },
  statCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20, textAlign: 'center' },
  statValue: { fontSize: 28, fontWeight: 800, color: '#fff', marginBottom: 4 },
  statLabel: { color: '#aaa', fontSize: 12 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 16 },
  card: { background: '#0d1117', border: '1px solid', borderRadius: 12, padding: 20 },
  cardHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  iconBox: { width: 44, height: 44, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  statusBadge: { display: 'flex', alignItems: 'center', gap: 6, border: '1px solid', borderRadius: 20, padding: '4px 10px', fontSize: 11, fontWeight: 700 },
  devName: { color: '#f0f0ff', fontSize: 16, fontWeight: 700, marginBottom: 4 },
  devIp: { color: '#00ccff', fontFamily: 'monospace', fontSize: 13, marginBottom: 12 },
  details: { marginBottom: 12 },
  detailRow: { marginBottom: 4 },
  actionBtn: { border: '1px solid', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 600, textAlign: 'center' },
};
