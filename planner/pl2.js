const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const uid=()=>Math.random().toString(36).slice(2,9);
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const mondayOf=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-(x.getDay()+6)%7);return x};
const toMin=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};
const toT=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAYS=['월','화','수','목','금','토', '일'];
const PAL=['#e03131','#f08c00','#2f9e44','#1c7ed6','#7048e8','#d6336c','#0c8599','#e8590c'];

let S=load('campustime',{classes:[],appts:{},tasks:[],friends:[],myName:'',
  cats:[{id:'c1',name:'학교',color:'#2f9e44'},{id:'c2',name:'일상',color:'#1c7ed6'}],events:[]});
const persist=()=>save('campustime',S);

/* 탭 */
$$('nav button').forEach(b=>b.onclick=()=>{
  $$('nav button').forEach(x=>x.classList.toggle('on',x===b));
  $$('.pg').forEach(p=>p.classList.toggle('on',p.id===b.dataset.p));
});

/* 월간 달력 공통 */
function monthHTML(y,m,fn){
  const f=new Date(y,m,1),off=(f.getDay()+6)%7,s=new Date(y,m,1-off);
  const n=Math.ceil((off+new Date(y,m+1,0).getDate())/7)*7,today=ymd(new Date());
  let h='<div class="mg">'+DAYS.map(d=>'<div class="mh">'+d+'</div>').join('');
  for(let i=0;i<n;i++){
    const d=new Date(s.getFullYear(),s.getMonth(),s.getDate()+i),ds=ymd(d);
    h+=`<div class="mc ${d.getMonth()!==m?'out':''} ${ds===today?'today':''}" data-d="${ds}"><div class="dn_">${d.getDate()}</div>${fn(ds,d)}</div>`;
  }
  return h+'</div>';
}

/* ───── 시간표 ───── */
const START=480,END=1320,PX=1.6;
let wk=mondayOf(new Date());
$('#fDay').innerHTML=DAYS.slice(0,5).map((d,i)=>`<option value="${i}">${d}요일</option>`).join('');
const wkKey=()=>ymd(wk);

function renderTT(){
  const key=wkKey(),e=new Date(wk);e.setDate(e.getDate()+4);;
  $('#wkLabel').textContent=key+' ~ '+ymd(e);
  const H=(END-START)*PX,today=ymd(new Date());
  let h='<div><div class="hd"></div><div class="bd" style="height:'+H+'px;cursor:default">';
  for(let t=START+60;t<END;t+=60)h+=`<span class="hl" style="top:${(t-START)*PX}px">${pad(t/60)}</span>`;
  h+='</div></div>';
  const items=[...S.classes.map(x=>({...x,k:'c'})),...(S.appts[key]||[]).map(x=>({...x,k:'a'}))];
  for(let d=0;d<5;d++){
    const dt=new Date(wk);dt.setDate(dt.getDate()+d);
    h+=`<div><div class="hd ${ymd(dt)===today?'td':''}">${DAYS[d]} ${dt.getMonth()+1}/${dt.getDate()}</div><div class="bd" data-day="${d}" style="height:${H}px">`;
    items.filter(x=>x.day===d).forEach(x=>{
      h+=`<div class="blk ${x.k}" data-id="${x.id}" data-k="${x.k}" style="top:${(toMin(x.start)-START)*PX}px;height:${(toMin(x.end)-toMin(x.start))*PX}px;background:${x.color}"><b>${esc(x.name)}</b><br>${x.start}-${x.end}</div>`;
    });
    h+='</div></div>';
  }
  $('#tt').innerHTML=h;
  renderShare();
}
$('#tt').onclick=e=>{
  const b=e.target.closest('.blk');
  if(b){
    if(!confirm('삭제할까요?'))return;
    if(b.dataset.k==='c')S.classes=S.classes.filter(x=>x.id!==b.dataset.id);
    else S.appts[wkKey()]=(S.appts[wkKey()]||[]).filter(x=>x.id!==b.dataset.id);
    persist();renderTT();return;
  }
  const bd=e.target.closest('.bd[data-day]');
  if(bd){
    const t=Math.floor((START+e.offsetY/PX)/30)*30;
    $('#fDay').value=bd.dataset.day;$('#fS').value=toT(t);$('#fE').value=toT(Math.min(t+60,END));$('#fName').focus();
  }
};
$('#fAdd').onclick=()=>{
  const name=$('#fName').value.trim(),s=$('#fS').value,e=$('#fE').value;
  if(!name)return alert('이름을 입력하세요.');
  if(!s||!e||toMin(e)<=toMin(s))return alert('끝나는 시간이 시작보다 늦어야 해요.');
  const it={id:uid(),name,day:+$('#fDay').value,start:s,end:e,color:$('#fColor').value};
  if($('#fType').value==='c')S.classes.push(it);
  else(S.appts[wkKey()]=S.appts[wkKey()]||[]).push(it);
  $('#fName').value='';persist();renderTT();
};
$('#wkPrev').onclick=()=>{wk.setDate(wk.getDate()-7);renderTT()};
$('#wkNext').onclick=()=>{wk.setDate(wk.getDate()+7);renderTT()};
$('#wkNow').onclick=()=>{wk=mondayOf(new Date());renderTT()};

