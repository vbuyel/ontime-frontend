const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,wait=ms=>new Promise(r=>setTimeout(r,ms));
const money=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2})+' BYN';
const esc=s=>s.replace(/[&"<]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;'})[c]);
const hm=d=>d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
const dayLbl=d=>d.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'});
const clamp=v=>v<0?0:v>1?1:v;
/* deadline = created + (starts − created) × 0.9, as in BookingService */
const confirmBy=st=>new Date(Date.now()+(st-Date.now())*.9);
const swapIn=el=>RM||el.animate([{opacity:0,filter:'blur(4px)',transform:'translateY(6px)'},{opacity:1,filter:'none',transform:'none'}],{duration:280,easing:'cubic-bezier(.23,1,.32,1)'});

/* scroll-linked 3D: every [data-sc] gets --p from 0 to 1 (CSS decides per width what moves).
   pin   – a tall section with a sticky stage: 0 when it reaches the top, 1 when its end leaves.
   enter – 0 when the element's top meets the viewport bottom, 1 a little above the middle. */
const MOTION=matchMedia('(prefers-reduced-motion:no-preference)');
const SC=$$('[data-sc]'),STORY=$('#path'),STAGE=$('#path .story-st'),STS=$$('#path .st'),BARS=$$('.st-bar i');
let si=0,queued=0;
/* every phone gets a solid body: stacked layers behind the screen give it real thickness when it turns */
$$('.dev').forEach(d=>d.insertAdjacentHTML('afterbegin',[...Array(10)].map((_,z)=>`<i class="lay" style="--z:${z+1}"></i>`).join('')));
/* the phone rests turned to show its edge, sways while a state is read, then turns half a turn;
   the screen swaps when it is edge-on, so the angle shown always stays within ±90° */
function story(p){
  const seg=Math.min(p*5,4.999),i=Math.floor(seg),f=seg-i;
  const t=i<4?clamp((f-.55)/.45):0,e=t*t*(3-2*t),a=180*(i+e)+22*(1-e)*Math.min(f/.55,1)-18;
  const k=Math.max(0,Math.min(4,Math.floor((a+90)/180))),ry=a-180*k;
  STAGE.style.setProperty('--ry',ry.toFixed(2)+'deg');STAGE.style.setProperty('--rn',(ry/90).toFixed(3));
  if(k===si)return;
  STS[si].classList.remove('on');BARS[si].classList.remove('on');STS[k].classList.add('on');BARS[k].classList.add('on');si=k;
}
function frame(){
  queued=0;const vh=innerHeight;
  for(const el of SC){
    const r=el.getBoundingClientRect();if(r.bottom<-vh||r.top>2*vh)continue;
    const p=clamp(el.dataset.sc==='pin'?-r.top/Math.max(1,r.height-vh):(vh-r.top)/(vh*.75));
    el.style.setProperty('--p',p.toFixed(4));
    if(el===STORY)story(p);
  }
}
const onScroll=()=>{if(MOTION.matches&&!queued)queued=requestAnimationFrame(frame)};
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll,{passive:true});MOTION.addEventListener('change',onScroll);onScroll();

/* nav: hover wins, otherwise the link of the section crossing the upper part of the viewport */
const LINKS=$('#links'),HL=$('#hl');let cur=null;
function placeHl(a=LINKS.querySelector('a[aria-current]')){
  if(!a){HL.style.opacity=0;return}
  HL.style.width=a.offsetWidth+'px';HL.style.transform=`translateX(${a.offsetLeft}px)`;HL.style.opacity=1;
}
const navIo=new IntersectionObserver(es=>{
  es.forEach(e=>{if(e.isIntersecting)cur=e.target.id;else if(cur===e.target.id)cur=null});
  $$('#links a').forEach(a=>a.getAttribute('href')==='#'+cur?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
  if(!LINKS.matches(':hover'))placeHl();
},{rootMargin:'-35% 0px -60% 0px'});
['path','who','features','faq'].forEach(id=>navIo.observe(document.getElementById(id)));
LINKS.addEventListener('pointerover',e=>{const a=e.target.closest('a');if(a)placeHl(a)});
LINKS.addEventListener('pointerleave',()=>placeHl());
addEventListener('resize',()=>placeHl(),{passive:true});
$('.mobile-menu').addEventListener('click',e=>{if(e.target.closest('a'))e.currentTarget.open=false});

/* demos start when their section comes on screen; the AI loop runs only while it is */
const ON={},OFF={};
const dio=new IntersectionObserver(es=>es.forEach(e=>{const d=e.target.dataset.demo;(e.isIntersecting?ON:OFF)[d]?.()}),{threshold:.3});
$$('[data-demo]').forEach(s=>dio.observe(s));

/* booking demo: mirrors the real wizard on /b/:slug */
const SV=[['Стрижка',40,35],['Окрашивание',120,110],['Укладка',30,25]],MS=['Любой мастер','Анна','Игорь','Мария'],TIMES=['10:00','11:30','13:00','14:00','16:30','18:00'];
const DAYS=[...Array(7)].map((_,i)=>new Date(Date.now()+(i+1)*864e5));
const EMPTY={st:0,sv:null,m:null,d:0,tm:null,nm:'',ph:'',ok:false,sent:false,res:null};
const B={...EMPTY},has=x=>x!==null,BB=$('#bbody'),BS=$('#bsteps'),BK=$('#d-book');
/* a few windows are taken in the master's calendar, so the demo shows only real ones */
const taken=i=>((B.m??0)*3+B.d*2+i)%4===1;
const canGo=i=>[true,has(B.sv),has(B.sv)&&has(B.m)&&!!B.tm,B.sent][i];
const sum=()=>`<div class="sum"><span><b>${has(B.sv)?SV[B.sv][0]:'–'}</b>, ${has(B.m)?MS[B.m]:'–'}</span><span>${dayLbl(DAYS[B.d])}, ${B.tm||'–'}</span></div>`;
function startAt(){const st=new Date(DAYS[B.d]),[h,mi]=B.tm.split(':');st.setHours(h,mi,0,0);return st}
function bookStatus(){
  if(B.res==='conf')return sum()+'<span class="badge ok">● Подтверждена</span><div class="via"><span>Telegram</span><span>Email</span><span>Google Calendar</span></div><p class="lbl">Клиент получил уведомление и ссылку для отмены, запись – в календаре мастера.</p>';
  if(B.res==='rej')return sum()+'<span class="badge off">● Отклонена</span><p class="lbl">Время снова свободно – ссылку получат клиенты из листа ожидания.</p>';
  const dl=confirmBy(startAt());
  return sum()+`<span class="badge">● Ожидает подтверждения</span><p class="deadline">Организация ответит до <b>${dayLbl(dl)} ${hm(dl)}</b> – иначе заявка закроется сама.</p>
    <div class="msg"><small>Так заявку видит владелец в Telegram</small><p><b>Новая заявка</b><br>${SV[B.sv][0]}, ${MS[B.m]}<br>${dayLbl(DAYS[B.d])}, ${B.tm}<br>${esc(B.nm)}, ${esc(B.ph)}</p><div class="actions"><button type="button" class="btn k" data-act="conf">Подтвердить</button><button type="button" class="btn" data-act="rej">Отклонить</button></div></div>`;
}
function book(anim){
  BS.innerHTML=['Услуга','Время','Контакты','Заявка'].map((s,i)=>`<button type="button" data-go="${i}" class="${i<B.st||(i===3&&B.res)?'done':''}" ${i===B.st?'aria-current="step"':''} ${canGo(i)?'':'disabled'}>${s}</button>`).join('');
  BB.innerHTML=[
    ()=>`<h3 class="h4">Выберите услугу</h3><div class="opts">${SV.map(([n,min,p],i)=>`<button type="button" class="opt ${B.sv===i?'sel':''}" data-sv="${i}"><span>${n}<small>${min} мин</small></span><b>${money(p)}</b></button>`).join('')}</div>`,
    ()=>`<span class="lbl" style="margin:0">Мастер</span><div class="chips">${MS.map((m,i)=>`<button type="button" class="chip ${B.m===i?'sel':''}" data-m="${i}">${m}</button>`).join('')}</div>
      <span class="lbl">Дата</span><div class="chips strip">${DAYS.map((d,i)=>`<button type="button" class="chip ${B.d===i?'sel':''}" data-d="${i}">${d.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric'})}</button>`).join('')}</div>
      <span class="lbl">Время – занятые окна недоступны</span><div class="chips">${TIMES.map((t,i)=>`<button type="button" class="chip ${B.tm===t?'sel':''}" data-t="${t}" ${taken(i)?'disabled':''}>${t}</button>`).join('')}</div>
      <button type="button" class="btn k" data-go="2" ${canGo(2)?'':'disabled'}>Продолжить</button>`,
    ()=>sum()+`<label class="lbl" for="nm">Ваше имя</label><input id="nm" value="${esc(B.nm)}" autocomplete="given-name"><label class="lbl" for="ph">Телефон</label><input id="ph" value="${esc(B.ph)}" type="tel" placeholder="+375 29 123-45-67" autocomplete="tel">
      <label class="check"><input type="checkbox" id="ok" ${B.ok?'checked':''}> Согласен на обработку персональных данных</label><button type="button" class="btn k" id="send">Отправить заявку</button>`,
    ()=>bookStatus()+(B.res?'<p style="margin-top:16px"><button type="button" class="btn" data-act="reset">Пройти заново</button></p>':'')
  ][B.st]();
  const s=$('#send');if(s)s.disabled=!(B.nm.trim()&&B.ph.trim()&&B.ok);
  if(anim)swapIn(BB);
}
BK.addEventListener('input',e=>{const t=e.target;if(t.id==='nm'||t.id==='ph')B[t.id]=t.value;if(t.id==='ok')B.ok=t.checked;const s=$('#send');if(s)s.disabled=!(B.nm.trim()&&B.ph.trim()&&B.ok)});
BK.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,was=B.st;
  if(d.sv){B.sv=+d.sv;B.st=1}
  else if(d.m||d.d){if(d.m)B.m=+d.m;else B.d=+d.d;if(B.tm&&taken(TIMES.indexOf(B.tm)))B.tm=null}
  else if(d.t)B.tm=d.t;
  else if(d.go)B.st=+d.go;
  else if(b.id==='send'){B.sent=true;B.st=3}
  else if(d.act==='reset')Object.assign(B,EMPTY);
  else if(d.act)B.res=d.act;
  else return;
  book(was!==B.st||!!d.act)});
book();

/* calendar overlap demo */
const CAL=$('#cal'),PE=$('#pe'),HH=40,REC=[14,15];let peH=0,peBad=null;
for(let h=9;h<=19;h++)CAL.insertAdjacentHTML('afterbegin',`<span class="hr" style="top:${(h-9)*HH}px">${h}:00</span>`);
const fmtH=h=>`${Math.floor(h)}:${h%1?'30':'00'}`;
function setPe(h){
  peH=Math.max(0,Math.min(9,Math.round(h*2)/2));const s=9+peH,bad=s<REC[1]&&s+1>REC[0];
  PE.style.transform=`translateY(${peH*HH}px)`;PE.querySelector('small').textContent=`${fmtH(s)}–${fmtH(s+1)}`;PE.setAttribute('aria-valuenow',s);PE.setAttribute('aria-valuetext',`${fmtH(s)}–${fmtH(s+1)}`);
  CAL.classList.toggle('bad',bad);
  if(bad!==peBad||bad)$('#clalert').innerHTML=bad?`<div class="msg warn"><small>OnTime в Telegram</small><p><b>Накладка в календаре</b><br>Личное событие Анны «Стоматолог» ${fmtH(s)}–${fmtH(s+1)} пересекается с записью 14:00 – Стрижка, Ольга.</p></div>`:'<span class="badge ok" style="justify-self:start">✓ Накладок нет</span>';
  peBad=bad;
}
PE.addEventListener('pointerdown',e=>{
  const y0=e.clientY,h0=peH;PE.setPointerCapture(e.pointerId);PE.classList.add('drag');
  const mv=ev=>setPe(h0+(ev.clientY-y0)/HH),up=()=>{PE.classList.remove('drag');PE.removeEventListener('pointermove',mv);PE.removeEventListener('pointerup',up);PE.removeEventListener('pointercancel',up)};
  PE.addEventListener('pointermove',mv);PE.addEventListener('pointerup',up);PE.addEventListener('pointercancel',up)});
PE.addEventListener('keydown',e=>{const d={ArrowUp:-.5,ArrowDown:.5}[e.key];if(d){e.preventDefault();setPe(peH+d)}});
setPe(0);

/* Telegram confirmation demo */
const TGC=[['Ольга','Стрижка','Анна'],['Дмитрий','Мужская стрижка','Игорь'],['Алина','Окрашивание','Мария']],TGB=$('#tgbody'),TGL=$('#tglog');let tgi=0,tgT=0,tgQ=[];
const tgLog=(t,bad)=>TGL.insertAdjacentHTML('beforeend',`<li class="${bad?'bad':''}"><time>${hm(new Date())}</time><span>${t}</span></li>`);
const later=(ms,f)=>tgQ.push(setTimeout(f,ms));
function tgNew(){
  clearTimeout(tgT);tgQ.forEach(clearTimeout);tgQ=[];
  const [n,s,m]=TGC[tgi++%TGC.length],at=new Date(Date.now()+864e5);at.setHours(14,0,0,0);const dl=confirmBy(at);
  TGB.innerHTML=`<div class="msg"><small>Новая заявка</small><p><b>${s}</b>, ${m}<br>${dayLbl(at)}, 14:00<br>${n}, +375 29 123-45-67</p><div class="tl"><i id="tlbar"></i></div><p class="lbl" style="margin:0">Подтвердите до ${dayLbl(dl)} ${hm(dl)}<span class="demo">В демо срок ускорен до 15 секунд</span></p><div class="actions" id="tgact"><button type="button" class="btn k" data-tg="conf">Подтвердить</button><button type="button" class="btn" data-tg="rej">Отклонить</button></div></div>`;
  TGL.innerHTML='';tgLog(`Заявка от клиента ${n} ждёт подтверждения`);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const b=$('#tlbar');if(b)b.style.transform='scaleX(0)'}));
  tgT=setTimeout(()=>tgEnd('late'),15000);
}
function tgEnd(r){
  clearTimeout(tgT);const bar=$('#tlbar');bar.style.transform=getComputedStyle(bar).transform;bar.style.transition='none';
  $('#tgact').outerHTML={conf:'<span class="badge ok" style="justify-self:start">✓ Подтверждено</span>',rej:'<span class="badge off" style="justify-self:start">Отклонено</span>',late:'<span class="badge" style="justify-self:start">Срок вышел – заявка закрыта</span>'}[r];
  const steps={conf:[['Клиент получил подтверждение в Telegram и на Email'],['Событие появилось в Google Календаре мастера']],
    rej:[['Клиент получил уведомление об отказе'],['Время снова свободно – лист ожидания получил ссылку']],
    late:[['Срок вышел – заявка отменилась сама',1],['Время снова свободно – лист ожидания получил ссылку']]}[r];
  steps.forEach(([t,bad],i)=>later(400+i*600,()=>tgLog(t,bad)));
}
$('#d-tg').addEventListener('click',e=>{const b=e.target.closest('[data-tg]');if(b)tgEnd(b.dataset.tg);if(e.target.closest('#tgnew'))tgNew()});
ON.tg=()=>{if(!TGB.innerHTML)tgNew()};

/* workflow mini editor: draggable nodes, live bezier edges, a test run.
   Layout coordinates (offset*) keep the edges right while the card is tilted in 3D. */
const WFN=[['a','Не приходил 60 дней','Событие'],['b','Подождать до 10:00','Задержка'],['c','Есть Telegram?','Условие'],['d','Отправить в Telegram','если да'],['e','Отправить Email','если нет']];
const WFE=[['a','b'],['b','c'],['c','d'],['c','e']];
const POS={a:[5,2],b:[40,25],c:[27,51],d:[2,75],e:[52,75]};
const WF=$('#wf'),SVG=$('#wfe'),N={},P={};let wfYes=false,wfr=0;
WFN.forEach(([id,t,s])=>{const n=document.createElement('div');n.className='node';n.dataset.id=id;n.innerHTML=`<i></i><div>${t}<small>${s}</small></div>`;n.style.left=POS[id][0]+'%';n.style.top=POS[id][1]+'%';WF.append(n);N[id]=n});
SVG.innerHTML=WFE.map(([f,t])=>`<path data-e="${f+t}"/>`).join('');SVG.querySelectorAll('path').forEach(p=>P[p.dataset.e]=p);
function edges(){
  WFE.forEach(([f,t])=>{const A=N[f],Z=N[t];
    const x1=A.offsetLeft+A.offsetWidth/2,y1=A.offsetTop+A.offsetHeight,x2=Z.offsetLeft+Z.offsetWidth/2,y2=Z.offsetTop,k=Math.max(20,Math.abs(y2-y1)/2);
    P[f+t].setAttribute('d',`M${x1},${y1} C${x1},${y1+k} ${x2},${y2-k} ${x2},${y2}`)})}
WF.addEventListener('pointerdown',e=>{
  const n=e.target.closest('.node');if(!n||WF.dataset.drag)return;
  const W=WF.clientWidth,H=WF.clientHeight,dx=e.clientX-n.offsetLeft,dy=e.clientY-n.offsetTop;
  WF.dataset.drag=1;n.setPointerCapture(e.pointerId);n.classList.add('drag');
  const mv=ev=>{const x=Math.min(Math.max(ev.clientX-dx,0),W-n.offsetWidth),y=Math.min(Math.max(ev.clientY-dy,0),H-n.offsetHeight);n.style.left=x/W*100+'%';n.style.top=y/H*100+'%';edges()};
  const up=()=>{n.classList.remove('drag');delete WF.dataset.drag;n.removeEventListener('pointermove',mv);n.removeEventListener('pointerup',up);n.removeEventListener('pointercancel',up)};
  n.addEventListener('pointermove',mv);n.addEventListener('pointerup',up);n.addEventListener('pointercancel',up)});
$('#wfrun').onclick=async()=>{
  const id=++wfr,path=['a','b','c',(wfYes=!wfYes)?'d':'e'],msg=$('#wfmsg');
  $$('.node.on,.wf path.on').forEach(x=>x.classList.remove('on'));msg.textContent='Сценарий выполняется…';
  for(let i=0;i<path.length;i++){if(id!==wfr)return;if(i){P[path[i-1]+path[i]].classList.add('on');await wait(500)}N[path[i]].classList.add('on');await wait(450)}
  if(id!==wfr)return;
  msg.innerHTML=`<span class="msg"><small>Клиенту в ${wfYes?'Telegram':'Email'}</small><span>«Давно не виделись! Свободные окна на этой неделе уже в календаре – записаться можно по ссылке»</span></span>`;
};
edges();addEventListener('resize',edges,{passive:true});document.fonts?.ready.then(edges);
ON.wf=()=>{edges();if(!wfr&&!RM)$('#wfrun').click()};

/* AI admin demo: scripted dialogue, voiced by the browser's own speech synthesis */
const QA=[
  ['Хочу на стрижку завтра после обеда','Завтра свободно у Анны в 14:00 и 16:30. Стрижка – 40 минут, 35 BYN. Записать вас?'],
  ['Сколько стоит окрашивание?','Окрашивание – 110 BYN, около двух часов. Ближайшее окно – послезавтра в 11:30 у Марии.'],
  ['До скольки вы работаете?','Сегодня до 20:00, в субботу – до 17:00, в воскресенье выходной.'],
  ['Как отменить запись?','В сообщении с подтверждением есть ссылка для отмены – время сразу освободится для других.'],
];
const BUBS=$('#bubs'),WAVE=$('#wave'),SND=$('#snd');let airun=0,speaking=false,aiOn=false,aiLoop=0,orb=null;
WAVE.innerHTML='<i></i>'.repeat(24);
$('#qs').innerHTML=QA.map(([q],i)=>`<button type="button" data-q="${i}">${q}</button>`).join('');
const ruVoice=()=>speechSynthesis.getVoices().find(v=>v.lang.startsWith('ru'));
function say(text){return new Promise(res=>{
  if(!SND.checked||!('speechSynthesis' in window)||!ruVoice())return setTimeout(res,Math.max(1400,text.length*50));
  const u=new SpeechSynthesisUtterance(text),t=setTimeout(res,text.length*120+2000);
  u.lang='ru-RU';u.voice=ruVoice();u.rate=1.05;u.onend=u.onerror=()=>{clearTimeout(t);res()};speechSynthesis.speak(u)})}
const bubble=(t,c)=>{BUBS.querySelector('.empty')?.remove();const s=document.createElement('span');s.className=c;s.textContent=t;BUBS.append(s);while(BUBS.children.length>5)BUBS.firstChild.remove();return s};
async function typeIn(el,text,id){if(RM){el.textContent=text;return}for(let i=1;i<=text.length;i++){if(id!==airun)return;el.textContent=text.slice(0,i);await wait(22)}}
async function dialog(pairs){
  const id=++airun;window.speechSynthesis?.cancel();$('#aiplay').style.opacity=0;
  for(const [q,a] of pairs){
    if(id!==airun)return;bubble(q,'u');await wait(500);
    const b=bubble('','typing');await wait(700);if(id!==airun)return;b.className='';
    speaking=true;await Promise.all([say(a),typeIn(b,a,id)]);speaking=false;await wait(350);
  }
  if(id===airun)$('#aiplay').style.opacity=1;
}
$('#aiplay').onclick=()=>dialog([QA[0],['Давайте в 14:00','Готово! Заявка отправлена – салон подтвердит её, а вы получите уведомление в Telegram или на Email.']]);
$('#qs').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b)dialog([QA[+b.dataset.q]])});
SND.onchange=()=>{if(!SND.checked)window.speechSynthesis?.cancel()};
/* the voice orb: three.js is loaded only when the AI section is on screen */
const loadThree=()=>window.THREE?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
function initOrb(){
  const c=$('#orb'),r=new THREE.WebGLRenderer({canvas:c,alpha:true,antialias:true}),sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10);
  const u={t:{value:0},k:{value:.7},h:{value:.5}};
  const m=new THREE.ShaderMaterial({uniforms:u,
    vertexShader:`uniform float t;uniform float k;varying vec3 vN;varying vec3 vP;void main(){vec3 p=position;float d=sin(p.x*2.+t)*sin(p.y*2.3+t*1.1)*sin(p.z*2.1+t*.9);p+=normal*d*.2*k;vP=p;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float t;uniform float h;varying vec3 vN;varying vec3 vP;void main(){
    float n=(sin(vP.x*2.2+t*.7)+sin(vP.y*2.6-t*.5)+sin(vP.z*2.3+t*.6))/6.+.5;
    vec3 teal=vec3(.23,.61,.63),coral=vec3(.88,.52,.42),dark=vec3(.08,.2,.22),cream=vec3(.99,.97,.95);
    vec3 col=mix(teal,coral,smoothstep(.3,.7,n+(h-.5)*.9));col=mix(col,dark,smoothstep(.62,.95,1.-n)*.35);
    float l=dot(vN,normalize(vec3(-.5,.7,.8)))*.5+.5;col*=.78+.34*l;col=mix(col,cream,pow(1.-abs(vN.z),3.)*.5);
    gl_FragColor=vec4(col,1.);}`});
  const o=new THREE.Mesh(new THREE.IcosahedronGeometry(.6,48),m);sc.add(o);
  r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(c.clientWidth,c.clientHeight,false);
  $('#orbbox').classList.add('gl');
  return {u,o,render:()=>r.render(sc,cam)};
}
function aiFrame(t){
  const bars=WAVE.children;
  for(let i=0;i<bars.length;i++){const v=speaking?.25+.75*Math.abs(Math.sin(t/90+i*.7)*Math.sin(t/230+i*1.3)):.12+.06*Math.sin(t/600+i*.5);bars[i].style.transform=`scaleY(${v.toFixed(3)})`}
  if(orb){orb.u.k.value+=((speaking?1.9:.7)-orb.u.k.value)*.08;orb.u.h.value+=((speaking?.75:.45)-orb.u.h.value)*.05;if(!RM)orb.u.t.value=t/1000*(speaking?1.6:.8);orb.o.rotation.y=t/4000;orb.render()}
  aiLoop=aiOn?requestAnimationFrame(aiFrame):0;
}
ON.ai=()=>{aiOn=true;if(!aiLoop)aiLoop=requestAnimationFrame(aiFrame);if(!orb)loadThree().then(()=>{orb=orb||initOrb()}).catch(e=>console.warn(e))};
OFF.ai=()=>{aiOn=false;airun++;speaking=false;window.speechSynthesis?.cancel();$('#aiplay').style.opacity=1};

/* waitlist demo */
const WT={sv:'Стрижка',m:'Анна',p:'Днём'},WF_=$('#wfeed');let wrun=0;
$('#d-wait').addEventListener('click',async e=>{
  const c=e.target.closest('.chips[data-g] .chip');
  if(c){c.parentNode.querySelectorAll('.chip').forEach(x=>x.classList.toggle('sel',x===c));WT[c.parentNode.dataset.g]=c.textContent;return}
  const wb=e.target.closest('[data-wbook]');
  if(wb){wb.outerHTML='<span class="badge">● Заявка отправлена – ждёт подтверждения</span>';return}
  if(!e.target.closest('#wjoin'))return;
  const id=++wrun,t={'Утром':'10:00','Днём':'14:00','Вечером':'18:30'}[WT.p],m=WT.m==='Любой'?'Анна':WT.m;
  const add=(h,c='')=>id===wrun&&WF_.insertAdjacentHTML('beforeend',`<div class="fi ${c}">${h}</div>`);
  WF_.innerHTML='';
  add(`<div class="msg"><span class="badge ok" style="justify-self:start">● Вы в листе ожидания</span><p>${WT.sv}, ${WT.m==='Любой'?'любой мастер':WT.m}, ${WT.p.toLowerCase()}</p></div>`);
  await wait(1500);add(`Другой клиент отменил запись на завтра, ${t}`,'s');
  await wait(1100);add(`<div class="msg"><small>OnTime в Telegram</small><p><b>Освободилось окно</b><br>${WT.sv}, ${m}<br>Завтра в ${t}</p><button type="button" class="btn k" style="justify-self:start" data-wbook>Записаться</button></div>`);
});

/* signup */
const su=$('#su'),sf=su.elements,sb=su.querySelector('button'),suerr=$('#suerr');
const call=(path,body)=>fetch('/api'+path,body&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  .then(async r=>{if(!r.ok)throw new Error((await r.json().catch(()=>null))?.detail||'Что-то пошло не так, попробуйте ещё раз');return r});
const fail=e=>{suerr.textContent=e.message};
sf.unp.onblur=()=>{suerr.textContent='';if(/^[0-9]{9}$/.test(sf.unp.value))call('/registry/unp/'+sf.unp.value).then(r=>r.json()).then(c=>{sf.org_name.value=c.name;if(c.address)sf.address.value=c.address}).catch(fail)};
/* +375 29 123-45-67, 375291234567, 80291234567 → +375291234567; anything else is rejected before sending */
const phoneOf=v=>{const d=v.replace(/[\s()-]/g,'').replace(/^\+/,'').replace(/^80(?=\d{9}$)/,'375');return /^375\d{9}$/.test(d)?'+'+d:null};
su.onsubmit=e=>{e.preventDefault();suerr.textContent='';const phone=phoneOf(sf.phone.value);if(!phone){suerr.textContent='Введите номер в формате +375 29 123-45-67';sf.phone.focus();return}
  sb.disabled=true;call('/auth/signup',{...Object.fromEntries(new FormData(su)),address:sf.address.value.trim(),phone}).then(()=>location.href='/app/onboarding').catch(fail).finally(()=>sb.disabled=false)};

/* endless ribbons: hidden copies of the lists, appended in order, make the loop seamless;
   on phones the ribbon splits into two rows (lists 1,3 and 2,4) that run in opposite directions */
$$('.rib-t,.mq-t').forEach(t=>[...t.children].forEach(u=>{const c=u.cloneNode(true);c.setAttribute('aria-hidden','true');t.append(c)}));
/* iOS applies :active (ribbon pause on touch-hold) only when a touch listener exists */
addEventListener('touchstart',()=>{},{passive:true});
/* reveals play once */
const rio=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');rio.unobserve(e.target)}}),{threshold:.2});
$$('.rv').forEach(e=>rio.observe(e));

/* login choice: the menu closes on an outside click and on Esc */
const LOGIN=$('.login-menu');
if(LOGIN){addEventListener('click',e=>{if(!LOGIN.contains(e.target))LOGIN.open=false});addEventListener('keydown',e=>{if(e.key==='Escape')LOGIN.open=false})}

/* catalog preview: six businesses from the marketplace; the section stays hidden while there is nothing to show */
(async()=>{
  const sec=$('#catalog'),list=$('#cg');
  if(!sec||!list)return;
  let items=[];
  try{const r=await fetch('/api/market/search?limit=6');if(r.ok)items=(await r.json()).items||[]}catch{}
  /* `npm run dev` without a backend: a few fake cards so the block can be seen. Removed from the production build. */
  if(!items.length&&import.meta.env.DEV)items=[
    {name:'Салон «Лён»',slug:'len',categories:[{name:'Красота'}],city:{name:'Минск'},min_price:'35.00',rating:4.8,reviews_count:24},
    {name:'Барбершоп Борода',slug:'borod',categories:[{name:'Красота'}],city:{name:'Минск'},min_price:'30.00',rating:4.6,reviews_count:12},
    {name:'Клиника Здоровье+',slug:'zdorovie',categories:[{name:'Медицина и здоровье'}],city:{name:'Гомель'},min_price:'50.00',rating:null,reviews_count:1}];
  if(!items.length)return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
  for(const b of items){
    const li=document.createElement('li'),a=document.createElement('a');
    a.href='/b/'+encodeURIComponent(b.slug)+'?src=catalog';
    const foot=document.createElement('span');foot.className='cg-foot';
    foot.append(b.rating==null?el('span','Новый','nw'):el('span','★ '+b.rating.toLocaleString('ru-RU',{minimumFractionDigits:1})+' · '+b.reviews_count+' отз.'));
    if(b.min_price)foot.append(el('span','от '+money(Number(b.min_price))));
    a.append(el('b',b.name),el('small',[(b.categories||[]).map(c=>c.name).join(' · '),b.city&&b.city.name].filter(Boolean).join(' · ')),foot);
    li.append(a);list.append(li);
  }
  sec.hidden=false;
})();