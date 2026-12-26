(()=>{
const $=s=>document.querySelector(s);
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const EXTRA={BTC:'Bitcoin',ETH:'Ethereum',XAU:'Gold (troy ounce)',XAG:'Silver (troy ounce)'};
const SYM={BTC:'₿',ETH:'Ξ',XAU:'Au',XAG:'Ag'};
const POPULAR=['USD','INR','EUR','GBP','AED','JPY','AUD','CAD','SGD','CHF','CNY','SAR','XAU','BTC'];
const CC={EUR:'eu',ANG:'cw',XAF:'cm',XOF:'sn',XCD:'ag',XPF:'pf',XDR:null,CUC:'cu'};
let dn; try{dn=new Intl.DisplayNames(['en'],{type:'currency'})}catch{dn=null}
const nameOf=c=>{if(EXTRA[c])return EXTRA[c];try{return (dn&&dn.of(c))||c}catch{return c}};

const cache=store.get('ce.rates',null);
let rates=cache?cache.rates:{USD:1,INR:1};
let meta=cache?{updated:cache.updated,source:cache.source}:{updated:null,source:''};
let lastFetch=0;
const saved=store.get('ce.state',{});
const state={from:saved.from||'USD',to:saved.to||'INR',amount:saved.amount>0?saved.amount:100};
let targets=store.get('ce.targets',['INR','USD','EUR','GBP','AED','JPY','AUD','CAD']);
let range=30;

const rate=(a,b)=>rates[b]/rates[a];
const loc=c=>c==='INR'?'en-IN':'en-US';
function fmtAmt(n,c){
  if(!isFinite(n))return '';
  const a=Math.abs(n); const d=a>=1000?2:a>=1?(EXTRA[c]?6:2):a>=0.01?4:8;
  return new Intl.NumberFormat(loc(c),{maximumFractionDigits:d}).format(n);
}
function fmtRate(n,c){
  if(!isFinite(n))return '—';
  const d=n>=1000?2:n>=1?4:n>=0.01?6:8;
  return new Intl.NumberFormat(loc(c),{maximumFractionDigits:d}).format(n);
}
const parse=s=>{const n=parseFloat(String(s).replace(/,/g,''));return isFinite(n)?n:NaN};
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));

function flag(c){
  if(SYM[c])return `<span class="flag sym">${SYM[c]}</span>`;
  const cc=(c in CC)?CC[c]:c.slice(0,2).toLowerCase();
  const img=cc?`<img src="https://flagcdn.com/w40/${cc}.png" alt="" loading="lazy" onerror="this.remove()">`:'';
  return `<span class="flag">${c.slice(0,2)}${img}</span>`;
}

