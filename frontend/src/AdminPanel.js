import React, { useState, useEffect } from 'react';
import { X, Plus, Building, User, Shield, Trash2, Edit2, CheckCircle, Calendar, AlertCircle, Settings, Key, Users, CreditCard } from 'lucide-react';
import { apiFetch } from './api';

export default function AdminPanel({ onClose }) {
  // منع سكرول الخلفية
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const [currentUser, setCurrentUser] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [companyUsers, setCompanyUsers] = useState([]);
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editingCompany, setEditingCompany] = useState(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeCompanyTab, setActiveCompanyTab] = useState('users');
  
  const [companyForm, setCompanyForm] = useState({
    name: '', email: '', plan: 'basic',
    admin_name: '', admin_email: '', admin_password: ''
  });
  
  const [userForm, setUserForm] = useState({
    name: '', email: '', password: '', role: 'viewer', company_id: ''
  });

  // For updating admin credentials (separate section in Settings tab)
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  // For updating admin password directly from company edit form
  const [editAdminPassword, setEditAdminPassword] = useState('');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      setCurrentUser(user);
      setIsSuperAdmin(user.role === 'superadmin');
    }
  }, []);

  // Add cache-busting timestamp to all fetches
  const fetchCompanies = async () => {
    try {
      const res = await apiFetch(`/api/admin/companies?t=${Date.now()}`);
      const data = await res.json();
      setCompanies(data.companies || []);
    } catch (e) {}
  };

  const fetchUsers = async () => {
    try {
      const res = await apiFetch(`/api/admin/users?t=${Date.now()}`);
      const data = await res.json();
      setUsers(data.users || []);
    } catch (e) {}
  };

  const fetchCompanyUsers = async (companyId) => {
    try {
      const res = await apiFetch(`/api/admin/company/users/${companyId}?t=${Date.now()}`);
      const data = await res.json();
      setCompanyUsers(data.users || []);
    } catch (e) {}
  };

  useEffect(() => {
    if (isSuperAdmin) {
      fetchCompanies();
      fetchUsers();
    }
  }, [isSuperAdmin]);

  const handleCompanyClick = (company) => {
    if (!isSuperAdmin) return;
    setSelectedCompany(company);
    fetchCompanyUsers(company.id);
    setActiveCompanyTab('users');
    setEditingCompany(null);
    setNewAdminEmail('');
    setNewAdminPassword('');
    setEditAdminPassword('');
  };

  const createCompany = async () => {
    if (!isSuperAdmin) {
      setError('غير مصرح به - فقط السوبر أدمن');
      return;
    }
    setError('');
    if (!companyForm.name || !companyForm.email || !companyForm.admin_email) {
      setError('Veuillez remplir tous les champs');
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
        setSuccess('Entreprise créée avec succès!');
        setShowCompanyForm(false);
        setCompanyForm({ name: '', email: '', plan: 'basic', admin_name: '', admin_email: '', admin_password: '' });
        fetchCompanies();
        fetchUsers();
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Erreur');
      }
    } catch (e) {
      setError('Erreur serveur');
    }
    setLoading(false);
  };

  const createUserInCompany = async () => {
    if (!userForm.name || !userForm.email) {
      setError('Veuillez remplir nom et email');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/company/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...userForm,
          company_id: selectedCompany?.id || userForm.company_id
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Utilisateur créé!');
        setShowUserForm(false);
        setUserForm({ name: '', email: '', password: '', role: 'viewer', company_id: '' });
        if (selectedCompany) {
          fetchCompanyUsers(selectedCompany.id);
        }
        fetchUsers();
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message);
      }
    } catch (e) {
      setError('Erreur serveur');
    }
    setLoading(false);
  };

  const updateUser = async () => {
    if (!editingUser) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/user/${editingUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingUser)
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Utilisateur modifié!');
        setEditingUser(null);
        if (selectedCompany) fetchCompanyUsers(selectedCompany.id);
        fetchUsers();
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (e) {}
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
        setSuccess('Entreprise modifiée!');
        setEditingCompany(null);
        fetchCompanies();
        if (selectedCompany) {
          setSelectedCompany({ ...selectedCompany, ...editingCompany });
        }
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (e) {}
    setLoading(false);
  };

  // Update only the admin password for the company being edited
  const updateAdminPasswordFromCompany = async () => {
    if (!editingCompany) return;
    const adminUser = companyUsers.find(u => u.role === 'admin');
    if (!adminUser) {
      setError('No admin user found for this company');
      return;
    }
    if (!editAdminPassword) {
      setError('Please enter a new password');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/user/${adminUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: editAdminPassword })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Admin password updated successfully!');
        setEditAdminPassword('');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Update failed');
      }
    } catch (e) {
      setError('Server error');
    }
    setLoading(false);
  };

  const deleteUser = async (userId) => {
    if (!window.confirm('Supprimer cet utilisateur ?')) return;
    try {
      const res = await apiFetch(`/api/admin/user/${userId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Utilisateur supprimé!');
        if (selectedCompany) fetchCompanyUsers(selectedCompany.id);
        fetchUsers();
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (e) {}
  };

  const deleteCompany = async (companyId, companyName) => {
    if (!isSuperAdmin) return;
    if (!window.confirm(`Supprimer ${companyName} et tous ses utilisateurs ?`)) return;
    try {
      const res = await apiFetch(`/api/admin/company/${companyId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Entreprise supprimée!');
        setSelectedCompany(null);
        fetchCompanies();
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (e) {}
  };

  const extendSubscription = async (companyId, months) => {
    if (!isSuperAdmin) return;
    try {
      const res = await apiFetch(`/api/admin/company/${companyId}/extend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ months })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(`Abonnement étendu jusqu'au ${data.new_end_date?.slice(0, 10)}`);
        fetchCompanies();
        if (selectedCompany && selectedCompany.id === companyId) {
          const updatedCompany = companies.find(c => c.id === companyId);
          if (updatedCompany) setSelectedCompany(updatedCompany);
        }
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (e) {}
  };

  const toggleCompany = async (companyId) => {
    if (!isSuperAdmin) return;
    try {
      const res = await apiFetch(`/api/admin/company/${companyId}/toggle`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.active ? 'Entreprise activée' : 'Entreprise désactivée');
        fetchCompanies();
        if (selectedCompany && selectedCompany.id === companyId) {
          setSelectedCompany({ ...selectedCompany, active: data.active });
        }
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (e) {}
  };

  // Update company admin credentials (email + password) from the Settings tab
  const updateAdminCredentials = async () => {
    if (!selectedCompany) return;
    const adminUser = companyUsers.find(u => u.role === 'admin');
    if (!adminUser) {
      setError('No admin user found for this company');
      return;
    }
    if (!newAdminEmail && !newAdminPassword) {
      setError('Enter new email or password');
      return;
    }
    const updateData = {};
    if (newAdminEmail) updateData.email = newAdminEmail;
    if (newAdminPassword) updateData.password = newAdminPassword;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/user/${adminUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Admin credentials updated!');
        setNewAdminEmail('');
        setNewAdminPassword('');
        fetchCompanyUsers(selectedCompany.id);
        fetchUsers();
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.message || 'Update failed');
      }
    } catch (e) {
      setError('Server error');
    }
    setLoading(false);
  };

  const getPlanColor = (plan) => {
    if (plan === 'enterprise') return '#a855f7';
    if (plan === 'pro') return '#0ea5e9';
    return '#00ff88';
  };

  const getRoleColor = (role) => {
    if (role === 'superadmin') return '#ef4444';
    if (role === 'admin') return '#f59e0b';
    return '#0ea5e9';
  };

  const getDaysLeft = (endDate) => {
    if (!endDate) return 0;
    const end = new Date(endDate);
    const now = new Date();
    return Math.ceil((end - now) / (1000 * 60 * 60 * 24));
  };

  if (!isSuperAdmin && currentUser) {
    return (
      <div style={s.overlay} onClick={onClose}>
        <div style={s.panel} onClick={e => e.stopPropagation()}>
          <div style={s.header}>
            <div style={s.headerLeft}>
              <div style={s.headerIcon}><Shield size={20} color="#f59e0b" /></div>
              <div>
                <div style={s.headerTitle}>Accès limité</div>
                <div style={s.headerSub}>Vous n'avez pas les droits d'administration</div>
              </div>
            </div>
            <button style={s.closeBtn} onClick={onClose}><X size={18} /></button>
          </div>
          <div style={s.restrictedContent}>
            <AlertCircle size={48} color="#f59e0b" />
            <p>Seul le Super Administrateur peut gérer les entreprises.</p>
            <button style={s.closeRestrictedBtn} onClick={onClose}>Fermer</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.panel} onClick={e => e.stopPropagation()}>
        <div style={s.header}>
          <div style={s.headerLeft}>
            <div style={s.headerIcon}><Shield size={20} color="#00ff88" /></div>
            <div>
              <div style={s.headerTitle}>Admin Panel - Super Admin</div>
              <div style={s.headerSub}>Gestion complète des entreprises et utilisateurs</div>
            </div>
          </div>
          <button style={s.closeBtn} onClick={onClose}><X size={18} /></button>
        </div>

        {success && <div style={s.success}><CheckCircle size={16} color="#00ff88" />{success}</div>}
        {error && <div style={s.errorMsg}><span>⚠</span> {error}</div>}

        <div style={s.actionsBar}>
          <button style={s.addCompanyBtn} onClick={() => setShowCompanyForm(!showCompanyForm)}>
            <Plus size={14} /> Nouvelle Entreprise
          </button>
        </div>

        {showCompanyForm && (
          <div style={s.form}>
            <div style={s.formTitle}>➕ Nouvelle Entreprise</div>
            <div style={s.formGrid}>
              <div style={s.field}>
                <label style={s.lbl}>Nom entreprise *</label>
                <input style={s.inp} placeholder="Ex: PME Alger" value={companyForm.name} onChange={e => setCompanyForm({ ...companyForm, name: e.target.value })} />
              </div>
              <div style={s.field}>
                <label style={s.lbl}>Email entreprise *</label>
                <input style={s.inp} placeholder="contact@entreprise.dz" value={companyForm.email} onChange={e => setCompanyForm({ ...companyForm, email: e.target.value })} />
              </div>
              <div style={s.field}>
                <label style={s.lbl}>Plan</label>
                <select style={s.inp} value={companyForm.plan} onChange={e => setCompanyForm({ ...companyForm, plan: e.target.value })}>
                  <option value="basic">Basic - 8000 DA/mois</option>
                  <option value="pro">Pro - 14000 DA/mois</option>
                  <option value="enterprise">Enterprise - 30000 DA/mois</option>
                </select>
              </div>
              <div style={s.field}>
                <label style={s.lbl}>Nom Admin</label>
                <input style={s.inp} placeholder="Nom administrateur" value={companyForm.admin_name} onChange={e => setCompanyForm({ ...companyForm, admin_name: e.target.value })} />
              </div>
              <div style={s.field}>
                <label style={s.lbl}>Email Admin *</label>
                <input style={s.inp} placeholder="admin@entreprise.dz" value={companyForm.admin_email} onChange={e => setCompanyForm({ ...companyForm, admin_email: e.target.value })} />
              </div>
              <div style={s.field}>
                <label style={s.lbl}>Mot de passe Admin</label>
                <input style={s.inp} type="password" placeholder="••••••••" value={companyForm.admin_password} onChange={e => setCompanyForm({ ...companyForm, admin_password: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button style={s.submitBtn} onClick={createCompany} disabled={loading}>{loading ? 'Création...' : 'Créer'}</button>
              <button style={s.cancelBtn} onClick={() => setShowCompanyForm(false)}>Annuler</button>
            </div>
          </div>
        )}

        {/* Deux colonnes: Liste des entreprises à gauche, détails à droite */}
        <div style={s.twoColumns}>
          {/* Colonne gauche - Liste des entreprises */}
          <div style={s.companiesList}>
            <div style={s.listTitle}>
              <Building size={14} color="#00ff88" />
              Entreprises ({companies.length})
            </div>
            <div style={s.companiesScroll}>
              {companies.map((c) => (
                <div key={c.id} 
                  style={{ ...s.companyCard, borderColor: selectedCompany?.id === c.id ? '#00ff88' : '#21262d', background: selectedCompany?.id === c.id ? 'rgba(0,255,136,0.05)' : '#161b22' }}
                  onClick={() => handleCompanyClick(c)}>
                  <div style={s.companyHeader}>
                    <div style={{ ...s.planBadge, background: getPlanColor(c.plan) + '15', color: getPlanColor(c.plan), borderColor: getPlanColor(c.plan) + '40' }}>
                      {c.plan.toUpperCase()}
                    </div>
                    <div style={{ ...s.activeBadge, background: c.active ? 'rgba(0,255,136,0.1)' : 'rgba(239,68,68,0.1)', color: c.active ? '#00ff88' : '#ef4444' }}>
                      {c.active ? 'Actif' : 'Inactif'}
                    </div>
                  </div>
                  <div style={s.companyName}>{c.name}</div>
                  <div style={s.companyEmail}>{c.email}</div>
                  <div style={s.companyStats}>
                    <span>👥 {c.users_count} users</span>
                    <span>⚠️ {c.threats_count}</span>
                  </div>
                  <div style={s.subscriptionInfoMini}>
                    <Calendar size={10} color="#7d8590" />
                    <span style={{ color: getDaysLeft(c.subscription_end) < 7 ? '#ef4444' : '#00ff88', fontSize: 10 }}>
                      {getDaysLeft(c.subscription_end)}j
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Colonne droite - Détails de l'entreprise sélectionnée */}
          <div style={s.companyDetails}>
            {selectedCompany ? (
              <>
                <div style={s.detailsHeader}>
                  <div style={s.detailsTitle}>
                    <Building size={18} color="#00ff88" />
                    {selectedCompany.name}
                  </div>
                  <div style={s.detailsActions}>
                    <button style={s.editCompanyBtn} onClick={() => setEditingCompany(selectedCompany)}>
                      <Edit2 size={14} /> Modifier
                    </button>
                    <button style={s.deleteCompanyBtnDetail} onClick={() => deleteCompany(selectedCompany.id, selectedCompany.name)}>
                      <Trash2 size={14} /> Supprimer
                    </button>
                  </div>
                </div>

                {/* Onglets */}
                <div style={s.tabsContainer}>
                  <button 
                    style={{ ...s.tabBtn, background: activeCompanyTab === 'users' ? 'rgba(0,255,136,0.1)' : 'transparent', borderBottom: activeCompanyTab === 'users' ? '2px solid #00ff88' : 'none', color: activeCompanyTab === 'users' ? '#00ff88' : '#7d8590' }}
                    onClick={() => setActiveCompanyTab('users')}>
                    <Users size={14} /> Utilisateurs
                  </button>
                  <button 
                    style={{ ...s.tabBtn, background: activeCompanyTab === 'subscription' ? 'rgba(0,255,136,0.1)' : 'transparent', borderBottom: activeCompanyTab === 'subscription' ? '2px solid #00ff88' : 'none', color: activeCompanyTab === 'subscription' ? '#00ff88' : '#7d8590' }}
                    onClick={() => setActiveCompanyTab('subscription')}>
                    <CreditCard size={14} /> Abonnement
                  </button>
                  <button 
                    style={{ ...s.tabBtn, background: activeCompanyTab === 'settings' ? 'rgba(0,255,136,0.1)' : 'transparent', borderBottom: activeCompanyTab === 'settings' ? '2px solid #00ff88' : 'none', color: activeCompanyTab === 'settings' ? '#00ff88' : '#7d8590' }}
                    onClick={() => setActiveCompanyTab('settings')}>
                    <Settings size={14} /> Paramètres
                  </button>
                </div>

                {/* Onglet Utilisateurs */}
                {activeCompanyTab === 'users' && (
                  <div style={s.tabContent}>
                    <div style={s.sectionHeader}>
                      <div style={s.sectionTitle}>
                        <User size={14} color="#00ff88" />
                        Utilisateurs ({companyUsers.length})
                      </div>
                      <button style={s.addUserBtn} onClick={() => setShowUserForm(true)}>
                        <Plus size={12} /> Ajouter
                      </button>
                    </div>

                    {showUserForm && (
                      <div style={s.smallForm}>
                        <div style={s.smallFormGrid}>
                          <input style={s.smallInp} placeholder="Nom" value={userForm.name} onChange={e => setUserForm({ ...userForm, name: e.target.value })} />
                          <input style={s.smallInp} placeholder="Email" value={userForm.email} onChange={e => setUserForm({ ...userForm, email: e.target.value })} />
                          <input style={s.smallInp} type="password" placeholder="Mot de passe" value={userForm.password} onChange={e => setUserForm({ ...userForm, password: e.target.value })} />
                          <select style={s.smallInp} value={userForm.role} onChange={e => setUserForm({ ...userForm, role: e.target.value })}>
                            <option value="viewer">Viewer (lecture seule)</option>
                            <option value="admin">Admin (gestion users)</option>
                          </select>
                          <button style={s.smallSubmit} onClick={createUserInCompany}>Créer</button>
                          <button style={s.smallCancel} onClick={() => setShowUserForm(false)}>Annuler</button>
                        </div>
                      </div>
                    )}

                    <div style={s.usersScroll}>
                      {companyUsers.length === 0 ? (
                        <div style={s.emptyUsers}>Aucun utilisateur</div>
                      ) : (
                        companyUsers.map(u => (
                          <div key={u.id} style={s.userRow}>
                            {editingUser?.id === u.id ? (
                              <div style={s.editRow}>
                                <input style={s.editInp} value={editingUser.name} onChange={e => setEditingUser({ ...editingUser, name: e.target.value })} placeholder="Nom" />
                                <input style={s.editInp} value={editingUser.email} onChange={e => setEditingUser({ ...editingUser, email: e.target.value })} placeholder="Email" />
                                <input style={s.editInp} type="password" placeholder="Nouveau mdp" onChange={e => setEditingUser({ ...editingUser, password: e.target.value })} />
                                <select style={s.editInp} value={editingUser.role} onChange={e => setEditingUser({ ...editingUser, role: e.target.value })}>
                                  <option value="viewer">Viewer</option>
                                  <option value="admin">Admin</option>
                                </select>
                                <button style={s.saveBtn} onClick={updateUser}>💾</button>
                                <button style={s.cancelEditBtn} onClick={() => setEditingUser(null)}>✖</button>
                              </div>
                            ) : (
                              <>
                                <div style={s.userAvatar}>{u.name.slice(0, 2).toUpperCase()}</div>
                                <div style={{ flex: 1 }}>
                                  <div style={s.userName}>{u.name}</div>
                                  <div style={s.userEmail}>{u.email}</div>
                                </div>
                                <div style={{ ...s.roleBadge, background: getRoleColor(u.role) + '15', color: getRoleColor(u.role) }}>
                                  {u.role}
                                </div>
                                <div style={s.userActions}>
                                  <button style={s.actionIcon} onClick={() => setEditingUser(u)}>✏️</button>
                                  <button style={{ ...s.actionIcon, color: '#ef4444' }} onClick={() => deleteUser(u.id)}>🗑️</button>
                                </div>
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Onglet Abonnement */}
                {activeCompanyTab === 'subscription' && (
                  <div style={s.tabContent}>
                    <div style={s.subscriptionCard}>
                      <div style={s.subscriptionRow}>
                        <span style={s.subscriptionLabel}>Plan actuel</span>
                        <span style={{ ...s.subscriptionValue, color: getPlanColor(selectedCompany.plan) }}>
                          {selectedCompany.plan.toUpperCase()} 
                          {selectedCompany.plan === 'basic' ? ' - 8000 DA/mois' : selectedCompany.plan === 'pro' ? ' - 14000 DA/mois' : ' - 30000 DA/mois'}
                        </span>
                      </div>
                      <div style={s.subscriptionRow}>
                        <span style={s.subscriptionLabel}>Date d'expiration</span>
                        <span style={s.subscriptionValue}>{selectedCompany.subscription_end?.slice(0, 10)}</span>
                      </div>
                      <div style={s.subscriptionRow}>
                        <span style={s.subscriptionLabel}>Jours restants</span>
                        <span style={{ ...s.subscriptionValue, color: getDaysLeft(selectedCompany.subscription_end) < 7 ? '#ef4444' : '#00ff88' }}>
                          {getDaysLeft(selectedCompany.subscription_end)} jours
                        </span>
                      </div>
                      <div style={s.subscriptionRow}>
                        <span style={s.subscriptionLabel}>Statut</span>
                        <span style={{ ...s.subscriptionValue, color: selectedCompany.active ? '#00ff88' : '#ef4444' }}>
                          {selectedCompany.active ? 'Actif' : 'Désactivé'}
                        </span>
                      </div>
                      <div style={s.extendActions}>
                        <button style={s.extendBtnLarge} onClick={() => extendSubscription(selectedCompany.id, 1)}>➕ +1 Mois</button>
                        <button style={s.extendBtnLarge} onClick={() => extendSubscription(selectedCompany.id, 3)}>➕ +3 Mois</button>
                        <button style={s.extendBtnLarge} onClick={() => extendSubscription(selectedCompany.id, 6)}>➕ +6 Mois</button>
                        <button style={s.extendBtnLarge} onClick={() => extendSubscription(selectedCompany.id, 12)}>➕ +12 Mois</button>
                      </div>
                      <button style={s.toggleCompanyBtn} onClick={() => toggleCompany(selectedCompany.id)}>
                        {selectedCompany.active ? '❌ Désactiver l\'entreprise' : '✅ Activer l\'entreprise'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Onglet Paramètres - MODIFIED: added admin credentials update */}
                {activeCompanyTab === 'settings' && (
                  <div style={s.tabContent}>
                    {editingCompany ? (
                      <div style={s.editCompanyForm}>
                        <div style={s.formTitle}>Modifier {selectedCompany.name}</div>
                        <div style={s.formGrid}>
                          <div style={s.field}>
                            <label style={s.lbl}>Nom entreprise</label>
                            <input style={s.inp} value={editingCompany.name} onChange={e => setEditingCompany({ ...editingCompany, name: e.target.value })} />
                          </div>
                          <div style={s.field}>
                            <label style={s.lbl}>Email</label>
                            <input style={s.inp} value={editingCompany.email} onChange={e => setEditingCompany({ ...editingCompany, email: e.target.value })} />
                          </div>
                          <div style={s.field}>
                            <label style={s.lbl}>Plan</label>
                            <select style={s.inp} value={editingCompany.plan} onChange={e => setEditingCompany({ ...editingCompany, plan: e.target.value })}>
                              <option value="basic">Basic</option><option value="pro">Pro</option><option value="enterprise">Enterprise</option>
                            </select>
                          </div>
                          {/* NEW FIELD: Change admin password directly from here */}
                          <div style={s.field}>
                            <label style={s.lbl}>New Admin Password (optional)</label>
                            <input 
                              style={s.inp} 
                              type="password" 
                              placeholder="Enter new password for company admin" 
                              value={editAdminPassword} 
                              onChange={e => setEditAdminPassword(e.target.value)} 
                            />
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                          <button style={s.submitBtn} onClick={updateCompany}>Sauvegarder infos entreprise</button>
                          <button 
                            style={s.smallSubmit} 
                            onClick={updateAdminPasswordFromCompany} 
                            disabled={loading}
                          >
                            {loading ? 'Updating...' : 'Update Admin Password'}
                          </button>
                          <button style={s.cancelBtn} onClick={() => setEditingCompany(null)}>Annuler</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={s.settingsInfo}>
                          <p>Cliquez sur "Modifier" pour changer les informations de l'entreprise.</p>
                          <ul style={s.settingsList}>
                            <li>📧 Email de contact</li>
                            <li>🏷️ Nom de l'entreprise</li>
                            <li>📊 Plan d'abonnement</li>
                          </ul>
                        </div>
                        {/* NEW: Admin credentials update section */}
                        <div style={s.adminCredentialsSection}>
                          <div style={s.sectionTitle}>
                            <Key size={14} color="#00ff88" />
                            Admin Account Credentials
                          </div>
                          <div style={s.adminCredForm}>
                            <input
                              type="email"
                              placeholder="New admin email"
                              style={s.adminCredInput}
                              value={newAdminEmail}
                              onChange={(e) => setNewAdminEmail(e.target.value)}
                            />
                            <input
                              type="password"
                              placeholder="New password"
                              style={s.adminCredInput}
                              value={newAdminPassword}
                              onChange={(e) => setNewAdminPassword(e.target.value)}
                            />
                            <button
                              style={s.adminCredBtn}
                              onClick={updateAdminCredentials}
                              disabled={loading}
                            >
                              {loading ? 'Updating...' : 'Update Admin Login'}
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div style={s.noSelection}>
                <Building size={48} color="#7d8590" opacity={0.3} />
                <p>Sélectionnez une entreprise pour la gérer</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  panel: { width: 1100, maxHeight: '85vh', background: '#0d1117', border: '1px solid #21262d', borderRadius: 20, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 30px 80px rgba(0,0,0,0.5)' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #21262d', flexShrink: 0 },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 12 },
  headerIcon: { width: 40, height: 40, borderRadius: 10, background: 'rgba(0,255,136,0.1)', border: '1px solid rgba(0,255,136,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#e6edf3', fontSize: 16, fontWeight: 700 },
  headerSub: { color: '#7d8590', fontSize: 12, marginTop: 2 },
  closeBtn: { background: 'rgba(255,255,255,0.05)', border: '1px solid #21262d', borderRadius: 8, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#7d8590' },
  success: { display: 'flex', alignItems: 'center', gap: 8, margin: '12px 24px 0', background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: 8, padding: '10px 14px', color: '#00ff88', fontSize: 13 },
  errorMsg: { display: 'flex', alignItems: 'center', gap: 8, margin: '12px 24px 0', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '10px 14px', color: '#ef4444', fontSize: 13 },
  restrictedContent: { textAlign: 'center', padding: '60px 20px', color: '#e6edf3' },
  closeRestrictedBtn: { marginTop: 20, background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '10px 24px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  actionsBar: { padding: '16px 24px', borderBottom: '1px solid #21262d', flexShrink: 0 },
  addCompanyBtn: { background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '8px 18px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 },
  form: { margin: '0 24px 20px', background: '#161b22', border: '1px solid #21262d', borderRadius: 12, padding: '16px 20px', flexShrink: 0 },
  formTitle: { color: '#e6edf3', fontSize: 14, fontWeight: 700, marginBottom: 14 },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 12 },
  field: { display: 'flex', flexDirection: 'column', gap: 5 },
  lbl: { color: '#7d8590', fontSize: 11, fontWeight: 600 },
  inp: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 8, padding: '9px 12px', color: '#e6edf3', fontSize: 13, fontFamily: 'inherit', outline: 'none' },
  submitBtn: { background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 8, padding: '10px 20px', color: '#030712', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  cancelBtn: { background: 'rgba(255,255,255,0.05)', border: '1px solid #21262d', borderRadius: 8, padding: '10px 20px', color: '#7d8590', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  twoColumns: { display: 'flex', flex: 1, overflow: 'hidden', padding: '20px 24px', gap: 20 },
  companiesList: { width: '35%', display: 'flex', flexDirection: 'column', background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, overflow: 'hidden' },
  listTitle: { display: 'flex', alignItems: 'center', gap: 8, color: '#e6edf3', fontSize: 14, fontWeight: 600, padding: '14px 16px', borderBottom: '1px solid #21262d' },
  companiesScroll: { flex: 1, overflowY: 'auto', padding: '12px' },
  companyCard: { padding: '12px', borderRadius: 10, marginBottom: 8, cursor: 'pointer', transition: 'all 0.2s', border: '1px solid' },
  companyHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: 6 },
  planBadge: { fontSize: 9, fontWeight: 800, border: '1px solid', borderRadius: 4, padding: '2px 6px' },
  activeBadge: { fontSize: 9, fontWeight: 700, borderRadius: 4, padding: '2px 8px' },
  companyName: { color: '#e6edf3', fontSize: 13, fontWeight: 700, marginBottom: 2 },
  companyEmail: { color: '#7d8590', fontSize: 10, marginBottom: 6 },
  companyStats: { display: 'flex', gap: 8, fontSize: 10, color: '#7d8590', marginBottom: 6 },
  subscriptionInfoMini: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#7d8590', paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.05)' },
  companyDetails: { flex: 1, display: 'flex', flexDirection: 'column', background: '#0d1117', border: '1px solid #21262d', borderRadius: 12, overflow: 'hidden' },
  detailsHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderBottom: '1px solid #21262d' },
  detailsTitle: { display: 'flex', alignItems: 'center', gap: 8, color: '#e6edf3', fontSize: 16, fontWeight: 700 },
  detailsActions: { display: 'flex', gap: 8 },
  editCompanyBtn: { background: 'rgba(0,255,136,0.1)', border: '1px solid rgba(0,255,136,0.3)', borderRadius: 6, padding: '5px 12px', color: '#00ff88', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 },
  deleteCompanyBtnDetail: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 6, padding: '5px 12px', color: '#ef4444', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 },
  tabsContainer: { display: 'flex', gap: 0, padding: '0 20px', borderBottom: '1px solid #21262d', flexShrink: 0 },
  tabBtn: { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer', border: 'none', background: 'transparent', transition: 'all 0.2s' },
  tabContent: { flex: 1, overflowY: 'auto', padding: '16px 20px' },
  sectionHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 6, color: '#e6edf3', fontSize: 13, fontWeight: 600 },
  addUserBtn: { display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(0,255,136,0.1)', border: '1px solid rgba(0,255,136,0.3)', borderRadius: 6, padding: '5px 12px', color: '#00ff88', fontSize: 11, fontWeight: 600, cursor: 'pointer' },
  smallForm: { background: '#161b22', borderRadius: 10, padding: '12px', marginBottom: 16 },
  smallFormGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto auto', gap: 8, alignItems: 'center' },
  smallInp: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 6, padding: '7px 10px', color: '#e6edf3', fontSize: 11, fontFamily: 'inherit', outline: 'none' },
  smallSubmit: { background: 'linear-gradient(135deg,#00ff88,#00cc6a)', border: 'none', borderRadius: 6, padding: '7px 14px', color: '#030712', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  smallCancel: { background: 'rgba(255,255,255,0.05)', border: '1px solid #21262d', borderRadius: 6, padding: '7px 14px', color: '#7d8590', fontSize: 11, fontWeight: 600, cursor: 'pointer' },
  usersScroll: { maxHeight: '350px', overflowY: 'auto' },
  userRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' },
  userAvatar: { width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg,#00ff88,#0ea5e9)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontWeight: 700, fontSize: 11, flexShrink: 0 },
  userName: { color: '#e6edf3', fontSize: 12, fontWeight: 600 },
  userEmail: { color: '#7d8590', fontSize: 10, marginTop: 1 },
  roleBadge: { fontSize: 9, fontWeight: 700, borderRadius: 4, padding: '2px 8px', flexShrink: 0 },
  userActions: { display: 'flex', gap: 4 },
  actionIcon: { background: 'rgba(255,255,255,0.05)', border: '1px solid #21262d', borderRadius: 5, padding: '4px 8px', fontSize: 11, cursor: 'pointer', color: '#7d8590' },
  editRow: { display: 'flex', gap: 6, alignItems: 'center', width: '100%', flexWrap: 'wrap' },
  editInp: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 5, padding: '5px 8px', color: '#e6edf3', fontSize: 11, fontFamily: 'inherit', outline: 'none', flex: 1, minWidth: 80 },
  saveBtn: { background: '#00ff88', border: 'none', borderRadius: 5, padding: '5px 10px', color: '#030712', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  cancelEditBtn: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 5, padding: '5px 10px', color: '#ef4444', fontSize: 11, cursor: 'pointer' },
  emptyUsers: { textAlign: 'center', padding: '40px 0', color: '#7d8590', fontSize: 12 },
  noSelection: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, color: '#7d8590' },
  subscriptionCard: { background: '#161b22', borderRadius: 12, padding: '20px' },
  subscriptionRow: { display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' },
  subscriptionLabel: { color: '#7d8590', fontSize: 13 },
  subscriptionValue: { color: '#e6edf3', fontSize: 13, fontWeight: 600 },
  extendActions: { display: 'flex', gap: 10, marginTop: 20, marginBottom: 20, flexWrap: 'wrap' },
  extendBtnLarge: { background: 'rgba(0,255,136,0.1)', border: '1px solid rgba(0,255,136,0.3)', borderRadius: 8, padding: '10px 16px', color: '#00ff88', fontSize: 13, cursor: 'pointer' },
  toggleCompanyBtn: { background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, padding: '10px 16px', color: '#f59e0b', fontSize: 13, cursor: 'pointer', width: '100%' },
  editCompanyForm: { background: '#161b22', borderRadius: 12, padding: '20px' },
  settingsInfo: { textAlign: 'center', padding: '40px 20px', color: '#7d8590' },
  settingsList: { textAlign: 'left', display: 'inline-block', marginTop: 16, color: '#7d8590', fontSize: 13, lineHeight: '1.8' },
  adminCredentialsSection: { marginTop: 24, paddingTop: 16, borderTop: '1px solid #21262d' },
  adminCredForm: { display: 'flex', gap: 10, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' },
  adminCredInput: { background: '#0d1117', border: '1px solid #21262d', borderRadius: 6, padding: '8px 12px', color: '#e6edf3', fontSize: 12, flex: 1, minWidth: 150, outline: 'none' },
  adminCredBtn: { background: 'linear-gradient(135deg, #8b5cf6, #06b6d4)', border: 'none', borderRadius: 6, padding: '8px 16px', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
};
