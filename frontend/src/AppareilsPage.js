import React, { useState, useEffect } from 'react';
import { RefreshCw, Monitor, X } from 'lucide-react';
import { apiFetch } from './api';
import { useLanguage } from './i18n';

export default function AppareilsPage() {
  const { t } = useLanguage();
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionModal, setActionModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState(null);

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

  const handleAction = async (device, actionType) => {
    setActionLoading(true);
    try {
      const res = await apiFetch('/api/devices/' + device.id + '/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: actionType })
      });
      if (!res.ok) throw new Error('Action failed');
      setActionModal(null);
      fetchDevices();
      setActionMsg({ type: 'success', text: `Action "${actionType}" appliquée sur ${device.name}` });
      setTimeout(() => setActionMsg(null), 3500);
    } catch (e) {
      setActionMsg({ type: 'error', text: `Erreur: ${e.message}` });
      setTimeout(() => setActionMsg(null), 3500);
    }
    setActionLoading(false);
  };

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
        {devices.map((dev) => (
          <div key={dev.id} style={{ ...s.card, borderColor: getColor(dev.status) + '30' }}>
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
              {dev.hostname && dev.hostname !== 'Unknown' && (
                <div style={s.detailRow}><span style={{ color: '#00ff88', fontSize: 12, fontWeight: 600 }}>Hostname: {dev.hostname}</span></div>
              )}
              <div style={s.detailRow}><span style={{ color: '#66b3ff', fontSize: 12 }}>IP Address: {dev.ip}</span></div>
              <div style={s.detailRow}><span style={{ color: '#aaa', fontSize: 11 }}>MAC Address: {dev.mac_address}</span></div>
              {dev.vendor && dev.vendor !== 'Unknown' && (
                <div style={s.detailRow}><span style={{ color: '#ff9966', fontSize: 12 }}>Vendor: {dev.vendor}</span></div>
              )}
              {dev.device_type && dev.device_type !== 'Unknown' && (
                <div style={s.detailRow}><span style={{ color: '#cc66ff', fontSize: 12, fontWeight: 600 }}>Device Type: {dev.device_type}</span></div>
              )}
              {dev.os && dev.os !== 'Unknown' && (
                <div style={s.detailRow}><span style={{ color: '#aaa', fontSize: 11 }}>Operating System: {dev.os}</span></div>
              )}
              {dev.open_ports && dev.open_ports.length > 0 && (
                <div style={s.detailRow}><span style={{ color: '#ffcc00', fontSize: 11 }}>Open Ports: {dev.open_ports.join(', ')}</span></div>
              )}
            </div>
            <button onClick={() => setActionModal(dev)} style={{ ...s.actionBtn, background: getColor(dev.status) + '10', borderColor: getColor(dev.status) + '30', color: getColor(dev.status), cursor: 'pointer' }}>
              {getAction(dev.status)}
            </button>
          </div>
        ))}
      </div>

      {/* Action Modal */}
      {actionModal && (
        <div style={s.overlay} onClick={() => setActionModal(null)}>
          <div style={s.modal} onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setActionModal(null)} style={s.modalClose}>
              <X size={18} />
            </button>
            <div style={s.modalTitle}>Action sur l'appareil</div>
            <div style={s.modalDevName}>{actionModal.name}</div>
            <div style={s.modalDevIp}>{actionModal.ip}</div>
            <div style={s.modalActions}>
              <button
                style={{ ...s.modalBtn, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}
                onClick={() => handleAction(actionModal, 'block')}
                disabled={actionLoading}
              >
                🚫 Bloquer IP
              </button>
              <button
                style={{ ...s.modalBtn, background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', color: '#f59e0b' }}
                onClick={() => handleAction(actionModal, 'isolate')}
                disabled={actionLoading}
              >
                🔒 Isoler l'appareil
              </button>
              <button
                style={{ ...s.modalBtn, background: 'rgba(0,255,136,0.15)', border: '1px solid rgba(0,255,136,0.3)', color: '#00ff88' }}
                onClick={() => handleAction(actionModal, 'ignore')}
                disabled={actionLoading}
              >
                ✅ Ignorer
              </button>
            </div>
            {actionLoading && <div style={s.loadingText}>Traitement en cours...</div>}
          </div>
        </div>
      )}

      {/* Toast Message */}
      {actionMsg && (
        <div style={{ ...s.toast, borderColor: actionMsg.type === 'success' ? '#00ff8840' : '#ef444440', color: actionMsg.type === 'success' ? '#00ff88' : '#ef4444' }}>
          {actionMsg.text}
        </div>
      )}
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
  actionBtn: { border: '1px solid', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontWeight: 600, textAlign: 'center', width: '100%', background: 'none', fontFamily: 'inherit' },
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 16, padding: 28, width: 380, maxWidth: '90vw', position: 'relative' },
  modalClose: { position: 'absolute', top: 12, right: 12, background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: 8, color: '#aaa', cursor: 'pointer', padding: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  modalTitle: { color: '#f0f0ff', fontSize: 18, fontWeight: 700, marginBottom: 8 },
  modalDevName: { color: '#ccc', fontSize: 14, fontWeight: 600, marginBottom: 2 },
  modalDevIp: { color: '#00ccff', fontFamily: 'monospace', fontSize: 13, marginBottom: 20 },
  modalActions: { display: 'flex', flexDirection: 'column', gap: 10 },
  modalBtn: { padding: '12px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer', textAlign: 'center', fontFamily: 'inherit', transition: 'opacity 0.2s' },
  loadingText: { color: '#aaa', fontSize: 12, textAlign: 'center', marginTop: 12 },
  toast: { position: 'fixed', bottom: 24, right: 24, background: '#0d1117', border: '1px solid', borderRadius: 12, padding: '12px 20px', fontSize: 13, fontWeight: 600, zIndex: 1100, animation: 'fadeIn 0.3s ease' },
};
