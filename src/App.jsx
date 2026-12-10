import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { Activity, Users, Target, TrendingUp, LogOut, Plus, RefreshCw } from 'lucide-react';

const levels = ['OJT', 'PRO', 'ELIT'];
const today = new Date().toISOString().slice(0, 10);

function BrandLogo({ compact = false }) {
  return <div className={compact ? 'brand-logo compact' : 'brand-logo'}>
    <svg viewBox="0 0 54 42" role="img" aria-label="XL HOME logo">
      <path d="M4 5 L18 5 L28 19 L18 33 L4 33 L15 19 Z" fill="#0878D1"/>
      <path d="M26 5 L40 5 L50 19 L40 33 L26 33 L37 19 Z" fill="#22B8E6"/>
      <path d="M18 19 L27 7 L36 19 L27 31 Z" fill="#FFFFFF"/>
    </svg>
    <span><strong>XL HOME</strong><small>GARUT</small></span>
  </div>;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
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
  const [sale, setSale] = useState({ ae_id: '', sales_date: today, so_count: 1, customer_name: '', notes: '' });
  const [editingSaleId, setEditingSaleId] = useState(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadData(); }, [session]);

  async function loadData() {
    if (!supabase) return;
    setLoading(true); setMessage('');
    const results = await Promise.all([
      supabase.from('spv').select('*').order('name'),
      supabase.from('ae').select('*, spv(name)').eq('is_active', true).order('name'),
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
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage(error.message);
  }
  async function addAE(e) {
    e.preventDefault();
    const { error } = await supabase.from('ae').insert({ spv_id: form.spv_id, name: form.name.trim(), level: form.level });
    if (error) setMessage(error.message); else { setForm(f => ({ ...f, name: '' })); setMessage('AE berhasil ditambahkan.'); loadData(); }
  }

  async function updateAE(e) {
    e.preventDefault();
    const { error } = await supabase.from('ae').update({
      spv_id: form.spv_id,
      name: form.name.trim(),
      level: form.level
    }).eq('id', editingAeId);
    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Data AE berhasil diperbarui.');
      setEditingAeId(null);
      setForm({ spv_id: spv[0]?.id || '', name: '', level: 'PRO' });
      await loadData();
    }
  }

  function startEditAE(person) {
    setEditingAeId(person.id);
    setForm({ spv_id: person.spv_id, name: person.name, level: person.level });
    setTab('ae');
  }
  async function addSale(e) {
    e.preventDefault();
    const { error } = await supabase.from('sales_entries').insert({ ...sale, so_count: Number(sale.so_count) });
    if (error) setMessage(error.message);
    else {
      setMessage('Data SO berhasil disimpan.');
      setSale({ ae_id: ae[0]?.id || '', sales_date: today, so_count: 1, customer_name: '', notes: '' });
      await loadData();
    }
  }

  function startEditSale(entry) {
    setEditingSaleId(entry.id);
    setSale({
      ae_id: entry.ae_id || '',
      sales_date: entry.sales_date || today,
      so_count: entry.so_count ?? 1,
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
      customer_name: sale.customer_name,
      notes: sale.notes
    }).eq('id', editingSaleId);
    if (error) setMessage(error.message);
    else {
      setMessage('Data SO berhasil diperbarui.');
      setEditingSaleId(null);
      setSale({ ae_id: ae[0]?.id || '', sales_date: today, so_count: 1, customer_name: '', notes: '' });
      await loadData();
      setTab('editso');
    }
  }

  const totalSO = entries.reduce((sum, x) => sum + Number(x.so_count || 0), 0);
  const monthPrefix = today.slice(0, 7);
  const monthSO = entries.filter(x => x.sales_date?.startsWith(monthPrefix)).reduce((sum, x) => sum + Number(x.so_count || 0), 0);
  const ranking = useMemo(() => ae.map(person => ({ ...person, so: entries.filter(x => x.ae_id === person.id && x.sales_date?.startsWith(monthPrefix)).reduce((s, x) => s + Number(x.so_count || 0), 0) })).sort((a,b) => b.so-a.so), [ae, entries, monthPrefix]);

  if (!supabase) return <main className="center"><section className="panel"><h1>ISP Sales Performance</h1><p>Konfigurasi Supabase belum diisi.</p><p>Buat file <code>.env</code> berdasarkan <code>.env.example</code>, lalu isi URL dan publishable key Supabase.</p></section></main>;
  if (!session) return <main className="center"><form className="panel login" onSubmit={signIn}><BrandLogo /><h1>Masuk ke Dashboard</h1><p>Gunakan akun yang sudah terdaftar di Supabase Auth.</p><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></label><button className="primary">Masuk</button>{message && <p className="notice">{message}</p>}</form></main>;

  return <div className="app"><aside className="sidebar"><BrandLogo /><small>SALES PERFORMANCE</small>{[['dashboard','Dashboard'],['sales','Input SO'],['editso','Edit SO'],['ae','Data AE'],['spv','Data SPV'],['report','Ranking']].map(([id,label])=><button key={id} className={tab===id?'nav active':'nav'} onClick={()=>setTab(id)}>{label}</button>)}<button className="nav logout" onClick={()=>supabase.auth.signOut()}><LogOut size={16}/> Keluar</button></aside>
    <main className="content"><header><div><p className="eyebrow">XL HOME GARUT • SALES PERFORMANCE</p><h1>{tab==='dashboard'?'Dashboard Monitoring':tab==='sales'?'Input Sales Order':tab==='editso'?'Edit Sales Order':tab==='ae'?'Data Account Executive':tab==='spv'?'Data SPV':'Ranking Performa AE'}</h1></div><button className="secondary" onClick={loadData}><RefreshCw size={16}/> Refresh</button></header>
    {message && <div className="notice">{message}</div>}
    {tab==='dashboard' && <><div className="cards"><article className="stat"><Users/><span>Total AE aktif</span><strong>{ae.length}</strong></article><article className="stat"><Target/><span>Total SO bulan ini</span><strong>{monthSO}</strong></article><article className="stat"><TrendingUp/><span>Total SO tercatat</span><strong>{totalSO}</strong></article><article className="stat"><Activity/><span>Jumlah SPV</span><strong>{spv.length}</strong></article></div><section className="panel"><div className="section-head"><h2>Performa AE bulan ini</h2><span>{monthPrefix}</span></div><div className="table-wrap"><table><thead><tr><th>Ranking</th><th>Nama AE</th><th>Level</th><th>SPV</th><th>Total SO</th></tr></thead><tbody>{ranking.map((x,i)=><tr key={x.id}><td>#{i+1}</td><td>{x.name}</td><td><span className="pill">{x.level}</span></td><td>{x.spv?.name || '-'}</td><td><b>{x.so}</b></td></tr>)}{!ranking.length&&<tr><td colSpan="5">Belum ada data AE. Tambahkan melalui menu Data AE.</td></tr>}</tbody></table></div></section></>}
    {tab==='sales' && <section className="panel form-panel"><h2>Catat Sales Order</h2><form onSubmit={addSale}><label>Nama AE<select value={sale.ae_id} onChange={e=>setSale({...sale,ae_id:e.target.value})} required><option value="">Pilih AE</option>{ae.map(x=><option key={x.id} value={x.id}>{x.name} — {x.level}</option>)}</select></label><label>Tanggal<input type="date" value={sale.sales_date} onChange={e=>setSale({...sale,sales_date:e.target.value})} required/></label><label>Jumlah SO<input type="number" min="0" value={sale.so_count} onChange={e=>setSale({...sale,so_count:e.target.value})} required/></label><label>Nama pelanggan (opsional)<input value={sale.customer_name} onChange={e=>setSale({...sale,customer_name:e.target.value})}/></label><label>Catatan (opsional)<textarea value={sale.notes} onChange={e=>setSale({...sale,notes:e.target.value})}/></label><button className="primary"><Plus size={16}/> Simpan SO</button></form></section>}
    {tab==='editso' && <><section className="panel form-panel"><h2>{editingSaleId ? 'Edit Data Sales Order' : 'Pilih SO untuk diedit'}</h2>{editingSaleId ? <form onSubmit={updateSale}><label>Nama AE<select value={sale.ae_id} onChange={e=>setSale({...sale,ae_id:e.target.value})} required><option value="">Pilih AE</option>{ae.map(x=><option key={x.id} value={x.id}>{x.name} — {x.level}</option>)}</select></label><label>Tanggal<input type="date" value={sale.sales_date} onChange={e=>setSale({...sale,sales_date:e.target.value})} required/></label><label>Jumlah SO<input type="number" min="0" value={sale.so_count} onChange={e=>setSale({...sale,so_count:e.target.value})} required/></label><label>Nama pelanggan (opsional)<input value={sale.customer_name} onChange={e=>setSale({...sale,customer_name:e.target.value})}/></label><label>Catatan (opsional)<textarea value={sale.notes} onChange={e=>setSale({...sale,notes:e.target.value})}/></label><button className="primary">Simpan Perubahan</button><button type="button" className="secondary" onClick={()=>{setEditingSaleId(null);setSale({ae_id:ae[0]?.id || '',sales_date:today,so_count:1,customer_name:'',notes:''});}}>Batal Edit</button></form> : <p>Pilih tombol Edit pada daftar SO di bawah untuk mengubah data.</p>}</section><section className="panel"><h2>Daftar Sales Order</h2><div className="table-wrap"><table><thead><tr><th>Tanggal</th><th>Nama AE</th><th>Jumlah SO</th><th>Pelanggan</th><th>Aksi</th></tr></thead><tbody>{entries.map(entry=><tr key={entry.id}><td>{entry.sales_date}</td><td>{entry.ae?.name || 'AE tidak aktif'}</td><td>{entry.so_count}</td><td>{entry.customer_name || '-'}</td><td><button className="secondary" type="button" onClick={()=>startEditSale(entry)}>Edit</button></td></tr>)}{!entries.length && <tr><td colSpan="5">Belum ada data SO.</td></tr>}</tbody></table></div></section></>}
    {tab==='ae' && <><section className="panel form-panel"><h2>{editingAeId ? 'Edit Account Executive' : 'Tambah Account Executive'}</h2><form onSubmit={editingAeId ? updateAE : addAE}><label>SPV<select value={form.spv_id} onChange={e=>setForm({...form,spv_id:e.target.value})} required><option value="">Pilih SPV</option>{spv.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Nama AE<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Masukkan nama AE" required/></label><label>Level<select value={form.level} onChange={e=>setForm({...form,level:e.target.value})}>{levels.map(x=><option key={x}>{x}</option>)}</select></label><button className="primary"><Plus size={16}/> {editingAeId ? 'Simpan Perubahan' : 'Tambah AE'}</button>{editingAeId && <button type="button" className="secondary" onClick={()=>{setEditingAeId(null);setForm({spv_id:spv[0]?.id || '',name:'',level:'PRO'});}}>Batal Edit</button>}</form></section><section className="panel"><h2>Daftar AE</h2><div className="table-wrap"><table><thead><tr><th>Nama</th><th>Level</th><th>SPV</th><th>Aksi</th></tr></thead><tbody>{ae.map(x=><tr key={x.id}><td>{x.name}</td><td>{x.level}</td><td>{x.spv?.name}</td><td><button className="secondary" type="button" onClick={()=>startEditAE(x)}>Edit</button></td></tr>)}</tbody></table></div></section></>}
    {tab==='spv' && <><section className="panel form-panel"><h2>{editingSpvId ? 'Edit SPV' : 'Tambah SPV'}</h2><form onSubmit={saveSPV}><label>Nama SPV<input value={spvForm.name} onChange={e=>setSpvForm({...spvForm,name:e.target.value})} placeholder="Masukkan nama SPV" required /></label><button className="primary"><Plus size={16}/> {editingSpvId ? 'Simpan Perubahan' : 'Tambah SPV'}</button>{editingSpvId && <button type="button" className="secondary" onClick={()=>{setEditingSpvId(null);setSpvForm({name:''});}}>Batal Edit</button>}</form></section><section className="panel"><h2>Daftar SPV</h2><div className="table-wrap"><table><thead><tr><th>Nama SPV</th><th>Aksi</th></tr></thead><tbody>{spv.map(person=><tr key={person.id}><td>{person.name}</td><td><button className="secondary" type="button" onClick={()=>startEditSPV(person)}>Edit</button></td></tr>)}{!spv.length && <tr><td colSpan="2">Belum ada data SPV.</td></tr>}</tbody></table></div></section></>}
    {tab==='report' && <section className="panel"><h2>Ranking SO Bulan Ini</h2>{ranking.map((x,i)=><div className="rank" key={x.id}><b>#{i+1} {x.name}</b><span>{x.level} · {x.spv?.name}</span><strong>{x.so} SO</strong></div>)}</section>}
    <footer>XL HOME GARUT • Sales Performance</footer></main></div>;
}
