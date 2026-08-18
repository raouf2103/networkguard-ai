

import React, { useState, useEffect } from 'react';
import { Shield, RefreshCw, Filter, ChevronDown, ChevronRight, Calendar, AlertTriangle, Activity, CheckCircle2, Trash2 } from 'lucide-react';
import { apiFetch } from './api';
import { useLanguage } from './i18n';

const STATUS_OPTIONS = ['all', 'new', 'investigating', 'mitigated', 'resolved'];

export default function MenacesPage() {
  const { t } = useLanguage();
  const [threats, setThreats] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(false);
  const [threatTypes, setThreatTypes] = useState([]);
  const [error, setError] = useState(null);
  const [expandedThreatId, setExpandedThreatId] = useState(null);
  const [updating, setUpdating] = useState(null);
  const [totalThreats, setTotalThreats] = useState(0);
  const [offset, setOffset] = useState(0);
  const [limit] = useState(100);

  // Filters
  const [filters, setFilters] = useState({
    level: 'all',
    type: '',
    status: 'all',
    startDate: '',
    endDate: ''
  });

  const fetchThreatTypes = async () => {
    try {
      const res = await apiFetch(`/api/threats/types?t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        setThreatTypes(data.types || []);
      }
    } catch (e) {
      console.error('Fetch threat types error:', e);
    }
  };

  const fetchThreats = async (newOffset = 0) => {
    setLoading(true);
    setError(null);
    try {
      // Build query params
      const params = new URLSearchParams();
      params.set('limit', limit);
      params.set('offset', newOffset);
      
      if (filters.level && filters.level !== 'all') params.set('threat_level', filters.level);
      if (filters.type) params.set('threat_type', filters.type);
      if (filters.status && filters.status !== 'all') params.set('status', filters.status);
      if (filters.startDate) params.set('start_date', filters.startDate);
      if (filters.endDate) params.set('end_date', filters.endDate);

      const res = await apiFetch(`/api/threats/history?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      
      if (newOffset === 0) {
        setThreats(data.threats || []);
      } else {
        setThreats(prev => [...prev, ...(data.threats || [])]);
      }
      setTotalThreats(data.total || 0);
      setOffset(newOffset);
    } catch (e) {
      console.error('Fetch error:', e);
      setError(t('threats.loadError') || 'Failed to load threats');
    } finally {
      setLoading(false);
    }
  };

  const loadMore = () => {
    if (!loading && offset + limit < totalThreats) {
      fetchThreats(offset + limit);
    }
  };

  useEffect(() => {
    fetchThreatTypes();
  }, []);

  useEffect(() => {
    fetchThreats(0);
  }, [filters]);

  const getLevelColor = (level) => {
    if (level === 'critical') return '#ef4444';
    if (level === 'warning') return '#f59e0b';
    if (level === 'info') return '#0ea5e9';
    if (level === 'safe') return '#22c55e';
    return '#00ff88';
  };

  const getStatusColor = (status) => {
    if (status === 'resolved') return '#10b981';
    if (status === 'mitigated') return '#06b6d4';
    if (status === 'investigating') return '#f59e0b';
    if (status === 'new') return '#6b7280';
    return '#6b7280';
  };

  const updateThreatStatus = async (threatId, newStatus) => {
    setUpdating(threatId);
    try {
      const res = await apiFetch(`/api/threats/${threatId}/status?status=${encodeURIComponent(newStatus)}`, {
        method: 'PUT',
      });
      if (res.ok) {
        await fetchThreats(0);
      }
    } catch (e) {
      console.error('Update status error:', e);
    } finally {
      setUpdating(null);
    }
  };

  const deleteThreat = async (threatId) => {
    if (!window.confirm('Are you sure you want to delete this threat? This action cannot be undone.')) return;
    try {
      const res = await apiFetch(`/api/threats/${threatId}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchThreats(0);
      }
    } catch (e) {
      console.error('Delete threat error:', e);
    }
  };

  const migrateOldThreats = async () => {
    try {
      const res = await apiFetch('/api/threats/migrate-old', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        alert(`Successfully migrated ${data.migrated} old threats!`);
        await fetchThreats(0);
      }
    } catch (e) {
      console.error('Migrate error:', e);
      alert('Failed to migrate old threats');
    }
  };

  const counts = {
    all: totalThreats,
    critical: threats.filter((item) => item.threat_level === 'critical').length,
    warning: threats.filter((item) => item.threat_level === 'warning').length,
    info: threats.filter((item) => item.threat_level === 'info').length,
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({
      level: 'all',
      type: '',
      status: 'all',
      startDate: '',
      endDate: ''
    });
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <div style={s.title}>{t('threats.title') || 'All Historical Threats'}</div>
          <div style={s.sub}>{t('threats.subtitle') || 'View and filter every threat, even from years ago'}</div>
        </div>
        <div style={s.headerActions}>
          <button style={s.btnMigrate} onClick={migrateOldThreats}>
            <RefreshCw size={14} />
            Migrate Old Threats
          </button>
          <button style={s.btnSecondary} onClick={resetFilters}>
            <Activity size={14} />
            Reset Filters
          </button>
          <button style={s.btnPrimary} onClick={() => fetchThreats(0)} disabled={loading}>
            <RefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            {loading ? (t('common.loading') || 'Loading...') : (t('common.refresh') || 'Refresh')}
          </button>
        </div>
      </div>

      {error && <div style={s.errorMsg}>⚠ {error}</div>}

      {/* Stats Row */}
      <div style={s.statsRow}>
        <div style={{ ...s.statCard, borderColor: '#0ea5e9' }}>
          <div style={{ ...s.statIcon, background: 'rgba(14,165,233,0.1)' }}><Activity size={20} color="#0ea5e9" /></div>
          <div style={{ color: '#0ea5e9', fontSize: 32, fontWeight: 800 }}>{totalThreats}</div>
          <div style={{ color: '#aaa' }}>{t('common.total') || 'Total Threats'}</div>
        </div>
        <div style={{ ...s.statCard, borderColor: '#ef4444' }}>
          <div style={{ ...s.statIcon, background: 'rgba(239,68,68,0.1)' }}><AlertTriangle size={20} color="#ef4444" /></div>
          <div style={{ color: '#ef4444', fontSize: 32, fontWeight: 800 }}>{counts.critical}</div>
          <div style={{ color: '#aaa' }}>{t('level.critical') || 'Critical'}</div>
        </div>
        <div style={{ ...s.statCard, borderColor: '#f59e0b' }}>
          <div style={{ ...s.statIcon, background: 'rgba(245,158,11,0.1)' }}><AlertTriangle size={20} color="#f59e0b" /></div>
          <div style={{ color: '#f59e0b', fontSize: 32, fontWeight: 800 }}>{counts.warning}</div>
          <div style={{ color: '#aaa' }}>{t('level.warning') || 'Warning'}</div>
        </div>
        <div style={{ ...s.statCard, borderColor: '#10b981' }}>
          <div style={{ ...s.statIcon, background: 'rgba(16,185,129,0.1)' }}><CheckCircle2 size={20} color="#10b981" /></div>
          <div style={{ color: '#10b981', fontSize: 32, fontWeight: 800 }}>{threats.filter(t => t.status === 'resolved').length}</div>
          <div style={{ color: '#aaa' }}>Resolved</div>
        </div>
      </div>

      {/* Enhanced Filters Section */}
      <div style={s.filtersCard}>
        <div style={s.filtersHeader}>
          <Filter size={18} color="#aaa" />
          <span style={{ color: '#e0e0ff', fontWeight: 600 }}>Filter Threats</span>
        </div>
        
        <div style={s.filtersGrid}>
          {/* Threat Level Filter */}
          <div style={s.filterGroup}>
            <div style={s.filterLabel}>Threat Level</div>
            <div style={s.filterOptions}>
              {['all', 'critical', 'warning', 'info', 'safe'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => handleFilterChange('level', lvl)}
                  style={{
                    ...s.filterOption,
                    background: filters.level === lvl ? getLevelColor(lvl) + '20' : 'transparent',
                    borderColor: filters.level === lvl ? getLevelColor(lvl) : '#333',
                    color: filters.level === lvl ? getLevelColor(lvl) : '#aaa'
                  }}
                >
                  {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter */}
          <div style={s.filterGroup}>
            <div style={s.filterLabel}>Status</div>
            <div style={s.filterOptions}>
              {STATUS_OPTIONS.map((status) => (
                <button
                  key={status}
                  onClick={() => handleFilterChange('status', status)}
                  style={{
                    ...s.filterOption,
                    background: filters.status === status ? getStatusColor(status) + '20' : 'transparent',
                    borderColor: filters.status === status ? getStatusColor(status) : '#333',
                    color: filters.status === status ? getStatusColor(status) : '#aaa'
                  }}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Threat Type Filter */}
          <div style={s.filterGroup}>
            <div style={s.filterLabel}>Threat Type</div>
            <select
              style={s.filterSelect}
              value={filters.type}
              onChange={(e) => handleFilterChange('type', e.target.value)}
            >
              <option value="">All Types</option>
              {threatTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          {/* Date Range Filter */}
          <div style={s.filterGroup}>
            <div style={s.filterLabel}>Date Range</div>
            <div style={s.dateRange}>
              <div style={s.dateInputWrap}>
                <Calendar size={14} color="#aaa" />
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                  style={s.dateInput}
                />
              </div>
              <span style={{ color: '#aaa' }}>to</span>
              <div style={s.dateInputWrap}>
                <Calendar size={14} color="#aaa" />
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                  style={s.dateInput}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Threats List */}
      <div style={s.threatsContainer}>
        {threats.length === 0 && !loading ? (
          <div style={s.empty}>
            <Shield size={40} color="rgba(0,255,136,0.2)" />
            <div style={{ color: '#aaa', marginTop: 12 }}>{t('threats.noThreats') || 'No threats found'}</div>
          </div>
        ) : (
          <>
            {threats.map((item) => (
              <div key={item.id} style={s.threatCard}>
                <div style={s.threatHeader} onClick={() => setExpandedThreatId(expandedThreatId === item.id ? null : item.id)}>
                  <div style={s.threatHeaderLeft}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ ...s.threatBadge, backgroundColor: getLevelColor(item.threat_level) + '20', borderColor: getLevelColor(item.threat_level) + '40', color: getLevelColor(item.threat_level) }}>
                        {item.threat_level?.toUpperCase()}
                      </span>
                      <span style={{ fontFamily: 'monospace', color: '#aaa' }}>#{item.id}</span>
                      <span style={{ ...s.statusBadge, backgroundColor: getStatusColor(item.status) + '20', borderColor: getStatusColor(item.status) + '40', color: getStatusColor(item.status) }}>
                        {item.status?.charAt(0).toUpperCase() + item.status?.slice(1)}
                      </span>
                    </div>
                    <div style={{ color: '#e0e0ff', fontWeight: 600 }}>
                      {item.threat_type}
                    </div>
                  </div>
                  <div style={s.threatHeaderRight}>
                    <span style={{ fontFamily: 'monospace', color: '#00ccff' }}>
                      {item.ip} → {item.dst_ip || '—'}
                    </span>
                    <span style={{ fontSize: 12, color: '#aaa' }}>
                      {item.detected_at?.slice(0, 19)}
                    </span>
                    {expandedThreatId === item.id ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </div>
                </div>
                {expandedThreatId === item.id && (
                  <div style={s.threatDetails}>
                    <div style={s.detailRow}>
                      <div style={s.detailItem}>
                        <div style={s.detailLabel}>Description</div>
                        <div style={s.detailValue}>{item.description || 'No description available'}</div>
                      </div>
                    </div>

                    <div style={s.detailRow}>
                      <div style={s.detailItem}>
                        <div style={s.detailLabel}>Update Status</div>
                        <div style={s.statusContainer}>
                          {STATUS_OPTIONS.filter(s => s !== 'all').map((status) => (
                            <button
                              key={status}
                              onClick={() => updateThreatStatus(item.id, status)}
                              disabled={updating === item.id}
                              style={{
                                ...s.statusBtn,
                                borderColor: item.status === status ? getStatusColor(status) : '#333',
                                color: item.status === status ? getStatusColor(status) : '#aaa',
                                backgroundColor: item.status === status ? getStatusColor(status) + '10' : 'transparent'
                              }}
                            >
                              {status.charAt(0).toUpperCase() + status.slice(1)}
                            </button>
                          ))}
                          <button
                            onClick={() => deleteThreat(item.id)}
                            disabled={updating === item.id}
                            style={{ ...s.statusBtn, borderColor: '#ef4444', color: '#ef4444' }}
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>

                    {item.source_device_info && (
                      <div style={s.detailRow}>
                        <div style={s.detailItem}>
                          <div style={s.detailLabel}>Source Device</div>
                          <div style={s.deviceInfo}>
                            {Object.entries(item.source_device_info).map(([key, value]) => (
                              <div key={key} style={s.deviceInfoRow}>
                                <span style={{ color: '#aaa' }}>{key}:</span>
                                <span style={{ color: '#e0e0ff' }}>{value || '—'}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {item.dst_device_info && (
                      <div style={s.detailRow}>
                        <div style={s.detailItem}>
                          <div style={s.detailLabel}>Destination Device</div>
                          <div style={s.deviceInfo}>
                            {Object.entries(item.dst_device_info).map(([key, value]) => (
                              <div key={key} style={s.deviceInfoRow}>
                                <span style={{ color: '#aaa' }}>{key}:</span>
                                <span style={{ color: '#e0e0ff' }}>{value || '—'}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {item.flow_details && (
                      <div style={s.detailRow}>
                        <div style={s.detailItem}>
                          <div style={s.detailLabel}>Flow Details</div>
                          <div style={s.deviceInfo}>
                            {Object.entries(item.flow_details).map(([key, value]) => (
                              <div key={key} style={s.deviceInfoRow}>
                                <span style={{ color: '#aaa' }}>{key}:</span>
                                <span style={{ color: '#e0e0ff' }}>{value !== null && value !== undefined ? value : '—'}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {item.action_items && item.action_items.length > 0 && (
                      <div style={s.detailRow}>
                        <div style={s.detailItem}>
                          <div style={s.detailLabel}>Recommended Actions</div>
                          <div style={s.actionItemsContainer}>
                            {item.action_items.map((action, index) => (
                              <div key={index} style={s.actionItem}>
                                <div style={s.actionIcon}>•</div>
                                <div>{action}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {offset + limit < totalThreats && (
              <button style={s.loadMoreBtn} onClick={loadMore} disabled={loading}>
                {loading ? 'Loading...' : `Load More (${totalThreats - (offset + threats.length)} left)`}
              </button>
            )}
          </>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

const s = {
  page: { padding: 24, background: '#0a0a0f', minHeight: '100vh' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 },
  headerActions: { display: 'flex', gap: 12, alignItems: 'center' },
  title: { color: '#f0f0ff', fontSize: 22, fontWeight: 700, marginBottom: 4 },
  sub: { color: '#aaa', fontSize: 13 },
  btnPrimary: { display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '9px 18px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  btnSecondary: { display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: 8, padding: '9px 18px', color: '#aaa', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  btnMigrate: { display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 8, padding: '9px 18px', color: '#60a5fa', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  errorMsg: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 12, padding: '12px 16px', color: '#f87171', marginBottom: 16 },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 20 },
  statCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 },
  statIcon: { width: 40, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  filtersCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, padding: 20, marginBottom: 20 },
  filtersHeader: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 },
  filtersGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 },
  filterGroup: { display: 'flex', flexDirection: 'column', gap: 8 },
  filterLabel: { color: '#aaa', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' },
  filterOptions: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  filterOption: { border: '1px solid', borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s ease' },
  filterSelect: { background: '#0a0a0f', border: '1px solid #333', borderRadius: 8, padding: '8px 12px', color: '#e0e0ff', fontSize: 13, cursor: 'pointer' },
  dateRange: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  dateInputWrap: { display: 'flex', alignItems: 'center', gap: 8, background: '#0a0a0f', border: '1px solid #333', borderRadius: 8, padding: '8px 12px', flex: 1, minWidth: 200 },
  dateInput: { background: 'transparent', border: 'none', color: '#e0e0ff', fontSize: 13, outline: 'none', flex: 1 },
  threatsContainer: { display: 'flex', flexDirection: 'column', gap: 12 },
  threatCard: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, overflow: 'hidden' },
  threatHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.05)' },
  threatHeaderLeft: { display: 'flex', flexDirection: 'column', gap: '4px' },
  threatHeaderRight: { display: 'flex', alignItems: 'center', gap: '16px', color: '#aaa' },
  threatBadge: { display: 'inline-flex', alignItems: 'center', gap: 4, border: '1px solid', borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' },
  statusBadge: { display: 'inline-flex', alignItems: 'center', gap: 4, border: '1px solid', borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' },
  threatDetails: { padding: '20px', borderTop: '1px solid rgba(255,255,255,0.03)' },
  detailRow: { display: 'flex', gap: '16', marginBottom: '16px' },
  detailItem: { flex: 1 },
  detailLabel: { color: '#aaa', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' },
  detailValue: { color: '#e0e0ff', fontSize: 14, lineHeight: '1.5' },
  statusContainer: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  statusBtn: { border: '1px solid', borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s ease', display: 'flex', alignItems: 'center', gap: 6 },
  deviceInfo: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px 16px' },
  deviceInfoRow: { display: 'flex', gap: '8px', color: '#e0e0ff', fontSize: 13 },
  actionItemsContainer: { display: 'flex', flexDirection: 'column', gap: '8px' },
  actionItem: { display: 'flex', gap: '12px', alignItems: 'flex-start', padding: '10px 14px', background: 'rgba(0,255,136,0.05)', border: '1px solid rgba(0,255,136,0.15)', borderRadius: '8px' },
  actionIcon: { flexShrink: 0, color: '#00ff88', fontSize: '16px', lineHeight: '20px' },
  empty: { textAlign: 'center', padding: '60px 0' },
  loadMoreBtn: { background: 'rgba(255,255,255,0.05)', border: '1px solid #333', borderRadius: 12, padding: '14px', color: '#aaa', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginTop: 8 }
};
