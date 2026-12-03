/* 시간표 이미지 인식 모듈 (Tesseract.js 필요) — pl2.js 다음에 로드하세요 */
(()=>{
const MAXW=1400;

/* 기존 오버레이 UI 정리 + 안내 문구 */
const inp=$('#imgFile'),lab=inp.closest('label');
if(lab.firstChild&&lab.firstChild.nodeType===3)lab.firstChild.textContent='시간표 이미지로 채우기 ';
['#imgOp','#imgClr'].forEach(s=>{const e=$(s);if(e)(e.closest('label')||e).style.display='none'});
const ov=$('#ttimg');if(ov)ov.style.display='none';
try{localStorage.removeItem('campustime-img')}catch(e){}
const stat=document.createElement('span');stat.className='mut';lab.after(stat);
const say=t=>stat.textContent=t;
const css=document.createElement('style');
css.textContent='.ocm{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:50;display:flex;align-items:center;justify-content:center;padding:12px}.ocb{background:var(--card,#fff);color:var(--tx,#111);border-radius:10px;max-width:760px;width:100%;max-height:90vh;overflow:auto;padding:14px}.ocr{display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap}.ocr input[type=text]{flex:1;min-width:120px}';
document.head.appendChild(css);

/* 이미지 → 캔버스 */
const loadImg=f=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f)});
function toCanvas(img){
  const w=img.naturalWidth,s=w>MAXW?MAXW/w:(w<900?1000/w:1);
  const c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(img.naturalHeight*s);
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  return c;
}

/* 1) 색으로 채워진 칸 찾기 (같은 색끼리 이어진 영역) */
function detect(cv){
  const W=cv.width,H=cv.height,d=cv.getContext('2d').getImageData(0,0,W,H).data;
  const seen=new Uint8Array(W*H),stk=new Int32Array(W*H),out=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const p=y*W+x;if(seen[p])continue;
    const i=p*4,r=d[i],g=d[i+1],b=d[i+2];
    if(Math.max(r,g,b)-Math.min(r,g,b)<14)continue;
    let sp=0,n=0,x0=x,x1=x,y0=y,y1=y;stk[sp++]=p;seen[p]=1;
    while(sp){
      const q=stk[--sp],qx=q%W,qy=(q/W)|0;n++;
      if(qx<x0)x0=qx;if(qx>x1)x1=qx;if(qy<y0)y0=qy;if(qy>y1)y1=qy;
      const nbs=[qx>0?q-1:-1,qx<W-1?q+1:-1,qy>0?q-W:-1,qy<H-1?q+W:-1];
      for(const nb of nbs){
        if(nb<0||seen[nb])continue;const j=nb*4;
        if(Math.abs(d[j]-r)+Math.abs(d[j+1]-g)+Math.abs(d[j+2]-b)<36){seen[nb]=1;stk[sp++]=nb}
      }
    }
    const w=x1-x0+1,h=y1-y0+1;
    if(w>=30&&h>=28&&w<W*.6&&n/(w*h)>=.3)out.push({x0,y0,x1,y1,col:[r,g,b]});
  }
  return out;
}

/* 2) 칸 안의 글자 읽기: 칸 색과 다른 픽셀만 검정으로 바꿔 흰 글씨도 읽히게 함 */
async function ocrBlock(cv,b,w){
  const bw=b.x1-b.x0+1,bh=b.y1-b.y0+1;
  const src=cv.getContext('2d').getImageData(b.x0,b.y0,bw,bh).data;
  const diff=new Float32Array(bw*bh);
  for(let i=0;i<diff.length;i++)diff[i]=Math.max(Math.abs(src[i*4]-b.col[0]),Math.abs(src[i*4+1]-b.col[1]),Math.abs(src[i*4+2]-b.col[2]));
  const sorted=Float32Array.from(diff).sort(),thr=Math.max(25,sorted[Math.floor(sorted.length*.97)]*.45);
  const c1=document.createElement('canvas');c1.width=bw;c1.height=bh;
  const g1=c1.getContext('2d'),im=g1.createImageData(bw,bh);
  for(let i=0;i<diff.length;i++){const v=diff[i]>thr?0:255;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}
  g1.putImageData(im,0,0);
  const c2=document.createElement('canvas');c2.width=bw*2+30;c2.height=bh*2+30;
  const g2=c2.getContext('2d');g2.fillStyle='#fff';g2.fillRect(0,0,c2.width,c2.height);g2.drawImage(c1,15,15,bw*2,bh*2);
  await w.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:''});
  const{data}=await w.recognize(c2);
  let lines=data.text.split('\n').map(s=>s.trim()).filter(s=>s.length>1||/[가-힣A-Za-z0-9]/.test(s));
  if(!lines.length)return'';
  let room='';
  if(lines.length>1&&/^[가-힣A-Za-z]{0,3}\s?-?\d{2,4}[A-Za-z]?$/.test(lines[lines.length-1])){room=lines.pop().replace(/\s/g,'')}
  const name=lines.join(' ').replace(/(?<=[가-힣])\s+(?=[가-힣])/g,'').trim();
  return name?name+(room?' ('+room+')':''):'';
}