/* ---------- rates ---------- */
async function fetchRates(){
  let base=null,updated=null,source='';
  try{
    const r=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});
    const j=await r.json(); if(j.result!=='success')throw 0;
    base={...j.rates}; updated=j.time_last_update_unix*1000; source='ExchangeRate-API';
  }catch{}
  let extra=null;
  try{
    const r=await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json');
    const j=await r.json(); extra={};
    for(const [k,v] of Object.entries(j.usd))extra[k.toUpperCase()]=v;
    if(!updated)updated=new Date(j.date).getTime();
  }catch{}
  if(!base&&!extra)throw new Error('no rates');
  if(!base){base={};for(const [k,v] of Object.entries(extra))if(/^[A-Z]{3}$/.test(k)&&nameOf(k)!==k&&v>0)base[k]=v;source='Currency-API';}
  if(extra)for(const k of Object.keys(EXTRA))if(extra[k]>0)base[k]=extra[k];
  base.USD=1;
  return {rates:base,updated,source};
}
function setStatus(kind,txt){$('#stamp').dataset.kind=kind;$('#stampTxt').textContent=txt}
const when=t=>t?new Date(t).toLocaleString([], {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
async function loadRates(manual){
  if(manual&&Date.now()-lastFetch<60000&&Object.keys(rates).length>5){setStatus('live','Up to date');return}
  const btn=$('#refresh');btn.classList.remove('spin');void btn.offsetWidth;btn.classList.add('spin');
  if(!cache&&Object.keys(rates).length<5)setStatus('loading','Loading');
  try{
    const r=await fetchRates();
    rates=r.rates;meta={updated:r.updated,source:r.source};lastFetch=Date.now();
    store.set('ce.rates',{rates,updated:r.updated,source:r.source});
    setStatus('live','Live rates');
  }catch{
    if(Object.keys(rates).length>5)setStatus(navigator.onLine?'saved':'offline','Saved rates');
    else setStatus('offline','No connection');
  }
  if(!rates[state.from])state.from='USD';
  if(!rates[state.to])state.to='INR'in rates?'INR':'EUR';
  render();
}

/* ---------- render ---------- */
function setCur(side){
  const c=state[side];
  $('#btn'+(side==='from'?'From':'To')).innerHTML=`${flag(c)}<span class="meta"><b>${c}</b><small>${esc(nameOf(c))}</small></span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>`;
}
function render(skip){
  const {from,to}=state;const r=rate(from,to);
  setCur('from');setCur('to');
  if(skip!=='from')$('#amtFrom').value=fmtAmt(state.amount,from);
  if(skip!=='to')$('#amtTo').value=fmtAmt(state.amount*r,to);
  $('#rateMain').textContent=`1 ${from} = ${fmtRate(r,to)} ${to}`;
  $('#rateInv').textContent=`1 ${to} = ${fmtRate(1/r,from)} ${from}`;
  $('#fine').textContent=(meta.updated?`Rates published ${when(meta.updated)}. `:'')+'The source updates about once a day and this page rechecks automatically. Rates are indicative mid-market rates, not what a bank will charge.';
  renderCompare();
  store.set('ce.state',state);
}
function renderCompare(){
  const {from,amount}=state;
  $('#cmpHint').textContent=`${fmtAmt(amount,from)} ${from} is worth`;
  const list=targets.filter(t=>t!==from&&rates[t]);
  $('#cmp').innerHTML=list.map(t=>`<li><button class="pick" data-to="${t}">${flag(t)}<span class="t"><b>${t}</b><small>${esc(nameOf(t))}</small></span></button><span class="v">${fmtAmt(amount*rate(from,t),t)}</span><button class="x" data-rm="${t}" aria-label="Remove ${t}">×</button></li>`).join('')||'<li><span class="hint">Add a currency to compare.</span></li>';
}

/* ---------- inputs ---------- */
$('#amtFrom').addEventListener('input',e=>{const v=parse(e.target.value);state.amount=isFinite(v)?v:0;render('from')});
$('#amtTo').addEventListener('input',e=>{const v=parse(e.target.value);state.amount=isFinite(v)?v/rate(state.from,state.to):0;render('to')});
['#amtFrom','#amtTo'].forEach(s=>{$(s).addEventListener('blur',()=>render());$(s).addEventListener('focus',e=>e.target.select())});
$('#swap').addEventListener('click',e=>{
  const to=parse($('#amtTo').value);
  [state.from,state.to]=[state.to,state.from];
  if(isFinite(to)&&to>0)state.amount=to;
  e.currentTarget.classList.toggle('flip');render();loadChart();
});
$('#refresh').addEventListener('click',()=>loadRates(true));
$('#copy').addEventListener('click',async e=>{
  const t=`${fmtAmt(state.amount,state.from)} ${state.from} = ${$('#amtTo').value} ${state.to}`;
  try{await navigator.clipboard.writeText(t)}catch{}
  const b=e.currentTarget;b.textContent='Copied';setTimeout(()=>b.textContent='Copy result',1500);
});
$('#cmp').addEventListener('click',e=>{
  const rm=e.target.closest('[data-rm]');
  if(rm){targets=targets.filter(t=>t!==rm.dataset.rm);store.set('ce.targets',targets);renderCompare();return}
  const p=e.target.closest('[data-to]');
  if(p){state.to=p.dataset.to;render();loadChart()}
});

/* ---------- picker ---------- */
const dlg=$('#picker');let pickFor=null;
function openPicker(t){pickFor=t;$('#q').value='';renderRows('');dlg.showModal();$('#q').focus()}
function renderRows(q){
  q=q.trim().toLowerCase();
  const all=Object.keys(rates);
  let html='';
  const row=c=>`<button class="row" data-c="${c}">${flag(c)}<b>${c}</b><span class="n">${esc(nameOf(c))}</span></button>`;
  if(!q){
    const pop=POPULAR.filter(c=>rates[c]);
    html+=`<div class="grp">Popular</div>`+pop.map(row).join('');
    html+=`<div class="grp">All currencies (${all.length})</div>`+all.filter(c=>!pop.includes(c)).sort().map(row).join('');
  }else{
    const m=all.filter(c=>c.toLowerCase().includes(q)||nameOf(c).toLowerCase().includes(q)).sort((a,b)=>(a.toLowerCase().startsWith(q)?0:1)-(b.toLowerCase().startsWith(q)?0:1)||a.localeCompare(b));
    html=m.map(row).join('')||'<div class="empty">No currency matches that. Try a code like USD or a name like dollar.</div>';
  }
  $('#rows').innerHTML=html;
}
$('#btnFrom').addEventListener('click',()=>openPicker('from'));
$('#btnTo').addEventListener('click',()=>openPicker('to'));
$('#addCur').addEventListener('click',()=>openPicker('add'));
$('#q').addEventListener('input',e=>renderRows(e.target.value));
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){const f=$('#rows .row');if(f)f.click()}});
$('#pkClose').addEventListener('click',()=>dlg.close());
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
$('#rows').addEventListener('click',e=>{
  const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;
  if(pickFor==='add'){if(!targets.includes(c)){targets.push(c);store.set('ce.targets',targets)}}
  else{
    const other=pickFor==='from'?'to':'from';
    if(c===state[other])state[other]=state[pickFor];
    state[pickFor]=c;
  }
  dlg.close();render();loadChart();
});