/* 시간표 이미지 (참고용 오버레이: 그 위에 보이는 대로 수업을 추가) */
function showImg(src){const im=$('#ttimg');if(src){im.src=src;im.style.display='block';im.style.opacity=$('#imgOp').value/100}else{im.removeAttribute('src');im.style.display='none'}}
$('#imgFile').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();r.onload=()=>{showImg(r.result);try{localStorage.setItem('campustime-img',r.result)}catch(x){}};r.readAsDataURL(f);
};
$('#imgOp').oninput=e=>$('#ttimg').style.opacity=e.target.value/100;
$('#imgClr').onclick=()=>{showImg('');try{localStorage.removeItem('campustime-img')}catch(x){}};

/* 공유 */
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const dec=s=>JSON.parse(decodeURIComponent(escape(atob(s))));
const mine=()=>({n:S.myName||'나',c:S.classes,w:wkKey(),a:S.appts[wkKey()]||[]});
function renderShare(){
  $('#myName').value=S.myName;
  $('#myCode').value=location.href.split('#')[0]+'#share='+enc(mine());
  $('#friends').innerHTML=S.friends.map(f=>`<div><b>${esc(f.n)}</b> <small>수업 ${f.c.length}개${f.w===wkKey()?' · 이번 주 약속 '+f.a.length+'개':''}</small> <button data-fr="${f.id}">✕</button></div>`).join('');
  const ps=[mine(),...S.friends];let h='';
  for(let d=0;d<7;d++){
    const busy=ps.flatMap(p=>[...p.c,...(p.w===wkKey()?p.a:[])].filter(x=>x.day===d).map(x=>[toMin(x.start),toMin(x.end)])).sort((a,b)=>a[0]-b[0]);
    let cur=540;const free=[];
    for(const[s,e]of busy){if(s-cur>=60&&s<=1260)free.push(toT(cur)+'–'+toT(Math.min(s,1260)));cur=Math.max(cur,e)}
    if(1260-cur>=60)free.push(toT(cur)+'–21:00');
    h+=`<div class="fr"><b>${DAYS[d]}</b> ${free.join(', ')||'<span class="mut">없음</span>'}</div>`;
  }
  $('#free').innerHTML=S.friends.length?h:'<span class="mut">친구를 추가하면 함께 비는 시간이 표시돼요.</span>';
}
$('#myName').onchange=e=>{S.myName=e.target.value.trim();persist();renderShare()};
$('#cpLink').onclick=()=>{try{navigator.clipboard.writeText($('#myCode').value)}catch(e){}$('#myCode').select()};
function importCode(raw){
  try{
    const code=raw.includes('share=')?raw.split('share=')[1].trim():raw.trim();
    const d=dec(code);
    S.friends=S.friends.filter(f=>f.n!==d.n);
    S.friends.push({id:uid(),n:d.n||'친구',c:d.c||[],w:d.w,a:d.a||[]});
    persist();renderShare();return true;
  }catch(e){alert('코드를 읽을 수 없어요. 링크 전체를 붙여넣었는지 확인하세요.');return false}
}
$('#fImp').onclick=()=>{if(importCode($('#fCode').value))$('#fCode').value=''};
$('#friends').onclick=e=>{const b=e.target.closest('[data-fr]');if(b){S.friends=S.friends.filter(f=>f.id!==b.dataset.fr);persist();renderShare()}};

