import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { Activity, Users, Target, TrendingUp, LogOut, Plus, RefreshCw, Trash2 } from 'lucide-react';

const levels = ['OJT', 'PRO', 'ELIT'];
const today = new Date().toISOString().slice(0, 10);

function BrandLogo({ compact = false }) {
  return <div className={compact ? 'brand-logo compact' : 'brand-logo'}>
    <svg viewBox="0 0 64 54" role="img" aria-label="XL Home WiFi icon">
      <path d="M7 18 Q32 -3 57 18" fill="none" stroke="#60a5fa" strokeWidth="5" strokeLinecap="round"/>
      <path d="M15 27 Q32 12 49 27" fill="none" stroke="#3b82f6" strokeWidth="5" strokeLinecap="round"/>
      <path d="M23 36 Q32 28 41 36" fill="none" stroke="#93c5fd" strokeWidth="5" strokeLinecap="round"/>
      <circle cx="32" cy="46" r="4.5" fill="#93c5fd"/>
    </svg>
    <span><strong>SALES MONITORING</strong><small>XL HOME GARUT</small></span>
  </div>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [spv, setSpv] = useState([]);
  const [ae, setAe] = useState([]);
  const [entries, setEntries] = useState([]);
  const [targets, setTargets] = useState([]);
  const [tab, setTab] = useState('dashboard');
  const [spvForm, setSpvForm] = useState({ name: '' });
const [editingSpvId, setEditingSpvId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ spv_id: '', name: '', level: 'PRO' });
  const [editingAeId, setEditingAeId] = useState(null);
  const [sale, setSale] = useState({ ae_id: '', sales_date: today, so_count: 1, product_type: 'FTTH', customer_name: '', notes: '' });
  const [editingSaleId, setEditingSaleId] = useState(null);
  const [previousSale, setPreviousSale] = useState({ ae_id: '', sales_date: '', so_count: 1, product_type: 'FTTH', customer_name: '', notes: '' });
  const [targetDrafts, setTargetDrafts] = useState({});
  const [accounts, setAccounts] = useState([]);
  const [signupRequests, setSignupRequests] = useState([]);
  const [showSignup, setShowSignup] = useState(false);
  const [signupForm, setSignupForm] = useState({ username: '', password: '', spv_id: '' });
  const [accountForm, setAccountForm] = useState({ username: '', password: '', spv_id: '' });
  const [passwordChange, setPasswordChange] = useState({ current: '', next: '', confirm: '' });
  const [resetAccount, setResetAccount] = useState(null);
  const [resetPassword, setResetPassword] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadData(); else if (supabase) supabase.from('spv').select('id,name').order('name').then(({data}) => setSpv(data || [])); }, [session]);

  async function loadData() {
    if (!supabase || !session?.user?.id) return;
    setLoading(true); setMessage('');
    const { data: userProfile, error: profileError } = await supabase
      .from('user_profiles').select('user_id, role, spv_id').eq('user_id', session.user.id).maybeSingle();
    if (profileError || !userProfile) {
      setProfile(null);
      setMessage('Akun ini belum memiliki hak akses. Hubungi Admin untuk mengaktifkan akun.');
      setLoading(false);
      return;
    }
    setProfile(userProfile);
    if (userProfile.role === 'spv') setTab('dashboard');
    const aeQuery = supabase.from('ae').select('*, spv(name)').eq('is_active', true).order('name');
    // SPV hanya memuat AE dari timnya; RLS tetap menjadi lapisan pembatas akses di database.
    if (userProfile.role === 'spv' && userProfile.spv_id) aeQuery.eq('spv_id', userProfile.spv_id);
    const results = await Promise.all([
      supabase.from('spv').select('*').order('name'),
      aeQuery,
      supabase.from('sales_entries').select('*, ae(name, level, spv_id)').order('sales_date', { ascending: false }).limit(500),
      supabase.from('monthly_targets').select('*')
    ]);
    const error = results.find(x => x.error)?.error;
    if (error) setMessage(error.message);
    else {
      setSpv(results[0].data || []); setAe(results[1].data || []);
      setEntries(results[2].data || []); setTargets(results[3].data || []);
      if (!form.spv_id && results[0].data?.[0]) setForm(f => ({ ...f, spv_id: results[0].data[0].id }));
      if (!sale.ae_id && results[1].data?.[0]) setSale(f => ({ ...f, ae_id: results[1].data[0].id }));
    }
    setLoading(false);
    if (userProfile.role === 'admin') loadAccounts();
  }

  async function loadAccounts() {
    const { data, error } = await supabase.functions.invoke('manage-spv-accounts', { method: 'GET' });
    if (error || data?.error) {
      console.warn('Akun SPV tidak dapat dimuat:', data?.error || error);
      return;
    }
    setAccounts(data?.accounts || []); setSignupRequests(data?.requests || []);
  }


  async function changeOwnPassword(e) {
    e.preventDefault(); setMessage('');
    if (passwordChange.next.length < 8) { setMessage('Password baru minimal 8 karakter.'); return; }
    if (passwordChange.next !== passwordChange.confirm) { setMessage('Konfirmasi password baru tidak sama.'); return; }
    const { error } = await supabase.functions.invoke('change-own-password', { body: { current_password: passwordChange.current, new_password: passwordChange.next } });
    if (error) { setMessage(error.message || 'Password gagal diubah. Periksa password saat ini.'); return; }
    setPasswordChange({ current: '', next: '', confirm: '' });
    setMessage('Password akun berhasil diubah. Gunakan password baru saat login berikutnya.');
  }

  async function resetSpvPassword(e) {
    e.preventDefault(); setMessage('');
    if (!resetAccount || resetPassword.length < 8) { setMessage('Password baru minimal 8 karakter.'); return; }
    const { data, error } = await supabase.functions.invoke('manage-spv-accounts', {
      body: { action: 'reset_password', user_id: resetAccount.user_id, password: resetPassword }
    });
    if (error || data?.error) { setMessage(data?.error || 'Reset password gagal.'); return; }
    setMessage('Password akun ' + resetAccount.username + ' berhasil direset.');
    setResetAccount(null); setResetPassword('');
  }

  async function createSpvAccount(e) {
    e.preventDefault();
    setMessage('');
    const { data, error } = await supabase.functions.invoke('manage-spv-accounts', {
      body: accountForm
    });
    if (error || data?.error) {
      setMessage(data?.error || 'Gagal membuat akun SPV. Silakan coba lagi.');
      return;
    }
    setMessage('Akun ' + data.username + ' berhasil dibuat untuk tim ' + data.spv_name + '.');
    setAccountForm({ username: '', password: '', spv_id: '' });
    await loadAccounts();
  }

  async function saveSPV(e) {
  e.preventDefault();
  const name = spvForm.name.trim();

  if (!name) {
    setMessage('Nama SPV wajib diisi.');
    return;
  }

  const query = editingSpvId
    ? supabase.from('spv').update({ name }).eq('id', editingSpvId)
    : supabase.from('spv').insert({ name });

  const { error } = await query;

  if (error) {
    setMessage(error.message);
  } else {
    setMessage(editingSpvId ? 'SPV berhasil diperbarui.' : 'SPV berhasil ditambahkan.');
    setSpvForm({ name: '' });
    setEditingSpvId(null);
    await loadData();
  }
}