/* 3) 요일(위쪽 글자)·시간(왼쪽 숫자) 눈금 읽기 */
async function words(cv,x,y,w,h,wk,psm,wl){
  const c=document.createElement('canvas');c.width=w*2;c.height=h*2;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  try{g.filter='grayscale(1) contrast(1.4)'}catch(e){}
  g.drawImage(cv,x,y,w,h,0,0,w*2,h*2);
  await wk.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:wl});
  const{data}=await wk.recognize(c);
  return data.words.map(o=>({t:o.text,cx:x+(o.bbox.x0+o.bbox.x1)/4,cy:y+(o.bbox.y0+o.bbox.y1)/4}));
}
async function axes(cv,bl,wk){
  const W=cv.width,H=cv.height;
  const minL=Math.min(...bl.map(b=>b.x0)),minT=Math.min(...bl.map(b=>b.y0));
  const colW=Math.min(...bl.map(b=>b.x1-b.x0+1));
  let hs=[],hdr={},warns=[];
  if(minL>24){
    const ws=await words(cv,0,0,minL-2,H,wk,'11','0123456789');
    hs=ws.filter(o=>/^\d{1,2}$/.test(o.t.trim())).map(o=>({h:+o.t,y:o.cy})).filter(o=>o.h>=1&&o.h<=24);
  }
  if(minT>24){
    const ws=await words(cv,0,0,W,minT-2,wk,'11','');
    ws.forEach(o=>{const t=o.t.trim(),k=DAYS.indexOf(t[0]);if(k>=0&&t.length<=6&&!(k in hdr))hdr[k]=o.cx});
  }
  /* 시간 눈금: 숫자 위치로 직선 맞추기 */
  let fit=null;
  for(let i=0;i<hs.length;i++)for(let j=i+1;j<hs.length;j++){
    const dy=hs[j].y-hs[i].y;if(Math.abs(dy)<10||hs[j].h===hs[i].h)continue;
    const s=(hs[j].h-hs[i].h)/dy;if(s<=0)continue;
    const a=hs[i].h-s*hs[i].y,n=hs.filter(o=>Math.abs(a+s*o.y-o.h)<.2).length;
    if(!fit||n>fit.n)fit={a,s,n};
  }
  if(fit&&fit.n>=3){
    const inl=hs.filter(o=>Math.abs(fit.a+fit.s*o.y-o.h)<.2),n=inl.length;
    const my=inl.reduce((p,o)=>p+o.y,0)/n,mh=inl.reduce((p,o)=>p+o.h,0)/n;
    const s=inl.reduce((p,o)=>p+(o.y-my)*(o.h-mh),0)/inl.reduce((p,o)=>p+(o.y-my)**2,0);
    fit={a:mh-s*my,s};
    /* 숫자 글자 위치 오차 보정: 칸 경계가 15분 단위에 맞도록 */
    const rs=bl.flatMap(b=>[b.y0,b.y1+1]).map(y=>{const t=(fit.a+fit.s*y)*4;return t-Math.round(t)}).sort((p,q)=>p-q);
    const med=rs[rs.length>>1]/4;if(Math.abs(med)<.12)fit.a-=med;
  }else{
    const hh=Math.min(...bl.map(b=>b.y1-b.y0+1)),s=1/hh;
    fit={a:9-s*minT,s};warns.push('시간 눈금을 읽지 못해 가장 위 칸을 9시로 가정했어요.');
  }
  const ks=Object.keys(hdr).map(Number);
  if(ks.length<2)warns.push('요일 글자를 충분히 읽지 못해 칸 위치로 요일을 추정했어요.');
  const day=b=>{
    const cx=(b.x0+b.x1)/2;let d;
    if(ks.length>=2)d=ks.reduce((p,k)=>Math.abs(hdr[k]-cx)<Math.abs(hdr[p]-cx)?k:p);
    else if(ks.length===1)d=ks[0]+Math.round((cx-hdr[ks[0]])/colW);
    else d=Math.round((b.x0-minL)/colW);
    return Math.max(0,Math.min(6,d));
  };
  return{t:y=>(fit.a+fit.s*y)*60,day,warns};
}

