import React, { useState, useEffect, useRef } from 'react';
import { BarChart2, Shield, AlertTriangle, Activity, Download, Calendar, TrendingUp } from 'lucide-react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { apiFetch } from './api';
import html2pdf from 'html2pdf.js';

export default function RapportsPage() {
  const reportRef = useRef(null);
  const [threats, setThreats] = useState([]);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    apiFetch('/api/threats/history').then(r => r.json()).then(d => setThreats(d.threats || []));
    apiFetch('/api/stats').then(r => r.json()).then(d => setStats(d));
  }, []);

  const threatsByType = threats.reduce((acc, t) => {
    acc[t.threat_type] = (acc[t.threat_type] || 0) + 1;
    return acc;
  }, {});

  const pieData = Object.entries(threatsByType).map(([name, value]) => ({ name, value }));
  const colors = ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#0ea5e9', '#00ff88'];

  const hourlyData = Array.from({ length: 24 }, (_, i) => ({
    hour: i + 'h',
    threats: threats.filter(t => new Date(t.detected_at).getHours() === i).length
  }));

  const exportPdf = () => {
    const element = reportRef.current;
    if (!element) return;
    const opt = {
      margin: 10,
      filename: 'Rapport_NetworkGuard_AI.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#0a0a0f' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };
    html2pdf().set(opt).from(element).save();
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>Rapports et Analyses</div>
          <div style={s.sub}>Vue d ensemble de la securite du reseau</div>
        </div>
        <button style={s.btn} onClick={exportPdf}>
          <Download size={14} /> Exporter PDF
        </button>
      </div>

      <div ref={reportRef} style={{ background: '#0a0a0f', padding: '10px' }}>
      {/* KPIs */}
      <div style={s.kpiRow}>
        {[
          { label: 'Menaces Total', val: threats.length, color: '#ef4444', icon: <AlertTriangle size={18} color="#ef4444" /> },
          { label: 'Score Securite', val: stats ? stats.security_score + '%' : '--', color: '#00ff88', icon: <Shield size={18} color="#00ff88" /> },
          { label: 'Appareils', val: stats ? stats.devices_monitored : '--', color: '#0ea5e9', icon: <Activity size={18} color="#0ea5e9" /> },
          { label: 'Precision IA', val: '94.27%', color: '#a855f7', icon: <TrendingUp size={18} color="#a855f7" /> },
        ].map((kpi, i) => (
          <div key={i} style={s.kpi}>
            <div style={s.kpiTop}>{kpi.icon}</div>
            <div style={{ color: kpi.color, fontSize: 30, fontWeight: 800 }}>{kpi.val}</div>
            <div style={{ color: '#7d8590', fontSize: 12, marginTop: 4 }}>{kpi.label}</div>
          </div>
        ))}
      </div>

      <div style={s.row}>
        {/* Bar chart par heure */}
        <div style={s.card}>
          <div style={s.cardTitle}><BarChart2 size={16} color="#0ea5e9" /> Menaces par Heure</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={hourlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="hour" stroke="#7d8590" tick={{ fontSize: 10 }} />
              <YAxis stroke="#7d8590" tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #21262d', borderRadius: 8, color: '#e6edf3', fontSize: 11 }} />
              <Bar dataKey="threats" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie chart */}
        <div style={{ ...s.card, flex: '0 0 300px' }}>
          <div style={s.cardTitle}><Shield size={16} color="#a855f7" /> Types de Menaces</div>
          {pieData.length > 0 ? (
            <>
              <PieChart width={260} height={160}>
                <Pie data={pieData} cx={125} cy={75} innerRadius={50} outerRadius={75} dataKey="value" strokeWidth={0}>
                  {pieData.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #21262d', borderRadius: 8, color: '#e6edf3', fontSize: 11 }} />
              </PieChart>
              <div style={{ marginTop: 8 }}>
                {pieData.map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: colors[i % colors.length], flexShrink: 0 }} />
                    <span style={{ color: '#7d8590', fontSize: 11, flex: 1 }}>{d.name}</span>
                    <span style={{ color: '#e6edf3', fontSize: 11, fontWeight: 700 }}>{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#7d8590' }}>Aucune donnee</div>
          )}
        </div>
      </div>

      {/* Resume */}
      <div style={s.card}>
        <div style={s.cardTitle}><Calendar size={16} color="#00ff88" /> Resume du Rapport</div>
        <div style={s.resumeGrid}>
          {[
            { label: 'Modele IA utilise', val: 'CICIDS2017 Random Forest' },
            { label: 'Precision du modele', val: '94.27%' },
            { label: 'Total menaces detectees', val: threats.length },
            { label: 'Menaces critiques', val: threats.filter(t => t.threat_level === 'critical').length },
            { label: 'Menaces warning', val: threats.filter(t => t.threat_level === 'warning').length },
            { label: 'Dataset entrainement', val: 'CICIDS2017' },
            { label: 'Version API', val: 'v2.0' },
            { label: 'Statut systeme', val: 'Actif' },
          ].map((item, i) => (
            <div key={i} style={s.resumeItem}>
              <div style={{ color: '#7d8590', fontSize: 12 }}>{item.label}</div>
              <div style={{ color: '#e6edf3', fontSize: 13, fontWeight: 600, marginTop: 4 }}>{item.val}</div>
            </div>
          ))}
        </div>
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
  btn: { display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '9px 18px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' },
  kpiRow: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 20 },
  kpi: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20 },
  kpiTop: { marginBottom: 10 },
  row: { display: 'flex', gap: 16, marginBottom: 16 },
  card: { flex: 1, background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20, marginBottom: 16 },
  cardTitle: { display: 'flex', alignItems: 'center', gap: 8, color: '#e6edf3', fontSize: 14, fontWeight: 600, marginBottom: 16 },
  resumeGrid: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16 },
  resumeItem: { background: '#161b22', borderRadius: 8, padding: '12px 14px' },
};
