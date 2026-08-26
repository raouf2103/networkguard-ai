import React, { useState, useEffect, useRef } from 'react';
import { 
  Building, Users, AlertTriangle, CreditCard, Shield, 
  Eye, Trash2, Edit2, CheckCircle, Plus, Clock, DollarSign,
  ArrowLeft, LogOut
} from 'lucide-react';
import { apiFetch, clearSession } from './api';

// ==================== CINEMATIC 3D BACKGROUND (unchanged) ====================
function CyberBackground() {
  const canvasRef = useRef(null);
  const globeRef = useRef({ rotation: 0, points: [] });
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationId;
    
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);
    resize();
    
    const globePoints = [];
    const numPoints = 600;
    const radius = Math.min(canvas.width, canvas.height) * 0.25;
    
    for (let i = 0; i < numPoints; i++) {
      const lat = Math.asin(2 * Math.random() - 1);
      const lon = Math.random() * Math.PI * 2;
      globePoints.push({
        lat,
        lon,
        x3d: radius * Math.cos(lat) * Math.cos(lon),
        y3d: radius * Math.sin(lat),
        z3d: radius * Math.cos(lat) * Math.sin(lon),
      });
    }
    
    globeRef.current.points = globePoints;
    
    const particles = [];
    for (let i = 0; i < 150; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 2.5 + 1,
        speedX: (Math.random() - 0.5) * 0.4,
        speedY: (Math.random() - 0.5) * 0.2,
        color: `hsla(${Math.random() * 60 + 200}, 80%, 60%, ${Math.random() * 0.3 + 0.2})`
      });
    }
    
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      ctx.strokeStyle = 'rgba(0, 200, 255, 0.03)';
      ctx.lineWidth = 1;
      const gridSize = 60;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
        if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });
      
      globeRef.current.rotation += 0.003;
      const rotY = globeRef.current.rotation;
      
      const points = globeRef.current.points.map(p => {
        const cosRY = Math.cos(rotY);
        const sinRY = Math.sin(rotY);
        const x = p.x3d * cosRY - p.z3d * sinRY;
        const z = p.x3d * sinRY + p.z3d * cosRY;
        const y = p.y3d;
        const perspective = 800;
        const scale = perspective / (perspective + z + radius);
        const screenX = canvas.width / 2 + x * scale;
        const screenY = canvas.height / 2 + y * scale;
        return { x: screenX, y: screenY, scale, original: p };
      });
      
      points.forEach(pt => {
        const alpha = Math.min(pt.scale * 1.2, 1);
        const gradient = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.scale * 3.5);
        gradient.addColorStop(0, `rgba(0, 255, 255, ${alpha})`);
        gradient.addColorStop(0.7, `rgba(160, 32, 240, ${alpha * 0.5})`);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.scale * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
      });
      
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(0, 220, 255, 0.15)';
      ctx.lineWidth = 0.5;
      for (let i = 0; i < points.length; i += 2) {
        for (let j = i + 1; j < points.length; j += 2) {
          const dist = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
          if (dist < 60 && Math.random() > 0.9) {
            ctx.moveTo(points[i].x, points[i].y);
            ctx.lineTo(points[j].x, points[j].y);
          }
        }
      }
      ctx.stroke();
      
      const time = Date.now() / 3000;
      ctx.beginPath();
      ctx.arc(
        canvas.width * 0.8 + Math.sin(time) * 20,
        canvas.height * 0.2 + Math.cos(time * 1.3) * 20,
        40, 0, Math.PI * 2
      );
      ctx.fillStyle = 'radial-gradient(circle, rgba(255,0,200,0.15), transparent)';
      ctx.fill();
      
      animationId = requestAnimationFrame(draw);
    };
    
    draw();
    
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, []);
  
  return <canvas ref={canvasRef} style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0 }} />;
}