/* ---------- chart ---------- */
let chartTok=0;
const chartEl=$('#chart');
$('.ranges').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  range=+b.dataset.d;document.querySelectorAll('.ranges button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  loadChart();
});
const msg=t=>{chartEl.innerHTML=`<div class="msg">${esc(t)}</div>`;$('#chartHint').textContent=''};
async function loadChart(){
  const {from,to}=state;const tok=++chartTok;
  if(from===to)return msg('Pick two different currencies to see the trend.');
  chartEl.innerHTML='<div class="msg">Loading trend…</div>';
  const end=new Date(),start=new Date(end.getTime()-range*864e5);
  const f=d=>d.toISOString().slice(0,10);
  try{
    const r=await fetch(`https://api.frankfurter.dev/v1/${f(start)}..${f(end)}?base=${from}&symbols=${to}`);
    if(!r.ok)throw 0;const j=await r.json();
    const pts=Object.entries(j.rates).map(([d,o])=>[d,o[to]]).filter(p=>p[1]!=null);
    if(tok!==chartTok)return;
    if(pts.length<2)throw 0;
    draw(pts,from,to);
  }catch{if(tok===chartTok)msg('Trend history is available for about 30 major currencies only (for example USD, EUR, GBP, INR, JPY, AUD, CAD).')}
}
function draw(pts,from,to){
  const W=600,H=230,P={l:8,r:8,t:14,b:26};
  const ys=pts.map(p=>p[1]);let mn=Math.min(...ys),mx=Math.max(...ys);
  if(mn===mx){mn*=.99;mx*=1.01}
  const pad=(mx-mn)*.12;mn-=pad;mx+=pad;
  const X=i=>P.l+i*(W-P.l-P.r)/(pts.length-1),Y=v=>P.t+(mx-v)*(H-P.t-P.b)/(mx-mn);
  const line=pts.map((p,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const area=`${line}L${X(pts.length-1)} ${H-P.b}L${X(0)} ${H-P.b}Z`;
  const ch=(ys[ys.length-1]/ys[0]-1)*100;
  $('#chartHint').innerHTML=`${from} to ${to}, <span class="delta ${ch>=0?'up':'down'}">${ch>=0?'+':''}${ch.toFixed(2)}%</span> over the period`;
  const fd=d=>new Date(d).toLocaleDateString([], {day:'numeric',month:'short'});
  chartEl.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Exchange rate trend">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F6F5C" stop-opacity=".28"/><stop offset="1" stop-color="#1F6F5C" stop-opacity="0"/></linearGradient></defs>
    ${[0,.5,1].map(t=>`<line x1="${P.l}" x2="${W-P.r}" y1="${P.t+t*(H-P.t-P.b)}" y2="${P.t+t*(H-P.t-P.b)}" stroke="#B7CAB5" stroke-dasharray="3 5"/>`).join('')}
    <path d="${area}" fill="url(#g)"/><path d="${line}" fill="none" stroke="#0F3425" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="${P.l}" y="${H-6}" font-size="12" fill="#46604F">${fd(pts[0][0])}</text>
    <text x="${W-P.r}" y="${H-6}" font-size="12" fill="#46604F" text-anchor="end">${fd(pts[pts.length-1][0])}</text>
    <g id="hv" visibility="hidden"><line id="hl" y1="${P.t}" y2="${H-P.b}" stroke="#A8382A" stroke-width="1.5"/><circle id="hc" r="5" fill="#A8382A" stroke="#F6F9F0" stroke-width="2"/>
    <rect id="hr" height="22" rx="5" fill="#0F3425"/><text id="ht" font-size="12" fill="#F6F9F0" text-anchor="middle"></text></g>
  </svg>`;
  const svg=chartEl.querySelector('svg');
  const move=e=>{
    const b=svg.getBoundingClientRect();const x=(e.clientX-b.left)/b.width*W;
    let i=Math.round((x-P.l)/(W-P.l-P.r)*(pts.length-1));i=Math.max(0,Math.min(pts.length-1,i));
    const px=X(i),py=Y(pts[i][1]);
    const txt=`${fd(pts[i][0])}: ${fmtRate(pts[i][1],to)}`;
    const t=svg.querySelector('#ht'),r=svg.querySelector('#hr');
    t.textContent=txt;const w=txt.length*7+16;const cx=Math.max(w/2+2,Math.min(W-w/2-2,px));
    t.setAttribute('x',cx);t.setAttribute('y',16);r.setAttribute('x',cx-w/2);r.setAttribute('y',2);r.setAttribute('width',w);
    svg.querySelector('#hl').setAttribute('x1',px);svg.querySelector('#hl').setAttribute('x2',px);
    svg.querySelector('#hl').setAttribute('y1',26);
    svg.querySelector('#hc').setAttribute('cx',px);svg.querySelector('#hc').setAttribute('cy',py);
    svg.querySelector('#hv').setAttribute('visibility','visible');
  };
  svg.addEventListener('pointermove',move);svg.addEventListener('pointerdown',move);
  svg.addEventListener('pointerleave',()=>svg.querySelector('#hv').setAttribute('visibility','hidden'));
}

/* ---------- start ---------- */
render();loadChart();loadRates();
setInterval(()=>{if(!document.hidden&&Date.now()-lastFetch>30*60e3)loadRates()},60e3);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastFetch>30*60e3)loadRates()});
window.addEventListener('online',()=>loadRates());
})();
