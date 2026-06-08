import React, { useState, useEffect } from 'react';
import { RefreshCw, Monitor } from 'lucide-react';
import { apiFetch } from './api';

export default function AppareilsPage() {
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
    if (status === 'danger') return 'Danger';
    if (status === 'warning') return 'Caution';
    return 'Secure';
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>Device Management</div>
          <div style={s.sub}>Real‑time network device monitoring</div>
        </div>
        <button style={s.btn} onClick={fetchDevices} disabled={loading}>
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      <div style={s.stats}>
        <div style={s.statCard}><div style={s.statValue}>{devices.length}</div><div style={s.statLabel}>Total</div></div>
        <div style={s.statCard}><div style={s.statValue}>{devices.filter(d => d.status === 'safe').length}</div><div style={s.statLabel}>Secure</div></div>
        <div style={s.statCard}><div style={s.statValue}>{devices.filter(d => d.status === 'warning').length}</div><div style={s.statLabel}>Caution</div></div>
        <div style={s.statCard}><div style={s.statValue}>{devices.filter(d => d.status === 'danger').length}</div><div style={s.statLabel}>Danger</div></div>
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
              <div style={s.detailRow}><span style={{ color: '#aaa', fontSize: 11 }}>Connected</span></div>
            </div>
            <div style={{ ...s.actionBtn, background: getColor(dev.status) + '10', borderColor: getColor(dev.status) + '30', color: getColor(dev.status) }}>
              {dev.status === 'safe' ? 'No action required' : dev.status === 'warning' ? 'Monitor' : 'Urgent action!'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const s = {
  page: { padding: 24 },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title: { color: '#f0f0ff', fontSize: 22, fontWeight: 700, marginBottom: 4 },
  sub: { color: '#aaa', fontSize: 13 },
  btn: { display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '9px 18px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 },
  statCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20, textAlign: 'center' },
  statValue: { fontSize: 28, fontWeight: 800, color: '#fff' },
  statLabel: { color: '#aaa', fontSize: 12, marginTop: 4 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16 },
  card: { background: '#0d1117', border: '1px solid', borderRadius: 14, padding: 20 },
  cardHead: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  iconBox: { width: 44, height: 44, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  statusBadge: { display: 'flex', alignItems: 'center', gap: 5, border: '1px solid', borderRadius: 20, padding: '4px 10px', fontSize: 11, fontWeight: 700 },
  devName: { color: '#f0f0ff', fontSize: 16, fontWeight: 700, marginBottom: 4 },
  devIp: { color: '#00ccff', fontSize: 12, fontFamily: 'monospace', marginBottom: 14 },
  details: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 },
  detailRow: { display: 'flex', alignItems: 'center', gap: 8 },
  actionBtn: { border: '1px solid', borderRadius: 8, padding: '8px 12px', fontSize: 11, fontWeight: 700, textAlign: 'center' },
};