/* 4) 결과 확인 창 */
function review(items,note){
  const m=document.createElement('div');m.className='ocm';
  const dayOpts=DAYS.map((d,i)=>`<option value="${i}">${d}요일</option>`).join('');
  m.innerHTML=`<div class="ocb"><h3>인식 결과 확인</h3><p class="mut">${esc(note)}</p><div id="ocl">`+
    items.map((it,i)=>`<div class="ocr"><input type="checkbox" class="o-on" ${it.on?'checked':''}><input type="text" class="o-n" value="${esc(it.name)}"><select class="o-d">${dayOpts.replace('value="'+it.day+'"','value="'+it.day+'" selected')}</select><input type="time" class="o-s" value="${it.start}"><input type="time" class="o-e" value="${it.end}"><input type="color" class="o-c" value="${it.color}"></div>`).join('')+
    `</div><label><input type="checkbox" id="ocClr"> 기존 수업을 모두 지우고 이 결과로 대체</label><div class="row" style="margin-top:10px"><button class="pri" id="ocOk">시간표에 반영</button><button id="ocNo">취소</button></div></div>`;
  document.body.appendChild(m);
  m.querySelector('#ocNo').onclick=()=>m.remove();
  m.querySelector('#ocOk').onclick=()=>{
    const rows=[...m.querySelectorAll('.ocr')].map(r=>({on:r.querySelector('.o-on').checked,name:r.querySelector('.o-n').value.trim(),day:+r.querySelector('.o-d').value,start:r.querySelector('.o-s').value,end:r.querySelector('.o-e').value,color:r.querySelector('.o-c').value})).filter(r=>r.on&&r.name&&r.start&&r.end&&toMin(r.end)>toMin(r.start));
    if(m.querySelector('#ocClr').checked)S.classes=[];
    rows.forEach(r=>S.classes.push({id:uid(),name:r.name,day:r.day,start:r.start,end:r.end,color:r.color}));
    persist();renderTT();m.remove();say(rows.length+'개 수업을 추가했어요.');
  };
}

/* 실행 */
inp.onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!window.Tesseract)return alert('글자 인식 라이브러리(Tesseract.js)를 불러오지 못했어요. 인터넷 연결과 script 태그를 확인하세요.');
  let wk;
  try{
    say('이미지 분석 중…');
    const cv=toCanvas(await loadImg(f)),blocks=detect(cv);
    if(!blocks.length){say('시간표 칸을 찾지 못했어요. 수업 칸이 색으로 채워진 시간표 캡처를 사용해 주세요.');return}
    wk=await Tesseract.createWorker('kor+eng',1,{logger:m=>{if(m.status&&/load|init/.test(m.status))say('인식 엔진 준비 중…(처음에는 오래 걸려요)')}});
    for(let i=0;i<blocks.length;i++){say(`글자 인식 중… ${i+1}/${blocks.length}`);blocks[i].name=await ocrBlock(cv,blocks[i],wk)}
    const real=blocks.filter(b=>b.name);
    if(!real.length){say('칸 안의 글자를 읽지 못했어요.');return}
    say('요일·시간 확인 중…');
    const ax=await axes(cv,real,wk);
    const snap=m=>Math.max(0,Math.min(1439,Math.round(m/5)*5));
    const items=real.map(b=>{
      const s=snap(ax.t(b.y0)),en=snap(ax.t(b.y1+1));
      return{on:en>s,name:b.name,day:ax.day(b),start:toT(s),end:toT(en),color:'#'+b.col.map(v=>Math.round(v*.78).toString(16).padStart(2,'0')).join('')};
    }).sort((p,q)=>p.day-q.day||toMin(p.start)-toMin(q.start));
    say(`${items.length}개 칸을 찾았어요.`);
    review(items,(ax.warns.join(' ')||'')+' 이름·요일·시간이 맞는지 확인하고 고쳐 주세요.');
  }catch(err){console.error(err);say('인식에 실패했어요: '+(err.message||err))}
  finally{if(wk)wk.terminate()}
};
})();