/* ───── 과제 ───── */
let hm=new Date();hm=new Date(hm.getFullYear(),hm.getMonth(),1);
$('#hStart').value=ymd(new Date());
const dday=due=>{const n=Math.round((parse(due)-parse(ymd(new Date())))/864e5);return n===0?'D-Day':n>0?'D-'+n:'D+'+(-n)+' 지남'};
function renderHW(){
  const y=hm.getFullYear(),m=hm.getMonth();
  $('#hwLabel').textContent=y+'년 '+(m+1)+'월';
  const ms=ymd(new Date(y,m,1)),me=ymd(new Date(y,m+1,0));
  const list=S.tasks.filter(t=>t.start<=me&&t.due>=ms);
  $('#hwCal').innerHTML=monthHTML(y,m,(ds,dt)=>list.map(t=>{
    if(ds<t.start||ds>t.due)return'<div class="bar sp"></div>';
    const i=S.tasks.indexOf(t),lbl=(ds===t.start||dt.getDay()===1||dt.getDate()===1)?esc(t.title):'&nbsp;';
    return`<div class="bar ${ds===t.start?'s':''} ${ds===t.due?'e':''} ${t.done?'dn':''}" style="background:${PAL[i%8]}">${lbl}</div>`;
  }).join(''));
  $('#prio').innerHTML=S.tasks.map((t,i)=>`<li draggable="true" data-i="${i}" class="${t.done?'dn':''}"><span class="rk">${i+1}</span><i style="background:${PAL[i%8]}"></i><div class="ti"><b>${esc(t.title)}</b><small>${t.start} ~ ${t.due} (${dday(t.due)})</small></div><input type="checkbox" data-act="done" ${t.done?'checked':''} title="완료"><button data-act="del">✕</button></li>`).join('')||'<li class="mut" style="cursor:default">과제를 추가하면 여기에 표시돼요.</li>';
}
$('#hAdd').onclick=()=>{
  const title=$('#hTitle').value.trim(),s=$('#hStart').value,d=$('#hDue').value;
  if(!title||!s||!d)return alert('과제 이름, 시작일, 마감일을 모두 입력하세요.');
  if(d<s)return alert('마감일이 시작일보다 빨라요.');
  S.tasks.push({id:uid(),title,start:s,due:d,done:false});
  $('#hTitle').value='';persist();renderHW();
};
let dragI=null;
const prio=$('#prio');
prio.ondragstart=e=>{const li=e.target.closest('li[data-i]');if(li){dragI=+li.dataset.i;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',dragI)}catch(x){}}};
prio.ondragover=e=>{e.preventDefault();$$('#prio li').forEach(l=>l.classList.remove('over'));const li=e.target.closest('li[data-i]');if(li)li.classList.add('over')};
prio.ondrop=e=>{
  e.preventDefault();const li=e.target.closest('li[data-i]');
  if(li&&dragI!==null){const to=+li.dataset.i,[t]=S.tasks.splice(dragI,1);S.tasks.splice(to,0,t);persist()}
  dragI=null;renderHW();
};
prio.ondragend=()=>{dragI=null;renderHW()};
prio.onclick=e=>{
  const li=e.target.closest('li[data-i]'),a=e.target.dataset.act;if(!li||!a)return;
  const t=S.tasks[+li.dataset.i];
  if(a==='done')t.done=e.target.checked;
  if(a==='del'&&confirm('과제를 삭제할까요?'))S.tasks.splice(+li.dataset.i,1);
  persist();renderHW();
};

/* ───── 일반 달력 ───── */
let gm=new Date(hm);
const catOf=id=>S.cats.find(c=>c.id===id)||{name:'미분류',color:'#868e96'};
function renderCal(){
  const y=gm.getFullYear(),m=gm.getMonth();
  $('#calLabel').textContent=y+'년 '+(m+1)+'월';
  $('#cal').innerHTML=monthHTML(y,m,ds=>S.events.filter(e=>e.date===ds).map(e=>`<div class="chip" data-ev="${e.id}" style="background:${catOf(e.cat).color}" title="${esc(catOf(e.cat).name)}">${esc(e.title)}</div>`).join(''));
  const sel=$('#eCat').value;
  $('#eCat').innerHTML=S.cats.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  if(S.cats.some(c=>c.id===sel))$('#eCat').value=sel;
}
function renderCats(){
  $('#catList').innerHTML=S.cats.map(c=>`<div class="cr" data-id="${c.id}"><input type="color" value="${c.color}"><input type="text" value="${esc(c.name)}"><button>✕</button></div>`).join('');
}
$('#eDate').value=ymd(new Date());
$('#eAdd').onclick=()=>{
  const title=$('#eTitle').value.trim(),date=$('#eDate').value;
  if(!title||!date)return alert('일정 이름과 날짜를 입력하세요.');
  S.events.push({id:uid(),title,date,cat:$('#eCat').value});
  $('#eTitle').value='';persist();renderCal();
};
$('#cal').onclick=e=>{
  const c=e.target.closest('[data-ev]');
  if(c){if(confirm('일정을 삭제할까요?')){S.events=S.events.filter(x=>x.id!==c.dataset.ev);persist();renderCal()}return}
  const d=e.target.closest('.mc');if(d)$('#eDate').value=d.dataset.d;
};
const cl=$('#catList');
cl.oninput=e=>{if(e.target.type==='color'){S.cats.find(c=>c.id===e.target.parentNode.dataset.id).color=e.target.value;persist();renderCal()}};
cl.onchange=e=>{if(e.target.type==='text'){S.cats.find(c=>c.id===e.target.parentNode.dataset.id).name=e.target.value.trim()||'이름 없음';persist();renderCal()}};
cl.onclick=e=>{
  if(e.target.tagName!=='BUTTON')return;
  const id=e.target.parentNode.dataset.id;
  if(!confirm('카테고리를 삭제할까요? 이 카테고리의 일정은 "미분류"가 돼요.'))return;
  S.cats=S.cats.filter(c=>c.id!==id);persist();renderCats();renderCal();
};
$('#nAdd').onclick=()=>{
  const n=$('#nName').value.trim();if(!n)return;
  S.cats.push({id:uid(),name:n,color:$('#nColor').value});
  $('#nName').value='';persist();renderCats();renderCal();
};

/* 월 이동 */
$$('[data-nav]').forEach(b=>b.onclick=()=>{
  const v=+b.dataset.v;
  if(b.dataset.nav==='hw'){hm=new Date(hm.getFullYear(),hm.getMonth()+v,1);renderHW()}
  else{gm=new Date(gm.getFullYear(),gm.getMonth()+v,1);renderCal()}
});

/* 시작 */
const img=(()=>{try{return localStorage.getItem('campustime-img')}catch(e){return null}})();
if(img)showImg(img);
renderTT();renderHW();renderCats();renderCal();
if(location.hash.startsWith('#share=')){
  if(importCode(location.hash.slice(1)))alert('공유받은 시간표를 친구 목록에 추가했어요.');
  history.replaceState(null,'',location.pathname+location.search);
}