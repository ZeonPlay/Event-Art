const app=document.getElementById('adminApp');
const toastBox=document.getElementById('toast');
const state={csrf:'',user:null,data:null};
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function date(v){if(!v)return '—';const d=new Date(String(v).replace(' ','T'));return Number.isNaN(d.getTime())?esc(v):d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});}
function toast(v){toastBox.textContent=v;toastBox.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>toastBox.classList.remove('show'),2600);}
async function api(url,opts={}){
 const options={...opts,headers:{...(opts.headers||{})}};
 if(options.body&&!(options.body instanceof FormData)&&typeof options.body!=='string'){options.headers['Content-Type']='application/json';options.body=JSON.stringify(options.body);}
 if(options.method&&options.method!=='GET')options.headers['X-CSRF-Token']=state.csrf;
 const response=await fetch(url,{...options,credentials:'same-origin'});
 let data={};try{data=await response.json();}catch{}
 if(data.csrfToken)state.csrf=data.csrfToken;
 if(!response.ok){const error=new Error(data.error||'Permintaan gagal.');error.status=response.status;error.mustChangePassword=Boolean(data.mustChangePassword);throw error;}
 return data;
}
function layout(content){
 app.innerHTML='<header class="admin-header"><a class="brand" href="/"><span class="brand-mark">E</span><span>event<span class="brand-soft">art</span><small> / ADMIN</small></span></a><div class="admin-header-actions"><a class="outline-button" href="/">Kembali ke aplikasi</a><button class="outline-button" data-action="theme">◐ Tema</button>'+(state.user?'<button class="outline-button" data-action="logout">Keluar</button>':'')+'</div></header><section class="admin-content">'+content+'</section>';
}
function login(){
 layout('<div class="admin-auth"><p class="eyebrow">EVENTART / ADMINISTRATION</p><h1>Area administrasi</h1><p class="muted">Masuk menggunakan akun Admin atau Super Admin.</p><form class="stack-form" data-form="login"><label>Email atau username<input name="identity" autocomplete="username" required></label><label>Kata sandi<input name="password" type="password" autocomplete="current-password" required></label><button class="primary-button full">Masuk</button></form></div>');
}
function changePassword(){
 layout('<div class="admin-auth"><p class="eyebrow">KEAMANAN AKUN</p><h1>Ganti kata sandi awal</h1><p class="muted">Super Admin dan Admin baru wajib mengganti kata sandi awal sebelum masuk ke panel.</p><form class="stack-form" data-form="password"><label>Kata sandi saat ini<input name="oldPassword" type="password" required></label><label>Kata sandi baru<input name="newPassword" type="password" minlength="10" maxlength="72" required></label><button class="primary-button full">Simpan kata sandi</button></form></div>');
}
function render(){
 if(!state.user){login();return;}
 if(!state.user.roles.some(r=>['admin','super_admin'].includes(r))){layout('<div class="admin-auth"><h1>Akses ditolak</h1><p class="muted">Akun ini tidak memiliki role Admin.</p><a class="primary-button" href="/">Kembali ke EventArt</a></div>');return;}
 if(state.user.mustChangePassword){changePassword();return;}
 const d=state.data||{verifications:[],reports:[],logs:[],counts:{activeUsers:0,events:0,visiblePosts:0}};
 const verifications=(d.verifications||[]).map(v=>'<article class="admin-item"><div class="admin-item-main"><b>'+esc(v.userName)+' <small>@'+esc(v.username)+'</small></b><p>'+esc(v.description)+'</p><a href="'+esc(v.proof)+'" target="_blank" rel="noopener">Lihat bukti verifikasi</a><small>Dikirim '+date(v.createdAt)+'</small></div><div class="admin-actions"><button class="small-button approve" data-action="review" data-id="'+v.id+'" data-decision="approve">Setujui</button><button class="small-button danger" data-action="review" data-id="'+v.id+'" data-decision="reject">Tolak</button><button class="small-button danger" data-action="review" data-id="'+v.id+'" data-decision="permanent_reject">Tolak permanen</button></div></article>').join('')||'<p class="muted">Tidak ada pengajuan baru.</p>';
 const reports=(d.reports||[]).map(r=>'<article class="admin-item"><div class="admin-item-main"><b>Laporan #'+r.id+'</b><p>'+esc(r.reason)+'</p><small>Pelapor: '+esc(r.reporterName)+' · '+date(r.createdAt)+'</small></div><div class="admin-actions">'+(r.postId?'<button class="small-button danger" data-action="moderate" data-kind="post" data-id="'+r.postId+'">Sembunyikan postingan</button>':'')+(r.targetUserId?'<button class="small-button danger" data-action="moderate" data-kind="user" data-id="'+r.targetUserId+'">Nonaktifkan akun</button>':'')+'<button class="small-button" data-action="close-report" data-id="'+r.id+'">Tutup laporan</button></div></article>').join('')||'<p class="muted">Tidak ada laporan baru.</p>';
 const logs=(d.logs||[]).map(l=>'<article class="admin-log"><b>'+esc(l.action)+'</b><small>'+esc(l.adminName)+' · '+date(l.createdAt)+'</small><p>'+esc(l.reason)+'</p></article>').join('')||'<p class="muted">Belum ada tindakan moderasi.</p>';
 layout('<div class="admin-title"><div><p class="eyebrow">EVENTART / ADMINISTRATION</p><h1>Administrasi</h1><p class="muted">Halo, '+esc(state.user.name)+'. Seluruh tindakan moderasi memerlukan alasan dan tercatat.</p></div><span class="role-pill">'+(state.user.roles.includes('super_admin')?'Super Admin':'Admin')+'</span></div><div class="stats-grid"><div><b>'+d.counts.activeUsers+'</b><span>Akun aktif</span></div><div><b>'+d.counts.events+'</b><span>Acara</span></div><div><b>'+d.counts.visiblePosts+'</b><span>Postingan terlihat</span></div></div>'+
 (state.user.roles.includes('super_admin')?'<section class="admin-card"><h2>Tambah Admin</h2><form class="admin-add-form" data-form="add-admin"><label>Nama<input name="name" required></label><label>Username<input name="username" required></label><label>Email<input name="email" type="email" required></label><label>Kata sandi awal<input name="password" type="password" minlength="12" required></label><button class="primary-button">Tambah Admin</button></form><p class="muted">Akun baru harus mengganti kata sandi saat login pertama.</p></section>':'')+
 '<section class="admin-card"><div class="admin-section-heading"><h2>Verifikasi Penyelenggara</h2><span class="count">'+(d.verifications||[]).length+'</span></div>'+verifications+'</section><section class="admin-card"><div class="admin-section-heading"><h2>Laporan komunitas</h2><span class="count">'+(d.reports||[]).length+'</span></div>'+reports+'</section><section class="admin-card"><h2>Log moderasi</h2>'+logs+'</section>');
}
async function reload(){state.data=await api('/api/admin/overview');render();}
function handle(error){toast(error.message);if(error.mustChangePassword){state.user.mustChangePassword=true;changePassword();}else if(error.status===401){state.user=null;render();}}
document.addEventListener('click',async event=>{
 const b=event.target.closest('[data-action]');if(!b)return;
 const id=b.dataset.id;
 try{
  if(b.dataset.action==='theme'){document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';localStorage.setItem('eventart-theme',document.documentElement.dataset.theme);}
  else if(b.dataset.action==='logout'){await api('/api/auth/logout',{method:'POST',body:{}});state.user=null;state.data=null;login();}
  else if(b.dataset.action==='review'){
    const decision=b.dataset.decision;const reason=decision==='approve'?'':prompt('Alasan keputusan (wajib untuk penolakan):');
    if(decision!=='approve'&&!reason?.trim())return;
    await api('/api/admin/verification/'+id+'/review',{method:'POST',body:{decision,reason}});
    toast('Pengajuan telah ditinjau.');await reload();
  }else if(b.dataset.action==='moderate'){
    const reason=prompt('Alasan moderasi wajib diisi:');if(!reason?.trim())return;
    await api('/api/admin/moderate',{method:'POST',body:{action:b.dataset.kind==='post'?'hide_post':'deactivate_user',targetType:b.dataset.kind,targetId:Number(id),reason}});
    toast('Tindakan moderasi tercatat.');await reload();
  }else if(b.dataset.action==='close-report'){
    const reason=prompt('Alasan penutupan laporan:');if(!reason?.trim())return;
    await api('/api/admin/reports/'+id+'/close',{method:'POST',body:{reason}});await reload();
  }
 }catch(error){handle(error);}
});
document.addEventListener('submit',async event=>{
 const form=event.target.closest('form[data-form]');if(!form)return;event.preventDefault();
 const kind=form.dataset.form;const values=Object.fromEntries(new FormData(form).entries());
 const submit=form.querySelector('button[type=submit],button:not([type])');if(submit){submit.disabled=true;submit.dataset.label=submit.textContent;submit.textContent='Memproses…';}
 try{
  if(kind==='login'){
    await api('/api/auth/login',{method:'POST',body:values});
    const session=await api('/api/session');state.user=session.user;state.csrf=session.csrfToken;
    if(state.user.mustChangePassword){changePassword();return;}
    await reload();
  }else if(kind==='password'){
    await api('/api/auth/change-password',{method:'POST',body:values});
    const session=await api('/api/session');state.user=session.user;state.csrf=session.csrfToken;await reload();
  }else if(kind==='add-admin'){
    await api('/api/admin/users',{method:'POST',body:values});toast('Admin berhasil ditambahkan.');form.reset();await reload();
  }
 }catch(error){handle(error);}
 finally{if(submit&&submit.isConnected){submit.disabled=false;submit.textContent=submit.dataset.label||'Kirim';}}
});
async function init(){
 const theme=localStorage.getItem('eventart-theme');if(theme==='light'||theme==='dark')document.documentElement.dataset.theme=theme;
 try{
  const session=await api('/api/session');state.user=session.user;state.csrf=session.csrfToken;
  if(!state.user){login();return;}
  if(!state.user.roles.some(r=>['admin','super_admin'].includes(r))){render();return;}
  if(state.user.mustChangePassword){changePassword();return;}
  await reload();
 }catch(error){app.innerHTML='<div class="admin-auth"><h1>Area admin tidak tersedia</h1><p>'+esc(error.message)+'</p><button class="primary-button" data-action="reload">Coba lagi</button></div>';}
}
document.addEventListener('click',e=>{if(e.target.closest('[data-action="reload"]'))location.reload();});
init();
