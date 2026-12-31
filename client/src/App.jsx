import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertCircle, ArrowLeft, ArrowRight, BookOpen, CalendarDays, CheckCircle2,
  Clock3, Database, DatabaseBackup, Download, FileDown, FileEdit, FileSpreadsheet, FileText, FolderOpen,
  Info, LoaderCircle, Plus, Printer, RefreshCw, Save, Search, Settings, Trash2, Upload, Workflow, XCircle,
  LockKeyhole, LogOut, UserRound, ShieldCheck, KeyRound, Eye, EyeOff
} from 'lucide-react';
import TopNavigation from './components/TopNavigation.jsx';
import { api, downloadBlob, jsonBody } from './api.js';
import { requestBrowserRPTPreview } from './rpt-preview-client.js';
import { parseRPTInWorker } from './workers/parse-rpt.js';
import { isWeekGroupContinuation, isRedundantWeekMaterialRow } from './week-display.js';
import { buildRPTPrintDocument, normalizeStandardPdfMeetingRows, shouldOmitRPTContinuationCell } from './rpt-print-layout.js';
import { getPJPKPreviewColumnWidths, isPJPKSubject } from './pjpk-display-layout.js';
import { formatKP2027WeekDates, parseKP2027WeekDatesEditor } from '../../shared/kp2027-layout.js';
import { buildRPTOutputSchema } from '../../server/services/rpt-output-schema.js';
import { buildRPTAvailability, countRPTAvailability } from './import-rpt-availability.js';
import { APP_VERSION } from '../../shared/app-version.js';

const PAGE_TITLES = {
  dashboard:'Dashboard', calendar:'Takwim', bank:'Bank RPT', import:'Import RPT',
  analysis:'Analisis dan Semakan RPT', 'rpt-view':'Paparan RPT',
  settings:'Tetapan Sistem', backup:'Backup dan Data'
};

function Stat({ label, value, icon:Icon }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={17}/></span></div><strong>{value ?? '—'}</strong></div>;
}
function SectionTitle({ title, actions }) {
  return <div className="section-title"><div><h2>{title}</h2></div>{actions && <div className="section-actions">{actions}</div>}</div>;
}
function EmptyState({ title }) {
  return <div className="empty-state"><FolderOpen size={30}/><strong>{title}</strong></div>;
}
function Notice({ kind='info', children, className='' }) {
  const Icon = kind==='error' ? XCircle : kind==='warning' ? AlertCircle : kind==='success' ? CheckCircle2 : Info;
  return <div className={`notice notice-${kind} ${className}`.trim()}><Icon size={17}/><div>{children}</div></div>;
}

export default function App() {
  const [page,setPage] = useState('dashboard');
  const [initial,setInitial] = useState(null);
  const [health,setHealth] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [toast,setToast] = useState('');
  const [selectedSource,setSelectedSource] = useState('');
  const [selectedPlan,setSelectedPlan] = useState('');
  const [refreshTick,setRefreshTick] = useState(0);
  const [session,setSession] = useState(null);
  const [authLoading,setAuthLoading] = useState(true);
  const [authError,setAuthError] = useState('');

  const refresh = useCallback(async () => {
    if (!session) return;
    setBusy(true); setError('');
    try {
      const [data,healthData] = await Promise.all([api('/initial'),api('/health')]);
      setInitial(data); setHealth(healthData);
    } catch (e) {
      if (/log masuk|sesi tiada|401/i.test(e.message)) {
        setSession(null); setInitial(null); setAuthError('Sesi telah tamat. Sila log masuk semula.');
      } else setError(e.message);
    } finally { setBusy(false); }
  },[session]);

  useEffect(()=>{
    let active=true;
    api('/auth/session').then(result=>{
      if (!active) return;
      setSession(result.authenticated ? result.user : null);
    }).catch(e=>{ if(active)setAuthError(e.message); }).finally(()=>{if(active)setAuthLoading(false);});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{ if(session) refresh(); },[session,refresh,refreshTick]);

  const notify = message => { setToast(message); window.clearTimeout(notify.timer); notify.timer=window.setTimeout(()=>setToast(''),3600); };
  const nav = target => {
    if (session?.role !== 'admin' && ['settings','backup'].includes(target)) return;
    setPage(target); setError('');
  };
  const handleLogin = async credentials => {
    setAuthError('');
    try {
      const result = await api('/auth/login',{method:'POST',body:jsonBody(credentials)});
      setSession(result.user);
      setPage('dashboard');
      setInitial(null);
      notify(result.user?.role==='admin'?'Log masuk Admin berjaya.':'Log masuk Guru berjaya.');
    } catch(e) { setAuthError(e.message); throw e; }
  };
  const handleLogout = async () => {
    try { await api('/auth/logout',{method:'POST'}); } catch {}
    setSession(null); setInitial(null); setPage('dashboard'); setAuthError('Anda telah log keluar.');
  };
  const pageTitle = PAGE_TITLES[page] || 'Sistem Analisis RPT';

  if (authLoading) return <div className="auth-loading"><LoaderCircle className="spin"/><span>Memeriksa sesi ERPT...</span></div>;
  if (!session) return <LoginPage onLogin={handleLogin} error={authError}/>;

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand-row">
          <div className="brand-mark">RPT</div>
          <div className="brand-copy"><strong>Sistem Analisis RPT</strong><span>Pengurusan · Analisis · Bank RPT</span></div>
          <div className="header-spacer"/>
          <span className={`role-pill ${session.role==='admin'?'role-admin':'role-teacher'}`}><ShieldCheck size={13}/>{session.role==='admin'?'ADMIN':'GURU'}</span>
          <div className={`connection-pill ${health?.ok ? 'connected' : 'disconnected'}`}>
            {health?.ok ? <CheckCircle2 size={14}/> : <AlertCircle size={14}/>} 
            {health?.storageDriver === 'gas' ? 'Google Sheets Bridge' : health?.storageDriver === 'local' ? 'Mod pembangunan tempatan' : 'Memeriksa sambungan'}
          </div>
          <button className="icon-button logout-button" title="Log keluar" onClick={handleLogout}><LogOut size={16}/></button>
          <button className="icon-button" title="Muat semula data" onClick={()=>setRefreshTick(x=>x+1)} disabled={busy}><RefreshCw size={16}/></button>
        </div>
        <TopNavigation page={page} role={session.role} onNavigate={nav}/>
      </header>
      <main className="main-content">
        <div className="breadcrumb-row"><div><span>Ruang kerja</span><strong>{pageTitle}</strong></div><div className="year-chip">TAHUN SASARAN {initial?.settings?.targetYear || 2027}</div></div>
        {error && <Notice kind="error">{error}</Notice>}
        {busy && !initial ? <div className="loading"><LoaderCircle className="spin"/> Memuatkan sistem...</div> : (
          <>
            {page==='dashboard' && <DashboardPage initial={initial} health={health} role={session.role} onNavigate={nav} onRefresh={()=>setRefreshTick(x=>x+1)}/>}
            {page==='calendar' && <CalendarPage calendar={initial?.calendar} targetYear={initial?.settings?.targetYear||2027} onRefresh={()=>setRefreshTick(x=>x+1)} notify={notify}/>}
            {page==='bank' && <BankPage plans={initial?.plans||[]} sources={initial?.sources||[]} onOpenPlan={id=>{setSelectedPlan(id);nav('rpt-view');}} onOpenSource={id=>{setSelectedSource(id);nav('analysis');}} onImport={()=>nav('import')} onRefresh={()=>setRefreshTick(x=>x+1)} notify={notify}/>}
            {page==='import' && <ImportPage subjects={initial?.settings?.subjects||[]} plans={initial?.plans||[]} defaultTargetYear={initial?.settings?.targetYear||2027} onOpenSettings={()=>session.role==='admin'&&nav('settings')} onImported={async result=>{const first=result.sources?.[0]||result.source;if(first?.id)setSelectedSource(first.id);await refresh();nav('analysis');notify(`${result.statistics.totalRecords} rekod diekstrak daripada ${result.sources?.length||1} sumber. Semak dan edit, kemudian simpan terus ke Bank RPT.`);}} onBatchGenerated={async result=>{await refresh();if(result.partial){notify(`${result.generatedCount} RPT berjaya dijana; ${result.failedCount} gagal disimpan. Semak keputusan dan cuba semula.`);return;}nav('bank');notify(`${result.generatedCount} RPT berjaya dijana serentak dan disimpan ke Bank RPT.`);}} notify={notify}/>}
            {page==='analysis' && <AnalysisPage sources={initial?.sources||[]} selectedSource={selectedSource} onSelectSource={setSelectedSource} onCreated={async plan=>{setSelectedPlan(plan.id);await refresh();nav('rpt-view');notify('RPT telah disusun dan disimpan dalam Bank RPT.');}} notify={notify}/>}
            {page==='rpt-view' && <RPTViewPage planId={selectedPlan} onBack={()=>nav('bank')} onEditSource={id=>{setSelectedSource(id);nav('analysis');}} notify={notify}/>}
            {page==='settings' && session.role==='admin' && <SettingsPage initial={initial} health={health} session={session} onSaved={refresh} notify={notify} onReauth={handleLogout}/>}
            {page==='backup' && session.role==='admin' && <BackupPage notify={notify}/>}
          </>
        )}
      </main>
      <footer className="site-footer"><span>Sistem Analisis RPT · v{APP_VERSION}</span></footer>
      {toast && <div className="toast-message"><CheckCircle2 size={16}/>{toast}</div>}
    </div>
  );
}

function LoginPage({onLogin,error}) {
  const [username,setUsername] = useState('');
  const [password,setPassword] = useState('');
  const [busy,setBusy] = useState(false);
  const [showPassword,setShowPassword] = useState(false);
  const submit = async event => {
    event.preventDefault();
    if (!username.trim() || !password) return;
    setBusy(true);
    try { await onLogin({username:username.trim(),password}); }
    catch {} finally { setBusy(false); }
  };
  return <div className="login-shell">
    <section className="login-card">
      <div className="login-brand"><div className="brand-mark">RPT</div><div><h1>Sistem Analisis RPT</h1><p>Pengurusan · Analisis · Bank RPT</p></div></div>
      <div className="login-intro"><div className="login-icon"><LockKeyhole size={25}/></div><h2>Log masuk sistem</h2><p>Masukkan ID pengguna dan kata laluan yang didaftarkan oleh Admin.</p></div>
      {error&&<Notice kind="error">{error}</Notice>}
      <form className="login-form" onSubmit={submit}>
        <label className="field"><span>ID pengguna</span><input autoComplete="username" autoFocus value={username} onChange={e=>setUsername(e.target.value)} placeholder="Masukkan ID pengguna"/></label>
        <label className="field"><span>Kata laluan</span><div className="password-input-wrap"><input type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Masukkan kata laluan"/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Sembunyikan kata laluan':'Papar kata laluan'}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
        <button className="button primary login-submit" type="submit" disabled={busy||!username.trim()||!password}>{busy?<LoaderCircle size={16} className="spin"/>:<KeyRound size={16}/>} Log Masuk</button>
      </form>
      <p className="login-footnote">Akses diberikan mengikut peranan Admin atau Guru.</p>
    </section>
  </div>;
}