// ==================== MAIN COMPONENT ====================
export default function SuperAdminDashboard() {
  const [stats, setStats] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [companyThreats, setCompanyThreats] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPlan, setFilterPlan] = useState('all');
  
  const [companyForm, setCompanyForm] = useState({
    name: '', email: '', plan: 'basic',
    admin_name: '', admin_email: '', admin_password: ''
  });

  // New state for editing admin credentials
  const [adminUserId, setAdminUserId] = useState(null);
  const [currentAdminEmail, setCurrentAdminEmail] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [updatingAdmin, setUpdatingAdmin] = useState(false);

  // ========== API functions ==========
  const fetchData = async () => {
    console.log("[SuperAdminDashboard] fetchData() called!");
    setLoading(true);
    try {
      const res = await apiFetch('/api/superadmin/stats');
      console.log("[SuperAdminDashboard] apiFetch response received. Status:", res.status, res.ok);
      const data = await res.json();
      console.log("[SuperAdminDashboard] Data received from /api/superadmin/stats:", data);
      setStats(data);
      const sorted = (data.companies || []).sort((a, b) => a.days_left - b.days_left);
      setCompanies(sorted);
      console.log("[SuperAdminDashboard] Companies set:", sorted);
    } catch (err) {
      console.error("[SuperAdminDashboard] fetchData error:", err);
      setError('Cannot connect to backend');
    }
    setLoading(false);
  };

  const fetchCompanyThreats = async (companyId) => {
    try {
      const res = await apiFetch(`/api/superadmin/company/threats/${companyId}`);
      const data = await res.json();
      setCompanyThreats(data.threats || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const createCompany = async () => {
    if (!companyForm.name || !companyForm.email || !companyForm.admin_email) {
      setError('All fields required');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(companyForm)
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Company created');
        setShowCompanyForm(false);
        setCompanyForm({ name: '', email: '', plan: 'basic', admin_name: '', admin_email: '', admin_password: '' });
        await fetchData();
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Creation failed');
      }
    } catch (err) {
      setError('Server error');
    }
    setLoading(false);
  };

  const updateCompany = async () => {
    if (!editingCompany) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/company/${editingCompany.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingCompany)
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Company updated');
        setEditingCompany(null);
        await fetchData();
        if (selectedCompany?.id === editingCompany.id) {
          setSelectedCompany(prev => ({ ...prev, ...editingCompany }));
        }
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Update failed');
      }
    } catch (err) {
      setError('Server error');
    }
    setLoading(false);
  };

  // Update only admin credentials
  const updateAdminCredentials = async () => {
    if (!adminUserId) {
      setError('No admin user found for this company');
      return;
    }
    if (!newAdminEmail && !newAdminPassword) {
      setError('Enter new email or password');
      return;
    }
    setUpdatingAdmin(true);
    try {
      const updateData = {};
      if (newAdminEmail && newAdminEmail !== currentAdminEmail) updateData.email = newAdminEmail;
      if (newAdminPassword) updateData.password = newAdminPassword;
      if (Object.keys(updateData).length === 0) {
        setError('No changes to save');
        setUpdatingAdmin(false);
        return;
      }
      const res = await apiFetch(`/api/admin/user/${adminUserId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Admin credentials updated successfully');
        setCurrentAdminEmail(newAdminEmail || currentAdminEmail);
        setNewAdminEmail(newAdminEmail || currentAdminEmail);
        setNewAdminPassword('');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Update failed');
      }
    } catch (e) {
      setError('Server error');
    }
    setUpdatingAdmin(false);
  };

  const deleteCompany = async (companyId, companyName) => {
    if (!window.confirm(`Delete ${companyName} permanently?`)) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/company/${companyId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setSuccess('Company deleted');
        if (selectedCompany?.id === companyId) setSelectedCompany(null);
        await fetchData();
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Delete failed');
      }
    } catch (err) {
      setError('Server error');
    }
    setLoading(false);
  };

  const extendSubscription = async (companyId, months) => {
    try {
      const res = await apiFetch(`/api/admin/company/${companyId}/extend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ months })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(`Subscription extended by ${months} months`);
        await fetchData();
        if (selectedCompany?.id === companyId) {
          setSelectedCompany(prev => ({ ...prev, subscription_end: data.new_end_date, days_left: (prev.days_left || 0) + 30*months }));
        }
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError('Extension failed');
      }
    } catch (err) {
      setError('Server error');
    }
  };

  const toggleCompany = async (companyId) => {
    try {
      const res = await apiFetch(`/api/admin/company/${companyId}/toggle`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.active ? 'Company activated' : 'Company deactivated');
        await fetchData();
        if (selectedCompany?.id === companyId) {
          setSelectedCompany(prev => ({ ...prev, active: data.active }));
        }
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError('Toggle failed');
      }
    } catch (err) {
      setError('Server error');
    }
  };

  const handleLogout = () => {
    clearSession();
    window.location.reload();
  };

  const viewCompany = async (company) => {
    setSelectedCompany(company);
    await fetchCompanyThreats(company.id);
  };

  const backToList = () => {
    setSelectedCompany(null);
    setCompanyThreats([]);
  };

  const getPlanColor = (plan) => ({
    basic: '#00e5ff', pro: '#d500f9', enterprise: '#ff9100'
  }[plan] || '#6b7280');
  
  const getDaysLeftColor = (days) => days < 0 ? '#ff1744' : days < 7 ? '#ff9100' : '#00e676';

  const filteredCompanies = companies.filter(c =>
    (c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.email.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (filterPlan === 'all' || c.plan === filterPlan)
  );

  const totalThreats = companies.reduce((s, c) => s + (c.threats_count || 0), 0);
  const totalUsers = companies.reduce((s, c) => s + (c.users_count || 0), 0);
  const activeSubscriptions = companies.filter(c => c.active && c.days_left > 0).length;
  const monthlyRevenue = companies.reduce((sum, c) => {
    if (c.active && c.days_left > 0) {
      const plan = c.plan || 'basic';
      if (plan === 'basic') return sum + 8000;
      if (plan === 'pro') return sum + 14000;
      if (plan === 'enterprise') return sum + 30000;
    }
    return sum;
  }, 0);

  // Handle edit click – fetch admin user info
  const handleEditClick = async (company) => {
    setEditingCompany(company);
    setNewAdminEmail('');
    setNewAdminPassword('');
    setAdminUserId(null);
    setCurrentAdminEmail('');
    try {
      const res = await apiFetch(`/api/admin/company/users/${company.id}?t=${Date.now()}`);
      const data = await res.json();
      const adminUser = data.users?.find(u => u.role === 'admin');
      if (adminUser) {
        setAdminUserId(adminUser.id);
        setCurrentAdminEmail(adminUser.email);
        setNewAdminEmail(adminUser.email);
      }
    } catch (e) {
      console.error('Failed to fetch admin user');
    }
  };

  if (loading && !stats) {
    return (
      <div style={s.loading}>
        <CyberBackground />
        <div style={s.spinner} />
        <p style={{ color: '#00e5ff', marginTop: 16 }}>INITIALIZING SECURE NEXUS...</p>
      </div>
    );
  }

  // Detail view for selected company
  if (selectedCompany) {
    return (
      <div style={s.page}>
        <CyberBackground />
        <div style={s.container}>
          <div style={s.header}>
            <button style={s.backBtn} onClick={backToList}><ArrowLeft size={18} /> Back to Network</button>
            <button style={s.logoutBtn} onClick={handleLogout}><LogOut size={16} /> Disconnect</button>
          </div>
          <div style={s.detailCard}>
            <div style={s.detailHeader}>
              <div style={s.detailIcon}><Building size={32} color="#00e5ff" /></div>
              <div>
                <h1 style={s.detailTitle}>{selectedCompany.name}</h1>
                <p style={s.detailEmail}>{selectedCompany.email}</p>
              </div>
              <span style={{ ...s.statusBadge, background: selectedCompany.active ? 'rgba(0,230,118,0.15)' : 'rgba(255,23,68,0.15)', color: selectedCompany.active ? '#00e676' : '#ff1744', border: `1px solid ${selectedCompany.active ? '#00e676' : '#ff1744'}40` }}>
                {selectedCompany.active ? 'ACTIVE' : 'INACTIVE'}
              </span>
            </div>
            <div style={s.statsRowSmall}>
              <div><span>Plan</span><strong style={{ color: getPlanColor(selectedCompany.plan) }}>{selectedCompany.plan.toUpperCase()}</strong></div>
              <div><span>Expiration</span><strong>{selectedCompany.subscription_end?.slice(0,10)}</strong></div>
              <div><span>Days left</span><strong style={{ color: getDaysLeftColor(selectedCompany.days_left) }}>{selectedCompany.days_left > 0 ? selectedCompany.days_left : 'EXPIRED'}</strong></div>
              <div><span>Users</span><strong>{selectedCompany.users_count}</strong></div>
              <div><span>Threats</span><strong style={{ color: '#ff1744' }}>{selectedCompany.threats_count}</strong></div>
            </div>
            <div style={s.btnGroup}>
              <button style={s.primaryBtn} onClick={() => extendSubscription(selectedCompany.id, 1)}>+1 MONTH</button>
              <button style={s.primaryBtn} onClick={() => extendSubscription(selectedCompany.id, 3)}>+3 MONTHS</button>
              <button style={s.primaryBtn} onClick={() => extendSubscription(selectedCompany.id, 6)}>+6 MONTHS</button>
              <button style={s.secondaryBtn} onClick={() => handleEditClick(selectedCompany)}><Edit2 size={14} /> Edit</button>
              <button style={s.dangerBtn} onClick={() => toggleCompany(selectedCompany.id)}>{selectedCompany.active ? 'DEACTIVATE' : 'ACTIVATE'}</button>
              <button style={s.dangerBtn} onClick={() => deleteCompany(selectedCompany.id, selectedCompany.name)}><Trash2 size={14} /> Delete</button>
            </div>
            <div style={s.threatsBox}>
              <h3 style={{color:'#ff9100', display:'flex', alignItems:'center', gap:8}}><AlertTriangle size={18} /> Threat Intelligence</h3>
              {companyThreats.length === 0 ? <p style={s.emptyText}>No cyber threats detected</p> :
                <div style={s.threatList}>
                  {companyThreats.slice(0,8).map((t,i) => (
                    <div key={i} style={s.threatRow}>
                      <span style={{...s.threatLevel, background: t.threat_level === 'critical' ? 'rgba(255,23,68,0.2)' : 'rgba(255,145,0,0.2)', color: t.threat_level === 'critical' ? '#ff1744' : '#ff9100'}}>{t.threat_level}</span>
                      <span style={s.threatType}>{t.threat_type}</span>
                      <span style={s.threatIp}>{t.ip}</span>
                      <span style={s.threatDate}>{t.detected_at?.slice(0,16)}</span>
                    </div>
                  ))}
                </div>
              }
            </div>
          </div>
          {editingCompany && (
            <div style={s.modal} onClick={() => setEditingCompany(null)}>
              <div style={s.modalContent} onClick={e => e.stopPropagation()}>
                <h3 style={{color:'#00e5ff', marginBottom:20}}>Modify Node: {editingCompany.name}</h3>
                <input style={s.input} value={editingCompany.name} onChange={e => setEditingCompany({...editingCompany, name: e.target.value})} placeholder="Node Name" />
                <input style={s.input} value={editingCompany.email} onChange={e => setEditingCompany({...editingCompany, email: e.target.value})} placeholder="Email" />
                <select style={s.input} value={editingCompany.plan} onChange={e => setEditingCompany({...editingCompany, plan: e.target.value})}>
                  <option value="basic">Basic</option><option value="pro">Pro</option><option value="enterprise">Enterprise</option>
                </select>
                <input style={s.input} type="date" value={editingCompany.subscription_end?.slice(0,10)} onChange={e => setEditingCompany({...editingCompany, subscription_end: e.target.value})} />
                
                {/* Admin credentials section */}
                <div style={{ marginTop: 16, borderTop: '1px solid #2a2a3a', paddingTop: 16 }}>
                  <h4 style={{ color: '#00e5ff', marginBottom: 10 }}>Admin Account Credentials</h4>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                    <input
                      style={s.input}
                      type="email"
                      placeholder="Current Admin Email"
                      value={currentAdminEmail}
                      disabled
                    />
                    <input
                      style={s.input}
                      type="email"
                      placeholder="New Admin Email (optional)"
                      value={newAdminEmail}
                      onChange={e => setNewAdminEmail(e.target.value)}
                    />
                    <input
                      style={s.input}
                      type="password"
                      placeholder="New Admin Password (optional)"
                      value={newAdminPassword}
                      onChange={e => setNewAdminPassword(e.target.value)}
                    />
                  </div>
                  <button
                    style={s.saveBtn}
                    onClick={updateAdminCredentials}
                    disabled={updatingAdmin}
                  >
                    {updatingAdmin ? 'Updating...' : 'Update Admin Credentials'}
                  </button>
                </div>

                <div style={s.modalActions}>
                  <button style={s.saveBtn} onClick={updateCompany}>SAVE COMPANY CHANGES</button>
                  <button style={s.cancelBtn} onClick={() => setEditingCompany(null)}>CANCEL</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Main Dashboard View
  return (
    <div style={s.page}>
      <CyberBackground />
      <div style={s.container}>
        <div style={s.header}>
          <div>
            <h1 style={s.title}><img src="/logo.png" alt="Logo" style={{width:28, height:28, objectFit: 'contain'}} onerror="this.style.display='none'" /> CYBER COMMAND CENTER</h1>
            <p style={s.sub}>Global Network Security Oversight</p>
          </div>
          <button style={s.logoutBtn} onClick={handleLogout}><LogOut size={16} /> DISCONNECT</button>
        </div>

        {success && <div style={s.success}><CheckCircle size={16} /> {success}</div>}
        {error && <div style={s.error}><AlertTriangle size={16} /> {error}</div>}

        <div style={s.statsGrid}>
          <div style={s.stat}>
            <div style={s.statIcon}><Building size={22} /></div>
            <div style={s.statValue}>{stats?.total_companies || 0}</div>
            <div style={s.statLabel}>Enterprises</div>
          </div>
          <div style={s.stat}>
            <div style={s.statIcon}><Users size={22} /></div>
            <div style={s.statValue}>{totalUsers}</div>
            <div style={s.statLabel}>Operators</div>
          </div>
          <div style={s.stat}>
            <div style={s.statIcon}><AlertTriangle size={22} /></div>
            <div style={s.statValue}>{totalThreats}</div>
            <div style={s.statLabel}>Threats Blocked</div>
          </div>
          <div style={s.stat}>
            <div style={s.statIcon}><CreditCard size={22} /></div>
            <div style={s.statValue}>{activeSubscriptions}/{stats?.total_companies || 0}</div>
            <div style={s.statLabel}>Active Licenses</div>
          </div>
          <div style={s.stat}>
            <div style={s.statIcon}><Clock size={22} /></div>
            <div style={s.statValue}>{companies.filter(c => c.days_left > 0 && c.days_left < 7).length}</div>
            <div style={s.statLabel}>Expiring -7d</div>
          </div>
          <div style={s.stat}>
            <div style={s.statIcon}><DollarSign size={22} /></div>
            <div style={s.statValue}>{monthlyRevenue.toLocaleString()} DA</div>
            <div style={s.statLabel}>Monthly Revenue</div>
          </div>
        </div>

        <div style={s.actionBar}>
          <button style={s.addBtn} onClick={() => setShowCompanyForm(!showCompanyForm)}><Plus size={16} /> ADD NODE</button>
          <div style={s.filters}>
            <input style={s.search} placeholder="Search network..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            <select style={s.select} value={filterPlan} onChange={e => setFilterPlan(e.target.value)}>
              <option value="all">All tiers</option><option value="basic">Basic</option><option value="pro">Pro</option><option value="enterprise">Enterprise</option>
            </select>
          </div>
        </div>

        {showCompanyForm && (
          <div style={s.form}>
            <h3 style={{color:'#00e5ff', marginBottom:16}}>New Network Node</h3>
            <div style={s.formGrid}>
              <input style={s.input} placeholder="Company Name" value={companyForm.name} onChange={e => setCompanyForm({...companyForm, name: e.target.value})} />
              <input style={s.input} placeholder="Company Email" value={companyForm.email} onChange={e => setCompanyForm({...companyForm, email: e.target.value})} />
              <select style={s.input} value={companyForm.plan} onChange={e => setCompanyForm({...companyForm, plan: e.target.value})}>
                <option value="basic">Basic</option><option value="pro">Pro</option><option value="enterprise">Enterprise</option>
              </select>
              <input style={s.input} placeholder="Admin Name" value={companyForm.admin_name} onChange={e => setCompanyForm({...companyForm, admin_name: e.target.value})} />
              <input style={s.input} placeholder="Admin Email" value={companyForm.admin_email} onChange={e => setCompanyForm({...companyForm, admin_email: e.target.value})} />
              <input style={s.input} type="password" placeholder="Admin Password" value={companyForm.admin_password} onChange={e => setCompanyForm({...companyForm, admin_password: e.target.value})} />
            </div>
            <div style={s.formActions}>
              <button style={s.cancelBtn} onClick={() => setShowCompanyForm(false)}>CANCEL</button>
              <button style={s.submitBtn} onClick={createCompany}>INITIALIZE NODE</button>
            </div>
          </div>
        )}

        <div style={s.tableWrapper}>
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th}>Company</th><th style={s.th}>Tier</th><th style={s.th}>Operators</th><th style={s.th}>Threats</th><th style={s.th}>License</th><th style={s.th}>Status</th><th style={s.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCompanies.map(c => (
                <tr key={c.id} style={s.tr}>
                  <td style={s.td}><div style={s.companyCell} onClick={() => viewCompany(c)}>
                    <strong style={{color:'#e0e0ff'}}>{c.name}</strong><br/>
                    <span style={s.emailText}>{c.email}</span>
                  </div></td>
                  <td style={s.td}>
                    <span style={{...s.planBadge, background: getPlanColor(c.plan)+'20', color: getPlanColor(c.plan), border: `1px solid ${getPlanColor(c.plan)}40`}}>{c.plan.toUpperCase()}</span>
                    <div style={s.price}>{c.plan === 'basic' ? '8K DA' : c.plan === 'pro' ? '14K DA' : '30K DA'}</div>
                  </td>
                  <td style={s.td}>{c.users_count}</td>
                  <td style={s.td}><span style={{color:'#ff9100', fontWeight:'bold'}}>{c.threats_count}</span></td>
                  <td style={s.td}>
                    <div style={{color: getDaysLeftColor(c.days_left), fontWeight:700}}>{c.days_left > 0 ? `${c.days_left}d` : 'EXPIRED'}</div>
                    <div style={s.smallDate}>{c.subscription_end?.slice(0,10)}</div>
                    <div style={s.progress}><div style={{...s.progressFill, width: `${Math.min(100, Math.max(0, (c.days_left/30)*100))}%`, background: getDaysLeftColor(c.days_left)}} /></div>
                  </td>
                  <td style={s.td}>
                    <span style={{...s.statusBadge, background: c.active ? 'rgba(0,230,118,0.15)' : 'rgba(255,23,68,0.15)', color: c.active ? '#00e676' : '#ff1744', border: `1px solid ${c.active ? '#00e676' : '#ff1744'}40`}}>
                      {c.active ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </td>
                  <td style={s.td}>
                    <div style={s.actions}>
                      <button style={s.actionIcon} onClick={() => viewCompany(c)} title="Inspect"><Eye size={14} /></button>
                      <button style={s.actionIcon} onClick={() => extendSubscription(c.id, 1)} title="+1 Month"><Plus size={14} /></button>
                      <button style={s.actionIcon} onClick={() => handleEditClick(c)} title="Edit"><Edit2 size={14} /></button>
                      <button style={s.actionIconDanger} onClick={() => deleteCompany(c.id, c.name)} title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ==================== CINEMATIC CYBER STYLES ====================
const s = {
  page: { 
    minHeight: '100vh', 
    background: 'radial-gradient(ellipse at 20% 50%, #0a0015 0%, #03000a 100%)',
    fontFamily: '"Orbitron", "Rajdhani", "Inter", sans-serif',
    position: 'relative',
    overflow: 'hidden'
  },
  container: { 
    position: 'relative', 
    zIndex: 2, 
    maxWidth: '1440px', 
    margin: '0 auto', 
    padding: '24px',
    color: '#e0e0ff'
  },
  header: { 
    display: 'flex', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: '32px', 
    flexWrap: 'wrap', 
    gap: '16px' 
  },
  title: { 
    fontSize: '32px', 
    fontWeight: '800', 
    display: 'flex', 
    alignItems: 'center', 
    gap: '12px', 
    color: '#e0e0ff', 
    margin: 0,
    textShadow: '0 0 20px rgba(0,229,255,0.5)',
    letterSpacing: '2px'
  },
  sub: { 
    color: '#7f8cff', 
    marginTop: '4px', 
    fontSize: '14px', 
    letterSpacing: '4px', 
    textTransform: 'uppercase' 
  },
  logoutBtn: { 
    background: 'rgba(255,23,68,0.1)', 
    border: '1px solid rgba(255,23,68,0.4)', 
    borderRadius: '8px', 
    padding: '10px 24px', 
    color: '#ff4d6d', 
    fontSize: '13px', 
    fontWeight: '600', 
    cursor: 'pointer', 
    display: 'flex', 
    alignItems: 'center', 
    gap: '8px', 
    backdropFilter: 'blur(8px)',
    transition: 'all 0.3s',
    textTransform: 'uppercase',
    letterSpacing: '1px'
  },
  backBtn: { 
    background: 'rgba(255,255,255,0.03)', 
    border: '1px solid rgba(255,255,255,0.1)', 
    borderRadius: '8px', 
    padding: '10px 20px', 
    color: '#c0c0ff', 
    fontSize: '13px', 
    cursor: 'pointer', 
    display: 'inline-flex', 
    alignItems: 'center', 
    gap: '8px',
    backdropFilter: 'blur(8px)'
  },
  success: { 
    background: 'rgba(0,230,118,0.1)', 
    border: '1px solid rgba(0,230,118,0.3)', 
    borderRadius: '12px', 
    padding: '12px 24px', 
    color: '#00e676', 
    marginBottom: '24px', 
    display: 'flex', 
    alignItems: 'center', 
    gap: '8px' 
  },
  error: { 
    background: 'rgba(255,23,68,0.1)', 
    border: '1px solid rgba(255,23,68,0.3)', 
    borderRadius: '12px', 
    padding: '12px 24px', 
    color: '#ff1744', 
    marginBottom: '24px', 
    display: 'flex', 
    alignItems: 'center', 
    gap: '8px' 
  },
  statsGrid: { 
    display: 'grid', 
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
    gap: '20px', 
    marginBottom: '32px' 
  },
  stat: { 
    background: 'rgba(10,5,30,0.5)', 
    backdropFilter: 'blur(16px)', 
    borderRadius: '24px', 
    padding: '24px', 
    textAlign: 'center', 
    border: '1px solid rgba(0,229,255,0.15)',
    boxShadow: '0 0 30px rgba(0,229,255,0.1)',
    transition: 'transform 0.3s, box-shadow 0.3s',
    cursor: 'default'
  },
  statIcon: { 
    width: '56px', 
    height: '56px', 
    background: 'rgba(0,229,255,0.1)', 
    borderRadius: '16px', 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'center', 
    margin: '0 auto 16px', 
    color: '#00e5ff',
    border: '1px solid rgba(0,229,255,0.2)'
  },
  statValue: { 
    fontSize: '36px', 
    fontWeight: '800', 
    color: '#fff', 
    marginBottom: '8px',
    textShadow: '0 0 15px rgba(0,229,255,0.7)'
  },
  statLabel: { 
    fontSize: '12px', 
    color: '#7f8cff', 
    textTransform: 'uppercase', 
    letterSpacing: '1px' 
  },
  actionBar: { 
    display: 'flex', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: '24px', 
    flexWrap: 'wrap', 
    gap: '16px' 
  },
  addBtn: { 
    background: 'linear-gradient(135deg, #00e5ff, #7c3aed)', 
    border: 'none', 
    borderRadius: '10px', 
    padding: '12px 28px', 
    color: '#fff', 
    fontWeight: '700', 
    fontSize: '13px', 
    cursor: 'pointer', 
    display: 'flex', 
    alignItems: 'center', 
    gap: '10px',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    boxShadow: '0 0 25px rgba(0,229,255,0.4)'
  },
  filters: { display: 'flex', gap: '12px' },
  search: { 
    background: 'rgba(255,255,255,0.03)', 
    border: '1px solid rgba(255,255,255,0.1)', 
    borderRadius: '10px', 
    padding: '10px 20px', 
    color: '#fff', 
    width: '240px', 
    outline: 'none',
    backdropFilter: 'blur(8px)'
  },
  select: { 
    background: 'rgba(255,255,255,0.03)', 
    border: '1px solid rgba(255,255,255,0.1)', 
    borderRadius: '10px', 
    padding: '10px 20px', 
    color: '#fff', 
    cursor: 'pointer',
    backdropFilter: 'blur(8px)'
  },
  form: { 
    background: 'rgba(15,10,30,0.7)', 
    backdropFilter: 'blur(24px)', 
    borderRadius: '24px', 
    padding: '28px', 
    marginBottom: '32px', 
    border: '1px solid rgba(0,229,255,0.2)' 
  },
  formGrid: { 
    display: 'grid', 
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px,1fr))', 
    gap: '16px', 
    marginBottom: '24px' 
  },
  input: { 
    background: 'rgba(0,0,0,0.4)', 
    border: '1px solid rgba(255,255,255,0.1)', 
    borderRadius: '12px', 
    padding: '14px 18px', 
    color: '#fff', 
    fontSize: '14px', 
    outline: 'none' 
  },
  formActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px' },
  submitBtn: { 
    background: 'linear-gradient(135deg, #a855f7, #00e5ff)', 
    border: 'none', 
    borderRadius: '10px', 
    padding: '12px 28px', 
    color: '#fff', 
    fontWeight: '700', 
    cursor: 'pointer', 
    textTransform: 'uppercase' 
  },
  cancelBtn: { 
    background: 'transparent', 
    border: '1px solid rgba(255,255,255,0.2)', 
    borderRadius: '10px', 
    padding: '12px 28px', 
    color: '#aaa', 
    cursor: 'pointer' 
  },
  tableWrapper: { 
    overflowX: 'auto', 
    background: 'rgba(10,5,30,0.6)', 
    backdropFilter: 'blur(24px)', 
    borderRadius: '24px', 
    border: '1px solid rgba(0,229,255,0.1)' 
  },
  table: { width: '100%', borderCollapse: 'collapse', minWidth: '900px' },
  th: { 
    textAlign: 'left', 
    padding: '18px 20px', 
    color: '#7f8cff', 
    fontWeight: '600', 
    borderBottom: '1px solid rgba(0,229,255,0.2)', 
    textTransform: 'uppercase', 
    letterSpacing: '1px', 
    fontSize: '13px' 
  },
  tr: { transition: 'background 0.2s', borderBottom: '1px solid rgba(255,255,255,0.03)' },
  td: { padding: '18px 20px', borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#d0d0ff', verticalAlign: 'middle' },
  companyCell: { cursor: 'pointer', fontWeight: '500', transition: 'color 0.2s' },
  emailText: { fontSize: '12px', color: '#7f8cff', marginTop: '2px' },
  planBadge: { 
    fontSize: '11px', 
    fontWeight: '700', 
    borderRadius: '6px', 
    padding: '4px 12px', 
    display: 'inline-block', 
    letterSpacing: '1px' 
  },
  price: { fontSize: '11px', color: '#9fa8da', marginTop: '6px' },
  smallDate: { fontSize: '11px', color: '#9fa8da', marginTop: '4px' },
  progress: { height: '4px', background: '#1a1a3a', borderRadius: '4px', marginTop: '8px', overflow: 'hidden' },
  progressFill: { height: '4px', borderRadius: '4px', transition: 'width 0.5s ease' },
  statusBadge: { 
    fontSize: '12px', 
    fontWeight: '600', 
    borderRadius: '6px', 
    padding: '6px 14px', 
    display: 'inline-block', 
    letterSpacing: '1px' 
  },
  actions: { display: 'flex', gap: '8px' },
  actionIcon: { 
    background: 'rgba(255,255,255,0.03)', 
    border: '1px solid rgba(255,255,255,0.1)', 
    borderRadius: '8px', 
    width: '34px', 
    height: '34px', 
    display: 'inline-flex', 
    alignItems: 'center', 
    justifyContent: 'center', 
    cursor: 'pointer', 
    color: '#b0b0ff', 
    transition: 'all 0.2s' 
  },
  actionIconDanger: { 
    background: 'rgba(255,23,68,0.1)', 
    border: '1px solid rgba(255,23,68,0.3)', 
    borderRadius: '8px', 
    width: '34px', 
    height: '34px', 
    display: 'inline-flex', 
    alignItems: 'center', 
    justifyContent: 'center', 
    cursor: 'pointer', 
    color: '#ff4d6d' 
  },
  modal: { 
    position: 'fixed', 
    inset: '0', 
    background: 'rgba(0,0,0,0.8)', 
    backdropFilter: 'blur(16px)', 
    zIndex: '1000', 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  modalContent: { 
    background: 'linear-gradient(145deg, #0f0a25, #1a1035)', 
    borderRadius: '28px', 
    padding: '32px', 
    width: '500px', 
    border: '1px solid rgba(0,229,255,0.2)', 
    boxShadow: '0 0 60px rgba(0,229,255,0.15)' 
  },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' },
  saveBtn: { 
    background: 'linear-gradient(135deg, #00e5ff, #7c3aed)', 
    border: 'none', 
    borderRadius: '10px', 
    padding: '12px 28px', 
    color: '#fff', 
    fontWeight: '700', 
    cursor: 'pointer', 
    textTransform: 'uppercase', 
    letterSpacing: '1px' 
  },
  detailCard: { 
    background: 'rgba(10,5,30,0.6)', 
    backdropFilter: 'blur(24px)', 
    borderRadius: '32px', 
    padding: '36px', 
    border: '1px solid rgba(0,229,255,0.2)' 
  },
  detailHeader: { 
    display: 'flex', 
    alignItems: 'center', 
    gap: '24px', 
    marginBottom: '32px', 
    flexWrap: 'wrap' 
  },
  detailIcon: { 
    width: '72px', 
    height: '72px', 
    background: 'rgba(0,229,255,0.1)', 
    borderRadius: '20px', 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'center',
    border: '1px solid rgba(0,229,255,0.3)'
  },
  detailTitle: { 
    fontSize: '32px', 
    fontWeight: '700', 
    color: '#fff', 
    margin: 0, 
    textShadow: '0 0 20px rgba(0,229,255,0.3)' 
  },
  detailEmail: { color: '#7f8cff', marginTop: '4px' },
  statsRowSmall: { 
    display: 'grid', 
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px,1fr))', 
    gap: '16px', 
    marginBottom: '32px' 
  },
  btnGroup: { 
    display: 'flex', 
    flexWrap: 'wrap', 
    gap: '12px', 
    marginBottom: '36px' 
  },
  primaryBtn: { 
    background: 'rgba(0,229,255,0.1)', 
    border: '1px solid rgba(0,229,255,0.4)', 
    borderRadius: '10px', 
    padding: '10px 24px', 
    color: '#00e5ff', 
    cursor: 'pointer', 
    fontWeight: '600', 
    textTransform: 'uppercase' 
  },
  secondaryBtn: { 
    background: 'rgba(213,0,249,0.1)', 
    border: '1px solid rgba(213,0,249,0.4)', 
    borderRadius: '10px', 
    padding: '10px 24px', 
    color: '#d500f9', 
    cursor: 'pointer', 
    display: 'inline-flex', 
    alignItems: 'center', 
    gap: '6px' 
  },
  dangerBtn: { 
    background: 'rgba(255,23,68,0.1)', 
    border: '1px solid rgba(255,23,68,0.4)', 
    borderRadius: '10px', 
    padding: '10px 24px', 
    color: '#ff4d6d', 
    cursor: 'pointer', 
    display: 'inline-flex', 
    alignItems: 'center', 
    gap: '6px' 
  },
  threatsBox: { marginTop: '24px' },
  threatList: { 
    display: 'flex', 
    flexDirection: 'column', 
    gap: '12px', 
    marginTop: '16px' 
  },
  threatRow: { 
    display: 'flex', 
    alignItems: 'center', 
    gap: '16px', 
    flexWrap: 'wrap', 
    padding: '12px 16px', 
    background: 'rgba(0,0,0,0.2)', 
    borderRadius: '12px', 
    border: '1px solid rgba(255,255,255,0.05)' 
  },
  threatLevel: { 
    fontSize: '11px', 
    fontWeight: '700', 
    borderRadius: '6px', 
    padding: '4px 12px', 
    textTransform: 'uppercase', 
    letterSpacing: '1px' 
  },
  threatType: { flex: '2', fontSize: '14px', color: '#e0e0ff' },
  threatIp: { fontSize: '13px', color: '#7f8cff', fontFamily: 'monospace' },
  threatDate: { fontSize: '12px', color: '#9fa8da' },
  emptyText: { 
    textAlign: 'center', 
    padding: '40px', 
    color: '#7f8cff', 
    fontStyle: 'italic' 
  },
  loading: { 
    display: 'flex', 
    flexDirection: 'column', 
    alignItems: 'center', 
    justifyContent: 'center', 
    height: '100vh', 
    gap: '16px', 
    color: '#00e5ff' 
  },
  spinner: { 
    width: '50px', 
    height: '50px', 
    border: '3px solid rgba(0,229,255,0.15)', 
    borderTopColor: '#00e5ff', 
    borderRadius: '50%', 
    animation: 'spin 0.8s linear infinite',
    boxShadow: '0 0 30px rgba(0,229,255,0.4)' 
  }
};