function startEditSPV(person) {
  setEditingSpvId(person.id);
  setSpvForm({ name: person.name });
  setTab('spv');
}

  async function signIn(e) {
    e.preventDefault(); setMessage('');
    const { data, error } = await supabase.functions.invoke('username-login', { body: { username, password } });
    if (error || !data?.access_token || !data?.refresh_token) {
      setMessage(data?.error || 'Username atau password salah. Periksa kembali data login.');
      return;
    }
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token
    });
    if (sessionError) setMessage(sessionError.message);
  }
  async function registerSpv(e) {
    e.preventDefault(); setMessage('');
    const { data, error } = await supabase.functions.invoke('spv-self-register', { body: signupForm });
    if (error || data?.error) { setMessage(data?.error || 'Pendaftaran gagal. Silakan coba lagi.'); return; }
    setMessage(data?.message || 'Pendaftaran terkirim. Tunggu persetujuan Admin.');
    setSignupForm({ username: '', password: '', spv_id: '' });
    setShowSignup(false);
  }
  async function reviewSignup(requestId, action) {
    setMessage('');
    const { data, error } = await supabase.functions.invoke('manage-spv-accounts', { body: { action, request_id: requestId } });
    if (error || data?.error) { setMessage(data?.error || 'Gagal memproses pendaftaran. Silakan coba lagi.'); return; }
    setMessage(data?.message || 'Pendaftaran diproses.');
    await loadAccounts();
  }
  async function addAE(e) {
    e.preventDefault();
    const assignedSpvId = profile?.role === 'spv' ? profile.spv_id : form.spv_id;
    if (!assignedSpvId || !form.name.trim()) { setMessage('Tim SPV dan nama AE wajib diisi.'); return; }
    const { error } = await supabase.from('ae').insert({ spv_id: assignedSpvId, name: form.name.trim(), level: form.level });
    if (error) setMessage(error.message); else { setForm(f => ({ ...f, name: '' })); setMessage('AE berhasil ditambahkan.'); await loadData(); }
  }

  async function updateAE(e) {
    e.preventDefault();
    const assignedSpvId = profile?.role === 'spv' ? profile.spv_id : form.spv_id;
    if (!assignedSpvId || !form.name.trim()) { setMessage('Tim SPV dan nama AE wajib diisi.'); return; }
    let query = supabase.from('ae').update({ spv_id: assignedSpvId, name: form.name.trim(), level: form.level }).eq('id', editingAeId);
    if (profile?.role === 'spv') query = query.eq('spv_id', profile.spv_id);
    const { error } = await query;
    if (error) setMessage(error.message);
    else {
      setMessage('Data AE berhasil diperbarui.');
      setEditingAeId(null);
      setForm({ spv_id: profile?.role === 'spv' ? profile.spv_id : (spv[0]?.id || ''), name: '', level: 'PRO' });
      await loadData();
    }
  }

  function startEditAE(person) {
    if (profile?.role === 'spv' && person.spv_id !== profile.spv_id) return;
    setEditingAeId(person.id);
    setForm({ spv_id: person.spv_id, name: person.name, level: person.level });
    setTab('ae');
  }
  async function addSale(e) {
    e.preventDefault();
    const { error } = await supabase.from('sales_entries').insert({ ...sale, so_count: Number(sale.so_count), product_type: sale.product_type });
    if (error) setMessage(error.message);
    else {
      setMessage('Data SO berhasil disimpan.');
      setSale({ ae_id: ae[0]?.id || '', sales_date: today, so_count: 1, product_type: 'FTTH', customer_name: '', notes: '' });
      await loadData();
    }
  }

  async function addPreviousMonthSale(e) {
    e.preventDefault();
    if (!previousSale.sales_date || !previousSale.sales_date.startsWith(previousMonthPrefix)) {
      setMessage('Tanggal SO harus berada di bulan lalu (' + monthLabel(previousMonthPrefix) + ').');
      return;
    }
    if (!previousSale.ae_id) { setMessage('Pilih AE terlebih dahulu.'); return; }
    const { error } = await supabase.from('sales_entries').insert({ ...previousSale, so_count: Number(previousSale.so_count), product_type: previousSale.product_type });
    if (error) setMessage(error.message);
    else {
      setMessage('SO bulan lalu berhasil disimpan.');
      setPreviousSale({ ae_id: ae[0]?.id || '', sales_date: previousMonthPrefix + '-01', so_count: 1, product_type: 'FTTH', customer_name: '', notes: '' });
      await loadData();
    }
  }

  async function saveTarget(aeId) {
    const saved = targets.find(t => t.ae_id === aeId && t.target_month === monthPrefix + '-01');
    const rawValue = targetDrafts[aeId] ?? saved?.target_so;
    if (rawValue === '' || rawValue == null) { setMessage('Isi target SO terlebih dahulu.'); return; }
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value < 0) { setMessage('Target SO harus berupa angka 0 atau lebih.'); return; }
    const { error } = await supabase.from('monthly_targets').upsert(
      { ae_id: aeId, target_month: monthPrefix + '-01', target_so: value },
      { onConflict: 'ae_id,target_month' }
    );
    if (error) setMessage(error.message);
    else { setMessage('Target bulanan berhasil disimpan.'); await loadData(); }
  }

  function exportCSV(filename, rows) {
    if (!rows.length) { setMessage('Belum ada data untuk diekspor.'); return; }
    const quote = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename; link.click();
    URL.revokeObjectURL(url);
    setMessage('File export berhasil disiapkan.');
  }

  function startEditSale(entry) {
    setEditingSaleId(entry.id);
    setSale({
      ae_id: entry.ae_id || '',
      sales_date: entry.sales_date || today,
      so_count: entry.so_count ?? 1,
      product_type: entry.product_type || 'FTTH',
      customer_name: entry.customer_name || '',
      notes: entry.notes || ''
    });
    setTab('editso');
  }

  async function updateSale(e) {
    e.preventDefault();
    const { error } = await supabase.from('sales_entries').update({
      ae_id: sale.ae_id,
      sales_date: sale.sales_date,
      so_count: Number(sale.so_count),
      product_type: sale.product_type,
      customer_name: sale.customer_name,
      notes: sale.notes
    }).eq('id', editingSaleId);
    if (error) setMessage(error.message);
    else {
      setMessage('Data SO berhasil diperbarui.');
      setEditingSaleId(null);
      setSale({ ae_id: ae[0]?.id || '', sales_date: today, so_count: 1, product_type: 'FTTH', customer_name: '', notes: '' });
      await loadData();
      setTab('editso');
    }
  }

  async function deleteSale(entry) {
    const customer = entry.customer_name ? ' untuk pelanggan ' + entry.customer_name : '';
    if (!window.confirm('Hapus SO tanggal ' + entry.sales_date + customer + '? Data yang dihapus tidak dapat dikembalikan.')) return;
    const { error } = await supabase.from('sales_entries').delete().eq('id', entry.id);
    if (error) {
      setMessage(error.message || 'SO gagal dihapus. Periksa hak akses akun.');
      return;
    }
    setMessage('Data SO berhasil dihapus.');
    if (editingSaleId === entry.id) setEditingSaleId(null);
    await loadData();
  }

  const totalSO = entries.reduce((sum, x) => sum + Number(x.so_count || 0), 0);
  const monthPrefix = today.slice(0, 7);
  const previousMonthDate = new Date(Number(monthPrefix.slice(0, 4)), Number(monthPrefix.slice(5, 7)) - 2, 1);
  const previousMonthPrefix = previousMonthDate.getFullYear() + '-' + String(previousMonthDate.getMonth() + 1).padStart(2, '0');
  const monthVersusMonth = useMemo(() => {
    const current = entries.filter(x => x.sales_date?.startsWith(monthPrefix)).reduce((sum, x) => sum + Number(x.so_count || 0), 0);
    const previous = entries.filter(x => x.sales_date?.startsWith(previousMonthPrefix)).reduce((sum, x) => sum + Number(x.so_count || 0), 0);
    const difference = current - previous;
    const growth = previous > 0 ? (difference / previous) * 100 : (current > 0 ? null : 0);
    return { current, previous, difference, growth };
  }, [entries, monthPrefix, previousMonthPrefix]);
  const monthLabel = prefix => new Date(Number(prefix.slice(0, 4)), Number(prefix.slice(5, 7)) - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const monthSO = entries.filter(x => x.sales_date?.startsWith(monthPrefix)).reduce((sum, x) => sum + Number(x.so_count || 0), 0);
  const ranking = useMemo(() => ae.map(person => ({ ...person, so: entries.filter(x => x.ae_id === person.id && x.sales_date?.startsWith(monthPrefix)).reduce((s, x) => s + Number(x.so_count || 0), 0) })).sort((a,b) => b.so-a.so), [ae, entries, monthPrefix]);

  if (!supabase) return <main className="center"><section className="panel"><h1>ISP Sales Performance</h1><p>Konfigurasi Supabase belum diisi.</p><p>Buat file <code>.env</code> berdasarkan <code>.env.example</code>, lalu isi URL dan publishable key Supabase.</p></section></main>;
  if (!session) return <main className="center"><section className="panel login"><BrandLogo />{!showSignup ? <><h1>Masuk ke Dashboard</h1><p>Masuk menggunakan username dan password.</p><form onSubmit={signIn}><label>Username<input type="text" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required /></label><button className="primary">Masuk</button></form><button type="button" className="secondary signup-toggle" onClick={()=>{setShowSignup(true);setMessage('');}}>Daftar Akun SPV</button></> : <><h1>Daftar Akun SPV</h1><p>Pilih tim, buat username dan password. Akun aktif setelah disetujui Admin.</p><form onSubmit={registerSpv}><label>Tim SPV<select value={signupForm.spv_id} onChange={e=>setSignupForm({...signupForm,spv_id:e.target.value})} required><option value="">Pilih tim SPV</option>{spv.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Username<input value={signupForm.username} onChange={e=>setSignupForm({...signupForm,username:e.target.value.toLowerCase()})} minLength="3" maxLength="32" pattern="[a-z0-9._-]+" autoComplete="username" required /></label><label>Password<input type="password" value={signupForm.password} onChange={e=>setSignupForm({...signupForm,password:e.target.value})} minLength="8" maxLength="128" autoComplete="new-password" required /></label><button className="primary">Kirim Pendaftaran</button></form><button type="button" className="secondary signup-toggle" onClick={()=>{setShowSignup(false);setMessage('');}}>Kembali ke Login</button></>}{message && <p className="notice">{message}</p>}</section></main>;

  return <div className="app"><aside className="sidebar"><BrandLogo /><small>SALES MONITORING</small>{[['dashboard','Dashboard'],['ae','Data AE'],['sales','Input SO'],['previousso','Input SO Bulan Lalu'],['editso','Edit SO'],['deleteso','Hapus SO'],...(profile?.role === 'admin' ? [['spv','Data SPV'],['accounts','Akun SPV']] : []),['security','Ganti Password'],['coaching','Coaching & Solusi'],['report','Ranking'],['export','Export Data']].map(([id,label])=><button key={id} className={tab===id?'nav active':'nav'} onClick={()=>setTab(id)}>{label}</button>)}<button className="nav logout" onClick={()=>supabase.auth.signOut()}><LogOut size={16}/> Keluar</button></aside>
    <main className="content"><header><div><p className="eyebrow">XL HOME GARUT • SALES PERFORMANCE · {profile?.role === 'admin' ? 'ADMIN' : 'SPV'}</p><h1>{tab==='dashboard'?'Dashboard Monitoring':tab==='sales'?'Input Sales Order':tab==='previousso'?'Input SO Bulan Lalu':tab==='editso'?'Edit Sales Order':tab==='deleteso'?'Hapus Sales Order':tab==='ae'?'Data Account Executive':tab==='spv'?'Data SPV':tab==='accounts'?'Akun SPV':tab==='security'?'Ganti Password':tab==='export'?'Export Data':tab==='coaching'?'Coaching & Solusi':'Ranking Performa AE'}</h1>{profile?.role === 'spv' && <p className="eyebrow">TIM: {spv.find(x=>x.id===profile.spv_id)?.name || 'SPV'}</p>}</div><button className="secondary" onClick={loadData}><RefreshCw size={16}/> Refresh</button></header>
    {message && <div className="notice">{message}</div>}
    {tab==='dashboard' && <><div className="cards"><button type="button" className="stat stat-button" onClick={()=>setTab(profile?.role==='admin'?'ae':'report')} title="Klik untuk melihat data AE"><Users/><span>Total AE aktif <small>· Lihat data</small></span><strong>{ae.length}</strong></button><button type="button" className="stat stat-button" onClick={()=>setTab('editso')} title="Klik untuk melihat daftar SO bulan ini"><Target/><span>Total SO bulan ini <small>· Lihat daftar SO</small></span><strong>{monthSO}</strong></button><button type="button" className="stat stat-button" onClick={()=>setTab('editso')} title="Klik untuk melihat seluruh SO tercatat"><TrendingUp/><span>Total SO tercatat <small>· Lihat daftar SO</small></span><strong>{totalSO}</strong></button><button type="button" className="stat stat-button" onClick={()=>setTab(profile?.role==='admin'?'spv':'report')} title="Klik untuk melihat data SPV"><Activity/><span>Jumlah SPV <small>· Lihat tim</small></span><strong>{spv.length}</strong></button></div><section className="panel"><div className="section-head"><h2>Month versus Month · Sales Growth</h2><span>{monthLabel(monthPrefix)} vs {monthLabel(previousMonthPrefix)}</span></div><div className="cards"><div className="stat"><span>SO bulan ini</span><strong>{monthVersusMonth.current}</strong></div><div className="stat"><span>SO bulan lalu</span><strong>{monthVersusMonth.previous}</strong></div><div className="stat"><span>Selisih SO</span><strong>{monthVersusMonth.difference > 0 ? '+' : ''}{monthVersusMonth.difference}</strong></div><div className="stat"><span>Sales Growth</span><strong>{monthVersusMonth.growth === null ? '—' : (monthVersusMonth.growth > 0 ? '+' : '') + monthVersusMonth.growth.toFixed(1) + '%'}</strong></div></div><p>{monthVersusMonth.previous === 0 && monthVersusMonth.current > 0 ? 'Belum ada SO bulan lalu, sehingga persentase pertumbuhan belum dapat dihitung.' : monthVersusMonth.growth > 0 ? 'Sales growth meningkat dibanding bulan lalu.' : monthVersusMonth.growth < 0 ? 'Sales mengalami penurunan dibanding bulan lalu.' : 'Sales stabil dibanding bulan lalu.'}</p></section><section className="panel"><div className="section-head"><h2>Performa AE bulan ini</h2><span>{monthPrefix}</span></div><div className="table-wrap"><table><thead><tr><th>Ranking</th><th>Nama AE</th><th>Level</th><th>SPV</th><th>Total SO</th></tr></thead><tbody>{ranking.map((x,i)=><tr key={x.id}><td>#{i+1}</td><td>{x.name}</td><td><span className="pill">{x.level}</span></td><td>{x.spv?.name || '-'}</td><td><b>{x.so}</b></td></tr>)}{!ranking.length&&<tr><td colSpan="5">Belum ada data AE. Tambahkan melalui menu Data AE.</td></tr>}</tbody></table></div></section></>}
    {tab==='sales' && <section className="panel form-panel"><h2>Catat Sales Order</h2><form onSubmit={addSale}><label>Nama AE<select value={sale.ae_id} onChange={e=>setSale({...sale,ae_id:e.target.value})} required><option value="">Pilih AE</option>{ae.map(x=><option key={x.id} value={x.id}>{x.name} — {x.level}</option>)}</select></label><label>Tanggal<input type="date" value={sale.sales_date} onChange={e=>setSale({...sale,sales_date:e.target.value})} required/></label><label>Jumlah SO<input type="number" min="0" value={sale.so_count} onChange={e=>setSale({...sale,so_count:e.target.value})} required/></label><label>Jenis Produk<select value={sale.product_type} onChange={e=>setSale({...sale,product_type:e.target.value})}><option value="FTTH">FTTH</option><option value="FWA">FWA</option></select></label><label>Nama pelanggan (opsional)<input value={sale.customer_name} onChange={e=>setSale({...sale,customer_name:e.target.value})}/></label><label>Catatan (opsional)<textarea value={sale.notes} onChange={e=>setSale({...sale,notes:e.target.value})}/></label><button className="primary"><Plus size={16}/> Simpan SO</button></form></section>}
    {tab==='previousso' && <section className="panel form-panel"><div className="section-head"><h2>Input SO Bulan Lalu</h2><span>{monthLabel(previousMonthPrefix)}</span></div><p>Gunakan menu ini untuk mencatat SO periode bulan lalu. Tanggal dibatasi hanya pada bulan tersebut dan data akan masuk ke rekap serta perbandingan pertumbuhan.</p><form onSubmit={addPreviousMonthSale}><label>Nama AE<select value={previousSale.ae_id} onChange={e=>setPreviousSale({...previousSale,ae_id:e.target.value})} required><option value="">Pilih AE</option>{ae.map(x=><option key={x.id} value={x.id}>{x.name} — {x.level}</option>)}</select></label><label>Tanggal SO bulan lalu<input type="date" min={previousMonthPrefix+'-01'} max={previousMonthPrefix+'-'+String(new Date(Number(previousMonthPrefix.slice(0,4)),Number(previousMonthPrefix.slice(5,7)),0).getDate()).padStart(2,'0')} value={previousSale.sales_date} onChange={e=>setPreviousSale({...previousSale,sales_date:e.target.value})} required/></label><label>Jumlah SO<input type="number" min="0" value={previousSale.so_count} onChange={e=>setPreviousSale({...previousSale,so_count:e.target.value})} required/></label><label>Jenis Produk<select value={previousSale.product_type} onChange={e=>setPreviousSale({...previousSale,product_type:e.target.value})}><option value="FTTH">FTTH</option><option value="FWA">FWA</option></select></label><label>Nama pelanggan (opsional)<input value={previousSale.customer_name} onChange={e=>setPreviousSale({...previousSale,customer_name:e.target.value})}/></label><label>Catatan (opsional)<textarea value={previousSale.notes} onChange={e=>setPreviousSale({...previousSale,notes:e.target.value})}/></label><button className="primary"><Plus size={16}/> Simpan SO Bulan Lalu</button></form></section>}
    {tab==='editso' && <><section className="panel form-panel"><h2>{editingSaleId ? 'Edit Data Sales Order' : 'Pilih SO untuk diedit'}</h2>{editingSaleId ? <form onSubmit={updateSale}><label>Nama AE<select value={sale.ae_id} onChange={e=>setSale({...sale,ae_id:e.target.value})} required><option value="">Pilih AE</option>{ae.map(x=><option key={x.id} value={x.id}>{x.name} — {x.level}</option>)}</select></label><label>Tanggal<input type="date" value={sale.sales_date} onChange={e=>setSale({...sale,sales_date:e.target.value})} required/></label><label>Jumlah SO<input type="number" min="0" value={sale.so_count} onChange={e=>setSale({...sale,so_count:e.target.value})} required/></label><label>Jenis Produk<select value={sale.product_type} onChange={e=>setSale({...sale,product_type:e.target.value})}><option value="FTTH">FTTH</option><option value="FWA">FWA</option></select></label><label>Nama pelanggan (opsional)<input value={sale.customer_name} onChange={e=>setSale({...sale,customer_name:e.target.value})}/></label><label>Catatan (opsional)<textarea value={sale.notes} onChange={e=>setSale({...sale,notes:e.target.value})}/></label><button className="primary">Simpan Perubahan</button><button type="button" className="secondary" onClick={()=>{setEditingSaleId(null);setSale({ae_id:ae[0]?.id || '',sales_date:today,so_count:1,product_type:'FTTH',customer_name:'',notes:''});}}>Batal Edit</button></form> : <p>Pilih tombol Edit pada daftar SO di bawah untuk mengubah data.</p>}</section><section className="panel"><h2>Daftar Sales Order</h2><div className="table-wrap"><table><thead><tr><th>Tanggal</th><th>Nama AE</th><th>Jenis Produk</th><th>Jumlah SO</th><th>Pelanggan</th><th>Aksi</th></tr></thead><tbody>{entries.map(entry=><tr key={entry.id}><td>{entry.sales_date}</td><td>{entry.ae?.name || 'AE tidak aktif'}</td><td><span className="pill">{entry.product_type || 'FTTH'}</span></td><td>{entry.so_count}</td><td>{entry.customer_name || '-'}</td><td><button className="secondary" type="button" onClick={()=>startEditSale(entry)}>Edit</button></td></tr>)}{!entries.length && <tr><td colSpan="5">Belum ada data SO.</td></tr>}</tbody></table></div></section></>}
    {tab==='deleteso' && <section className="panel"><div className="section-head"><h2>Daftar SO untuk Dihapus</h2><span>{entries.length} data</span></div><p>Pilih data SO yang ingin dihapus. Sistem akan meminta konfirmasi sebelum menghapus data secara permanen.</p><div className="table-wrap"><table><thead><tr><th>Tanggal</th><th>Nama AE</th><th>Jenis Produk</th><th>Jumlah SO</th><th>Pelanggan</th><th>Aksi</th></tr></thead><tbody>{entries.map(entry=><tr key={entry.id}><td>{entry.sales_date}</td><td>{entry.ae?.name || 'AE tidak aktif'}</td><td><span className="pill">{entry.product_type || 'FTTH'}</span></td><td>{entry.so_count}</td><td>{entry.customer_name || '-'}</td><td><button className="secondary" type="button" onClick={()=>deleteSale(entry)}><Trash2 size={15}/> Hapus</button></td></tr>)}{!entries.length && <tr><td colSpan="6">Belum ada data SO.</td></tr>}</tbody></table></div></section>}
    {tab==='ae' && <><section className="panel form-panel"><h2>{editingAeId ? 'Edit Account Executive' : 'Tambah Account Executive'}</h2>{profile?.role === 'spv' && <p>AE yang ditambahkan akan otomatis masuk ke tim Anda.</p>}<form onSubmit={editingAeId ? updateAE : addAE}>{profile?.role === 'admin' && <label>SPV<select value={form.spv_id} onChange={e=>setForm({...form,spv_id:e.target.value})} required><option value="">Pilih SPV</option>{spv.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}<label>Nama AE<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Masukkan nama AE" required/></label><label>Level<select value={form.level} onChange={e=>setForm({...form,level:e.target.value})}>{levels.map(x=><option key={x}>{x}</option>)}</select></label><button className="primary"><Plus size={16}/> {editingAeId ? 'Simpan Perubahan' : 'Tambah AE'}</button>{editingAeId && <button type="button" className="secondary" onClick={()=>{setEditingAeId(null);setForm({spv_id:profile?.role==='spv'?profile.spv_id:(spv[0]?.id||''),name:'',level:'PRO'});}}>Batal Edit</button>}</form></section><section className="panel"><div className="section-head"><h2>{profile?.role === 'spv' ? 'Data AE Tim Anda' : 'Daftar AE'}</h2><span>{ae.length} AE</span></div><div className="table-wrap"><table><thead><tr><th>Nama AE</th><th>Level</th><th>SPV</th><th>SO Bulan Ini</th><th>Target SO</th><th>Aksi</th></tr></thead><tbody>{ae.map(person=>{const actual=entries.filter(entry=>entry.ae_id===person.id && entry.sales_date?.startsWith(monthPrefix)).reduce((sum,entry)=>sum+Number(entry.so_count||0),0);const target=targets.find(item=>item.ae_id===person.id && item.target_month===monthPrefix+'-01')?.target_so;return <tr key={person.id}><td><b>{person.name}</b></td><td><span className="pill">{person.level}</span></td><td>{person.spv?.name || '-'}</td><td>{actual}</td><td>{target ?? '-'}</td><td><button className="secondary" type="button" onClick={()=>startEditAE(person)}>Edit</button></td></tr>})}{!ae.length && <tr><td colSpan="6">Belum ada AE pada tim Anda.</td></tr>}</tbody></table></div></section></>}
    {profile?.role === 'admin' && tab==='spv' && <><section className="panel form-panel"><h2>{editingSpvId ? 'Edit SPV' : 'Tambah SPV'}</h2><form onSubmit={saveSPV}><label>Nama SPV<input value={spvForm.name} onChange={e=>setSpvForm({...spvForm,name:e.target.value})} placeholder="Masukkan nama SPV" required /></label><button className="primary"><Plus size={16}/> {editingSpvId ? 'Simpan Perubahan' : 'Tambah SPV'}</button>{editingSpvId && <button type="button" className="secondary" onClick={()=>{setEditingSpvId(null);setSpvForm({name:''});}}>Batal Edit</button>}</form></section><section className="panel"><h2>Daftar SPV</h2><div className="table-wrap"><table><thead><tr><th>Nama SPV</th><th>Aksi</th></tr></thead><tbody>{spv.map(person=><tr key={person.id}><td>{person.name}</td><td><button className="secondary" type="button" onClick={()=>startEditSPV(person)}>Edit</button></td></tr>)}{!spv.length && <tr><td colSpan="2">Belum ada data SPV.</td></tr>}</tbody></table></div></section></>}
    {profile?.role === 'admin' && tab==='accounts' && <><section className="panel form-panel"><h2>Buat Akun SPV</h2><p>Setiap SPV mendapat username dan password sendiri. Password minimal 8 karakter.</p><form onSubmit={createSpvAccount}><label>Pilih Tim SPV<select value={accountForm.spv_id} onChange={e=>setAccountForm({...accountForm,spv_id:e.target.value})} required><option value="">Pilih SPV</option>{spv.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Username<input value={accountForm.username} onChange={e=>setAccountForm({...accountForm,username:e.target.value.toLowerCase()})} placeholder="Contoh: eris" minLength="3" maxLength="32" pattern="[a-z0-9._-]+" autoComplete="off" required /></label><label>Password awal<input type="password" value={accountForm.password} onChange={e=>setAccountForm({...accountForm,password:e.target.value})} placeholder="Minimal 8 karakter" minLength="8" maxLength="128" autoComplete="new-password" required /></label><button className="primary"><Plus size={16}/> Buat Akun</button></form></section><section className="panel"><div className="section-head"><h2>Pendaftaran Menunggu Persetujuan ({signupRequests.length})</h2><button className="secondary" type="button" onClick={loadAccounts}><RefreshCw size={16}/> Muat Ulang</button></div><div className="table-wrap"><table><thead><tr><th>Username</th><th>Tim SPV</th><th>Tanggal</th><th>Aksi</th></tr></thead><tbody>{signupRequests.map(x=><tr key={x.id}><td><b>{x.username}</b></td><td>{x.spv?.name || '-'}</td><td>{new Date(x.created_at).toLocaleDateString('id-ID')}</td><td><button className="primary" type="button" onClick={()=>reviewSignup(x.id,'approve')}>Setujui</button> <button className="secondary" type="button" onClick={()=>reviewSignup(x.id,'reject')}>Tolak</button></td></tr>)}{!signupRequests.length && <tr><td colSpan="4">Tidak ada pendaftaran yang menunggu.</td></tr>}</tbody></table></div></section>{resetAccount && <section className="panel form-panel"><h2>Reset Password: {resetAccount.username}</h2><form onSubmit={resetSpvPassword}><label>Password baru<input type="password" value={resetPassword} onChange={e=>setResetPassword(e.target.value)} minLength="8" maxLength="128" autoComplete="new-password" placeholder="Minimal 8 karakter" required /></label><button className="primary">Simpan Password Baru</button><button type="button" className="secondary" onClick={()=>{setResetAccount(null);setResetPassword('');}}>Batal</button></form></section>}<section className="panel"><h2>Daftar Akun Aktif</h2><div className="table-wrap"><table><thead><tr><th>Username</th><th>Role</th><th>Tim SPV</th><th>Aksi</th></tr></thead><tbody>{accounts.map(x=><tr key={x.user_id}><td><b>{x.username}</b></td><td>{x.role==='admin'?'Admin':'SPV'}</td><td>{x.spv_name || '-'}</td><td>{x.role==='spv' && <button className="secondary" type="button" onClick={()=>{setResetAccount(x);setResetPassword('');}}>Reset Password</button>}</td></tr>)}{!accounts.length && <tr><td colSpan="4">Belum ada akun yang terdaftar.</td></tr>}</tbody></table></div></section></>}
    {tab==='security' && <section className="panel form-panel"><h2>Ganti Password Akun</h2><p>Masukkan password saat ini, lalu buat password baru minimal 8 karakter.</p><form onSubmit={changeOwnPassword}><label>Password saat ini<input type="password" value={passwordChange.current} onChange={e=>setPasswordChange({...passwordChange,current:e.target.value})} autoComplete="current-password" required /></label><label>Password baru<input type="password" value={passwordChange.next} onChange={e=>setPasswordChange({...passwordChange,next:e.target.value})} minLength="8" maxLength="128" autoComplete="new-password" required /></label><label>Konfirmasi password baru<input type="password" value={passwordChange.confirm} onChange={e=>setPasswordChange({...passwordChange,confirm:e.target.value})} minLength="8" maxLength="128" autoComplete="new-password" required /></label><button className="primary">Simpan Password Baru</button></form></section>}
    {tab==='report' && <section className="panel"><h2>Ranking SO Bulan Ini</h2>{ranking.map((x,i)=><div className="rank" key={x.id}><b>#{i+1} {x.name}</b><span>{x.level} · {x.spv?.name}</span><strong>{x.so} SO</strong></div>)}</section>}
    {tab==='export' && <section className="panel"><h2>Export Laporan</h2><p>Unduh data untuk diolah atau dibagikan melalui Excel.</p><div className="export-actions"><button className="primary" onClick={()=>exportCSV('rekap-so-'+monthPrefix+'.csv',[['Tanggal','Nama AE','Level','SPV','Jenis Produk','Jumlah SO','Pelanggan','Catatan'],...entries.map(e=>[e.sales_date,e.ae?.name,e.ae?.level,spv.find(p=>p.id===e.ae?.spv_id)?.name,e.product_type||'FTTH',e.so_count,e.customer_name,e.notes])])}>Export Semua SO</button><button className="secondary" onClick={()=>exportCSV('ranking-ae-'+monthPrefix+'.csv',[['Ranking','Nama AE','Level','SPV','Total SO Bulan Ini'],...ranking.map((x,i)=>[i+1,x.name,x.level,x.spv?.name,x.so])])}>Export Ranking AE</button><button className="secondary" onClick={()=>exportCSV('rekap-spv-'+monthPrefix+'.csv',[['Nama SPV','Jumlah AE','Total SO Bulan Ini'],...spv.map(p=>[p.name,ae.filter(a=>a.spv_id===p.id).length,entries.filter(e=>e.ae?.spv_id===p.id && e.sales_date?.startsWith(monthPrefix)).reduce((n,e)=>n+Number(e.so_count||0),0)])])}>Export Rekap SPV</button></div></section>}
    {tab==='coaching' && <>{(profile?.role === 'admin' || profile?.role === 'spv') && <section className="panel"><h2>Target SO Bulanan per AE</h2><p>Atur target AE di tim Anda. Status low perform muncul jika SO aktual kurang dari 80% target prorata sesuai hari berjalan.</p><div className="table-wrap"><table><thead><tr><th>Nama AE</th><th>Level</th><th>Target Bulan Ini</th><th>Aksi</th></tr></thead><tbody>{ae.map(person=>{const current=targets.find(t=>t.ae_id===person.id && t.target_month===monthPrefix+'-01');return <tr key={person.id}><td>{person.name}</td><td>{person.level}</td><td><input type="number" min="0" value={targetDrafts[person.id] ?? current?.target_so ?? ''} placeholder="Isi target SO" onChange={e=>setTargetDrafts(d=>({...d,[person.id]:e.target.value}))}/></td><td><button className="secondary" type="button" onClick={()=>saveTarget(person.id)}>Simpan Target</button></td></tr>})}</tbody></table></div></section>}<section className="panel"><h2>Deteksi Low Perform & Rekomendasi Coaching</h2>{ranking.map(person=>{const target=targets.find(t=>t.ae_id===person.id && t.target_month===monthPrefix+'-01')?.target_so;const actual=person.so;const daysInMonth=new Date(Number(monthPrefix.slice(0,4)),Number(monthPrefix.slice(5,7)),0).getDate();const elapsed=Math.min(new Date().getDate(),daysInMonth);const expected=target==null?null:Number(target)*elapsed/daysInMonth;const ratio=expected>0?actual/expected:null;const low=ratio!==null && ratio<0.8;return <article className="coaching-item" key={person.id}><div className="section-head"><b>{person.name} · {person.level}</b><span className={'pill '+(low?'low':'good')}>{target==null?'Target belum diatur':low?'Perlu coaching':'On track'}</span></div><p>SO aktual: <b>{actual}</b> / Target bulanan: <b>{target ?? '-'}</b>{expected!==null?' · Target berjalan: '+expected.toFixed(1)+' SO':''}</p>{target==null?<p>Tetapkan target AE di tabel atas agar sistem dapat menilai performanya.</p>:low?<><p><b>Analisis:</b> Pencapaian di bawah 80% dari target prorata sampai hari ini.</p><p><b>Solusi:</b> SPV lakukan coaching 1-on-1, evaluasi prospek dan follow-up, dampingi kunjungan/closing, latih product knowledge serta handling objection, lalu tetapkan target aktivitas harian.</p><p><b>Tindak lanjut:</b> Pantau setiap hari dan evaluasi ulang dalam 3 hari.</p></>:<p>Performa sesuai atau di atas batas pemantauan. Pertahankan aktivitas prospek, follow-up, dan closing.</p>}</article>})}{!ranking.length&&<p>Belum ada data AE aktif.</p>}</section></>}
    <footer>XL HOME GARUT • Sales Performance</footer></main></div>;
}