function DashboardPage({initial,health,role,onNavigate,onRefresh}) {
  const counts=initial?.counts||{};
  return <>
    <SectionTitle title="Ringkasan sistem" description="Pusat pengurusan sumber RPT, takwim, semakan kandungan dan dokumen akhir." actions={<button className="button secondary" onClick={onRefresh}><RefreshCw size={15}/> Segar semula</button>} />
    <div className="stats-grid">
      <Stat label="Sumber RPT" value={counts.sources||0} note="Fail yang telah diimport" icon={FilesIcon}/>
      <Stat label="Rekod kandungan" value={counts.records||0} note="Baris hasil ekstrak" icon={FileText}/>
      <Stat label="RPT dalam Bank" value={counts.plans||0} note="Dokumen RPT dalam bank" icon={FileSpreadsheet}/>
      <Stat label="Minggu takwim" value={initial?.calendar?.weeks?.length??0} note="Daripada fail takwim tahun sasaran" icon={CalendarDays}/>
    </div>
    <div className="dashboard-grid dashboard-single">
      <section className="panel large-panel">
        <div className="panel-heading"><div><h3>Aliran kerja RPT</h3><p>Ikuti proses daripada fail sumber sehingga RPT akhir.</p></div><Workflow size={21}/></div>
        <div className="workflow-grid">
          {[['01','Import RPT','Muat naik PDF, Word atau Excel','import'],['02','Analisis dan semakan','Semak serta edit kandungan dalam jadual yang sama','analysis'],['03','Bank RPT','Pilih RPT dan eksport terus daripada paparan RPT','bank']].map(item=><button className="workflow-step" key={item[0]} onClick={()=>onNavigate(item[3])}><span>{item[0]}</span><div><strong>{item[1]}</strong><small>{item[2]}</small></div><ArrowRight size={15}/></button>)}
        </div>
      </section>

    </div>
    <div className="dashboard-grid bottom-grid">
      <section className="panel"><div className="panel-heading"><div><h3>Status storan</h3><p>Lokasi simpanan aktif.</p></div><Database size={20}/></div>
        <div className="storage-status"><span className={`status-dot ${health?.ok?'good':'bad'}`}/><strong>{health?.storageDriver==='gas'?'Google Sheets':'Mod pembangunan tempatan'}</strong></div>
        <p className="muted-text">{health?.storageDriver==='gas'?'Data disimpan melalui Apps Script Bridge ke Google Sheets.':'Data ujian disimpan pada server tempatan. Sambungan Google Sheets belum diaktifkan.'}</p>
        {role==='admin'&&<button className="button secondary" onClick={()=>onNavigate('settings')}>Semak tetapan storan</button>}
      </section>
      <section className="panel warning-panel"><div className="panel-heading"><div><h3>Amaran sumber takwim</h3><p>Catatan daripada fail asal yang perlu disemak.</p></div><AlertCircle size={20}/></div>
        {(initial?.calendar?.summary?.sourceNotes||[]).slice(0,3).map((note,i)=><p className="warning-line" key={i}>{note}</p>)}
        <button className="text-button" onClick={()=>onNavigate('calendar')}>Lihat takwim penuh <ArrowRight size={14}/></button>
      </section>
    </div>
  </>;
}
function FilesIcon(props){return <FolderOpen {...props}/>}

function CalendarPage({calendar,onRefresh,notify,targetYear}) {
  const [tab,setTab]=useState('weeks'); const [file,setFile]=useState(null); const [uploading,setUploading]=useState(false);
  const importCalendar=async()=>{
    if(!file)return notify('Pilih fail takwim terlebih dahulu.');
    setUploading(true);
    try{
      const send=async replace=>{const form=new FormData();form.append('file',file);if(replace)form.append('replace','true');return api('/calendar/import',{method:'POST',body:form});};
      let result;
      try{result=await send(false);}
      catch(error){
        const match=String(error.message).match(/^TAKWIM_EXISTS:(\d{4})$/);
        if(!match)throw error;
        const year=Number(match[1]);
        if(!window.confirm(`Takwim tahun ${year} telah wujud. Gantikan rekod takwim tahun ${year} dengan fail baharu ini? Takwim tahun lain tidak akan berubah.`))return;
        result=await send(true);
      }
      notify(`Takwim ${result.calendar?.year||''} berjaya disimpan. Takwim tahun lain dikekalkan.`);setFile(null);onRefresh();
    }catch(e){notify(e.message);}finally{setUploading(false);}
  };
  if(!calendar) return <><SectionTitle title={`Takwim ${targetYear||2027}`} description="Tiada takwim yang disimpan untuk tahun sasaran ini. Import fail takwim tahun berkenaan sebelum menjana RPT tahun sebelumnya." actions={<div className="calendar-import"><input type="file" accept=".xlsx,.xls" onChange={e=>setFile(e.target.files?.[0]||null)}/><span>{file?.name||'Pilih takwim Excel'}</span><button type="button" className="button secondary" disabled={!file||uploading} onClick={importCalendar}>{uploading?<LoaderCircle size={14} className="spin"/>:<Upload size={14}/>} Import takwim</button></div>}/><div className="panel"><Notice kind="warning">Takwim tahun lain tidak digunakan secara automatik. Import takwim yang sepadan dengan tahun sasaran.</Notice></div></>;
  return <>
    <SectionTitle title={`Takwim Mingguan Johor ${calendar.year || 2027}`} description="Takwim disimpan mengikut tahun. Import tahun baharu tidak akan menindih takwim tahun yang lain." actions={<div className="calendar-import"><input type="file" accept=".xlsx,.xls" onChange={e=>setFile(e.target.files?.[0]||null)}/><span>{file?.name||'Pilih takwim Excel'}</span><button type="button" className="button secondary" disabled={!file||uploading} onClick={importCalendar}>{uploading?<LoaderCircle size={14} className="spin"/>:<Upload size={14}/>} Import takwim</button></div>}/>
    <div className="stats-grid calendar-stats">
      <Stat label="Minggu bernombor" value={calendar.weeks.length} note="Mengikut helaian takwim mingguan" icon={CalendarDays}/>
      <Stat label="Hari akademik kalendar" value={calendar.summary?.academicWeeksTimesFive??calendar.weeks.length*5} note="Jumlah minggu × 5 hari" icon={Clock3}/>
      <Stat label="Cuti umum" value={calendar.summary?.publicHolidayDays??calendar.publicHolidays.reduce((sum,item)=>sum+Number(item.days||0),0)} note="Jumlah hari dalam sumber" icon={CalendarDays}/>
      <Stat label="Hari selepas cuti umum" value={calendar.summary?.schoolDaysAfterPublicHolidays??'—'} note="Nilai pengiraan helaian sumber" icon={Activity}/>
    </div>
    <div className="tab-strip"><button className={tab==='weeks'?'active':''} onClick={()=>setTab('weeks')}>Minggu akademik</button><button className={tab==='breaks'?'active':''} onClick={()=>setTab('breaks')}>Cuti penggal</button><button className={tab==='holidays'?'active':''} onClick={()=>setTab('holidays')}>Cuti umum Johor</button><button className={tab==='events'?'active':''} onClick={()=>setTab('events')}>Cuti peristiwa</button><button className={tab==='summary'?'active':''} onClick={()=>setTab('summary')}>Kiraan sumber</button></div>
    {tab==='weeks' && <div className="panel table-panel"><div className="panel-heading"><div><h3>{calendar.weeks.length} minggu dalam sumber</h3><p>Minggu yang mempunyai 0 hari persekolahan ditandakan untuk penjadualan.</p></div><span className="small-count">{calendar.weeks.length} rekod</span></div>
      <div className="table-scroll"><table><thead><tr><th>Minggu</th><th>Tarikh mula</th><th>Tarikh akhir</th><th>Hari sekolah</th><th>Catatan cuti asal</th><th>Status</th></tr></thead><tbody>{calendar.weeks.map(w=><tr key={w.week} className={w.schoolDays===0?'row-holiday':''}><td className="bold-cell">{w.week}</td><td>{w.start}</td><td>{w.end}</td><td><span className={`day-count ${w.schoolDays===0?'zero':w.schoolDays<5?'partial':''}`}>{w.schoolDays}</span></td><td>{w.holidayRaw||'—'}</td><td>{w.schoolDays===0?<span className="status-badge warning">Tiada hari sekolah</span>:w.schoolDays<5?<span className="status-badge partial">Cuti separa</span>:<span className="status-badge ok">Pengajaran</span>}</td></tr>)}</tbody></table></div>
    </div>}
    {tab==='breaks' && <div className="panel table-panel"><h3>Sela cuti / bukan minggu bernombor</h3><div className="table-scroll"><table><thead><tr><th>Tarikh mula</th><th>Tarikh akhir</th><th>Catatan asal</th></tr></thead><tbody>{calendar.termBreaks.map((b,i)=><tr key={i}><td>{b.startRaw}</td><td>{b.endRaw}</td><td>{b.holidayRaw}</td></tr>)}</tbody></table></div></div>}
    {tab==='holidays' && <div className="panel table-panel"><h3>Senarai cuti umum Johor</h3><div className="table-scroll"><table><thead><tr><th>Bil.</th><th>Perkara</th><th>Tarikh asal</th><th>Hari</th><th>Jumlah hari</th><th>Catatan</th></tr></thead><tbody>{calendar.publicHolidays.map(h=><tr key={h.number}><td>{h.number}</td><td>{h.name}</td><td>{h.dateRaw}</td><td>{h.dayCode}</td><td>{h.days}</td><td>{h.noteRaw||'—'}</td></tr>)}</tbody></table></div></div>}
    {tab==='events' && <div className="panel table-panel"><h3>Cuti peristiwa (cadangan)</h3><div className="table-scroll"><table><thead><tr><th>Bil.</th><th>Perkara</th><th>Tarikh</th><th>Hari</th><th>Jumlah hari</th><th>Catatan</th></tr></thead><tbody>{calendar.schoolEventsSuggested.map(e=><tr key={e.number}><td>{e.number}</td><td>{e.name}</td><td>{e.dateRaw||'Belum ditetapkan'}</td><td>{e.dayCode||'—'}</td><td>{e.days}</td><td>{e.noteRaw||'—'}</td></tr>)}</tbody></table></div></div>}
    {tab==='summary' && <div className="panel"><h3>Kiraan akademik daripada dua helaian sumber</h3><div className="summary-grid">{Object.entries({"Minggu × 5 hari":(calendar.summary?.academicWeeksTimesFive??calendar.weeks.length*5),"Cuti umum":calendar.summary.publicHolidayDays,"Hari selepas cuti umum":calendar.summary.schoolDaysAfterPublicHolidays,"Cuti peristiwa cadangan":calendar.summary.schoolEventSuggestedDays,"Cuti peristiwa digunakan dalam pengiraan":calendar.summary.schoolEventDaysUsedInAcademicCalculation,"Hari peperiksaan / pentaksiran":calendar.summary.assessmentDays,"Baki hari akademik":calendar.summary.remainingAcademicDays,"Baki minggu akademik":calendar.summary.remainingAcademicWeeks,"Minimum hari wajib":calendar.summary.minimumRequiredSchoolDays}).map(([k,v])=><div className="summary-cell" key={k}><span>{k}</span><strong>{v}</strong></div>)}</div><Notice kind="warning">Angka yang kelihatan tidak diselaraskan secara automatik antara helaian. Nilai asal dikekalkan dan perbezaan ditandakan untuk semakan sekolah.</Notice></div>}
  </>;
}

function BankPage({plans,onOpenPlan,onImport,onRefresh,notify}) {
  const [search,setSearch]=useState('');
  const removePlan=async id=>{if(!window.confirm('Padam RPT tersusun ini? Rekod sumber asal tidak disentuh.'))return;try{await api(`/plans/${id}`,{method:'DELETE'});onRefresh();notify('RPT daripada Bank RPT dipadam.');}catch(e){notify(e.message);}};
  const levels=useMemo(()=>{
    const filtered=plans.filter(plan=>`${plan.subject} ${plan.title} ${plan.targetYear}`.toLowerCase().includes(search.toLowerCase()));
    const map=new Map();
    [...filtered].sort((a,b)=>Number(a.level)-Number(b.level)||String(a.subject).localeCompare(String(b.subject),'ms')||Number(b.targetYear)-Number(a.targetYear)).forEach(plan=>{
      const key=String(plan.level);
      if(!map.has(key))map.set(key,{level:plan.level,items:[]});
      map.get(key).items.push(plan);
    });
    return [...map.values()].sort((a,b)=>{
      const levelOrder=value=>String(value).toLowerCase()==='peralihan'?0:(Number(value)||99);
      return levelOrder(a.level)-levelOrder(b.level);
    });
  },[plans,search]);
  return <>
    <SectionTitle title="Bank RPT" description="Pilih tingkatan dan mata pelajaran untuk membuka RPT penuh mengikut template sekolah." actions={<button className="button primary" onClick={onImport}><Plus size={15}/> Import RPT</button>}/>
    <div className="panel bank-search-panel"><label className="field search-field"><span>Carian RPT</span><div className="search-input"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari mata pelajaran atau tahun..."/></div></label><span className="muted-text">{plans.length} RPT tersimpan</span></div>
    {levels.length===0?<div className="panel"><EmptyState title="Belum ada RPT tersusun" text="Import RPT, semak kandungan dan pilih ‘Simpan ke Bank RPT’ untuk menyediakan dokumen mengikut template sekolah."/><div className="center-actions"><button className="button primary" onClick={onImport}><Upload size={15}/> Import RPT</button></div></div>:levels.map(group=><section className="bank-level-section" key={group.level}>
      <div className="bank-level-heading"><div><span>SEKOLAH MENENGAH</span><h3>{String(group.level).toLowerCase()==='peralihan'?'Peralihan':`Tingkatan ${group.level}`}</h3></div><span className="bank-available">{group.items.length} RPT tersedia</span></div>
      <div className="bank-subject-grid">{group.items.map(plan=><article className="bank-subject-card" key={plan.id}>
        <div className="bank-card-top"><span className="bank-card-icon"><BookOpen size={19}/></span><span className={`status-badge ${plan.status==='APPROVED'?'ok':'warning'}`}>{plan.status==='APPROVED'?'Disahkan':'Tersedia'}</span></div>
        <h4>{plan.subject}</h4>
        <p>RPT {plan.targetYear} · {plan.recordCount||0} rekod</p>
        <div className="bank-card-actions"><button className="text-button" onClick={()=>onOpenPlan(plan.id)}>Buka RPT <ArrowRight size={14}/></button><button className="danger-text" onClick={()=>removePlan(plan.id)} title="Padam RPT">Padam</button></div>
      </article>)}</div>
    </section>)}
  </>;
}

