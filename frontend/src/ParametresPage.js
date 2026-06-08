import React, { useState } from 'react';
import { Settings, Shield, Bell, User, Key, Save } from 'lucide-react';
import { API_BASE_URL } from './api';

export default function ParametresPage() {
  const [notifications, setNotifications] = useState(true);
  const [autoScan, setAutoScan] = useState(true);
  const [scanInterval, setScanInterval] = useState(10);
  const [darkMode, setDarkMode] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const Toggle = ({ value, onChange }) => (
    <div onClick={() => onChange(!value)} style={{
      width: 44, height: 24, borderRadius: 12,
      background: value ? '#00ff88' : '#21262d',
      cursor: 'pointer', position: 'relative',
      transition: 'background 0.3s', flexShrink: 0
    }}>
      <div style={{
        position: 'absolute', top: 3,
        left: value ? 22 : 3,
        width: 18, height: 18,
        borderRadius: '50%', background: '#fff',
        transition: 'left 0.3s'
      }} />
    </div>
  );

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>Parametres</div>
          <div style={s.sub}>Configuration du systeme NetworkGuard AI</div>
        </div>
        <button style={{ ...s.btn, background: saved ? 'rgba(0,255,136,0.15)' : 'linear-gradient(135deg,#00ff88,#00cc6a)', color: saved ? '#00ff88' : '#030712', border: saved ? '1px solid #00ff88' : 'none' }} onClick={handleSave}>
          <Save size={14} />
          {saved ? 'Sauvegarde!' : 'Sauvegarder'}
        </button>
      </div>

      {/* Profile */}
      <div style={s.section}>
        <div style={s.sectionTitle}><User size={16} color="#0ea5e9" /> Profil Administrateur</div>
        <div style={s.grid2}>
          <div style={s.field}>
            <label style={s.label}>Nom complet</label>
            <input style={s.input} defaultValue="BOUALEM Abderaouf" />
          </div>
          <div style={s.field}>
            <label style={s.label}>Email</label>
            <input style={s.input} defaultValue="admin@networkguard.dz" />
          </div>
          <div style={s.field}>
            <label style={s.label}>Etablissement</label>
            <input style={s.input} defaultValue="Universite de Boumerdes" />
          </div>
          <div style={s.field}>
            <label style={s.label}>Role</label>
            <input style={s.input} defaultValue="Administrateur Systeme" />
          </div>
        </div>
      </div>

      {/* Securite */}
      <div style={s.section}>
        <div style={s.sectionTitle}><Shield size={16} color="#00ff88" /> Securite et Detection</div>
        <div style={s.toggleList}>
          <div style={s.toggleRow}>
            <div>
              <div style={s.toggleLabel}>Scan automatique</div>
              <div style={s.toggleDesc}>Scanner le reseau automatiquement</div>
            </div>
            <Toggle value={autoScan} onChange={setAutoScan} />
          </div>
          <div style={s.toggleRow}>
            <div style={{ flex: 1 }}>
              <div style={s.toggleLabel}>Intervalle de scan</div>
              <div style={s.toggleDesc}>Frequence en secondes: {scanInterval}s</div>
            </div>
            <input type="range" min="5" max="60" value={scanInterval}
              onChange={e => setScanInterval(e.target.value)}
              style={{ width: 120, accentColor: '#00ff88' }} />
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div style={s.section}>
        <div style={s.sectionTitle}><Bell size={16} color="#f59e0b" /> Notifications et Alertes</div>
        <div style={s.toggleList}>
          <div style={s.toggleRow}>
            <div>
              <div style={s.toggleLabel}>Alertes en temps reel</div>
              <div style={s.toggleDesc}>Recevoir des alertes instantanees</div>
            </div>
            <Toggle value={notifications} onChange={setNotifications} />
          </div>
          <div style={s.toggleRow}>
            <div>
              <div style={s.toggleLabel}>Mode sombre</div>
              <div style={s.toggleDesc}>Interface en mode nuit</div>
            </div>
            <Toggle value={darkMode} onChange={setDarkMode} />
          </div>
        </div>
      </div>

      {/* API */}
      <div style={s.section}>
        <div style={s.sectionTitle}><Key size={16} color="#a855f7" /> Configuration API</div>
        <div style={s.grid2}>
          <div style={s.field}>
            <label style={s.label}>URL API Backend</label>
            <input style={s.input} defaultValue={API_BASE_URL} />
          </div>
          <div style={s.field}>
            <label style={s.label}>Version API</label>
            <input style={s.input} defaultValue="v2.0" readOnly />
          </div>
          <div style={s.field}>
            <label style={s.label}>Modele IA</label>
            <input style={s.input} defaultValue="CICIDS2017 Random Forest 94.27%" readOnly />
          </div>
          <div style={s.field}>
            <label style={s.label}>Base de donnees</label>
            <input style={s.input} defaultValue="SQLite - networkguard.db" readOnly />
          </div>
        </div>
      </div>

      {/* Info systeme */}
      <div style={s.section}>
        <div style={s.sectionTitle}><Settings size={16} color="#7d8590" /> Informations Systeme</div>
        <div style={s.infoGrid}>
          {[
            { label: 'Version', val: 'NetworkGuard AI v2.0' },
            { label: 'Framework Backend', val: 'FastAPI + Python 3.14' },
            { label: 'Framework Frontend', val: 'React.js + Three.js' },
            { label: 'Algorithme IA', val: 'Isolation Forest + Random Forest' },
            { label: 'Dataset', val: 'CICIDS2017' },
            { label: 'Universite', val: 'Universite de Boumerdes' },
            { label: 'Annee', val: '2025 / 2026' },
            { label: 'Statut', val: 'Systeme Actif' },
          ].map((item, i) => (
            <div key={i} style={s.infoItem}>
              <div style={{ color: '#7d8590', fontSize: 11, marginBottom: 4 }}>{item.label}</div>
              <div style={{ color: '#e6edf3', fontSize: 12, fontWeight: 600 }}>{item.val}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const s = {
  page: { padding: 24 },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title: { color: '#e6edf3', fontSize: 22, fontWeight: 700, marginBottom: 4 },
  sub: { color: '#7d8590', fontSize: 13 },
  btn: { display: 'flex', alignItems: 'center', gap: 6, borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.3s' },
  section: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: '20px 24px', marginBottom: 16 },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 8, color: '#e6edf3', fontSize: 15, fontWeight: 600, marginBottom: 20 },
  grid2: { display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 16 },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { color: '#7d8590', fontSize: 12, fontWeight: 600 },
  input: { background: '#161b22', border: '1px solid #21262d', borderRadius: 8, padding: '10px 14px', color: '#e6edf3', fontSize: 13, fontFamily: 'inherit', outline: 'none' },
  toggleList: { display: 'flex', flexDirection: 'column', gap: 0 },
  toggleRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' },
  toggleLabel: { color: '#e6edf3', fontSize: 14, fontWeight: 600, marginBottom: 3 },
  toggleDesc: { color: '#7d8590', fontSize: 12 },
  infoGrid: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 },
  infoItem: { background: '#161b22', borderRadius: 8, padding: '12px 14px' },
};