function ImportPage({subjects=[],plans=[],onImported,onBatchGenerated,notify,defaultTargetYear=2027}) {
  const [file,setFile]=useState(null);
  const [level,setLevel]=useState('all');
  const [subject,setSubject]=useState('PJPK');
  const subjectSignature=JSON.stringify(subjects);
  useEffect(()=>{
    if(!subjects.length) setSubject('');
    else if(!subjects.includes(subject)) setSubject(subjects.includes('PJPK')?'PJPK':subjects[0]);
  },[subjectSignature]);
  const processMode='calendar';
  const [sourceYear,setSourceYear]=useState('2026');
  const [targetYear,setTargetYear]=useState('2027');
  const [preview,setPreview]=useState(null);
  const [singlePreparedGroups,setSinglePreparedGroups]=useState([]);
  const [loading,setLoading]=useState(false);
  const [progress,setProgress]=useState('');

  // Batch import is a separate path. The single-file workflow above remains
  // unchanged so teachers can continue using the existing review process.
  const [batchFiles,setBatchFiles]=useState([]);
  const [batchPreview,setBatchPreview]=useState(null);
  const [batchParsedEntries,setBatchParsedEntries]=useState([]);
  const [batchBusy,setBatchBusy]=useState(false);
  const [batchProgress,setBatchProgress]=useState('');
  const [batchImported,setBatchImported]=useState(null);
  const [batchGenerationResult,setBatchGenerationResult]=useState(null);
  const [batchTargetYear,setBatchTargetYear]=useState(String(defaultTargetYear));

  const singleImportMeta=()=>({
    level:level==='all'?'all':Number(level), subject, processMode,
    sourceYear:Number(sourceYear), targetYear:Number(targetYear), role:processMode
  });
  const makePreparedUploadForm=(sourceFile,meta,parser,warnings,groups)=>{
    const form=new FormData();
    form.append('file',sourceFile,sourceFile.name);
    form.append('meta',JSON.stringify(meta));
    form.append('parser',String(parser||''));
    form.append('warnings',JSON.stringify(warnings||[]));
    form.append('groups',JSON.stringify(groups||[]));
    return form;
  };
  const readPreview=async()=>{
    if(!subject)return notify('Pilih atau daftarkan mata pelajaran dalam Tetapan Subjek dahulu.');
    if(!file)return notify('Pilih fail RPT dahulu.');
    setLoading(true);setProgress('Membaca fail RPT dalam pelayar...');setPreview(null);setSinglePreparedGroups([]);
    try{
      const result=await parseRPTInWorker(file,singleImportMeta(),message=>setProgress(message));
      setSinglePreparedGroups(result.preparedGroups||[]);
      setPreview(result.preview);
      setProgress('Pratonton berjaya disediakan. Semak ringkasan sebelum menyimpan.');
    }catch(error){setProgress('');notify(error.message);}finally{setLoading(false);}
  };
  const confirmImport=async()=>{
    if(!file||!preview||!singlePreparedGroups.length)return;
    setLoading(true);setProgress('Menghantar rekod yang telah dibaca ke Cloudflare dan menyimpan fail asal...');
    try{
      const form=makePreparedUploadForm(file,singleImportMeta(),preview.parser,preview.warnings,singlePreparedGroups);
      const result=await api('/sources/upload-parsed',{method:'POST',body:form});
      setProgress('Import selesai.');setSinglePreparedGroups([]);await onImported(result);
    }catch(error){setProgress('');notify(error.message);}finally{setLoading(false);}
  };

  const addBatchFiles=files=>{
    const incoming=Array.from(files||[]);
    if(!incoming.length)return;
    if(batchFiles.length+incoming.length>30){notify('Maksimum 30 fail bagi satu kumpulan import.');return;}
    const pjpkSubject=subjects.find(name=>/\bpjpk\b|pendidikan\s+jasmani.*kesihatan/i.test(String(name||'')))||'';
    const defaults=incoming.map((item,index)=>{
      const isPjpkBundle=/\.zip$/i.test(item.name)&&/pjpk/i.test(item.name);
      const yearMatch=String(item.name||'').match(/20\d{2}/);
      return {
        id:`${Date.now()}-${index}-${item.name}`,
        file:item,
        subject:isPjpkBundle?pjpkSubject:'',
        level:'all',
        sourceYear:isPjpkBundle?(yearMatch?.[0]||'2027'):'2026'
      };
    });
    setBatchFiles(old=>[...old,...defaults]);
    setBatchPreview(null);
    setBatchParsedEntries([]);
    setBatchImported(null);
    setBatchGenerationResult(null);
    setBatchProgress('');
  };
  const updateBatchItem=(id,patch)=>{
    setBatchFiles(old=>old.map(item=>item.id===id?{...item,...patch}:item));
    setBatchPreview(null);
    setBatchParsedEntries([]);
    setBatchImported(null);
    setBatchGenerationResult(null);
  };
  const removeBatchItem=id=>{
    setBatchFiles(old=>old.filter(item=>item.id!==id));
    setBatchPreview(null);
    setBatchParsedEntries([]);
    setBatchImported(null);
    setBatchGenerationResult(null);
  };
  const readBatchPreview=async()=>{
    if(!batchFiles.length)return notify('Pilih sekurang-kurangnya satu fail RPT.');
    const missing=batchFiles.find(item=>!item.subject||!item.sourceYear);
    if(missing)return notify(`Lengkapkan subjek dan tahun sumber untuk ${missing.file.name}.`);
    setBatchBusy(true);setBatchProgress('Membaca fail satu demi satu dalam pelayar...');setBatchPreview(null);setBatchParsedEntries([]);setBatchImported(null);setBatchGenerationResult(null);
    try{
      const displayEntries=[];
      const parsedEntries=[];
      const total=batchFiles.length;
      for(let index=0;index<total;index+=1){
        const item=batchFiles[index];
        const meta={level:item.level==='all'?'all':Number(item.level),subject:item.subject,sourceYear:Number(item.sourceYear),targetYear:Number(batchTargetYear),processMode:'calendar',role:'calendar'};
        setBatchProgress(`Membaca fail ${index+1}/${total}: ${item.file.name}`);
        try{
          const result=await parseRPTInWorker(item.file,meta,message=>setBatchProgress(`Fail ${index+1}/${total}: ${message}`));
          const preview=result.preview;
          parsedEntries.push({file:item.file,meta,parser:preview.parser,warnings:preview.warnings||[],preparedGroups:result.preparedGroups||[]});
          displayEntries.push({fileIndex:index+1,fileName:item.file.name,subject:item.subject,requestedLevel:item.level,sourceYear:item.sourceYear,parser:preview.parser,status:'READY',error:null,statistics:preview.statistics,groups:preview.groups||[],warnings:preview.warnings||[]});
        }catch(error){
          displayEntries.push({fileIndex:index+1,fileName:item.file.name,subject:item.subject,requestedLevel:item.level,sourceYear:item.sourceYear,status:'ERROR',error:error.message||'Fail tidak dapat dibaca.',statistics:null,groups:[],warnings:[]});
        }
      }
      const successful=displayEntries.filter(entry=>entry.status==='READY');
      const totalGroups=successful.reduce((sum,entry)=>sum+(entry.groups?.length||0),0);
      const statKeys=['totalRecords','withWeek','withSK','withSP','withPrimaryContent','usingTitleFallback','needReview','removedLegacyHolidays','droppedEmptyRows','distributedSP','distributionNeedsReview','inferredSourceWeeks'];
      const statistics=Object.fromEntries(statKeys.map(key=>[key,successful.reduce((sum,entry)=>sum+Number(entry.statistics?.[key]||0),0)]));
      const preparedByFile=new Map(parsedEntries.map(entry=>[entry.file,entry]));
      setBatchParsedEntries(batchFiles.map(item=>preparedByFile.get(item.file)).filter(Boolean));
      const preview={fileCount:total,readyCount:successful.length,errorCount:total-successful.length,totalGroups,statistics,entries:displayEntries};
      setBatchPreview(preview);
      setBatchProgress(preview.errorCount?`Pratonton selesai: ${preview.readyCount} fail berjaya, ${preview.errorCount} fail perlu diperbetulkan.`:`Pratonton selesai: ${preview.fileCount} fail dan ${preview.totalGroups} kumpulan RPT dikenal pasti.`);
    }catch(error){setBatchProgress('');notify(error.message);}finally{setBatchBusy(false);}
  };
  const confirmBatchImport=async()=>{
    if(!batchPreview||batchPreview.errorCount||!batchParsedEntries.length)return;
    setBatchBusy(true);setBatchProgress('Menyimpan fail sumber satu demi satu ke arkib...');
    const savedSources=[];
    let completedFiles=0;
    try{
      for(let index=0;index<batchParsedEntries.length;index+=1){
        const entry=batchParsedEntries[index];
        setBatchProgress(`Menyimpan fail ${index+1}/${batchParsedEntries.length}: ${entry.file.name}`);
        const form=makePreparedUploadForm(entry.file,entry.meta,entry.parser,entry.warnings,entry.preparedGroups);
        const result=await api('/sources/upload-parsed',{method:'POST',body:form});
        savedSources.push(...(result.sources||[]));
        completedFiles+=1;
      }
      const totalRecords=savedSources.reduce((sum,source)=>sum+Number(source.recordCount||0),0);
      setBatchImported({ok:true,sources:savedSources,source:savedSources[0]||null,fileCount:completedFiles,sourceCount:savedSources.length,totalRecords,warnings:[...new Set(batchParsedEntries.flatMap(entry=>entry.warnings||[]))]});
      setBatchGenerationResult(null);
      setBatchProgress(`${completedFiles} fail dan ${savedSources.length} kumpulan RPT berjaya disimpan. Anda boleh jana semuanya dengan satu tindakan.`);
      setBatchPreview(null);setBatchFiles([]);setBatchParsedEntries([]);
    }catch(error){
      const remaining=batchParsedEntries.slice(completedFiles);
      setBatchFiles(remaining.map((entry,index)=>({id:`retry-${Date.now()}-${index}-${entry.file.name}`,file:entry.file,subject:entry.meta.subject,level:String(entry.meta.level),sourceYear:String(entry.meta.sourceYear)})));
      setBatchParsedEntries(remaining);setBatchPreview(null);
      if(savedSources.length){
        const totalRecords=savedSources.reduce((sum,source)=>sum+Number(source.recordCount||0),0);
        setBatchImported({ok:true,partial:true,sources:savedSources,source:savedSources[0]||null,fileCount:completedFiles,sourceCount:savedSources.length,totalRecords,warnings:[]});
        setBatchProgress(`Import berhenti selepas ${completedFiles} fail. ${savedSources.length} kumpulan telah disimpan; fail selebihnya belum disimpan. Semak Bank RPT sebelum mencuba semula fail yang tertinggal.`);
      }else{
        setBatchProgress('');notify(error.message);
      }
    }finally{setBatchBusy(false);}
  };
  const generateAllBatch=async()=>{
    const sourceIds=(batchImported?.sources||[]).map(source=>source.id).filter(Boolean);
    if(!sourceIds.length)return notify('Tiada sumber RPT dalam kumpulan import ini.');
    setBatchBusy(true);setBatchProgress('Menjana semua RPT menggunakan takwim sasaran masing-masing...');
    try{
      const result=await api('/plans/generate-batch',{method:'POST',body:jsonBody({sourceIds})});
      setBatchGenerationResult(result);
      if(result.partial){
        setBatchProgress(`${result.generatedCount} RPT berjaya dijana; ${result.failedCount} gagal disimpan. Cuba semula selepas menyemak sambungan storan.`);
        await onBatchGenerated?.(result);
        return;
      }
      await onBatchGenerated?.(result);
    }catch(error){setBatchProgress('');notify(error.message);}finally{setBatchBusy(false);}
  };

  const groupSummary=preview?.groups||[];
  const batchErrorCount=batchPreview?.errorCount||0;
  const availabilityRows=useMemo(()=>buildRPTAvailability(subjects,plans,batchTargetYear),[subjects,plans,batchTargetYear]);
  const availabilityCounts=useMemo(()=>countRPTAvailability(availabilityRows),[availabilityRows]);
  return <>
    <SectionTitle title="Import RPT"/>
    <div className="import-workspace">
      <div className="import-workspace-main">
        <div className="panel form-panel batch-import-panel">
          <div className="panel-heading"><div><h3>Import berbilang RPT</h3><p>Pilih beberapa fail RPT. ZIP PJPK akan diasingkan automatik kepada Tingkatan 1–5; Peralihan diabaikan.</p></div><span className="small-count">Maks. 30 fail</span></div>
          <div className="form-grid batch-global-fields">
            <label className="field"><span>Tahun sasaran / takwim</span><input type="number" min="2000" max="2100" value={batchTargetYear} onChange={e=>{setBatchTargetYear(e.target.value);setBatchPreview(null);setBatchParsedEntries([]);setBatchImported(null);}}/></label>
          </div>
          <label className="batch-file-picker"><input type="file" multiple accept=".doc,.docx,.xls,.xlsx,.csv,.pdf,.zip" onChange={event=>{addBatchFiles(event.target.files);event.target.value='';}}/><Upload size={21}/><strong>Pilih beberapa fail RPT</strong><span>PDF · Word · Excel · CSV · ZIP PJPK (T1–T5)</span></label>
          {batchFiles.length>0&&<div className="table-scroll batch-file-table"><table><thead><tr><th>Fail RPT</th><th>Subjek</th><th>Tingkatan</th><th>Tahun sumber</th><th>Tindakan</th></tr></thead><tbody>{batchFiles.map(item=><tr key={item.id}>
            <td className="filename-cell">{item.file.name}<small>{(item.file.size/1024/1024).toFixed(2)} MB</small></td>
            <td><select value={item.subject} onChange={e=>updateBatchItem(item.id,{subject:e.target.value})}><option value="">Pilih subjek</option>{subjects.map(name=><option value={name} key={name}>{name}</option>)}</select></td>
            <td><select value={item.level} onChange={e=>updateBatchItem(item.id,{level:e.target.value})}><option value="all">Auto / semua</option>{[1,2,3,4,5].map(n=><option value={n} key={n}>T{n}</option>)}</select></td>
            <td><input type="number" min="2000" max="2100" value={item.sourceYear} onChange={e=>updateBatchItem(item.id,{sourceYear:e.target.value})}/></td>
            <td><button className="danger-text" type="button" onClick={()=>removeBatchItem(item.id)}>Buang</button></td>
          </tr>)}</tbody></table></div>}
          {batchFiles.length>0&&<div className="button-row batch-button-row"><button className="button secondary" type="button" onClick={()=>{setBatchFiles([]);setBatchPreview(null);setBatchParsedEntries([]);setBatchImported(null);setBatchProgress('');}} disabled={batchBusy}>Kosongkan</button><button className="button primary" type="button" onClick={readBatchPreview} disabled={batchBusy}>{batchBusy?<LoaderCircle className="spin" size={15}/>:<Search size={15}/>} Baca & pratonton</button></div>}
          {batchProgress&&<Notice kind={batchImported?'success':batchErrorCount?'warning':'info'}>{batchProgress}</Notice>}
          {batchPreview&&<div className="batch-preview-results">
            <div className="stats-grid compact-stats"><Stat label="Fail berjaya dibaca" value={batchPreview.readyCount} icon={FileText}/><Stat label="Fail perlu diperbetulkan" value={batchPreview.errorCount} icon={AlertCircle}/><Stat label="Kumpulan subjek/tingkatan" value={batchPreview.totalGroups} icon={BookOpen}/><Stat label="Jumlah rekod" value={batchPreview.statistics?.totalRecords||0} icon={FileSpreadsheet}/></div>
            <div className="table-scroll"><table><thead><tr><th>Fail</th><th>Subjek</th><th>Tingkatan dikenal pasti</th><th>Rekod</th><th>Status / amaran</th></tr></thead><tbody>{batchPreview.entries.map(entry=><tr key={entry.fileIndex}>
              <td className="filename-cell">{entry.fileName}</td><td>{entry.subject}</td><td>{entry.groups?.map(group=>`T${group.level}`).join(', ')||'—'}</td><td>{entry.statistics?.totalRecords??'—'}</td><td>{entry.error?<span className="status-badge error">{entry.error}</span>:entry.warnings?.length?<span className="muted-text">{entry.warnings.join(' · ')}</span>:<span className="status-badge ok">Sedia diimport</span>}</td>
            </tr>)}</tbody></table></div>
            <div className="button-row"><button className="button primary" type="button" onClick={confirmBatchImport} disabled={batchBusy||batchErrorCount>0||batchPreview.readyCount===0}>{batchBusy?<LoaderCircle className="spin" size={15}/>:<Save size={15}/>} Sahkan & simpan fail</button></div>
            {batchErrorCount>0&&<Notice kind="warning">Buang fail yang gagal atau betulkan pilihan subjek/tingkatan, kemudian jalankan pratonton sekali lagi. Tiada fail akan disimpan secara separa.</Notice>}
          </div>}
          {batchImported&&<div className="batch-generated-panel">
            {batchImported.partial&&<Notice kind="warning">Sebahagian fail berjaya disimpan. Fail yang belum selesai kekal dalam senarai import; semak Bank RPT sebelum mencuba semula.</Notice>}
            <div className="panel-heading"><div><h3>Sumber berjaya diimport</h3><p>{batchImported.fileCount} fail · {batchImported.sourceCount} kumpulan RPT · {batchImported.totalRecords} rekod.</p></div><span className="status-badge ok">Diarkibkan</span></div>
            <div className="table-scroll"><table><thead><tr><th>Subjek</th><th>Tingkatan</th><th>Fail sumber</th><th>Rekod</th></tr></thead><tbody>{batchImported.sources.map(source=><tr key={source.id}><td>{source.subject}</td><td>Tingkatan {source.level}</td><td className="filename-cell">{source.fileName}</td><td>{source.recordCount}</td></tr>)}</tbody></table></div>
            {batchGenerationResult?.partial&&<Notice kind="warning">{batchGenerationResult.failures?.map(item=>`${item.title}: ${item.error}`).join(' · ')}</Notice>}
            <div className="button-row"><button className="button primary" type="button" onClick={generateAllBatch} disabled={batchBusy}>{batchBusy?<LoaderCircle className="spin" size={15}/>:<Workflow size={15}/>} {batchGenerationResult?.partial?'Cuba jana semula':`Jana semua ${batchImported.sourceCount} RPT serentak`}</button></div>
          </div>}
        </div>

        <div className="panel form-panel single-import-panel">
          <div className="panel-heading"><div><h3>Import satu RPT</h3><p>Untuk memproses satu fail secara berasingan.</p></div></div>
          <div className="form-grid">
            <label className="field"><span>Tahun sumber</span><input type="number" min="2000" max="2100" value={sourceYear} onChange={e=>{setSourceYear(e.target.value);setPreview(null);setSinglePreparedGroups([]);}}/></label>
            <label className="field"><span>Tahun sasaran</span><input type="number" min="2000" max="2100" value={targetYear} onChange={e=>{setTargetYear(e.target.value);setPreview(null);setSinglePreparedGroups([]);}}/></label>
            <label className="field"><span>Tingkatan</span><select value={level} onChange={e=>{setLevel(e.target.value);setPreview(null);setSinglePreparedGroups([]);}}><option value="all">Auto — Tingkatan 1–5</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>Tingkatan {n}</option>)}</select></label>
            <label className="field"><span>Mata pelajaran</span><select value={subject} onChange={e=>{setSubject(e.target.value);setPreview(null);setSinglePreparedGroups([]);}}><option value="">Pilih subjek</option>{subjects.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
          </div>
          <label className="file-picker"><input type="file" accept=".doc,.docx,.xls,.xlsx,.csv,.pdf" onChange={e=>{setFile(e.target.files?.[0]||null);setPreview(null);setSinglePreparedGroups([]);}}/><Upload size={24}/><strong>{file?.name||'Pilih fail RPT'}</strong><span>DOC · DOCX · XLS · XLSX · CSV · PDF · Maks. 40 MB</span></label>
          <div className="button-row"><button className="button primary" type="button" onClick={readPreview} disabled={loading||!file||!subject}>{loading?<LoaderCircle className="spin" size={15}/>:<Search size={15}/>} Baca & pratonton</button>{preview&&<button className="button secondary" type="button" onClick={()=>{setPreview(null);setSinglePreparedGroups([]);}}>Batal</button>}</div>
          {progress&&<Notice kind={preview?'success':'info'} className="progress-notice">{progress}</Notice>}
        </div>

        {preview&&<div className="panel table-panel preview-panel"><div className="panel-heading"><div><h3>Pratonton hasil bacaan</h3><p>Semak rekod dan helaian yang dikenal pasti sebelum disimpan.</p></div><span className="small-count">{preview.statistics?.totalRecords||0} rekod</span></div>
          <div className="stats-grid compact-stats"><Stat label="Rekod dibaca" value={preview.statistics?.totalRecords||0} icon={FileText}/><Stat label="Minggu dikenal pasti" value={preview.statistics?.withWeek||0} icon={CalendarDays}/><Stat label="Kandungan utama" value={preview.statistics?.withPrimaryContent||0} icon={BookOpen}/><Stat label="Menggunakan Tajuk" value={preview.statistics?.usingTitleFallback||0} icon={FileSpreadsheet}/></div>
          {groupSummary.length>0&&<div className="table-scroll"><table><thead><tr><th>Tingkatan</th><th>Kurikulum sumber → sasaran</th><th>Helaian</th><th>Rekod</th><th>Kolum RPT dikenal pasti</th><th>Amaran</th></tr></thead><tbody>{groupSummary.map(group=><tr key={group.level}><td>Tingkatan {group.level}</td><td>{group.curriculum?.sourceFramework||'—'} → {group.curriculum?.targetFramework||'—'}</td><td>{(group.sheetNames||[]).join(', ')||'—'}</td><td>{group.statistics?.totalRecords||0}</td><td>{(group.columnSchema||[]).map(c=>c.label).join(' · ')||'Teks asal'}</td><td>{group.warnings?.length?group.warnings.join(' | '):'—'}</td></tr>)}</tbody></table></div>}
          {(preview.warnings||[]).length>0&&<Notice kind="warning">{preview.warnings.join(' · ')}</Notice>}
          <div className="button-row"><button className="button primary" type="button" onClick={confirmImport} disabled={loading}>{loading?<LoaderCircle className="spin" size={15}/>:<Save size={15}/>} Sahkan & simpan ke arkib</button></div>
        </div>}
        {!subjects.length&&<div className="panel"><Notice kind="warning">Senarai subjek kosong. Tambahkan subjek dalam Tetapan Sistem.</Notice></div>}
      </div>

      <aside className="panel rpt-availability-section" aria-label="Senarai RPT sedia ada">
        <div className="rpt-availability-heading">
          <div><h3>RPT sedia ada</h3><p>Tahun {batchTargetYear}</p></div>
          <span className="rpt-availability-count" title={`${availabilityCounts.available} daripada ${availabilityCounts.total} kombinasi mempunyai RPT`}>{availabilityCounts.available}/{availabilityCounts.total}</span>
        </div>
        {subjects.length ? <div className="table-scroll rpt-availability-scroll"><table className="rpt-availability-table">
          <thead><tr><th>Subjek</th>{[1,2,3,4,5].map(level=><th key={level} title={`Tingkatan ${level}`}>T{level}</th>)}</tr></thead>
          <tbody>{availabilityRows.map(row=><tr key={row.subject}>
            <td className="rpt-availability-subject">{row.subject}</td>
            {row.levels.map(cell=>{
              const incomplete=cell.plans.some(plan=>plan.recordCount===0);
              const needsReview=cell.duplicate||incomplete;
              const detail=cell.plans.map(plan=>`${plan.status==='APPROVED'?'Disahkan':'Draf'} · ${plan.recordCount} rekod`).join(' / ');
              const description=!cell.exists?'Tiada RPT':cell.duplicate?`Pendua: ${cell.plans.length} RPT. ${detail}`:incomplete?`Perlu semak kandungan. ${detail}`:detail;
              return <td key={cell.level} className="rpt-availability-status-cell"><span role="img" className={`rpt-availability-mark ${!cell.exists?'absent':needsReview?'review':'present'}`} title={description} aria-label={`${row.subject}, Tingkatan ${cell.level}: ${description}`}>{!cell.exists?'×':needsReview?'!':'✓'}</span></td>;
            })}
          </tr>)}</tbody>
        </table></div> : <Notice kind="warning">Tiada subjek didaftarkan.</Notice>}
        <div className="rpt-availability-legend" aria-label="Petunjuk status"><span><b className="present">✓</b> Ada</span><span><b className="absent">×</b> Tiada</span><span><b className="review">!</b> Semak</span></div>
        <p className="rpt-availability-note">Status berdasarkan RPT yang telah disimpan dalam Bank RPT. Fail arkib yang belum dijana tidak dikira.</p>
      </aside>
    </div>
  </>;
}

function buildEditorColumns(sourceSchema = [], records = [], subject = '', sourceMeta = {}) {
  // Always rebuild the editor schema from the original source schema.
  // The former UI path only recognised a small subset of subjects and
  // forced every other subject through a generic activity/EMK layout.
  // D1 now returns sourceSchema with each source, so every subject can retain
  // its own original column names, ordering, extra fields and curriculum profile.
  const rawSource = Array.isArray(sourceMeta?.sourceSchema) && sourceMeta.sourceSchema.length
    ? sourceMeta.sourceSchema
    : (Array.isArray(sourceSchema) ? sourceSchema : []);
  const rows = Array.isArray(records) ? records : [];
  return buildRPTOutputSchema(rawSource, rows, subject);
}

function isBlankEditorContentRow(record, columns) {
  return !columns.some(column => {
    if (column.key === 'week' || column.key === 'dates') return false;
    return String(editorCellValue(record,column) ?? '').trim() !== '';
  });
}

function AnalysisPage({sources,selectedSource,onSelectSource,onCreated,notify}) {
  const [records,setRecords]=useState([]);
  const [originalRecords,setOriginalRecords]=useState([]);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [search,setSearch]=useState('');
  const [sourceWarnings,setSourceWarnings]=useState([]);
  const sourceMeta=sources.find(source=>source.id===selectedSource);
  const columns=buildEditorColumns(sourceMeta?.columnSchema, records, sourceMeta?.subject, sourceMeta || {});
  useEffect(()=>{
    let active=true;
    if(!selectedSource){setRecords([]);setOriginalRecords([]);setSourceWarnings([]);return undefined;}
    setSourceWarnings([]);
    setLoading(true);
    api(`/sources/${selectedSource}/records`).then(r=>{
      if(!active)return;
      const next=(r.records||[]).map(record=>({...record,extraFields:{...(record.extraFields||{})}}));
      setRecords(next);setOriginalRecords(next.map(record=>({...record,extraFields:{...(record.extraFields||{})}})));setSourceWarnings(r.warnings||[]);
    }).catch(e=>notify(e.message)).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[selectedSource]);
  const filtered=useMemo(()=>records.filter((record,index)=>
    !isBlankEditorContentRow(record,columns) &&
    !isRedundantWeekMaterialRow(record,records.slice(0,index)) &&
    columns.map(column=>editorCellValue(record,column)).join(' ').toLowerCase().includes(search.toLowerCase())
  ),[records,columns,search]);
  const originalById=useMemo(()=>Object.fromEntries(originalRecords.map(record=>[record.id,record])),[originalRecords]);
  const changes=useMemo(()=>{
    const output=[];
    records.forEach(record=>{
      const before=originalById[record.id];if(!before)return;
      const patch={id:record.id};let changed=false;const extras={...(record.extraFields||{})};let extrasChanged=false;
      columns.forEach(column=>{
        const oldValue=String(editorCellValue(before,column)??'');
        const newValue=String(editorCellValue(record,column)??'');
        if(oldValue===newValue)return;
        changed=true;
        const editableKeys=new Set(['week','dates','event','domain','field','subField','skill','title','subTitle','project','learningContent','sk','sp','objective','activity','bbm','emkKbat','bbmEmkKbat','emk','emkBbm','kbat','notes','rawText']);
        if(column.extra||!editableKeys.has(column.key)){extras[column.key]=editorCellValue(record,column);extrasChanged=true;}
        else if(column.layoutRole==='weekDates'){
          const parsedWeekDates=parseKP2027WeekDatesEditor(editorCellValue(record,column),record);
          patch.week=parsedWeekDates.week;patch.dates=parsedWeekDates.dates;patch.manualWeekOverride=true;
        }
        else if(column.key==='dates')patch.dates=editorCellValue(record,column);
        else if(column.key==='week')patch.week=editorCellValue(record,column)===''?null:Number(editorCellValue(record,column));
        else patch[column.key]=editorCellValue(record,column);
      });
      if(extrasChanged)patch.extraFields=extras;
      if(changed)output.push(patch);
    });
    return output;
  },[records,originalById,columns]);
  const update=(id,column,value)=>setRecords(old=>{
    const current=old.find(record=>record.id===id);
    if(!current)return old;
    const mergeKeys=Array.isArray(current.sourceMergedFields)?current.sourceMergedFields:[];
    const continuationKeys=Array.isArray(current.sourceMergedContinuations)?current.sourceMergedContinuations:[];
    const shouldUpdateWeekGroup=column.layoutRole==='weekDates'||column.key==='week'||column.key==='dates'||mergeKeys.includes(column.key)||continuationKeys.includes(column.key);
    const groupWeek=Number(current.originalWeek??current.week);
    const groupDates=String(current.dates??'');
    return old.map(record=>{
      const sameWeekGroup=record.sourceId===current.sourceId && Number(record.originalWeek??record.week)===groupWeek && String(record.dates??'')===groupDates;
      if(record.id!==id&&!(shouldUpdateWeekGroup&&sameWeekGroup))return record;
      if(column.extra)return {...record,extraFields:{...(record.extraFields||{}),[column.key]:value}};
      if(column.layoutRole==='weekDates'){const parsed=parseKP2027WeekDatesEditor(value,record);return {...record,week:parsed.week,dates:parsed.dates,manualWeekOverride:true};}
      if(column.key==='week')return {...record,week:value===''?'':Number(value),manualWeekOverride:true};
      return {...record,[column.key]:value};
    });
  });
  const saveAndStore=async()=>{
    if(!sourceMeta)return notify('Pilih sumber RPT dahulu.');
    setSaving(true);
    try{
      for(let index=0;index<changes.length;index+=20){
        const chunk=changes.slice(index,index+20);
        await Promise.all(chunk.map(({id,...patch})=>api(`/records/${id}`,{method:'PATCH',body:jsonBody(patch)})));
      }
      const generated=await api('/plans/generate',{method:'POST',body:jsonBody({sourceId:selectedSource})});
      const clean=records.map(record=>({...record,extraFields:{...(record.extraFields||{})}}));
      setOriginalRecords(clean);
      await onCreated(generated.plan);
    }catch(e){notify(`Gagal menyimpan RPT: ${e.message}`);}
    finally{setSaving(false);}
  };
  const discard=()=>{
    if(!changes.length)return;
    if(!window.confirm('Batalkan semua perubahan yang belum disimpan?'))return;
    setRecords(originalRecords.map(record=>({...record,extraFields:{...(record.extraFields||{})}})));
  };
  return <>
    <SectionTitle title="Analisis dan Semakan RPT" description="Ruang utama guru menyemak dan mengedit semua rekod RPT dalam jadual. Selepas disemak, simpan terus ke Bank RPT."
      actions={<><button className="button secondary" onClick={discard} disabled={!changes.length||saving}>Batal perubahan</button><button className="button primary" onClick={saveAndStore} disabled={!selectedSource||!records.length||saving}>{saving?<LoaderCircle className="spin" size={15}/>:<Save size={15}/>} {changes.length?`Simpan ${changes.length} perubahan & ke Bank RPT`:'Simpan ke Bank RPT'}</button></>}/>
    <div className="panel filter-panel"><div className="filter-row"><label className="field grow"><span>Pilih sumber RPT</span><select value={selectedSource} onChange={e=>onSelectSource(e.target.value)}><option value="">Pilih sumber</option>{sources.map(source=><option value={source.id} key={source.id}>{source.fileName} · T{source.level} · {source.subject} · {(source.processMode==='calendar'?'TAKWIM SASARAN':(source.processMode||source.role||'current').toUpperCase())}</option>)}</select></label><label className="field search-field"><span>Carian kandungan</span><div className="search-input"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari dalam semua kolum"/></div></label><div className="record-count">{filtered.length} / {records.length} rekod</div></div></div>
    {!selectedSource?<EmptyState title="Pilih sumber untuk disemak" text="Pilih fail daripada senarai arkib atau import RPT baharu."/>:loading?<div className="loading"><LoaderCircle className="spin"/> Membaca rekod sumber...</div>:<div className="panel table-panel analysis-editor-panel"><div className="panel-heading"><div><h3>Editor jadual RPT</h3><p>{columns.length} kolum templat sekolah.</p></div><div className="analysis-save-state"><span className={changes.length?'dirty-indicator':''}/>{changes.length?`${changes.length} perubahan belum disimpan`:'Tiada perubahan belum disimpan'}</div></div>
      <div className="editor-grid-scroll analysis-grid-scroll"><table className="editable-table rpt-dynamic-grid"><thead><tr>{columns.map(column=><th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{filtered.map((record,recordIndex)=>{
        const dirty=columns.some(column=>String(editorCellValue(originalById[record.id]||{},column)??'')!==String(editorCellValue(record,column)??''));
        const previousRecord=recordIndex>0?filtered[recordIndex-1]:null;
        return <tr key={record.id} className={dirty?'rpt-row-dirty':''}>{columns.map(column=>isWeekGroupContinuation(record,previousRecord,column.key)?<td key={column.key} className="rpt-merged-continuation" aria-label="Sel digabung dalam baris sebelumnya"/>:<td key={column.key}>{(column.kind==='number'||column.key==='week')&&column.layoutRole!=='weekDates'?<input className="rpt-grid-input week-cell-input" type="number" min="1" max="60" value={editorCellValue(record,column)??''} onChange={e=>update(record.id,column,e.target.value)}/>:column.kind==='text'?<input className="rpt-grid-input" value={editorCellValue(record,column)||''} onChange={e=>update(record.id,column,e.target.value)}/>:<textarea className="rpt-grid-textarea" value={editorCellValue(record,column)||''} onChange={e=>update(record.id,column,e.target.value)} rows={2}/>}</td>)}</tr>;
      })}</tbody></table></div>
      {sourceWarnings.length>0&&<Notice kind="warning">{sourceWarnings.join(' · ')}</Notice>}
      {records.some(record=>record.rawText)&&<Notice kind="warning">Sebahagian kandungan dikekalkan sebagai teks asal kerana struktur jadual tidak dapat dipadankan dengan yakin. Guru boleh membetulkannya dalam jadual ini.</Notice>}
      <div className="editor-grid-footer"><span></span><button className="button primary" onClick={saveAndStore} disabled={!selectedSource||!records.length||saving}>{saving?<LoaderCircle className="spin" size={15}/>:<Save size={15}/>} Simpan ke Bank RPT</button></div>
    </div>}
  </>;
}

function RPTViewPage({planId,onBack,onEditSource,notify}) {
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loadError,setLoadError]=useState('');
  const [retryTick,setRetryTick]=useState(0);
  const [headerHeight,setHeaderHeight]=useState(114);
  useEffect(()=>{
    const header=document.querySelector('.site-header');
    if(!header)return undefined;
    const updateHeight=()=>{
      const next=Math.ceil(header.getBoundingClientRect().height);
      setHeaderHeight(current=>current===next?current:next);
    };
    updateHeight();
    if(typeof ResizeObserver!=='undefined'){
      const observer=new ResizeObserver(updateHeight);
      observer.observe(header);
      return ()=>observer.disconnect();
    }
    window.addEventListener('resize',updateHeight);
    return ()=>window.removeEventListener('resize',updateHeight);
  },[]);
  useEffect(()=>{
    let active=true;
    if(!planId){setData(null);setLoadError('Tiada ID RPT dipilih.');return undefined;}
    setLoading(true);setLoadError('');setData(null);
    requestBrowserRPTPreview(planId).then(result=>{if(active)setData(result);}).catch(error=>{
      if(!active)return;
      setLoadError(error.status===429
        ? 'Sistem sedang sibuk menyediakan pratonton RPT. Tunggu sebentar dan tekan Cuba semula.'
        : (error.message||'Paparan RPT gagal disediakan.'));
    }).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[planId,retryTick]);
  const exportFile=async kind=>{
    if(!data?.plan)return;
    setBusy(true);
    try{
      const blob=kind==='xlsx'&&data.xlsxBuffer
        ? new Blob([data.xlsxBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
        : await (await api(`/plans/${planId}/export/${kind}`,kind==='xlsx'
          ? {method:'POST'}
          : kind==='docx'
            ? {method:'POST',body:jsonBody({preview:data.preview})}
            : {})).blob();
      const extension=kind==='epbd-csv'?'csv':kind;
      const prefix=kind==='epbd-csv'?'ePBD':'RPT';
      downloadBlob(blob,`${prefix}_${String(data.plan.subject).replace(/[^a-z0-9]+/gi,'_')}_T${data.plan.level}_${data.plan.targetYear}.${extension}`);
      notify(kind==='epbd-csv'?'CSV ePBD berjaya dijana.':`Eksport ${kind.toUpperCase()} selesai.`);
    }catch(error){notify(error.message);}finally{setBusy(false);}
  };
  const print=()=>{
    if(!data?.preview)return;
    const html=buildRPTPrintDocument({preview:data.preview,plan:data.plan});
    const windowRef=window.open('','_blank');
    if(!windowRef)return notify('Pelayar menyekat pop-up. Benarkan pop-up untuk mencetak atau menyimpan PDF.');
    windowRef.document.write(html);windowRef.document.close();
  };
  const isPjpkDisplay = isPJPKSubject(data?.plan?.subject);
  const pjpkPreviewWidths = isPjpkDisplay ? getPJPKPreviewColumnWidths(data?.preview?.headers?.length || 10) : [];
  return <>
    <div className="rpt-view-toolbar" style={{'--rpt-toolbar-top':`${headerHeight}px`}}>
      <div className="rpt-view-toolbar-heading">
        <h2>{data?.plan?.title||'Paparan RPT'}</h2>
        <span>Pengurusan tindakan dokumen RPT</span>
      </div>
      <div className="rpt-view-icon-actions" aria-label="Tindakan RPT">
        <span className="rpt-action-tooltip" data-tooltip="Kembali ke Bank RPT">
          <button type="button" className="rpt-icon-action" onClick={onBack} aria-label="Kembali ke Bank RPT" title="Kembali ke Bank RPT"><ArrowLeft size={18}/></button>
        </span>
        {data?.plan?.sourceId&&<span className="rpt-action-tooltip" data-tooltip="Semak / Edit Sumber">
          <button type="button" className="rpt-icon-action" onClick={()=>onEditSource(data.plan.sourceId)} aria-label="Semak / Edit Sumber" title="Semak / Edit Sumber"><FileEdit size={18}/></button>
        </span>}
        <span className="rpt-action-tooltip" data-tooltip="Eksport Excel">
          <button type="button" className="rpt-icon-action primary" onClick={()=>exportFile('xlsx')} disabled={busy||!data} aria-label="Eksport Excel" title="Eksport Excel"><FileSpreadsheet size={18}/></button>
        </span>
        <span className="rpt-action-tooltip" data-tooltip="Muat Turun Word (.docx)">
          <button type="button" className="rpt-icon-action" onClick={()=>exportFile('docx')} disabled={busy||!data} aria-label="Muat Turun Word (.docx)" title="Muat Turun Word (.docx)"><FileDown size={18}/></button>
        </span>
        <span className="rpt-action-tooltip" data-tooltip="Eksport CSV RPT">
          <button type="button" className="rpt-icon-action" onClick={()=>exportFile('csv')} disabled={busy||!data} aria-label="Eksport CSV RPT" title="Eksport CSV RPT"><FileText size={18}/></button>
        </span>
        <span className="rpt-action-tooltip" data-tooltip="CSV ePBD">
          <button type="button" className="rpt-icon-action" onClick={()=>exportFile('epbd-csv')} disabled={busy||!data} aria-label="CSV ePBD" title="CSV ePBD"><Database size={18}/></button>
        </span>
        <span className="rpt-action-tooltip" data-tooltip="Cetak / PDF">
          <button type="button" className="rpt-icon-action" onClick={print} disabled={!data} aria-label="Cetak / PDF" title="Cetak / PDF"><Printer size={18}/></button>
        </span>
      </div>
    </div>
    {loading?<div className="loading"><LoaderCircle className="spin"/> Menyediakan paparan template sekolah...</div>:loadError?<div className="panel rpt-load-error"><Notice kind="error">Paparan RPT gagal dimuatkan: {loadError}</Notice><div className="button-row"><button className="button secondary" onClick={onBack}>Kembali ke Bank RPT</button><button className="button primary" onClick={()=>setRetryTick(value=>value+1)}><RefreshCw size={15}/> Cuba semula</button></div></div>:!data?<EmptyState title="RPT tidak ditemui" text="Kembali ke Bank RPT dan pilih dokumen yang tersedia."/>:<>
      <div className="rpt-view-meta"><div><strong>{data.plan.subject} · Tingkatan {data.plan.level}</strong><span>{data.plan.recordCount} rekod sumber · Takwim {data.plan.targetYear} · {data.plan.sourceFramework||'—'} → {data.plan.targetFramework||'—'}</span></div><span className={`status-badge ${data.plan.status==='APPROVED'?'ok':'warning'}`}>{data.plan.status||'DRAFT'}</span></div>
      <div className={`rpt-document-shell${isPjpkDisplay?' rpt-document-shell-pjpk':''}`}><div className="rpt-document-heading"><h1>{data.preview.title}</h1><h2>{data.preview.subtitle}</h2><div className="rpt-document-school"><span>{data.preview.school}</span><span>{data.preview.subjectInfo}</span></div></div>
        <div className={`rpt-document-table-wrap${isPjpkDisplay?' rpt-document-table-wrap-pjpk':''}`}><table className={`rpt-document-table${isPjpkDisplay?' rpt-document-table-pjpk':''}`} dir={data.preview.layoutType==='PENDIDIKAN_ISLAM_JAWI'?'rtl':undefined}>{isPjpkDisplay&&<colgroup>{pjpkPreviewWidths.map((width,index)=><col key={`pjpk-col-${index}`} style={{width:`${width}%`}}/>)}</colgroup>}<thead><tr>{data.preview.headers.map((header,index)=><th key={`${header}-${index}`}>{header}</th>)}</tr></thead><tbody><RPTPreviewRows rows={data.preview.rows} layoutType={data.preview.layoutType}/></tbody></table></div>
      </div>
    </>}
  </>;
}

const DEFAULT_EDITOR_SCHEMA = [
  {key:'week',label:'MINGGU',kind:'number'},
  {key:'dates',label:'TARIKH',kind:'text'},
  {key:'title',label:'TAJUK',kind:'textarea'},
  {key:'subTitle',label:'SUBTAJUK',kind:'textarea'},
  {key:'sk',label:'STANDARD KANDUNGAN',kind:'textarea'},
  {key:'sp',label:'STANDARD PEMBELAJARAN',kind:'textarea'},
  {key:'activity',label:'AKTIVITI',kind:'textarea'},
  {key:'bbm',label:'BBM',kind:'textarea'},
  {key:'emk',label:'EMK',kind:'textarea'},
  {key:'kbat',label:'KBAT',kind:'textarea'},
  {key:'notes',label:'CATATAN',kind:'textarea'}
];

function editorCellValue(row, column) {
  if (column.extra) return row.extraFields?.[column.key] ?? '';
  if (column.layoutRole === 'weekDates') return formatKP2027WeekDates(row);
  if (column.key === 'dates') return row.targetDates ?? row.dates ?? '';
  if (column.key === 'bbmEmkKbat') {
    const values=[row.bbmEmkKbat,row.emkKbat,row.bbm?`BBM: ${row.bbm}`:'',row.emk?`EMK: ${row.emk}`:'',row.kbat?`KBAT: ${row.kbat}`:''];
    return [...new Set(values.map(value=>String(value??'').trim()).filter(Boolean))].join('\n');
  }
  return row[column.key] ?? '';
}

function RPTPreviewRows({rows=[],layoutType=''}) {
  const standardPdf = layoutType === 'STANDARD_PDF';
  const islamicJawi = layoutType === 'PENDIDIKAN_ISLAM_JAWI';
  const renderRows = normalizeStandardPdfMeetingRows(rows,layoutType);
  return renderRows.map((row,index)=><tr key={`${row.rowNumber}-${index}`} className={row.kp2027T1MeetingContinuation?'kp2027-t1-meeting-continuation':(row.sainsT1MeetingContinuation?'sains-t1-meeting-continuation':undefined)}>
    {row.eventRow ? <>
      {islamicJawi ? <>
        <td>{row.cells?.[0]||''}</td><td colSpan={Math.max(1,(row.cells?.length||7)-(row.cells?.[row.cells.length-1]?2:1))} className="rpt-preview-event-cell" style={{textAlign:'center',fontWeight:700,verticalAlign:'middle'}}>{row.cells?.[1]||''}</td>{row.cells?.[row.cells.length-1] ? <td>{row.cells[row.cells.length-1]}</td> : null}
      </> : standardPdf ? <>
        {row.fullWidthEvent
          ? <td colSpan={row.cells?.length||9} className="rpt-preview-event-cell" style={{textAlign:'center',fontWeight:700,verticalAlign:'middle'}}>{row.cells[0]||''}</td>
          : <>
              <td>{row.cells[0]||''}</td>
              <td>{row.cells[1]||''}</td>
              <td colSpan={row.eventColSpan||7} className="rpt-preview-event-cell" style={{textAlign:'center',fontWeight:700,verticalAlign:'middle'}}>{row.cells[2]||''}</td>
              {row.eventColSpan < 7 && row.cells?.[8] ? <td>{row.cells[8]}</td> : null}
            </>}
      </> : <>
        {row.fullWidthEvent
          ? <td colSpan={8} className="rpt-preview-event-cell" style={{textAlign:'center',fontWeight:700,verticalAlign:'middle'}}>{row.cells[0]||''}</td>
          : row.termBreakEvent
            ? <>
                <td>{row.cells[0]||''}</td>
                <td colSpan={row.eventColSpan||7} className="rpt-preview-event-cell" style={{textAlign:'center',fontWeight:700,verticalAlign:'middle'}}>{row.cells[1]||''}</td>
              </>
            : <>
                <td>{row.cells[0]||''}</td>
                <td colSpan={row.eventColSpan||7} className="rpt-preview-event-cell" style={{textAlign:'center',fontWeight:700,verticalAlign:'middle'}}>{row.cells[1]||''}</td>
                {row.eventColSpan===6 ? <td>{row.cells[7]||''}</td> : null}
              </>}
      </>}
    </> : (()=>{
      const spans=new Map((row.rowSpanColumns||[])
        .filter(item=>!standardPdf||Number(item.index)===0)
        .map(item=>[Number(item.index),Number(item.rowSpan)]));
      return row.cells.map((cell,cellIndex)=>{
        if(shouldOmitRPTContinuationCell(row,cellIndex,layoutType))return null;
        // For every standard PDF, only MINGGU may receive rowspan. Legacy
        // metadata containing TARIKH or later columns is deliberately ignored.
        const explicitSpan=(standardPdf||islamicJawi)&&cellIndex!==0?undefined:spans.get(cellIndex);
        const rowSpan=explicitSpan||(!standardPdf&&!islamicJawi&&!row.continuation&&row.rowSpan>1&&cellIndex<2?row.rowSpan:undefined);
        return <td key={cellIndex} rowSpan={rowSpan} style={row.sainsT1MeetingContinuation?{borderTop:'1px solid #667984'}:(row.kp2027T1MeetingContinuation?{borderTop:'1px solid #667984'}:undefined)}>{cell||''}</td>;
      });
    })()}
  </tr>);
}

function ExportsPage({plans,selectedPlan,onSelectPlan,notify}) {
  const selected=plans.find(plan=>plan.id===selectedPlan)||plans[0];
  const [busy,setBusy]=useState(false);
  const [csvLevel,setCsvLevel]=useState(String(selected?.level||1));
  const [csvYear,setCsvYear]=useState(String(selected?.targetYear||2027));
  useEffect(()=>{if(selected){setCsvLevel(String(selected.level));setCsvYear(String(selected.targetYear));}},[selected?.id]);
  const csvYears=[...new Set(plans.filter(plan=>Number(plan.level)===Number(csvLevel)).map(plan=>Number(plan.targetYear)))].sort((a,b)=>b-a);
  const yearOptions=csvYears.length?csvYears:[Number(selected?.targetYear||csvYear||2027)];
  const csvLevelPlans=plans.filter(plan=>Number(plan.level)===Number(csvLevel)&&Number(plan.targetYear)===Number(csvYear));
  const changeCsvLevel=level=>{
    setCsvLevel(level);
    const years=[...new Set(plans.filter(plan=>Number(plan.level)===Number(level)).map(plan=>Number(plan.targetYear)))].sort((a,b)=>b-a);
    if(years.length)setCsvYear(String(years[0]));
    else setCsvYear(String(selected?.targetYear||2027));
  };
  const exportLevelCsv=async()=>{
    setBusy(true);
    try{const response=await api(`/exports/tingkatan/${csvLevel}/csv?year=${csvYear}`);const blob=await response.blob();downloadBlob(blob,`RPT_T${csvLevel}_${csvYear}_CSV.zip`);notify(`CSV RPT Tingkatan ${csvLevel} berjaya dijana.`);}
    catch(error){notify(error.message);}finally{setBusy(false);}
  };
  const exportLevelEpbdCsv=async()=>{
    setBusy(true);
    try{const response=await api(`/exports/tingkatan/${csvLevel}/epbd-csv?year=${csvYear}`);const blob=await response.blob();downloadBlob(blob,`ePBD_T${csvLevel}_${csvYear}_CSV.zip`);notify(`CSV ePBD Tingkatan ${csvLevel} berjaya dijana.`);}
    catch(error){notify(error.message);}finally{setBusy(false);}
  };
  const exportFile=async kind=>{
    if(!selected)return notify('Pilih RPT daripada Bank RPT dahulu.');
    setBusy(true);
    try{
      const response=await api(`/plans/${selected.id}/export/${kind}`,kind==='xlsx'?{method:'POST'}:{});
      const blob=await response.blob();
      const extension=kind==='epbd-csv'?'csv':kind;
      const prefix=kind==='epbd-csv'?'ePBD':'RPT';
      downloadBlob(blob,`${prefix}_${String(selected.subject).replace(/[^a-z0-9]+/gi,'_')}_T${selected.level}_${selected.targetYear}.${extension}`);
      notify(kind==='epbd-csv'?'CSV ePBD berjaya dijana.':`Eksport ${kind.toUpperCase()} selesai.`);
    }catch(error){notify(error.message);}finally{setBusy(false);}
  };
  const print=async()=>{
    if(!selected)return notify('Pilih RPT daripada Bank RPT dahulu.');
    setBusy(true);
    try{
      const result=await api(`/plans/${selected.id}/preview`);
      const html=buildRPTPrintDocument({preview:result.preview,plan:selected});
      const w=window.open('','_blank');
      if(!w)throw new Error('Pelayar menyekat pop-up. Benarkan pop-up untuk mencetak atau menyimpan PDF.');
      w.document.write(html);w.document.close();
    }catch(error){notify(error.message);}finally{setBusy(false);}
  };
  return <>
    <SectionTitle title="Eksport RPT"/>
    <div className="panel form-panel export-panel">
      <label className="field"><span>Pilih RPT daripada Bank RPT</span><select value={selected?.id||''} onChange={event=>onSelectPlan(event.target.value)}><option value="">Pilih RPT</option>{plans.map(plan=><option value={plan.id} key={plan.id}>T{plan.level} · {plan.subject} · {plan.targetYear}</option>)}</select></label>
      {!selected?<EmptyState title="Belum ada RPT tersusun" text="Import dan semak RPT, kemudian simpan ke Bank RPT sebelum membuat eksport."/>:<>
        <div className="export-summary"><FileSpreadsheet size={28}/><div><strong>{selected.title}</strong><span>{selected.recordCount} rekod · Tingkatan {selected.level} · Tahun {selected.targetYear}</span></div></div>
        <div className="export-actions"><button className="button primary" onClick={()=>exportFile('xlsx')} disabled={busy}><Download size={16}/> Eksport Excel (template sekolah)</button><button className="button secondary" onClick={()=>exportFile('csv')} disabled={busy}><Download size={16}/> Eksport CSV RPT</button><button className="button secondary" onClick={()=>exportFile('epbd-csv')} disabled={busy}><Download size={16}/> CSV ePBD</button><button className="button secondary" onClick={print} disabled={busy}><FileText size={16}/> Cetak / Simpan PDF</button></div>
      </>}
      <div className="export-bulk">
        <div className="export-bulk-heading"><h3>Eksport mengikut Tingkatan</h3><span className="small-count">{csvLevelPlans.length} RPT tersedia</span></div>
        <div className="export-bulk-row">
          <label className="field"><span>Tingkatan</span><select value={csvLevel} onChange={event=>changeCsvLevel(event.target.value)}>{[1,2,3,4,5].map(level=><option value={level} key={level}>Tingkatan {level}</option>)}</select></label>
          <label className="field"><span>Tahun</span><select value={csvYear} onChange={event=>setCsvYear(event.target.value)}>{yearOptions.map(year=><option value={year} key={year}>{year}</option>)}</select></label>
          <div className="export-bulk-actions"><button className="button secondary" onClick={exportLevelCsv} disabled={busy||csvLevelPlans.length===0}><Download size={16}/> CSV RPT T{csvLevel}</button><button className="button primary" onClick={exportLevelEpbdCsv} disabled={busy||csvLevelPlans.length===0}><Download size={16}/> CSV ePBD T{csvLevel}</button></div>
        </div>
      </div>
    </div>
  </>;
}

function TemplatePage({initial,notify,onSaved}) {
  const [file,setFile]=useState(null);
  const [busy,setBusy]=useState(false);
  const [active,setActive]=useState(null);
  useEffect(()=>{api('/templates').then(result=>setActive(result.template)).catch(error=>notify(error.message));},[]);
  const uploadTemplate=async()=>{
    if(!file)return notify('Pilih template Excel dahulu.');
    setBusy(true);
    try{const form=new FormData();form.append('file',file);const result=await api('/templates/upload',{method:'POST',body:form});setActive(result.template);setFile(null);await onSaved();notify('Template sekolah baharu telah ditetapkan.');}
    catch(error){notify(error.message);}finally{setBusy(false);}
  };
  return <>
    <SectionTitle title="Template Sekolah" description="Pilih dan muat naik template sekolah dalam format Excel. Template yang aktif digunakan untuk semua eksport RPT."/>
    <div className="panel form-panel">
      <div className="export-summary"><FileSpreadsheet size={30}/><div><strong>{active?.name||initial?.settings?.templateName||'Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx'}</strong><span>Template aktif · {active?.path||'templates/Template_RPT_Sekolah_2027_Takwim_Johor_v3_Bordered.xlsx'}</span></div></div>
      <label className="field"><span>Muat naik template sekolah baharu (.xlsx)</span><input type="file" accept=".xlsx" onChange={event=>setFile(event.target.files?.[0]||null)}/></label>
      <div className="button-row"><button className="button primary" onClick={uploadTemplate} disabled={!file||busy}>{busy?<LoaderCircle size={15} className="spin"/>:<Upload size={15}/>} Tetapkan template ini</button><span className="muted-text">Template asal dalam pakej tidak dipadam. Fail baharu disimpan sebagai template aktif.</span></div>
      <Notice kind="warning">Format template mestilah mempunyai helaian TINGKATAN 1 hingga TINGKATAN 5. Untuk eksport PJPK, sediakan juga helaian PJPK TINGKATAN 1 hingga PJPK TINGKATAN 5 dengan susunan kolum seperti template sekolah.</Notice>
    </div>
    
  </>;
}

function BackupPage({notify}) {
  const [loading,setLoading]=useState(false);
  const [sources,setSources]=useState([]);
  const [logs,setLogs]=useState([]);
  const [error,setError]=useState('');
  const [deletingAll,setDeletingAll]=useState(false);

  const loadAdminData=async()=>{
    setLoading(true);setError('');
    try{
      const [sourceData,auditData]=await Promise.all([api('/admin/sources'),api('/admin/audit?limit=80')]);
      setSources(sourceData.sources||[]);setLogs(auditData.items||[]);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  };

  useEffect(()=>{loadAdminData();},[]);

  const backup=async()=>{
    setLoading(true);
    try{
      const response=await fetch('/api/admin/backup');
      if(!response.ok){let message=`Backup gagal (HTTP ${response.status}).`;try{const body=await response.json();message=body.error||message;}catch{}throw new Error(message);}
      const blob=await response.blob();downloadBlob(blob,`RPT_Backup_${new Date().toISOString().slice(0,10)}.json`);notify('Fail backup JSON berjaya dimuat turun.');
    }catch(e){notify(e.message);}finally{setLoading(false);}
  };

  const removeSource=async source=>{
    const confirmed=window.confirm(`Padam fail arkib “${source.fileName}” dan rekod ekstrak sumber ini? RPT yang telah disimpan dalam Bank RPT tidak akan dipadam.`);
    if(!confirmed)return;
    try{await api(`/admin/sources/${source.id}`,{method:'DELETE'});await loadAdminData();notify('Arkib sumber dipadam. RPT tersusun sedia ada dikekalkan.');}
    catch(e){notify(e.message);}
  };

  const removeAllSources=async()=>{
    if(!sources.length||deletingAll)return;
    const expectedCount=sources.length;
    const confirmed=window.confirm(`AMARAN: Anda akan memadam SEMUA ${expectedCount} arkib fail sumber asal dan rekod ekstraknya. Fail asal dalam folder arkib tempatan turut dipadam. RPT yang telah disusun dalam Bank RPT, pelan janaan, Takwim dan tetapan TIDAK akan dipadam. Tindakan ini tidak boleh dibuat asal. Teruskan?`);
    if(!confirmed)return;
    const phrase='PADAM SEMUA ARKIB';
    const typed=window.prompt(`Untuk mengesahkan, taip tepat: ${phrase}`);
    if(typed!==phrase){if(typed!==null)notify('Pengesahan tidak sepadan. Tiada arkib dipadam.');return;}
    setDeletingAll(true);
    try{
      const result=await api('/admin/sources',{method:'DELETE',body:jsonBody({confirmation:phrase,expectedCount})});
      await loadAdminData();
      const removedFiles=Number(result.localFilesRemoved||0)+Number(result.driveFilesTrashed||0);
      const fileFailures=Number(result.driveFileFailures||0);
      notify(`${result.sourceCount} arkib dan ${result.recordCount} rekod sumber dipadam. ${removedFiles} fail asal dipadam/dibuang ke tong sampah${fileFailures?`; ${fileFailures} fail Drive perlu disemak`:''}. RPT dalam Bank RPT dikekalkan.`);
    }catch(e){await loadAdminData();notify(e.message);}
    finally{setDeletingAll(false);}
  };

  return <>
    <SectionTitle title="Backup & Data" description="Urus salinan data, arkib fail sumber asal dan sejarah aktiviti sistem." actions={<><button className="button secondary" onClick={loadAdminData} disabled={loading}><RefreshCw size={15}/> Segar semula</button><button className="button primary" onClick={backup} disabled={loading}>{loading?<LoaderCircle size={15} className="spin"/>:<DatabaseBackup size={15}/>} Muat turun backup JSON</button></>}/>
    <Notice kind="warning">Akses tanpa login ini ialah mod sementara untuk pembangunan tempatan. Apabila aplikasi dibuka melalui rangkaian atau hosting, perlindungan akses pentadbir kekal aktif sehingga kaedah login baharu disediakan.</Notice>
    {error&&<Notice kind="error">{error} Jika aplikasi sedang berjalan pada komputer ini, pastikan backend dimulakan pada localhost dalam mod pembangunan tempatan.</Notice>}
    <div className="panel table-panel"><div className="panel-heading"><div><h3>Arkib fail sumber asal</h3><p>Fail asal dikekalkan sebagai rujukan. Memadam arkib ini tidak memadam RPT yang telah disusun dalam Bank RPT.</p></div><div className="archive-heading-actions"><span className="small-count">{sources.length} fail</span><button className="button danger" type="button" onClick={removeAllSources} disabled={loading||deletingAll||sources.length===0}>{deletingAll?<LoaderCircle size={14} className="spin"/>:<Trash2 size={14}/>} {deletingAll?'Memadam arkib...':`Padam semua arkib (${sources.length})`}</button></div></div>
      {loading?<div className="loading"><LoaderCircle className="spin"/> Memuatkan arkib...</div>:sources.length===0?<EmptyState title="Tiada fail sumber" text="Fail asal yang diimport akan direkodkan di sini untuk pengurusan sistem."/>:<div className="table-scroll"><table><thead><tr><th>Fail asal</th><th>Tingkatan</th><th>Subjek</th><th>Tahun sumber</th><th>Tahun sasaran</th><th>Jenis proses</th><th>Rekod</th><th>Tindakan</th></tr></thead><tbody>{sources.map(source=><tr key={source.id}><td className="filename-cell">{source.fileAvailable?<a href={`/api/admin/sources/${source.id}/file`} target="_blank" rel="noreferrer">{source.fileName}</a>:source.fileName}</td><td>{source.level}</td><td>{source.subject}</td><td>{source.sourceYear}</td><td>{source.targetYear}</td><td>Takwim sasaran</td><td>{source.recordCount||0}</td><td className="action-cell"><button className="danger-text" onClick={()=>removeSource(source)}>Padam arkib</button></td></tr>)}</tbody></table></div>}
    </div>
    <Notice kind="warning">Backup ini dimuat turun ke komputer tempatan. Simpan fail di lokasi yang selamat. Backup automatik ke Google Drive belum diaktifkan.</Notice>
    <div className="panel table-panel"><div className="panel-heading"><div><h3>Log aktiviti terkini</h3><p>Sejarah import, tetapan, janaan dan penyuntingan.</p></div><span className="small-count">{logs.length} rekod</span></div>
      {logs.length===0?<EmptyState title="Belum ada aktiviti" text="Aktiviti sistem akan direkodkan di sini."/>:<div className="table-scroll"><table><thead><tr><th>Masa</th><th>Tindakan</th><th>Butiran</th></tr></thead><tbody>{logs.map((item,i)=><tr key={item.id||i}><td>{item.at}</td><td>{item.action}</td><td>{item.detail}</td></tr>)}</tbody></table></div>}
    </div>
  </>;
}

function AccountManagement({session,onReauth,notify}) {
  const [accounts,setAccounts] = useState(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [admin1Username,setAdmin1Username] = useState('admin');
  const [admin1Password,setAdmin1Password] = useState('');
  const [admin2Enabled,setAdmin2Enabled] = useState(false);
  const [admin2Username,setAdmin2Username] = useState('');
  const [admin2Password,setAdmin2Password] = useState('');
  const [teacherEnabled,setTeacherEnabled] = useState(false);
  const [teacherUsername,setTeacherUsername] = useState('');
  const [teacherPassword,setTeacherPassword] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const result=await api('/auth/accounts');
      const value=result.accounts||{};
      setAccounts(value);
      setAdmin1Username(value.admin1?.username||'admin');
      setAdmin2Enabled(Boolean(value.admin2?.configured));
      setAdmin2Username(value.admin2?.username||'');
      setTeacherEnabled(Boolean(value.teacher?.configured));
      setTeacherUsername(value.teacher?.username||'');
    } catch(e) { notify(e.message); }
    finally { setLoading(false); }
  };
  useEffect(()=>{load();},[]);

  const save = async () => {
    setSaving(true);
    try {
      const payload={accounts:{
        admin1:{username:admin1Username,password:admin1Password},
        admin2:admin2Enabled?{enabled:true,username:admin2Username,password:admin2Password}:{enabled:false},
        teacher:teacherEnabled?{enabled:true,username:teacherUsername,password:teacherPassword}:{enabled:false}
      }};
      const result=await api('/auth/accounts',{method:'PUT',body:jsonBody(payload)});
      setAccounts(result.accounts||null);
      setAdmin1Password('');setAdmin2Password('');setTeacherPassword('');
      if(result.reauthRequired){
        notify('ID atau kata laluan Admin semasa telah berubah. Sila log masuk semula menggunakan kelayakan baharu.');
        await onReauth?.();
        return;
      }
      notify('Tetapan akaun Admin dan Guru berjaya disimpan.');
      await load();
    } catch(e) { notify(e.message); }
    finally { setSaving(false); }
  };

  return <section className="panel account-management-panel">
    <div className="panel-heading"><div><h3>Akaun dan Kawalan Akses</h3><p>Urus dua akaun Admin dan satu akaun Guru bersama. Kata laluan disimpan dalam bentuk hash, bukan teks asal.</p></div><ShieldCheck size={21}/></div>
    {loading?<div className="loading"><LoaderCircle size={16} className="spin"/> Memuatkan akaun...</div>:<>
      <div className="account-grid">
        <div className="account-card admin-account-card">
          <div className="account-card-heading"><span className="account-icon"><ShieldCheck size={18}/></span><div><strong>Admin 1 · Akaun utama</strong><small>{accounts?.admin1?.configured?'Aktif':'Belum ditetapkan'}</small></div><span className="status-badge ok">Admin</span></div>
          <label className="field"><span>ID Admin 1</span><input value={admin1Username} onChange={e=>setAdmin1Username(e.target.value)} maxLength={48} autoComplete="off"/></label>
          <label className="field"><span>Kata laluan baharu <small>(kosong jika tidak mahu menukar)</small></span><input type="password" value={admin1Password} onChange={e=>setAdmin1Password(e.target.value)} placeholder="Minimum 10 aksara" autoComplete="new-password"/></label>
          <small className="muted-text">Kelayakan awal: ID admin · kata laluan admin123. Tukar kepada kata laluan yang lebih kukuh.</small>
        </div>
        <div className="account-card admin-account-card">
          <div className="account-card-heading"><span className="account-icon"><ShieldCheck size={18}/></span><div><strong>Admin 2 · Akaun kedua</strong><small>{accounts?.admin2?.configured?'Aktif':'Belum ditetapkan'}</small></div><span className="status-badge ok">Admin</span></div>
          <label className="account-toggle"><input type="checkbox" checked={admin2Enabled} onChange={e=>setAdmin2Enabled(e.target.checked)}/><span>Aktifkan akaun Admin 2</span></label>
          {admin2Enabled&&<>
            <label className="field"><span>ID Admin 2</span><input value={admin2Username} onChange={e=>setAdmin2Username(e.target.value)} placeholder="Contoh: admin2" maxLength={48} autoComplete="off"/></label>
            <label className="field"><span>Kata laluan {accounts?.admin2?.configured?'baharu (kosong jika kekal)':'Admin 2'}</span><input type="password" value={admin2Password} onChange={e=>setAdmin2Password(e.target.value)} placeholder="Minimum 10 aksara" autoComplete="new-password"/></label>
          </>}
        </div>
        <div className="account-card teacher-account-card">
          <div className="account-card-heading"><span className="account-icon"><UserRound size={18}/></span><div><strong>Akaun Guru · Dikongsi</strong><small>{accounts?.teacher?.configured?'Aktif':'Belum ditetapkan'}</small></div><span className="status-badge neutral">Guru</span></div>
          <Notice kind="info">Semua guru menggunakan ID dan kata laluan yang sama. Tiada akaun individu diperlukan.</Notice>
          <label className="account-toggle"><input type="checkbox" checked={teacherEnabled} onChange={e=>setTeacherEnabled(e.target.checked)}/><span>Aktifkan log masuk Guru</span></label>
          {teacherEnabled&&<>
            <label className="field"><span>ID Guru bersama</span><input value={teacherUsername} onChange={e=>setTeacherUsername(e.target.value)} placeholder="Contoh: guru" maxLength={48} autoComplete="off"/></label>
            <label className="field"><span>Kata laluan {accounts?.teacher?.configured?'baharu (kosong jika kekal)':'Guru bersama'}</span><input type="password" value={teacherPassword} onChange={e=>setTeacherPassword(e.target.value)} placeholder="Minimum 8 aksara" autoComplete="new-password"/></label>
          </>}
        </div>
      </div>
      <div className="account-save-row"><p className="muted-text">Perubahan kata laluan hanya terpakai selepas disimpan. Semua sesi bagi akaun yang diubah akan tamat secara automatik.</p><button className="button primary" type="button" onClick={save} disabled={saving}>{saving?<LoaderCircle size={15} className="spin"/>:<Save size={15}/>} Simpan akaun dan akses</button></div>
    </>}
  </section>;
}

function SettingsPage({initial,health,session,onSaved,notify,onReauth}) {
  const [school,setSchool]=useState(initial?.settings?.schoolName||'');
  const [year,setYear]=useState(initial?.settings?.targetYear||2027);
  const [saving,setSaving]=useState(false);
  const [subjects,setSubjects]=useState(initial?.settings?.subjects||[]);
  const [newSubject,setNewSubject]=useState('');
  const [subjectSaving,setSubjectSaving]=useState(false);
  const subjectSignature=JSON.stringify(initial?.settings?.subjects||[]);
  useEffect(()=>{
    setSchool(initial?.settings?.schoolName||'');
    setYear(initial?.settings?.targetYear||2027);
    setSubjects(initial?.settings?.subjects||[]);
  },[initial?.settings?.schoolName,initial?.settings?.targetYear,subjectSignature]);

  const save=async()=>{
    setSaving(true);
    try{
      await api('/settings',{method:'PUT',body:jsonBody({schoolName:school,targetYear:Number(year)})});
      await onSaved();notify('Tetapan sistem disimpan.');
    }catch(e){notify(e.message);}finally{setSaving(false);}
  };

  const saveSubjects=async(nextList,successMessage)=>{
    setSubjectSaving(true);
    try{
      const result=await api('/settings',{method:'PUT',body:jsonBody({subjects:nextList})});
      const saved=result.settings?.subjects||nextList;
      setSubjects(saved);setNewSubject('');
      await onSaved();notify(successMessage);
    }catch(e){notify(e.message);}finally{setSubjectSaving(false);}
  };

  const addSubject=async()=>{
    const name=newSubject.trim().replace(/\s+/g,' ');
    if(!name)return notify('Masukkan nama mata pelajaran.');
    if(name.length>100)return notify('Nama subjek tidak boleh melebihi 100 aksara.');
    if(subjects.some(item=>item.toLocaleLowerCase('ms')===name.toLocaleLowerCase('ms')))return notify('Subjek ini sudah ada dalam senarai.');
    if(subjects.length>=200)return notify('Maksimum 200 subjek boleh didaftarkan.');
    await saveSubjects([...subjects,name],`Subjek “${name}” berjaya ditambah.`);
  };

  const deleteSubject=async(name)=>{
    const confirmed=window.confirm(`Padam “${name}” daripada senarai pilihan subjek? Rekod RPT lama dan fail yang telah disimpan tidak akan dipadam.`);
    if(!confirmed)return;
    await saveSubjects(subjects.filter(item=>item!==name),`Subjek “${name}” dikeluarkan daripada senarai pilihan. Rekod lama dikekalkan.`);
  };

  return <>
    <SectionTitle title="Tetapan Sistem" description="Konfigurasi maklumat sekolah, senarai mata pelajaran dan sambungan storan."/>
    <div className="two-column-layout">
      <div className="panel form-panel"><h3>Maklumat RPT</h3><label className="field"><span>Nama sekolah</span><input value={school} onChange={e=>setSchool(e.target.value)} placeholder="Nama sekolah"/></label><label className="field"><span>Tahun sasaran</span><input type="number" value={year} onChange={e=>setYear(e.target.value)}/></label><button className="button primary" onClick={save} disabled={saving}>{saving?<LoaderCircle size={15} className="spin"/>:<Save size={15}/>} Simpan tetapan</button></div>
      <div className="panel"><div className="panel-heading"><h3>Sambungan pangkalan data</h3><Database size={19}/></div><div className="storage-status"><span className={`status-dot ${health?.ok?'good':'bad'}`}/><strong>{health?.storageDriver==='gas'?'Google Sheets Bridge':'Storan pembangunan tempatan'}</strong></div><p className="muted-text">{health?.storageDriver==='gas'?'Backend Node.js menyimpan rekod melalui Apps Script Bridge.':'Aplikasi masih menggunakan local JSON store. Data berada pada server/peranti pembangunan ini, bukan dalam Google Sheets.'}</p>
        <Notice kind={health?.storageDriver==='gas'?'success':'warning'}>{health?.storageDriver==='gas'?'Google Sheets Bridge aktif.':'Untuk mengaktifkan Google Sheets, pasang Apps Script Bridge, deploy mengikut polisi Workspace, kemudian isi GAS_BRIDGE_URL dan GAS_BRIDGE_SECRET dalam .env.'}</Notice>
        <p className="muted-text">Mod storan dipilih melalui `STORAGE_DRIVER` dalam fail .env. Jangan masukkan secret dalam frontend atau GitHub.</p>
      </div>
    </div>

    <section className="panel subject-settings-panel">
      <div className="panel-heading">
        <div><h3>Senarai Mata Pelajaran</h3><p>Subjek di sini akan dipaparkan dalam pilihan Mata Pelajaran semasa Import RPT.</p></div>
        <span className="small-count">{subjects.length} subjek</span>
      </div>
      <div className="subject-add-row">
        <label className="field"><span>Nama subjek baharu</span><input value={newSubject} maxLength={100} onChange={e=>setNewSubject(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addSubject();}}} placeholder="Contoh: Pendidikan Jasmani dan Kesihatan"/></label>
        <button className="button primary" type="button" onClick={addSubject} disabled={subjectSaving||!newSubject.trim()}>{subjectSaving?<LoaderCircle size={15} className="spin"/>:<Plus size={15}/>} Tambah Subjek</button>
      </div>
      {subjects.length===0?<EmptyState title="Belum ada subjek" text="Tambah subjek menggunakan ruangan di atas."/>:<div className="table-scroll subject-table-wrap"><table className="subject-table"><thead><tr><th style={{width:'64px'}}>Bil.</th><th>Nama mata pelajaran</th><th style={{width:'140px'}}>Tindakan</th></tr></thead><tbody>{subjects.map((name,index)=><tr key={`${name}-${index}`}><td>{index+1}</td><td><strong>{name}</strong></td><td><button className="danger-text subject-delete-button" type="button" disabled={subjectSaving} onClick={()=>deleteSubject(name)}><Trash2 size={14}/> Padam</button></td></tr>)}</tbody></table></div>}
    </section>
    {session?.mustChangePassword&&<Notice kind="warning">Anda masih menggunakan kata laluan Admin awal. Sila tukar kata laluan sekarang.</Notice>}
    <AccountManagement session={session} onReauth={onReauth} notify={notify}/>
  </>;
}
