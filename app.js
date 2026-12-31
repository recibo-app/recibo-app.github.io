'use strict';
/* recibo: all visible text lives in he.js as window.TEXT */
{
const txt=window.TEXT;
/* Interface theme: kept in this browser only */
const THEMES={sea:['#0b4654','#5fb8c4','#ff7a62'],citrus:['#ffcb2e','#1f7a4d','#e8502a'],darkroom:['#3a0f10','#a8483b','#ffb199'],clean:['#f7f7f5','#141413','#b4321e']};
const theme=()=>document.documentElement.dataset.theme,setTheme=k=>{document.documentElement.dataset.theme=THEMES[k]?k:'sea'};
{let k;try{k=localStorage.getItem('recibo-theme')}catch{}setTheme(k)}
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const M=txt.months;
const nis=n=>n<0?`\u2066-${nis(-n)}\u2069`:'₪'+Number(n).toLocaleString('en-US',{minimumFractionDigits:Math.round(n*100)%100?2:0,maximumFractionDigits:2}),dt=d=>d.split('-').reverse().join('/');
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date()); // the server uses Israel time too
const PM={bank:[txt.bankShort,txt.bank],bit:[txt.bit,txt.bit],paybox:[txt.paybox,txt.paybox],cash:[txt.cash,txt.cash],card:[txt.cardShort,txt.card],check:[txt.check,txt.check],paypal:[txt.paypal,txt.paypal],other:[txt.other,txt.other]};
const P={home:'M4 11l8-7 8 7v9H4z',docs:'M6 3h9l4 4v14H6zM9 12h7M9 16h7',open:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',clients:'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6',report:'M5 20V11M12 20V4M19 20v-6',details:'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',gear:'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM19.400 13.500l1.800 1.300-1.900 3.300-2.100-.8a7 7 0 01-2.600 1.500l-.4 2.200h-3.800l-.4-2.200a7 7 0 01-2.600-1.500l-2.100.8-1.900-3.300 1.800-1.300a7 7 0 010-3L2.800 9.200l1.900-3.300 2.100.8a7 7 0 012.600-1.500l.4-2.200h3.800l.4 2.200a7 7 0 012.600 1.500l2.100-.8 1.900 3.300-1.800 1.300a7 7 0 010 3z',up:'M12 19V5M6 11l6-6 6 6',down:'M12 5v14M6 13l6 6 6-6',cbars:'M6 20V10M12 20V4M18 20v-7',cline:'M4 16l5-6 5 4 6-8',ccum:'M4 19c8 0 12-4 16-14',x:'M6 6l12 12M18 6L6 18',dots:'M12 5h.01M12 12h.01M12 19h.01'},ic=k=>`<svg class="i k-${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const r2=v=>Math.round(+((+v||0)*100).toPrecision(12))/100; // toPrecision hides binary noise such as 52.4999
const TN={r:txt.receipt,d:txt.invoice};
const sb=supabase.createClient(RECIBO.url,RECIBO.key,{auth:{detectSessionInUrl:false}});
let S={me:{},clients:[],docs:[],next:{r:1001,d:1001},draft:null};

/* Database rows <-> the short names the screens use */
const ME={name:'name',num:'tax_id',phone:'phone',mail:'email',addr:'address',notes:'default_notes',foot:'default_footer',tpl:'template',color:'color',logo:'logo_path',lst:'logo_style',sign:'signature_path',auto:'mail_on_issue',rem:'mail_reminders',days:'reminder_days',subj:'mail_subject',body:'mail_body'};
const SUBJ=txt.mailSubjectDefault,BODY=txt.mailBodyDefault;
const toMe=b=>({...Object.fromEntries(Object.entries(ME).map(([k,c])=>[k,b[c]??''])),bank:b.bank_details??'',pf:b.payment_fields||{},test:b.is_test,live:b.live,id:b.id});
const ST={issued:'ok',open:'open',paid:'paid',cancelled:'cancel'};
const israelDay=x=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date(x));
const byLine=(a,b)=>a.line-b.line;
const toDoc=d=>({id:d.id,t:d.type=='receipt'?'r':'d',n:d.number,date:d.issue_date,c:d.client_id,desc:d.description,amt:+d.total,disc:+d.discount||0,pct:+d.discount_percent||0,st:ST[d.status],due:d.due_date,notes:d.notes,foot:d.footer,imp:d.imported,copied:!![d.document_originals].flat()[0],on:d.imported?d.issue_date:israelDay(d.issued_at),cat:d.cancelled_at&&israelDay(d.cancelled_at),why:d.cancel_reason,url:d.external_url,ref:d.source_invoice_id,
 at:new Date(d.issued_at).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jerusalem'}),biz:d.imported?null:toMe(d.business_snapshot),cs:{name:d.client_snapshot.name,phone:d.client_snapshot.phone||''},
 pays:d.document_payments.sort(byLine).map(p=>({m:p.method,date:p.paid_on,amt:+p.amount})),items:d.document_items.sort(byLine).map(p=>({name:p.name,qty:+p.quantity,price:+p.unit_price}))});
const toClient=c=>({id:c.id,name:c.name,mail:c.email,phone:c.phone,ok:!!c.consent_at});
const ok=({data,error})=>{if(error)throw error;return data};
const rpc=async(f,a)=>ok(await sb.rpc(f,a));
const all=async q=>{const o=[];for(let i=0;;i+=1000){const p=ok(await q().range(i,i+999));o.push(...p);if(p.length<1000)return o}};
const load=async()=>{const [c,d,n,w]=await Promise.all([all(()=>sb.from('clients').select('*').eq('archived',false).order('id')),all(()=>sb.from('documents').select('*,document_payments(*),document_items(*),document_originals(at)').order('id')),rpc('next_numbers',{p_business:S.me.id}),all(()=>sb.from('drafts').select('*').order('updated_at',{ascending:false}).order('id'))]);S.drafts=w;
 S.clients=c.map(toClient).sort((a,b)=>a.name.localeCompare(b.name,'he'));S.docs=d.map(toDoc);S.next={r:n.receipt,d:n.invoice}};
const say=e=>{const m=String(e?.message||e);for(const [k,v] of [['Failed to fetch',txt.errOffline],['Load failed',txt.errOffline],['not live',txt.errNotLive],['read only',txt.errImportedReadOnly],['bad receipts',txt.importBad],['bad file',txt.importTooBig],['bad discount',txt.errDiscount],['image missing',txt.errImage],['numbering is locked',txt.errNumberLocked],['business details',txt.errDetails],['payment details',txt.errPayDetails],['number is used',txt.errNumberUsed],['cancel the receipt first',txt.errCancelReceiptFirst],['invoice is not open',txt.errInvoiceClosed],['recent sign-in',txt.errSignInAgain],['JWT',txt.errSessionExpired],['not allowed',txt.errNotAllowed],['document date is in the future',txt.errDateFuture],['import date is in the future',txt.importFuture],['document date is before',txt.errDateOrder],['payment date is after',txt.errPaidLater],['due date is before',txt.errDueEarly]])if(m.includes(k))return v;console.error(e);return txt.errGeneric};
let busy=false;
const run=async(f,b)=>{if(busy)return;busy=true;if(b)b.disabled=true;try{return await f()}catch(e){toast(say(e))}finally{busy=false;if(b)b.disabled=false}};
const years=()=>[...new Set([...S.docs.map(d=>+d.date.slice(0,4)),+today().slice(0,4)])].sort((a,b)=>b-a);
let yr=years()[0],q='',fm='',ft='',cq='',tt;
const cl=id=>S.clients.find(c=>c.id==id)||{name:'',mail:'',phone:''},who=d=>d.cs||cl(d.c),inc=()=>S.docs.filter(d=>d.t=='r'&&d.st!='cancel'),open=()=>S.docs.filter(d=>d.t=='d'&&d.st=='open').sort((a,b)=>a.due.localeCompare(b.due));
/* What is still owed on an invoice: its total less the receipts issued for it */
const got=i=>S.docs.filter(d=>d.ref==i&&d.t=='r'&&d.st!='cancel'),bal=d=>r2(d.amt-sum(got(d.id))),owed=l=>r2(l.reduce((s,d)=>s+bal(d),0));
const sum=a=>a.reduce((s,d)=>s+d.amt,0),inY=y=>inc().filter(d=>d.date.startsWith(y)),mon=d=>+d.date.slice(5,7);
const TOAST=$('#toast');
const toast=x=>{const t=TOAST;($('#dlg').open?$('#dlg'):document.body).append(t);t.textContent=x;clearTimeout(tt);tt=setTimeout(()=>t.textContent='',4200)};
/* Logo and signature: private files, loaded once and kept in memory */
const imgs=new Map;
/* Transparent margins in the file are cut off, so the logo and the signature get the full space */
const trim=i=>{const w=i.naturalWidth,h=i.naturalHeight,k=Math.min(1,600/Math.max(w,h)),c=document.createElement('canvas'),W=c.width=Math.max(1,Math.round(w*k)),H=c.height=Math.max(1,Math.round(h*k)),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,W,H);
 const p=x.getImageData(0,0,W,H).data;let l=W,t=H,r=-1,b=-1,solid=true;for(let y=0;y<H;y++)for(let z=0;z<W;z++){if(p[(y*W+z)*4+3]<250)solid=false;if(p[(y*W+z)*4+3]>12){if(z<l)l=z;if(z>r)r=z;if(y<t)t=y;b=y}}
 i.solid=solid;if(r<0||solid)return i;const X=Math.max(0,(l-1)/k),Y=Math.max(0,(t-1)/k),o=document.createElement('canvas');o.width=Math.ceil(Math.min(w,(r+2)/k)-X);o.height=Math.ceil(Math.min(h,(b+2)/k)-Y);o.getContext('2d').drawImage(i,-X,-Y);return o};
/* The same shape in white, for a dark logo on the colored header. A picture with no transparency would become a white block, so it stays as it is */
const whiten=i=>{if(i.solid)return i;if(!i.white){const c=i.white=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);x.globalCompositeOperation='source-in';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}return i.white};
const getImg=p=>{if(!p)return Promise.resolve(null);if(!imgs.has(p)){const e={img:null};e.p=(async()=>{const u=URL.createObjectURL(ok(await sb.storage.from('files').download(p))),i=new Image;i.src=u;await i.decode();return e.img=trim(i)})().catch(x=>{console.error(x);imgs.delete(p);return null});imgs.set(p,e)}return imgs.get(p).p};
const img=p=>{if(!p)return null;const e=imgs.get(p);if(e)return e.img;getImg(p).then(i=>i&&redraw());return null};
const V={home:txt.home,docs:txt.documents,open:txt.charges,clients:txt.clients,report:txt.report,details:txt.myDetails};
const shift=(m,n)=>{const d=new Date(+m.slice(0,4),+m.slice(5)-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const months=(f,t)=>{const l=[];for(let m=f;m<=t&&l.length<600;m=shift(m,1))l.push(m);return l};
const range=()=>{const n=today().slice(0,7),y=n.slice(0,4),p=S.hp??=years().includes(+y)?'ytd':'m12';
 if(p[0]=='y'&&p!='ytd')return[p.slice(1)+'-01',p.slice(1)+'-12'];
 if(p=='x'){let f=S.hf||y+'-01',t=S.ht||n;return f>t?[t,f]:[f,t]}
 return{ytd:[y+'-01',n],cur:[n,n],prev:[shift(n,-1),shift(n,-1)],m3:[shift(n,-2),n],m6:[shift(n,-5),n],m12:[shift(n,-11),n],all:[Math.min(...years())+'-01',n]}[p]};
const cid=()=>{const m=/^#client-(.+)$/.exec(location.hash);return m&&S.clients.some(c=>c.id==m[1])?m[1]:null};
const view=()=>cid()?'client':V[location.hash.slice(1)]?location.hash.slice(1):'home';
const opt=(l,v)=>l.map(([a,b])=>`<option value="${esc(a)}"${a==v?' selected':''}>${esc(b)}</option>`).join('');

/* A real document keeps the business details and design it was issued with. A test one follows the current settings, so designs can be tried */
const look=d=>d.biz&&!(d.biz.test&&S.me.test)?d.biz:S.me;
/* The document itself: one drawing serves both the preview and the PDF */
const draw=(cv,d)=>{
 const W=1240,H=1754,x=cv.getContext('2d'),m=look(d),c=who(d),logo=d.imp?null:img(m.logo),sign=d.imp?null:img(m.sign),test=m.test,draft=!d.id&&!test,r=d.t=='r',col=m.color,side=m.tpl=='side',band=m.tpl=='band',INK='#1f2328',MUT='#6b7076',BAR=350,L=side?76:104,R=side?W-BAR-64:W-104;
 /* on screen the drawing matches the size shown, which keeps small text sharp */
 const K=cv.isConnected&&cv.clientWidth?Math.min(2.5,cv.clientWidth*devicePixelRatio/W):2;cv.width=Math.round(W*K);cv.height=Math.round(H*K);x.scale(K,K);x.fillStyle='#fff';x.fillRect(0,0,W,H);x.direction='rtl';x.textBaseline='alphabetic';
 /* all text sizes in one place */
 const F=(w,sz)=>`${w} ${Math.max(17,sz*.88)}px Heebo,Arial`;
 const T=(s,px,py,sz,w=400,c=INK,al='right',mw=1000)=>{x.font=F(w,sz);x.fillStyle=c;x.textAlign=al;x.fillText(s,px,py,mw)};
 const wide=(s,sz,w)=>{x.font=F(w,sz);return x.measureText(s).width};
 const lines=(s,sz,max)=>{x.font=F(400,sz);const o=[];for(const p of String(s||'').split('\n')){let l='';for(const w of p.split(' ')){if(l&&x.measureText(l+w).width>max){o.push(l);l=''}l+=w+' '}o.push(l)}return o};
 const rule=(y,h=1.5,c='#e1e4e7')=>{x.fillStyle=c;x.fillRect(L,y,R-L,h)};
 const box=(a,b,w,h,k,f)=>{x.fillStyle=f;x.beginPath();x.roundRect?x.roundRect(a,b,w,h,k):x.rect(a,b,w,h);x.fill()};
 const tint=(a,b,w,h,k)=>{x.save();x.globalAlpha=.08;box(a,b,w,h,k,col);x.restore()};
 /* the logo keeps its shape and sits on the left, centred on the line cy */
 const mark=(cy,mw,mh,st)=>{const pad=st=='plate'?14:0,k=Math.min((mw-2*pad)/logo.width,(mh-2*pad)/logo.height),w=logo.width*k,h=logo.height*k;if(pad)box(L,cy-h/2-pad,w+2*pad,h+2*pad,12,'#fff');x.drawImage(st=='white'?whiten(logo):logo,L+pad,cy-h/2,w,h);return w+2*pad};
 const wm=d.st=='cancel'?txt.cancelled:d.imp?txt.copy:test?txt.testMark:draft?txt.previewMark:'';x.save();x.translate((L+R)/2,1180);x.rotate(-.16);T(wm,0,0,140,700,d.st=='cancel'?'rgba(179,38,30,.14)':'rgba(0,0,0,.04)','center');x.restore();
 const name=TN[d.t],num=String(d.n||''),dealer=`${txt.exemptDealer} ${m.num}`,info=[m.addr,m.phone,m.mail].filter(Boolean),how=r?[]:String(m.bank||'').split(' | ').filter(Boolean).flatMap(s=>s.split(', ')).slice(0,6);
 let y;
 /* sender, in one of three layouts */
 if(side){const E=W-52,mw=BAR-92;tint(W-BAR,0,BAR,H,0);x.fillStyle=col;x.fillRect(W-14,0,14,H);let v=84;
  for(const l of lines(m.name,38,mw*.94)){v+=40;T(l.trim(),E,v,38,700,col,'right',mw);v+=6}
  v+=34;T(dealer,E,v,22,400,'#4a4f55','right',mw);v+=30;x.save();x.globalAlpha=.3;x.fillStyle=col;x.fillRect(E-mw,v,mw,1.5);x.restore();v+=16;
  for(const s of info)for(const l of lines(s,22,mw)){v+=34;T(l.trim(),E,v,22,400,INK,'right',mw)}
  y=142;if(logo){mark(120,300,120);y=276}}
 else if(band){
  /* the header carries the sender and the title, and the strip under it says who and when */
  x.save();x.beginPath();x.rect(0,0,W,336);x.clip();x.fillStyle=col;x.fillRect(0,0,W,336);x.fillStyle='#fff';for(const [a,b,q,o] of [[120,30,330,.06],[330,330,210,.05]]){x.globalAlpha=o;x.beginPath();x.arc(a,b,q,0,7);x.fill()}x.restore();
  const FW='rgba(255,255,255,.88)',used=logo?mark(104,300,136,m.lst):0,room=R-L-(used?used+40:0);
  T(m.name,R,100,42,700,'#fff','right',room);T(dealer,R,140,22,400,FW,'right',room);
  x.fillStyle='rgba(255,255,255,.28)';x.fillRect(L,204,R-L,1.5);y=286}
 else{T(m.name,R,112,42,700,INK,'right',600);T(dealer,R,150,22,400,MUT,'right',500);if(logo){mark(122,300,130);T(info.join('  |  '),R,190,21,400,MUT,'right',640)}else info.forEach((s,i)=>T(s,L,96+i*32,22,400,MUT,'left',420));
  rule(236);y=328}
 /* what it is */
 const nw=wide(name+' ',50,700);T(name,R,y,50,700,band?'#fff':INK);T(num,R-nw,y,50,400,band?'#fff':col,'right',360);
 const tag=d.st=='cancel'?`${txt.cancelled} ${d.cat?dt(d.cat):''}`.trim():d.imp||d.copied?txt.copy:txt.original,tc=band?'#fff':d.st=='cancel'?'#b3261e':MUT,tw=wide(tag,21,500),tx=R-nw-wide(num,50,400)-24-tw-32;x.strokeStyle=tc;x.lineWidth=1.5;x.beginPath();x.roundRect?x.roundRect(tx,y-33,tw+32,36,18):x.rect(tx,y-33,tw+32,36);x.stroke();T(tag,tx+16,y-8.5,21,500,tc,'left');
 /* who and when */
 if(band){tint(0,336,W,150,0);y=382}else y+=74;
 const C2=L+(R-L)*(r?.56:.42),LB=(s,px,al='right')=>T(s,px,y,20,400,MUT,al);
 LB(txt.to,R);T(c.name||txt.clientName,R,y+36,28,600,INK,'right',R-C2-30);if(c.phone)T(c.phone,R,y+68,22,400,MUT);
 LB(txt.date,C2);T(dt(d.date),C2,y+36,25,500);if(!r){LB(txt.payBy,L,'left');T(dt(d.due||d.date),L,y+36,25,500,INK,'left')}
 /* what for */
 if(band)y=540;else y+=c.phone?124:96;const inv=d.ref&&S.docs.find(x=>x.id==d.ref);LB(r?txt.forWork+(inv?` (${txt.byInvoice} ${inv.n})`:''):txt.forWork,R);T(d.desc||txt.workDescription,R,y+36,28,600,INK,'right',R-L);y+=74;
 /* the parts below the rows are measured first, so the rows get what is left */
 const list=r?d.pays||[]:d.items||[],mine=sign||test&&!d.imp,notes=d.notes?lines(d.notes,23,R-L-(mine?310:0)):[],foot=d.foot?lines(d.foot,20,R-L):[],low=band&&info.length?62:0,label=d.imp?txt.importedCopy:test?txt.testDocument:draft?txt.preview:'',lb=label?28:0,end=H-84-low-lb-foot.length*28-(foot.length?22:0),cut=d.disc>0?84:0,TW=side?380:430,th=Math.max(cut+104,how.length?how.length*32+44:0),nh=Math.max(notes.length?notes.length*33+36:0,mine?172:0),pitch=Math.min(58,(end-y-52-26-th-nh-20)/Math.max(1,list.length));
 const Q=L+(R-L)*.47,PR=L+(R-L)*.25,head=r?[[txt.paymentMethod,R-18,'right'],[txt.date,L+(R-L)*.56,'right'],[txt.amount,L+18,'left']]:[[txt.details,R-18,'right'],[txt.quantity,Q,'center'],[txt.price,PR,'left'],[txt.total,L+18,'left']];
 tint(L,y,R-L,46,8);head.forEach(([s,p,al])=>T(s,p,y+31,20,500,'#4a4f55',al));y+=50;
 list.forEach((p,i)=>{const b=y+pitch*.5+9;if(r){T(PM[p.m][1],R-18,b,25);T(p.date?dt(p.date):'',L+(R-L)*.56,b,25);T(nis(p.amt||0),L+18,b,25,500,INK,'left',300)}else{T(p.name||txt.details,R-18,b,25,400,INK,'right',R-Q-70);T(String(p.qty),Q,b,25,400,INK,'center');T(nis(p.price||0),PR,b,25,400,INK,'left',Q-PR-40);T(nis(r2(p.qty*p.price)),L+18,b,25,500,INK,'left',PR-L-36)}y+=pitch;rule(y-1)});
 /* the sum, and for an invoice how to pay it */
 y+=26;let v=y;if(d.disc>0){for(const [l,a] of [[txt.beforeDiscount,nis(r2((d.amt||0)+d.disc))],[txt.discount+(d.pct?` ${d.pct}%`:''),'\u2066-'+nis(d.disc)+'\u2069']]){T(l,L+TW-20,v+26,23,400,MUT);T(a,L+18,v+26,23,400,MUT,'left',180);v+=38}v+=8}
 tint(L,v,TW,76,10);T(r?txt.totalPaid:txt.totalDue,L+TW-18,v+46,23,500,'#4a4f55');T(nis(d.amt||0),L+18,v+50,35,600,col,'left',TW-180);
 if(how.length){T(txt.howToPay,R,y+24,20,400,MUT);how.forEach((s,i)=>T(s,R,y+60+i*32,23,400,INK,'right',R-L-TW-40))}
 y+=th+26;notes.forEach((l,i)=>T(l,R,y+20+i*33,23,400,'#3b4046'));
 /* signature */
 if(mine){const sy=y+104;if(sign){const k=Math.min(230/sign.width,92/sign.height);x.drawImage(sign,L+130-sign.width*k/2,sy-8-sign.height*k,sign.width*k,sign.height*k)}else scribble(x,L+28,sy-84);x.fillStyle='#b9bec3';x.fillRect(L,sy,260,1.5);T(txt.signature,L+130,sy+28,19,400,MUT,'center')}
 /* bottom of the page */
 rule(H-72-low-lb-foot.length*28-(foot.length?14:0));foot.forEach((l,i)=>T(l,R,H-70-low-lb-(foot.length-1-i)*28-8,20,400,'#4a4f55'));
 if(low){x.fillStyle=col;x.fillRect(0,H-low,W,low);const z=info.length>1?(R-L)/(info.length-1):0;info.forEach((s,i)=>T(s,R-i*z,H-low/2+7,21,400,'#fff',i==0?'right':i==info.length-1?'left':'center',420))}
 T(`${name} ${num}, ${txt.issuedOn}${dt(d.on||today())}${d.imp||!d.at?'':' '+d.at}, ${txt.pageOneOfOne}`,R,H-36-low,18,400,MUT);if(lb)T(label,R,H-36-low-lb,18,400,MUT);
 const by=txt.madeWith,bw=wide(by+' ',18,400);T('recibo',L,H-36-low,18,600,MUT,'left');T(by,L+wide('recibo ',18,600)+wide(by,18,400),H-36-low,18,400,MUT);appMark(x,L+wide('recibo ',18,600)+bw+4,H-53-low,22);
 return pitch>=40&&foot.length<=5;
};
/* A curve given as absolute M, L, C and Z commands */
const ink=(x,d,fill)=>x.ink?x.ink(d,fill):fill?x.fill(new Path2D(d)):x.stroke(new Path2D(d));
/* The app icon, small, beside the "made with" line */
const appMark=(x,a,b,z)=>{const k=z/64;const R=(c,X,Y,w,h)=>{x.fillStyle=c;x.fillRect(a+X*k,b+Y*k,w*k,h*k)};x.fillStyle='#0b4654';x.beginPath();x.roundRect?x.roundRect(a,b,z,z,15*k):x.rect(a,b,z,z);x.fill();const P=(X,Y)=>`${+(a+X*k).toFixed(2)} ${+(b+Y*k).toFixed(2)}`;x.fillStyle='#fff';ink(x,`M${P(15,9)}L${P(49,9)}L${P(49,55)}L${P(43.3,50.5)}L${P(37.7,55)}L${P(32,50.5)}L${P(26.3,55)}L${P(20.7,50.5)}L${P(15,55)}Z`,true);R('#2f97a6',22,31,5,11);R('#2f97a6',29.5,25,5,17);R('#ff6a50',37,18,5,24)};
/* An invented signature for test businesses that have not uploaded one. It is never drawn for a real business */
const scribble=(x,a,b)=>{x.save();x.translate(a,b);x.strokeStyle='#1c3f8f';x.lineCap=x.lineJoin='round';x.lineWidth=3;
 ink(x,'M8 58C22 20 44-4 50 8C56 22 26 74 20 70C14 64 52 34 66 36C78 38 58 62 66 62C76 62 84 36 92 38C98 40 86 62 94 61C104 60 108 24 122 10C130 4 128 22 118 44C112 60 116 66 126 56C136 46 142 40 146 44C150 50 142 60 150 60C162 60 170 44 200 40');
 x.lineWidth=2;ink(x,'M2 80C60 66 130 68 192 74C160 74 120 78 96 86');x.restore()};
/* One report page: a heading that states exactly what was asked, then a table */
const repPage=(cv,o,cols,rows,pg,n)=>{const W=1240,H=1754,R=1150,L=90,x=cv.getContext('2d'),m=S.me;cv.width=W;cv.height=H;x.fillStyle='#fff';x.fillRect(0,0,W,H);x.direction='rtl';
 const fit=(s,w)=>{s=String(s);if(x.measureText(s).width<=w)return s;while(s&&x.measureText(s+'\u2026').width>w)s=s.slice(0,-1);return s+'\u2026'},T=(s,px,y,sz,w=400,col='#222',al='right',mw=1000)=>{x.font=`${w} ${sz}px Heebo,Arial`;x.fillStyle=col;x.textAlign=al;x.fillText(fit(s,mw),px,y)};
 T(o.title,R,125,44,700,m.color,'right',640);T(o.sub,R,172,26,400,'#444','right',640);T(m.name,L,115,30,600,'#222','left',380);T(`${txt.exemptDealer} ${m.num}`,L,155,24,400,'#555','left',380);
 T(`${txt.total} ${nis(o.total)}`,R,235,34,600);T(`${o.count} ${txt.receipts}`,L,235,26,400,'#555','left');
 const row=(v,y,w)=>v.forEach((s,i)=>T(s,cols[i][1],y,24,w,'#222',cols[i][2],cols[i][3]));
 x.fillStyle='#ece6e4';x.fillRect(L,275,R-L,54);row(cols.map(c=>c[0]),311,600);
 rows.forEach((v,i)=>{const y=329+i*52;if(i%2){x.fillStyle='#f8f4f2';x.fillRect(L,y,R-L,52)}row(v,y+35,400)});
 T(m.test?txt.testReport:'',R,H-60,22,400,'#777');T(`${txt.page} ${pg} ${txt.of} ${n}`,L,H-60,22,400,'#777','left');return cv};
let found=null;
const parseCsv=t=>{const o=[];let w=[],v='',Q=false;t=t.replace(/^\ufeff/,'');for(let i=0;i<t.length;i++){const c=t[i];if(Q){if(c=='"'){if(t[i+1]=='"'){v+=c;i++}else Q=false}else v+=c}else if(c=='"')Q=true;else if(c==','){w.push(v);v=''}else if(c=='\n'){w.push(v.replace(/\r$/,''));if(w.length>1)o.push(w);w=[];v=''}else v+=c}if(v||w.length){w.push(v);if(w.length>1)o.push(w)}return o};
const unzip=async b=>{const v=new DataView(b),o=[];let e=b.byteLength-22;while(e>=0&&v.getUint32(e,true)!=0x06054b50)e--;if(e<0)throw 0;let p=v.getUint32(e+16,true);for(let i=v.getUint16(e+10,true);i--;){const m=v.getUint16(p+10,true),z=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),h=v.getUint32(p+42,true),name=new TextDecoder().decode(new Uint8Array(b,p+46,nl));if(name.endsWith('.csv')){const st=h+30+v.getUint16(h+26,true)+v.getUint16(h+28,true),raw=new Blob([new Uint8Array(b,st,z)]);o.push(await(m?new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))):new Response(raw)).text())}p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true)}return o};
let foundClients=null;
const readClients=async f=>{const b=await f.arrayBuffer(),[h=[],...rows]=parseCsv(decode(b)),K=Object.fromEntries(Object.entries(txt.clientColumns).map(([k,l])=>[k,h.indexOf(l)]));
 const miss=Object.keys(K).filter(k=>K[k]<0);if(miss.length)return{why:miss.length==Object.keys(K).length?txt.importWrongFile:`${txt.importMissing} ${miss.map(k=>txt.clientColumns[k]).join(', ')}`};
 const clean=x=>String(x||'').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim(),tel=x=>/^[\d\-+ ().]{5,40}$/.test(x)?x:'';
 return rows.map(w=>({key:clean(w[K.key]),name:clean(w[K.name]),email:clean(w[K.email]).split(',').map(x=>x.trim()).filter(x=>/^\S+@\S+\.\S+$/.test(x)).join(','),phone:tel(clean(w[K.phone]))||tel(clean(w[K.mobile]))})).filter(c=>c.key&&c.name)};
/* Excel may save Hebrew in the old Windows encoding */
const decode=b=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1255').decode(b)}};
const isDay=x=>{const d=new Date(x+'T00:00:00Z');return!isNaN(d)&&d.toISOString().slice(0,10)==x};
/* Reads an income report. The answer is the receipts with a list of the bad ones, or `why` the file does not fit */
const IMPORT_NEEDS=['number','type','date','method','client','amount'];
const readImport=async f=>{const b=await f.arrayBuffer(),u=new Uint8Array(b),list=u[0]==80&&u[1]==75?await unzip(b):[decode(b)];let why='',other=0,skip=0;const docs=new Map,cs=new Map,bad=new Map;
 if(!list.length)return{why:txt.importNotCsv};
 for(const t of list){const [h=[],...rows]=parseCsv(t),K=Object.fromEntries(Object.entries(txt.importColumns).map(([k,l])=>[k,h.indexOf(l)])),miss=IMPORT_NEEDS.filter(k=>K[k]<0);
  if(miss.length){other++;why||=miss.length==IMPORT_NEEDS.length?txt.importWrongFile:`${txt.importMissing} ${miss.map(k=>txt.importColumns[k]).join(', ')}`;continue}
  const iso=x=>{const d=/^\d\d\/\d\d\/\d{4}$/.test(x)?x.split('/').reverse().join('-'):'';return d&&isDay(d)?d:null},here=new Map;
  rows.forEach((w,i)=>{if(w[K.type]!='400'){skip++;return}
   const n=+w[K.number],date=iso(w[K.date]),amt=r2(w[K.amount]),pt=(w[K.paymentName]||'').toLowerCase(),okN=Number.isInteger(n)&&n>0&&n<2**31;
   const wrong=!okN?txt.badNumber:!date?txt.badDate:!amt||isNaN(+w[K.amount])?txt.badAmount:'';if(wrong){bad.set(okN?n:'row'+i,{l:okN?`${txt.receipt} ${n}`:`${txt.fileRow} ${i+2}`,v:wrong});return}
   const key=w[K.clientKey]||w[K.client];cs.set(key,{key,name:w[K.client]||txt.noName});let d=here.get(n);if(!d)here.set(n,d={n,date,key,desc:w[K.description],amt:0,pays:[],url:/^https:\/\/api\.greeninvoice\.co\.il\//.test(w[K.url])?w[K.url]:''});
   d.pays.push({m:pt=='bit'?'bit':pt=='paybox'?'paybox':({1:'cash',2:'check',3:'card',4:'bank',5:'paypal'})[w[K.method]]||'other',date:iso(w[K.paidOn])||date,amt});d.amt=r2(d.amt+amt)});
  // a ZIP can hold several reports: the same receipt in two of them counts once, and two different ones stop the import
  for(const d of here.values()){const was=docs.get(d.n);if(!d.amt)bad.set(d.n,{l:`${txt.receipt} ${d.n}`,v:txt.badAmount});else if(was&&JSON.stringify(was)!=JSON.stringify(d))bad.set(d.n,{l:`${txt.receipt} ${d.n}`,v:txt.badTwice});docs.set(d.n,d)}}
 if(docs.size||bad.size)return docs.size>5000?{why:txt.importTooBig}:{docs:[...docs.values()],clients:[...cs.values()],skip,other,bad:[...bad.values()]};
 return{why:other==list.length?why:txt.importEmpty}};
const pairs=l=>`<div class="list">${l.map(([a,b])=>`<div class="hb" style="grid-template-columns:1fr auto"><span>${a}</span><span>${b}</span></div>`).join('')}</div>`;
/* Why a file was stopped: the reason, up to 20 of the rows, and what to do */
const stopped=(title,rows,how)=>`<p class="x"><b>${title}</b></p>${rows.length?pairs(rows.slice(0,20)):''}${rows.length>20?`<p>${txt.importFutureMore} ${rows.length-20}</p>`:''}${how.map(t=>`<p>${t}</p>`).join('')}`;
const unfit=(why,cols)=>stopped(txt.importUnfit,[],[esc(why),`${txt.importNeeds} ${cols.map(esc).join(', ')}`]);
const sample=()=>({t:'r',n:S.next.r,date:today(),cs:{name:txt.sampleClient,phone:''},desc:txt.workDescription,amt:1000,pays:[{m:'bank',date:today(),amt:1000}],notes:S.me.notes,foot:S.me.foot});
/* Documents are always drawn in Heebo, whatever the interface theme uses */
const docFonts=()=>Promise.all([400,500,600,700].map(w=>document.fonts.load(w+' 30px Heebo','\u05d0A1\u20aa')));
const redraw=()=>{const a=$('#tplcv');if(a)draw(a,sample());const u=$('#fullcv');if(u)draw(u,sample());const b=$('#newcv');if(b&&S.draft)draw(b,readDraft());const w=$('#prevcv');if(w&&S.draft)draw(w,{...S.draft,date:docDate(S.draft),n:next(S.draft.t)});const c=$('#viewcv');if(c)draw(c,S.docs.find(d=>d.id==c.dataset.id))};
const fill=(s,d)=>s.replaceAll(txt.placeholders.name,who(d).name).replaceAll(txt.placeholders.type,TN[d.t]).replaceAll(txt.placeholders.number,d.n).replaceAll(txt.placeholders.total,nis(d.amt)).replaceAll(txt.placeholders.description,d.desc).replaceAll(txt.placeholders.business,S.me.name);

const item=d=>{const o=d.st=='open',b=o?bal(d):d.amt,late=o&&d.due<today();return`<div class="it dd"><div class="day" data-a="view" data-i="${d.id}"><b>${+d.date.slice(8)}</b><span>${txt.monthsShort[mon(d)-1]}</span></div><div class="t" role="button" tabindex="0" data-a="view" data-i="${d.id}"><div class="cut">${cid()?esc(d.desc||TN[d.t]):!S.clients.some(c=>c.id==d.c)?esc(who(d).name):`<span class="go" data-a="hist" data-i="${d.c}">${esc(who(d).name)}</span>`}</div><div class="mut cut">${lacks(d).length?`<span class="x">${txt.noKept}</span>, `:''}${late?('<span class="x">'+txt.overdue+'</span>, '):''}${o&&b<d.amt?`${txt.balanceOf} ${nis(d.amt)}, `:''}${d.t=='r'?txt.receipt:txt.invoiceShort} ${d.n}${d.date.slice(0,4)==today().slice(0,4)?'':', '+d.date.slice(0,4)}${cid()?'':', '+esc(d.desc)}</div></div><div class="e"><div>${nis(b)}</div>${o?`<button class="txt" data-a="rcpt" data-i="${d.id}">${txt.issueReceipt}</button>`:`<span class="mut">${d.st=='cancel'?txt.cancelled:d.t=='d'?txt.paid:d.pays.length>1?txt.splitPayment:PM[d.pays[0].m][0]}</span>`}</div><button class="ic" data-a="menu" data-i="${d.id}" aria-label="${txt.actions}">${ic('dots')}</button></div>`};
/* Long lists are shown 20 at a time; any change of filter goes back to the first page */
const PAGE=20;let pg=0,pgKey='';
const paged=(key,a,draw)=>{if(key!=pgKey){pgKey=key;pg=0}const n=Math.ceil(a.length/PAGE);pg=Math.max(0,Math.min(pg,n-1));
 return draw(a.slice(pg*PAGE,(pg+1)*PAGE))+(n>1?`<div class="pager"><button data-a="page" data-i="-1"${pg?'':' disabled'}>${txt.previous}</button><span class="mut">${pg*PAGE+1}-${Math.min(a.length,(pg+1)*PAGE)} ${txt.of} ${a.length}</span><button data-a="page" data-i="1"${pg<n-1?'':' disabled'}>${txt.next}</button></div>`:'')};
const lst=(a,t)=>a.length?`<div class="list">${a.map(item).join('')}</div>`:none(t);
const draftList=w=>`<div class="list">${w.map(({id,data:d})=>`<div class="it"><div class="t" role="button" tabindex="0" data-a="draft" data-i="${id}"><div class="cut">${esc(cl(d.c).name||txt.noClientYet)}</div><div class="mut cut">${txt.draft}, ${TN[d.t]}${d.desc?', '+esc(d.desc):''}</div></div><div class="e"><div>${nis(d.amt||0)}</div></div><button class="ic" data-a="askdrop" data-i="${id}" aria-label="${txt.deleteDraft}">${ic('x')}</button></div>`).join('')}</div>`;
const fact=(l,v)=>`<div><dt>${l}</dt><dd>${v}</dd></div>`,hd=(t,x='')=>`<div class="row sp hd"><h2>${t}</h2>${x}</div>`;
/* Charts: bars, line or running total, each with last year when there is data for it */
let so={k:'name',d:1};
let kind='bars';try{kind=localStorage.getItem('recibo-chart')||kind}catch{}
if(!['bars','line','cum'].includes(kind))kind='bars';
let compare=true;try{compare=localStorage.getItem('recibo-compare')!='off'}catch{}
const pastYear=(f,t)=>{const a=shift(f,-12),b=shift(t,-12),y=+a.slice(0,4)==+b.slice(0,4)?a.slice(0,4):txt.yearBefore,end=t==today().slice(0,7)?b+today().slice(7):b+'-31',docs=inc().filter(d=>d.date>=a&&d.date<=end);return sum(docs)>0?{y,docs,sum:sum(docs)}:null};
const versus=(now,p)=>{const c=Math.round((now/p.sum-1)*100);return fact(`${txt.sameTimeIn} ${p.y}`,`${nis(p.sum)} <span class="mut">\u2066${c>0?'+':''}${c}%\u2069</span>`)};
const chart=(bars,on,past,ask,can)=>{let a=bars.map(b=>b.v),z=past&&bars.map(b=>b.p||0);if(kind=='cum'){const run=l=>{let t=0;return l.map(v=>r2(t+=v))};a=run(a);z=z&&run(z)}
 const mx=Math.max(...a,...(z||[]),1),n=bars.length,line=(l,c)=>`<polyline class="${c}" points="${l.map((v,i)=>`${(i+.5)/n*100},${100-Math.max(0,v)/mx*100}`).join(' ')}"/>`,two=bars.some(b=>String(b.l).includes('<br>'));
 return`<div class="cw"><div class="row sp ch"><span class="mut">${past?`<u></u>${past.y}`:''}${can?`<button class="txt" data-a="compare">${compare?txt.compareOff:txt.compareOn+can}</button>`:ask?`<button class="txt" data-a="import">${txt.addYear} ${ask}</button>`:''}</span><div class="kinds">${['bars','line','cum'].map(k=>`<button class="ic" data-a="kind" data-i="${k}" aria-pressed="${k==kind}" aria-label="${txt.chartKinds[k]}" title="${txt.chartKinds[k]}">${ic('c'+k)}</button>`).join('')}</div></div>
 <div class="chart${n>14?' many':''}${kind=='bars'?'':' ln'}${two?' two':''}">${kind=='bars'?'':`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${z?line(z,'pl'):''}${line(a,'nl')}</svg>`}${bars.map((b,i)=>`<button data-a="month" data-i="${b.k}" class="${on(b)?'now':''}" aria-label="${b.n} ${nis(a[i])}${z?`, ${past.y} ${nis(z[i])}`:''}" title="${b.n} ${nis(a[i])}${z?`, ${past.y} ${nis(z[i])}`:''}"><span>${a[i]?`\u2066${(a[i]/1000).toFixed(1)}\u2069`:''}</span><i style="height:${Math.max(0,a[i])/mx*72}%"></i>${z&&kind=='bars'&&z[i]>0?`<u style="bottom:calc(var(--lb) + ${z[i]/mx*72}%)"></u>`:''}<span>${b.l}</span></button>`).join('')}</div></div>`};
const byClient=a=>{const by={};for(const d of a){by[d.c]||={i:d.c,n:who(d).name,v:0};by[d.c].v+=d.amt}return Object.values(by).sort((x,y)=>y.v-x.v)};
const tops=l=>`<div class="tops">${l.map(c=>{const e=c.i?'button':'div';return`<${e}${c.i?` data-a="hist" data-i="${c.i}"`:''}><span class="row sp"><span class="cut">${esc(c.n)}</span><span>${nis(r2(c.v))}</span></span><i style="width:${Math.max(3,c.v/l[0].v*100)}%"></i></${e}>`}).join('')}</div>`;
const none=t=>`<p class="mut">${t}</p>`;
/* Exempt dealer ceiling. A new year uses the last published one until its own is added here */
const CEILING={2024:120000,2025:120000,2026:122833};
const ceiling=()=>{const y=today().slice(0,4),k=CEILING[y]?y:Math.max(...Object.keys(CEILING)),max=CEILING[k],v=r2(sum(inY(y))),left=r2(max-v),p=v/max*100;
 return`<div class="ceil${p>=85?' near':''}"><div class="row sp"><span>${txt.ceiling} ${y}</span><span>${Math.floor(p)}%</span></div><i><u style="width:${Math.min(100,p)}%"></u></i><p class="mut">${left>=0?`${txt.ceilingLeft} ${nis(left)} ${txt.of} ${nis(max)}`:`${txt.ceilingOver}${nis(-left)}`}${k==y?'':`. ${txt.ceilingBasis} ${k}`}</p></div>`};
/* Numbering check: every number between the first and the last document has to exist, cancelled ones included */
const gaps=t=>{const l=S.docs.filter(d=>d.t==t).map(d=>d.n).sort((a,b)=>a-b),o=[];l.forEach((n,i)=>{if(i&&n-l[i-1]>1)o.push([l[i-1]+1,n-1])});return{l,o,n:o.reduce((s,[a,b])=>s+b-a+1,0),x:S.docs.filter(d=>d.t==t&&d.st=='cancel').map(d=>d.n).sort((a,b)=>a-b)}};
const R={
home(){const [f,t]=range(),a=inc().filter(d=>d.date.slice(0,7)>=f&&d.date.slice(0,7)<=t),o=open(),now=today().slice(0,7),ms=months(f,t);let bars;
 if(ms.length==1)bars=[...new Set(a.map(d=>d.date))].sort().map(k=>({k:f,l:+k.slice(8),n:dt(k),v:sum(a.filter(d=>d.date==k))}));
 else if(ms.length>24)bars=[...new Set(ms.map(m=>m.slice(0,4)))].map(y=>({k:y,l:y,n:y,v:sum(a.filter(d=>d.date.startsWith(y)))}));
 else{const two=f.slice(0,4)!=t.slice(0,4);bars=ms.map((m,i)=>({k:m,l:+m.slice(5)+(two?`<br>${i==0||m.endsWith('-01')?m.slice(0,4):'&nbsp;'}`:''),n:M[+m.slice(5)-1]+' '+m.slice(0,4),v:sum(a.filter(d=>d.date.startsWith(m)))}))}
 const had=S.hp!='all'&&ms.length<=24?pastYear(f,t):null,past=compare?had:null;if(past&&ms.length>1)bars.forEach(b=>b.p=sum(past.docs.filter(d=>d.date.startsWith(shift(b.k,-12)))));
 const all=months(`${Math.min(...years())}-01`,now).reverse().map(m=>[m,M[+m.slice(5)-1]+' '+m.slice(0,4)]);
 const top=byClient(a).filter(c=>c.v>0).slice(0,5),last=[...a].sort((x,y)=>y.date.localeCompare(x.date)||y.n-x.n).slice(0,8),mo=m=>nis(sum(inc().filter(d=>d.date.startsWith(m))));
 return`${S.me.test&&!S.docs.length&&!S.clients.length?`<div class="row sp wr demo"><span>${txt.demoOffer}</span><button data-a="demo">${txt.demoFill}</button></div>`:''}${lackBox()}<div class="hero"><div><h1>${txt.income}</h1><div class="per"><select id="hp" aria-label="${txt.period}">${opt([['ytd',txt.yearToDate],['cur',txt.thisMonth],['prev',txt.lastMonth],['m3',('3 '+txt.lastMonths)],['m6',('6 '+txt.lastMonths)],['m12',('12 '+txt.lastMonths)],...years().map(y=>['y'+y,(txt.yearOf+' ')+y]),['all',txt.allTime],['x',txt.pickMonths]],S.hp)}</select>${S.hp=='x'?`<span><select id="hf" aria-label="${txt.fromMonth}">${opt(all,f)}</select>${txt.until}<select id="ht" aria-label="${txt.toMonth}">${opt(all,t)}</select></span>`:''}</div>
 <div class="big">${nis(sum(a))}</div><p class="mut">${a.length} ${txt.receipts}</p>
 <dl class="facts">${ms.length>1?fact(txt.averagePerMonth,nis(Math.round(sum(a)/ms.length))):''}${fact(txt.thisMonth,mo(now))}${fact(txt.lastMonth,mo(shift(now,-1)))}${fact(txt.openCharges,nis(owed(o)))}${past?versus(sum(a),past):''}</dl>${ceiling()}</div>
 ${a.length?chart(bars,b=>b.k==now&&ms.length>1,ms.length>1?past:null,S.hp!='all'&&ms.length<=24&&!inY(String(+f.slice(0,4)-1)).length?+f.slice(0,4)-1:'',had?.y):('<p class="mut" style="margin-block:30px">'+txt.noReceiptsInPeriod+'</p>')}</div>
 <div class="cols"><section>${hd(txt.recentReceipts,`<button class="txt" data-a="allr">${txt.allReceipts}</button>`)}${lst(last,txt.noReceiptsInPeriod)}</section>
 <div><section>${hd(txt.openCharges,`<span>${nis(owed(o))}</span>`)}${lst(o.slice(0,5),txt.noOpenCharges)}</section>${S.drafts.length?`<section>${hd(txt.drafts)}${draftList(S.drafts.slice(0,3))}</section>`:''}${top.length?`<section>${hd(txt.topClients)}${tops(top)}</section>`:''}</div></div>`},
docs(){const l=S.docs.filter(d=>(!ft||d.t==ft)&&(!fm||d.date.startsWith(yr)&&(fm=='y'||mon(d)==fm))&&(!q||(who(d).name+d.desc+d.n).toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>b.date.localeCompare(a.date)||b.n-a.n);
 const w=q||fm?[]:S.drafts.filter(w=>!ft||w.data.t==ft);
 return`<div class="page"><div class="row sp"><h1>${txt.documents}</h1>${S.docs.length?`<button class="txt" data-a="gaps">${txt.gapsCheck}</button>`:''}</div>${lackBox()}${w.length?`<h2>${txt.drafts}</h2>${draftList(w)}`:''}<div class="filt"><input id="q" type="search" placeholder="${txt.search}" aria-label="${txt.searchHint}" value="${esc(q)}"><select id="ft" aria-label="${txt.documentType}">${opt([['',txt.allTypes],['r',txt.receipts],['d',txt.invoices]],ft)}</select><select id="fm" aria-label="${txt.month}">${opt([['',txt.allMonths],['y',txt.yearOf+' '+yr],...M.map((x,i)=>[i+1,x+' '+yr])],fm)}</select></div>${paged(['docs',ft,fm,yr,q].join(),l,l=>lst(l,txt.noDocuments))}</div>`},
client(){const i=cid(),c=cl(i),l=S.docs.filter(d=>d.c==i).sort((a,b)=>b.date.localeCompare(a.date)||b.n-a.n),w=S.drafts.filter(w=>w.data.c==i),paid=l.filter(d=>d.t=='r'&&d.st!='cancel');
 return`<div class="page"><div><a class="back" href="#clients">${txt.allClients}</a></div><div class="row sp wr"><div><h1>${esc(c.name)}</h1><p class="mut">${[c.phone,...c.mail.split(',')].filter(Boolean).map(x=>`<bdi>${esc(x)}</bdi>`).join(', ')||txt.noContact}</p></div><span class="row"><button data-a="client" data-i="${i}">${txt.editDetails}</button></span></div>
 <div><div class="big">${nis(sum(paid))}</div><p class="mut">${paid.length} ${txt.receipts}</p></div>${w.length?`<h2>${txt.drafts}</h2>${draftList(w)}`:''}${paged('client'+i,l,l=>lst(l,txt.noDocuments))}</div>`},
clients(){const l=S.clients.filter(c=>(c.name+c.mail+c.phone).toLowerCase().includes(cq.toLowerCase())),tot={};for(const d of inc())tot[d.c]=(tot[d.c]||0)+d.amt;
 l.sort((a,b)=>(so.k=='sum'?(tot[a.id]||0)-(tot[b.id]||0):a.name.localeCompare(b.name,'he'))*so.d||a.name.localeCompare(b.name,'he'));
 const sb_=(k,t)=>`<button class="so" data-a="sort" data-i="${k}" aria-pressed="${so.k==k}" aria-label="${t}, ${so.k==k&&so.d<0?txt.descending:txt.ascending}">${t}${so.k==k?ic(so.d>0?'up':'down'):''}</button>`;
 return`<div class="page"><div class="row sp"><h1>${txt.clients}</h1><span class="row"><button data-a="cimport">${txt.importClients}</button></span></div><input id="cq" type="search" aria-label="${txt.searchClient}" placeholder="${txt.search}" value="${esc(cq)}"><div class="row sp sh">${sb_('name',txt.clientName)}<span class="mut">${l.length} ${txt.clients}</span>${sb_('sum',txt.amount)}</div>${paged(['clients',so.k,so.d,cq].join(),l,l=>`<div class="list">${l.map(c=>`<div class="it"><div class="t" role="button" tabindex="0" data-a="hist" data-i="${c.id}"><div class="cut">${esc(c.name)}</div><div class="mut cut">${[c.phone,c.mail].filter(Boolean).map(x=>`<bdi>${esc(x)}</bdi>`).join(', ')||txt.noContact}</div></div><div class="e"><div>${nis(r2(tot[c.id]||0))}</div></div><button class="ic" data-a="cmenu" data-i="${c.id}" aria-label="${txt.actions}">${ic('dots')}</button></div>`).join('')||none(txt.noClients)}</div>`)}</div>`},
open(){const o=open();return`<div class="page"><div class="row sp"><h1>${txt.openCharges}</h1><h1>${nis(owed(o))}</h1></div>${paged('open',o,o=>lst(o,txt.noOpenCharges))}</div>`},
report(){rep.y??=years()[0];const D=repData(),by=rep.by,old_=rep.p=='x'?txt.yearBefore:rep.y-1,ms=[...new Set(inc().flatMap(d=>d.pays.map(p=>p.m)))];
 const parts=[['m',M.map((n,i)=>[i+1,n])],['b',[0,2,4,6,8,10].map((k,i)=>[i+1,`${M[k]}-${M[k+1]}`])],['q',[1,2,3,4].map(i=>[i,`${txt.quarter} ${i}`])],['h',[1,2].map(i=>[i,`${txt.half} ${i}`])]];
 const chips=[rep.p&&['p',repPeriod(1)],rep.c&&['c',cl(rep.c).name],rep.m&&['m',PM[rep.m][1]],rep.q&&['q','"'+rep.q+'"']].filter(Boolean),mx=Math.max(...D.g.flatMap(g=>[g.v,g.p||0]),1);
 return`<div class="page"><h1 class="vh">${txt.incomeReport}</h1><div class="rep"><aside class="ask">
 <div class="two"><label>${txt.year}<select id="r-y">${opt([...years().map(y=>[y,y]),...(years().length>1?[['all',txt.allYears]]:[])],rep.y)}</select></label><label>${txt.period}<select id="r-p"${rep.y=='all'?' disabled':''}><option value="">${txt.wholeYear}</option><option value="x"${rep.p=='x'?' selected':''}>${txt.pickDates}</option>${parts.map(([k,l])=>`<optgroup label="${txt.partKinds[k]}">${opt(l.map(([v,n])=>[k+'-'+v,n]),rep.p)}</optgroup>`).join('')}</select></label></div>${rep.p=='x'?`<div class="two eq"><label>${txt.fromDate}<input type="date" id="r-f" value="${rep.f}"></label><label>${txt.toDate}<input type="date" id="r-t" value="${rep.t}"></label></div>`:''}
 <div><div class="lb">${txt.showBy}</div><div class="bys">${['receipt','month','client','method'].map(k=>`<button data-a="repby" data-i="${k}" aria-pressed="${k==by}">${k=='month'&&rep.y=='all'?txt.year:txt.repBy[k]}</button>`).join('')}</div></div>
 <details id="r-more"${rep.open??innerWidth>860?' open':''}><summary>${txt.narrow}</summary><div class="st">${cbox('r',txt.client,rep.c)}<label>${txt.paymentMethod}<select id="r-m">${opt([['',txt.allMethods],...ms.map(m=>[m,PM[m][1]])],rep.m)}</select></label><label>${txt.wordInDescription}<input id="r-q" type="search" value="${esc(rep.q)}"></label><label>${txt.dateBasis}<select id="r-basis">${opt([['doc',txt.byReceiptDate],['paid',txt.byPaidDate]],rep.basis)}</select></label></div></details></aside>
 <section class="sheet"><div class="shead"><div><h2>${esc(repTitle())}</h2><p>${esc(repSub())}</p></div><div class="big">${nis(D.total)}</div></div>
 ${chips.length?`<div class="chips">${chips.map(([k,l])=>`<button data-a="unrep" data-i="${k}" aria-label="${txt.removeFilter} ${esc(l)}">${esc(l)}${ic('x')}</button>`).join('')}</div>`:''}
 ${D.count?`<dl class="line"><div><dt>${txt.receipts}</dt><dd>${D.count}</dd></div><div><dt>${txt.averageReceipt}</dt><dd>${nis(Math.round(D.total/D.count))}</dd></div>${D.prev?`<div><dt>${txt.sameTimeIn} ${old_}</dt><dd>${nis(D.prev)} ${pct(D.total,D.prev)}</dd></div>`:''}</dl>
 ${by=='receipt'?paged('rep'+JSON.stringify(rep),D.docs,l=>lst(l,'')):`<div class="mix" aria-hidden="true">${D.g.filter(g=>g.v>0).map(g=>`<i style="flex-grow:${g.v};background:${hue(by,g.k)}"></i>`).join('')}</div><div class="rows">${D.g.map(g=>`<button class="gr" data-a="drill" data-i="${g.k}" style="--g:${hue(by,g.k)}"><span class="gn cut">${esc(g.n)}</span><span class="gb"><i style="width:${Math.max(0,g.v)/mx*100}%"></i>${g.p>0?`<u style="inset-inline-start:${g.p/mx*100}%"></u>`:''}</span><span class="gc mut">${[`${g.c} ${txt.receipts}`,share(g.v,D.total)].filter(Boolean).join(', ')}</span><b>${nis(g.v)}</b>${D.prev?`<span class="gp mut">${g.p?pct(g.v,g.p):''}</span>`:''}</button>`).join('')}</div>${D.prev?`<p class="mut key"><u></u>${old_}</p>`:''}`}
 <div class="take"><button class="main" data-a="rpdf">${txt.download} PDF</button><button data-a="csv">${txt.download} CSV</button>${by=='receipt'?'':`<label class="chk"><input type="checkbox" id="r-list"${rep.list?' checked':''}>${txt.withList}</label>`}</div>`:`<p class="mut">${txt.nothingHere}</p>`}</section></div></div>`},
details(){const m=S.me,bad=missing(),f=(k,l,t='text')=>`<label>${l}<input id="me-${k}" data-k="${k}" type="${t}"${NEED[k]?` required aria-invalid="${bad.includes(k)}"`:''}${k=='num'?' inputmode="numeric" maxlength="9"':k=='addr'?` placeholder="${txt.addressExample}"`:''} value="${esc(m[k])}">${m[k]&&bad.includes(k)?`<span class="fe" id="me-${k}-e">${CHECK[k](String(m[k]).trim())}</span>`:''}</label>`,ck=(k,l)=>`<label class="chk"><input type="checkbox" id="me-${k}" data-k="${k}"${m[k]?' checked':''}>${l}</label>`;
const ta=(k,l,r)=>`<label>${l}<textarea id="me-${k}" data-k="${k}" rows="${r}">${esc(m[k])}</textarea></label>`;
 return`<div class="page"><h1>${txt.myDetails}</h1><h2>${txt.interfaceTheme}</h2><div class="themes">${Object.entries(THEMES).map(([k,[h,c,n]])=>`<button data-a="theme" data-i="${k}" aria-pressed="${theme()==k}"><i style="background:${h}">${[18,32,24,40].map((y,x)=>`<u style="height:${y}px;background:${x==3?n:c}"></u>`).join('')}</i>${txt.themes[k]}</button>`).join('')}</div><div class="grid"><div class="st"><h2>${txt.business}</h2>${missing().length?`<p class="mut" id="dhint">${txt.detailsHint}</p>`:''}${f('name',txt.businessName)}${f('num',txt.taxId)}${f('phone',txt.phone,'tel')}${f('mail',txt.email,'email')}${f('addr',txt.address)}<h2 style="margin-top:12px">${txt.bankDetails}</h2><p class="mut">${txt.payDetailsHint}</p>${payFields()}
 <h2 style="margin-top:12px">${txt.numbering}</h2><div class="row"><label style="flex:1">${txt.nextReceipt}<input id="num-r" type="number" inputmode="numeric" min="1" step="1" value="${m.numr??next('r')}"${locked('r')}></label><label style="flex:1">${txt.nextInvoice}<input id="num-d" type="number" inputmode="numeric" min="1" step="1" value="${m.numd??next('d')}"${locked('d')}></label></div><p class="mut">${txt.numberingHint}${S.me.test?' '+txt.numberingBeta:''}</p></div>
 <div class="st"><h2>${txt.emails}</h2>${RECIBO.sendMail?ck('auto',txt.emailOnIssue)+ck('rem',txt.emailReminders)+f('days',txt.reminderDays,'number'):`<p class="mut">${txt.mailOff}</p>`}${f('subj',txt.emailSubject)}${ta('body',txt.emailBody,7)}<div><p class="mut">${txt.variablesHint}</p><div class="vars">${Object.values(txt.placeholders).map(v=>`<button data-a="addvar" data-i="${v}">${v.slice(1,-1)}</button>`).join('')}</div></div><div class="row wr"><button data-a="mail">${txt.previewEmail}</button><button data-a="mailreset">${txt.restoreEmail}</button></div></div>
 <div class="st"><h2>${txt.documentDesign}</h2><div class="seg">${[['band',txt.templateBand],['clean',txt.templateClean],['side',txt.templateSide]].map(([k,l])=>`<button data-a="tpl" data-i="${k}" aria-pressed="${m.tpl==k}">${l}</button>`).join('')}</div><div class="row sw" style="gap:16px;padding:6px">${[['#c93a25',txt.red],['#1f5fa8',txt.blue],['#0b7a75',txt.teal],['#8a2d5c',txt.wine],['#2b2b2b',txt.black]].map(([k,l])=>`<button data-a="color" data-i="${k}" style="background:${k}" aria-label="${l}" aria-pressed="${m.color==k}"></button>`).join('')}</div><label class="fl">${txt.logo}<input type="file" id="logo" accept="image/png,image/jpeg,image/webp"><span class="fb">${txt.chooseFile}</span></label>${m.logo?('<button data-a="nologo" data-i="logo">'+txt.removeLogo+'</button>'):''}${m.logo&&m.tpl=='band'?`<div role="group" aria-label="${txt.logoOnBand}"><p class="mut" style="margin-bottom:6px">${txt.logoOnBand}</p><div class="seg">${[['plain',txt.logoPlain],['white',txt.logoWhite],['plate',txt.logoPlate]].map(([k,l])=>`<button data-a="lst" data-i="${k}" aria-pressed="${(m.lst||'plain')==k}">${l}</button>`).join('')}</div></div>`:''}<label class="fl">${txt.signature}<input type="file" id="sign" accept="image/png,image/jpeg,image/webp"><span class="fb">${txt.chooseFile}</span></label>${m.sign?('<button data-a="nologo" data-i="sign">'+txt.removeSignature+'</button>'):''}${ta('notes',txt.defaultNotes,2)}${ta('foot',txt.defaultFooter,2)}<canvas id="tplcv" data-a="full" style="cursor:zoom-in" role="img" aria-label="${txt.templatePreview}"></canvas><div class="row"><button data-a="full">${txt.fullSize}</button></div></div></div>
 <section class="st backup"><h2>${txt.backup}</h2><p class="mut">${txt.backupHint}</p><div class="row wr"><button data-a="backup">${txt.backupDo}</button><span class="mut">${lastBackup()}</span></div></section>
 <div class="row"><button data-a="import">${txt.importReceipts}</button><button data-a="logout">${txt.signOut}</button></div><div class="bar row"><button class="main" data-a="save"${orig?'':' disabled'}>${txt.save}</button><button data-a="discard"${orig?'':' disabled'}>${txt.discard}</button></div></div>`}};
/* Income report. Works on single payments, so a split receipt is counted under each method it was paid with */
const rep={y:null,p:'',by:'receipt',c:'',m:'',q:'',basis:'doc',list:true,f:'',t:''};
const share=(v,all)=>v>0&&v<=all?Math.round(v/all*100)+'%':''; // a share has no meaning beside negative amounts
const pct=(v,p)=>{if(!(p>0))return'';const c=Math.round((v/p-1)*100);return`<span class="mut">\u2066${c>0?'+':''}${c}%\u2069</span>`};
const repSpan=()=>{if(rep.y=='all')return['0000-01-01','9999-12-31'];if(rep.p=='x')return[rep.f,rep.t];const[k,n]=rep.p.split('-'),z={m:1,b:2,q:3,h:6}[k],a=z?(n-1)*z+1:1,w=x=>rep.y+'-'+String(x).padStart(2,'0');return[w(a)+'-01',w(z?a+z-1:12)+'-31']};
const yearBack=d=>d.slice(0,4)-1+d.slice(4);
/* A client or payment method keeps its colour in every view; months take the colour of their quarter */
const hue=(by,k)=>{const i=by=='client'?byClient(inc()).findIndex(c=>c.i==k):by=='method'?Object.keys(PM).indexOf(k):k.length==4?+k:Math.floor((k.slice(5)-1)/3);return`var(--c${(Math.max(0,i)%6)+1})`};
const repRows=(f,t)=>{const o=[],w=rep.q.trim().toLowerCase();for(const d of inc()){if(rep.c&&d.c!=rep.c||w&&!d.desc.toLowerCase().includes(w))continue;for(const p of d.pays){const date=rep.basis=='paid'?p.date:d.date;if((!rep.m||p.m==rep.m)&&date>=f&&date<=t)o.push({d,m:p.m,amt:p.amt,date,paid:p.date})}}return o.sort((a,b)=>a.date.localeCompare(b.date)||a.d.n-b.d.n)};
const repData=()=>{const[f,t]=repSpan(),rows=repRows(f,t),all=rep.y=='all',cross=f.slice(0,4)!=t.slice(0,4),old=all?[]:repRows(yearBack(f),yearBack(t>today()?today():t)).map(x=>({...x,date:x.date.slice(0,4)- -1+x.date.slice(4)}));
 const key={month:x=>x.date.slice(0,all?4:7),client:x=>x.d.c,method:x=>x.m,receipt:x=>x.d.id}[rep.by],name={month:x=>all?x.date.slice(0,4):M[+x.date.slice(5,7)-1]+(cross?' '+x.date.slice(0,4):''),client:x=>who(x.d).name,method:x=>PM[x.m][1],receipt:x=>x.d.n}[rep.by],g={};
 for(const x of rows){const k=key(x);g[k]||={k,n:name(x),v:0,ids:new Set};g[k].v+=x.amt;g[k].ids.add(x.d.id)}
 if(rep.by!='receipt')for(const x of old){const k=key(x);if(rep.by=='month'||g[k]){g[k]||={k,n:name(x),v:0,ids:new Set};g[k].p=(g[k].p||0)+x.amt}}
 const l=Object.values(g).map(x=>({...x,v:r2(x.v),p:x.p&&r2(x.p),c:x.ids.size}));l.sort(rep.by=='month'?(a,b)=>a.k.localeCompare(b.k):(a,b)=>b.v-a.v);
 const by={};for(const x of rows){by[x.d.id]||={...x.d,amt:0,date:x.date,pays:[]};by[x.d.id].amt=r2(by[x.d.id].amt+x.amt);by[x.d.id].pays.push({m:x.m,date:x.date,amt:x.amt})}
 return{rows,g:l,total:r2(sum(rows)),count:new Set(rows.map(x=>x.d.id)).size,prev:r2(sum(old)),docs:Object.values(by).sort((a,b)=>b.date.localeCompare(a.date)||b.n-a.n)}};
const repPeriod=short=>{if(rep.y=='all')return txt.allYears;if(rep.p=='x')return`${dt(rep.f)} ${txt.until} ${dt(rep.t)}`;const[k,n]=rep.p.split('-');const p=!k?'':k=='m'?M[n-1]:k=='b'?`${M[n*2-2]}-${M[n*2-1]}`:`${k=='q'?txt.quarter:txt.half} ${n}`;return short?p:(p?p+' ':'')+rep.y};
const repTitle=()=>`${txt.income} ${repPeriod()}`;
const repSub=()=>[rep.by=='month'&&rep.y=='all'?txt.byYearSub:txt.repSub[rep.by],rep.c&&cl(rep.c).name,rep.m&&PM[rep.m][1],rep.q&&`"${rep.q}"`,rep.basis=='paid'&&txt.byPaidDate].filter(Boolean).join(', ');
const render=()=>{const v=view();$('#biz').textContent=S.me.name;$('#nav').innerHTML=Object.entries(V).filter(([k])=>k!='details').map(([k,l])=>`<a href="#${k}"${k==v||k=='clients'&&v=='client'?' aria-current="page"':''}>${P[k]?ic(k):''}${l}</a>`).join('');const g=$('#gear');v=='details'?g.setAttribute('aria-current','page'):g.removeAttribute('aria-current');const nb=$('#new'),nw={clients:['client','',txt.newClient],open:['newd','',txt.newInvoice],docs:ft=='d'?['newd','',txt.newInvoice]:['newr','',txt.newReceipt],client:['new',cid(),txt.newDocument]}[v]||['new','',txt.newDocument];nb.dataset.a=nw[0];nb.dataset.i=nw[1]||'';nb.textContent=nw[2];$('#main').innerHTML=R[v]();redraw()};
const dlg=(h,sm)=>{const d=$('#dlg');d.className=sm?'sm':'';d.innerHTML=h;if(!d.open)d.showModal();d.scrollTop=0;redraw()};
const next=t=>S.next[t];
/* Dates: a document is dated from the last one of its type up to today, and an untouched form always means today */
const lastDate=t=>S.docs.reduce((m,d)=>d.t==t&&d.date>m?d.date:m,'');
const docDate=d=>d.dd&&d.dd<=today()&&d.dd>=lastDate(d.t)?d.dd:today();
const checkDates=()=>{const n=$('#n-date');if(!n)return;const t=$('#nf').dataset.t,v=n.value,l=lastDate(t),late=[];n.setCustomValidity(v>today()?txt.errDateFuture:v<l?`${txt.errDateOrder} (${dt(l)})`:'');
 document.querySelectorAll('.pay:not(.itm)').forEach(e=>{const p=e.querySelector('[data-p=date]'),check=e.querySelector('[data-p=m]').value=='check';p.setCustomValidity(!check&&p.value>v?txt.errPaidLater:'');if(p.value&&(p.value.slice(0,4)<today().slice(0,4)||p.value<plus(-60)))late.push(dt(p.value))});
 const u=$('#n-due');if(u)u.setCustomValidity(u.value<v?txt.errDueEarly:'');const w=$('#n-old');if(w)w.hidden=!late.length;if(w)w.textContent=late.length?`${txt.oldPayment} ${late.join(', ')}. ${txt.oldPaymentCheck}`:''};
const plus=n=>{const d=new Date();d.setDate(d.getDate()+n);return[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const money=(k,v,l)=>`<label class="mny">${l}<span><input data-p="${k}" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0" value="${esc(v||'')}"><b aria-hidden="true">\u20aa</b></span></label>`,del=`<button type="button" class="ic" data-a="delpay" aria-label="${txt.removeRow}">${ic('x')}</button>`;
const payRow=p=>`<div class="pay"><label>${txt.paymentMethod}<select data-p="m">${opt(Object.entries(PM).map(([k,v])=>[k,v[1]]),p.m)}</select></label><label>${txt.paymentDate}<input data-p="date" type="date" required value="${esc(p.date)}"></label>${money('amt',p.amt,txt.amount)}${del}</div>`;
const itRow=p=>`<div class="pay itm"><label class="wd">${txt.details}<input data-p="name" required maxlength="60" value="${esc(p.name)}"></label><label>${txt.quantity}<input data-p="qty" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${esc(p.qty)}"></label>${money('price',p.price,txt.unitPrice)}<div class="sumc">${txt.total}<output>${nis(r2(p.qty*p.price))}</output></div>${del}</div>`;
const readDraft=()=>{const g=i=>$('#n-'+i)?.value??'',t=$('#nf').dataset.t,pays=[...document.querySelectorAll('.pay:not(.itm)')].map(r=>({m:r.querySelector('[data-p=m]').value,date:r.querySelector('[data-p=date]').value,amt:r2(r.querySelector('[data-p=amt]').value)}));
 const items=[...document.querySelectorAll('.itm')].map(r=>({name:r.querySelector('[data-p=name]').value,qty:r2(r.querySelector('[data-p=qty]').value),price:r2(r.querySelector('[data-p=price]').value)}));
 const sub=t=='r'?r2(sum(pays)):r2(items.reduce((a,p)=>a+r2(p.qty*p.price),0)),dv=$('#n-dv')?.value??'',du=$('#n-du')?.value??'n',v=r2(Math.max(0,+dv||0)),pct=du=='p'&&v<100?v:0,disc=r2(du=='p'?t=='r'?sub*pct/(100-pct):sub*pct/100:v);
 return{...S.draft,send:!!$('#n-send')?.checked,dv,du,pct,disc,t,items:t=='d'?items:S.draft.items,c:g('c'),desc:g('desc'),notes:g('notes'),foot:g('foot'),pays:t=='r'?pays:S.draft.pays,amt:t=='r'?sub:r2(sub-disc),due:t=='d'?g('due'):S.draft.due,dd:g('date')==today()?'':g('date'),date:g('date')||today(),n:next(t)}};
const blank=()=>({t:'r',c:'',desc:'',amt:'',due:plus(14),dd:'',pays:[{m:'bank',date:today(),amt:''}],items:[{name:'',qty:1,price:''}],notes:S.me.notes,foot:S.me.foot,ref:null,dv:'',du:'n',disc:0,pct:0});
/* The unfinished form is kept in this browser until it is issued, saved or signed out */
const FORM='recibo-form',remember=()=>{try{S.draft?localStorage.setItem(FORM,JSON.stringify({b:S.me.id,d:S.draft})):localStorage.removeItem(FORM)}catch{}};
const recall=()=>{try{const x=JSON.parse(localStorage.getItem(FORM));if(x?.b==S.me.id&&(!x.d.did||S.drafts.some(w=>w.id==x.d.did)))S.draft={...blank(),...x.d}}catch{}};
const fresh=f=>{const d=S.draft;if(!d||!(d.desc||d.amt>0)||d.ref&&!d.touched)return f();after=f;dlg(`<div class="st"><h2>${txt.unfinishedTitle}</h2><p>${[TN[d.t],cl(d.c).name,d.desc,d.amt>0?nis(d.amt):''].filter(Boolean).map(esc).join(', ')}</p><button class="main" data-a="edit">${txt.continueIt}</button><button data-a="startnew">${txt.startNew}</button></div>`,1)};
const sync=()=>{const was=S.draft.follow||docDate(S.draft),dn=$('#n-date')?.value,good=dn&&dn<=today()&&dn>=lastDate($('#nf').dataset.t); // a payment on the document date moves with it
 if(good){if(dn!=was)document.querySelectorAll('.pay:not(.itm) [data-p=date]').forEach(e=>{if(e.value==was)e.value=dn});S.draft.follow=dn==today()?'':dn}
 S.draft=readDraft();document.querySelectorAll('.itm').forEach((e,i)=>{const p=S.draft.items[i];e.querySelector('output').textContent=nis(r2(p.qty*p.price))});S.draft.touched=true;S.draft.rid||=crypto.randomUUID();remember();const t=$('#tot');if(t)t.textContent=nis(S.draft.amt);const bi=$('#binfo');if(bi)bi.textContent=bInfo(S.draft);const i=$('#dinfo');if(i)i.textContent=dInfo(S.draft);checkDates();redraw()};
const bInfo=d=>{const i=d.ref&&S.docs.find(x=>x.id==d.ref);if(!i)return'';const b=bal(i),l=r2(b-(d.amt||0));return l>0?`${txt.balance} ${nis(b)}. ${txt.leftAfter} ${nis(l)}, ${txt.staysOpen}`:l<0?`${txt.overBalance} ${nis(-l)}`:txt.closesInvoice};
const dInfo=d=>d.disc>0?`${txt.beforeDiscount} ${nis(r2(d.amt+d.disc))}, ${txt.discount} ${nis(d.disc)}`:'';
const form=()=>{const top=$('#nf')?$('#dlg').scrollTop:0,d=S.draft,r=d.t=='r',ref=d.ref&&S.docs.find(x=>x.id==d.ref);
 dlg(`<form id="nf" data-t="${d.t}" class="st"><div class="row sp"><h1>${r?txt.receipt:txt.invoice} ${next(d.t)}</h1><button type="button" class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="grid"><div class="st">${d.from?`<p class="mut">${txt.duplicatedFrom} ${esc(d.from)}</p>`:''}${ref?`<p class="mut">${txt.byInvoice} ${ref.n}</p>`:`<div class="seg"><button type="button" data-a="type" data-i="r" aria-pressed="${r}">${txt.receipt}</button><button type="button" data-a="type" data-i="d" aria-pressed="${!r}">${txt.invoice}</button></div>`}
 ${cbox('n',txt.client,d.c,1)}<label>${r?txt.receiptDate:txt.invoiceDate}<input id="n-date" type="date" required max="${today()}"${lastDate(d.t)?` min="${lastDate(d.t)}"`:''} value="${docDate(d)}"></label><label>${txt.description}<input id="n-desc" required maxlength="70" value="${esc(d.desc)}"></label>
 ${r?`<div><div class="mut" style="margin-bottom:4px">${txt.whatWasPaid}</div>${d.pays.map(payRow).join('')}<div class="row sp" style="margin-top:8px"><button type="button" class="txt" data-a="addpay">${txt.addPayment}</button><span class="tot">${txt.total} <b id="tot">${nis(sum(d.pays.map(p=>({amt:+p.amt||0}))))}</b></span></div><p class="warn" id="n-old" hidden></p>${ref?`<p class="mut" id="binfo">${bInfo(d)}</p>`:''}</div>`:`<div>${d.items.map(itRow).join('')}<div class="row sp" style="margin-top:8px"><button type="button" class="txt" data-a="addpay">${txt.addRow}</button><span class="tot">${txt.total} <b id="tot">${nis(r2(d.items.reduce((a,p)=>a+r2(p.qty*p.price),0)-(d.disc||0)))}</b></span></div></div><label>${txt.payBy}<input id="n-due" type="date" required value="${esc(d.due)}"></label>`}
 ${d.dv!==''||d.dopen?`<div><div class="row"><label style="flex:1">${txt.discount}<input id="n-dv" type="number" inputmode="decimal" min="0" step="any" value="${esc(d.dv)}"></label><label style="width:84px">&nbsp;<select id="n-du" aria-label="${txt.discountUnit}">${opt([['n','\u20aa'],['p','%']],d.du)}</select></label><button type="button" class="ic" style="align-self:end" data-a="undisc" aria-label="${txt.removeDiscount}">${ic('x')}</button></div><p class="mut" id="dinfo">${dInfo(d)}</p></div>`:`<div><button type="button" class="txt" data-a="disc">${txt.addDiscount}</button></div>`}
 <label>${txt.notes}<textarea id="n-notes" rows="2">${esc(d.notes)}</textarea></label><label>${txt.footer}<textarea id="n-foot" rows="2">${esc(d.foot)}</textarea></label>
 ${!RECIBO.sendMail?'':S.me.test?`<p class="mut">${txt.testNoMail}</p>`:`<label class="chk"><input type="checkbox" id="n-send"${(d.send??S.me.auto)?' checked':''}>${txt.emailToClient}</label>`}<div class="row wr"><button class="main">${r?txt.issueReceipt:txt.issueInvoice}</button><button type="button" data-a="big">${txt.fullSize}</button><button type="button" data-a="keep">${txt.saveDraft}</button></div></div><canvas id="newcv" data-a="big" style="cursor:zoom-in" role="img" aria-label="${txt.documentPreview}"></canvas></div></form>`);$('#dlg').className='form-doc';redraw();$('#dlg').scrollTop=top;checkClient();checkDates()};
document.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.matches?.('.t[tabindex]')){e.preventDefault();e.target.click()}});
document.addEventListener('toggle',e=>{if(e.target.id=='r-more')rep.open=e.target.open},true);
/* Client picker: type to search, arrows and Enter to choose */
const cbox=(x,label,val,req)=>`<div class="cb" data-x="${x}"><label>${label}<input id="${x}-cq" role="combobox" aria-expanded="false" aria-controls="${x}-cl" aria-autocomplete="list" autocomplete="off"${req?' required':''} placeholder="${req?txt.findClient:txt.allClientsOpt}" value="${esc(cl(val).name)}"></label><input type="hidden" id="${x}-c" value="${esc(val)}"><div id="${x}-cl" class="opts" role="listbox" hidden></div></div>`;
const isCb=t=>t.matches?.('.cb [role=combobox]')?t.closest('.cb').dataset.x:null;
const checkClient=()=>{const q=$('#n-cq');if(q)q.setCustomValidity($('#n-c').value?'':txt.pickClient)};
const lastDoc=()=>{const m={};for(const d of S.docs)if(!(m[d.c]>d.date))m[d.c]=d.date;return m};
const openList=(x,qs)=>{const w=qs.trim().toLowerCase().split(/\s+/),m=lastDoc(),paid=x=='r'&&new Set(inc().map(d=>d.c)),l=S.clients.filter(c=>(!paid||paid.has(c.id))&&w.every(x=>(c.name+' '+c.mail+' '+c.phone).toLowerCase().includes(x)));if(!qs.trim())l.sort((a,b)=>(m[b.id]||'').localeCompare(m[a.id]||''));
 const b=$(`#${x}-cl`),row=(id,n,sub,i)=>`<div role="option" id="${x}o${i}" data-a="pick" data-i="${id}" aria-selected="${i==0&&!!qs.trim()}"><div class="cut">${esc(n)}</div>${sub?`<div class="mut cut"><bdi>${esc(sub)}</bdi></div>`:''}</div>`;
 b.innerHTML=(x=='r'&&!qs.trim()?row('',txt.allClientsOpt,'','all'):'')+l.slice(0,60).map((c,i)=>row(c.id,c.name,c.phone||c.mail,i)).join('')||`<p class="mut">${txt.noClients}</p>`;b.hidden=false;b.scrollTop=0;$(`#${x}-cq`).setAttribute('aria-expanded','true')};
const closeList=x=>{const b=$(`#${x}-cl`);if(!b||b.hidden)return;b.hidden=true;const q=$(`#${x}-cq`);q.setAttribute('aria-expanded','false');q.value=cl($(`#${x}-c`).value).name;checkClient()};
document.addEventListener('focusin',e=>{const x=isCb(e.target);if(x){e.target.select();openList(x,'')}});
document.addEventListener('focusout',e=>{const x=isCb(e.target);if(x)closeList(x)});
document.addEventListener('mousedown',e=>{const x=isCb(e.target);if(e.target.closest('.opts'))e.preventDefault();else if(x&&$(`#${x}-cl`).hidden)openList(x,'')});
document.addEventListener('keydown',e=>{const x=isCb(e.target);if(!x)return;const b=$(`#${x}-cl`),o=[...b.querySelectorAll('[role=option]')],i=o.findIndex(x=>x.ariaSelected=='true');
 if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();if(b.hidden)return openList(x,'');if(!o.length)return;const n=(i+(e.key=='ArrowDown'?1:i<0?0:-1)+o.length)%o.length;o.forEach((x,k)=>x.ariaSelected=String(k==n));o[n].scrollIntoView({block:'nearest'});e.target.setAttribute('aria-activedescendant',o[n].id)}
 else if(e.key=='Enter'&&!b.hidden){e.preventDefault();if(i>=0)A.pick(o[i].dataset.i,o[i])}else if(e.key=='Escape'&&!b.hidden){e.preventDefault();e.stopPropagation();closeList(x)}});
const locked=t=>!S.me.test&&S.docs.some(d=>d.t==t&&!d.imp)?' disabled':'';
/* Field checks: each returns the message to show, or nothing when the value makes sense */
const idOk=v=>[...v].reduce((s,c,i)=>{const n=c*(i%2+1);return s+(n>9?n-9:n)},0)%10==0&&(S.me.test||+v>0); // the official check digit; all zeros only in a test business
const digits=v=>v.replace(/[\s().-]/g,'').replace(/^(\+|00)972/,'0');
const mailOk=v=>/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(v),mobile=v=>/^05\d{8}$/.test(digits(v))?'':txt.badMobile;
const CHECK={name:v=>/\p{L}.*\p{L}/u.test(v)?'':txt.badName,num:v=>!/^\d{9}$/.test(v)?txt.badTaxLength:idOk(v)?'':txt.badTaxDigit,
 phone:v=>/^(0[57]\d{8}|0[23489]\d{7}|1[578]00\d{6}|\*\d{4})$/.test(digits(v))?'':txt.badPhone,mail:v=>mailOk(v)?'':txt.badMail,addr:v=>v.split(/[\s,]+/).filter(w=>/\p{L}/u.test(w)).length>1&&v.match(/\p{L}/gu).length>4?'':txt.badAddress,
 branch:v=>/^\d{1,3}$/.test(v)?'':txt.badBranch,account:v=>/^\d{4,10}$/.test(v.replace(/[-\/\s]/g,''))?'':txt.badAccount,bit:mobile,paybox:mobile,
 cphone:v=>/^\+?\d{9,15}$/.test(digits(v))?'':txt.badPhone,cmail:v=>v.split(',').every(x=>mailOk(x.trim()))?'':txt.badMail};
const checkKey=t=>{const m=/^(me|mf|pf|mp|c)-(\w+)$/.exec(t.id||''),k=m&&(m[1]=='c'?'c':'')+m[2];return CHECK[k]?k:null};
const mark=(t,msg)=>{let e=t.parentElement.querySelector('.fe');if(!e){if(!msg)return t.setAttribute('aria-invalid',false);e=document.createElement('span');e.className='fe';e.id=t.id+'-e';t.after(e);t.setAttribute('aria-describedby',e.id)}e.textContent=msg;t.setAttribute('aria-invalid',!!msg)};
const check=t=>{const k=checkKey(t),v=t.value.trim(),msg=k&&v?CHECK[k](v):'';if(k)mark(t,msg);return!msg};
/* Checks the given fields, shows what is wrong next to each and stops there */
const allGood=ids=>{const bad=ids.map(i=>$('#'+i)).filter(t=>t&&!check(t));if(!bad.length)return true;bad[0].focus();toast(txt.fixFields);return false};
document.addEventListener('focusout',e=>{const t=e.target;if(!checkKey(t))return;if(/^(me|pf)-/.test(t.id)||e.relatedTarget?.matches('input,select,textarea')){check(t);if(!t.value.trim()&&NEED[t.dataset.k])t.setAttribute('aria-invalid',true)}}); // in a dialog the button must not move under the finger
const NEED=Object.fromEntries(['name','num','phone','mail','addr'].map(k=>[k,v=>v&&!CHECK[k](v)]));
const missing=()=>Object.keys(NEED).filter(k=>!NEED[k](String(S.me[k]||'').trim()));
/* Missing details never block writing a document; they are asked for in place, just before issuing */
const LABEL={name:txt.businessName,num:txt.taxId,phone:txt.phone,mail:txt.email,addr:txt.address};
const ready=t=>{const k=missing(),pay=t=='d'&&!S.me.bank;if(!k.length&&!pay)return true;
 dlg(`<form id="mf" class="st"><h2>${txt.missingTitle}</h2><p class="mut">${txt.missingHint}</p>${k.map(k=>`<label>${LABEL[k]}<input id="mf-${k}" required value="${esc(S.me[k])}"${k=='num'?' inputmode="numeric" maxlength="9"':k=='mail'?' type="email"':''}></label>`).join('')}${pay?`<h2>${txt.bankDetails}</h2>${payFields('mp')}`:''}<button class="main">${txt.saveAndContinue}</button><button type="button" data-a="edit">${txt.backToEdit}</button></form>`,1);return false};
const fillMissing=async b=>{if(!allGood([...missing().map(k=>'mf-'+k),...PF.map(k=>'mp-'+k)]))return;const o={};for(const k of missing())o[k]=$('#mf-'+k).value.trim();
 if($('#mp-bank')){const pf=readPay('mp');try{if(!payLine(pf).line)return toast(txt.errPayDetails)}catch{return}o.pf=pf}
 edit(o);if(missing().length){discard();return toast(txt.errDetails)}
 await saveThen(()=>previewDraft(),b);if(orig&&!$('#rf'))discard()};
const readPay=x=>Object.fromEntries(PF.map(k=>[k,$(`#${x}-${k}`).value.trim()]).filter(([,v])=>v));
const payFields=(x='pf')=>{const p=S.me.pf,i=(k,l,t='')=>`<label style="flex:1;min-width:0">${l}<input id="${x}-${k}" maxlength="40" ${t} value="${esc(p[k]||'')}"></label>`,n='inputmode="numeric"';
 return`<label>${txt.bankName}<select id="${x}-bank">${opt([['',''],...txt.banks.map(([c,l])=>[c,c=='other'?l:`${l} (${c})`])],p.bank||'')}</select></label><div id="${x}-ob"${p.bank=='other'?'':' hidden'}>${i('other',txt.bankOther)}</div><div class="row">${i('branch',txt.branch,n)}${i('account',txt.account,n)}</div><div class="row">${i('bit',txt.bit,'type="tel"')}${i('paybox',txt.paybox,'type="tel"')}</div>`};
const PF=['bank','other','branch','account','bit','paybox'];
const payLine=x=>{const p={...x};if(p.bank!='other')delete p.other;
 if((p.bank||p.branch||p.account)&&!(p.bank&&p.branch&&p.account&&(p.bank!='other'||p.other)))throw toast(txt.bankIncomplete),QUIET;
 const b=txt.banks.find(([c])=>c==p.bank);
 return{p,line:[p.bank&&`${txt.bankName} ${p.bank=='other'?p.other:`${b[1]} (${b[0]})`}, ${txt.branch} ${p.branch}, ${txt.account} ${p.account}`,p.bit&&`${txt.bit} ${p.bit}`,p.paybox&&`${txt.paybox} ${p.paybox}`].filter(Boolean).join(' | ')}};
const bigDlg=h=>{dlg(h);$('#dlg').className='big-doc';redraw()};
const newDoc=(c,t)=>{if(!S.clients.length){A.client();toast(txt.addClientFirst);return}if(c||!S.draft||S.draft.ref||S.draft.did)S.draft={...blank(),...(c?{c}:{})};if(t)S.draft.t=t;form()};
const mailDlg=(d,msg)=>{const c=cl(d.c);dlg(`<div class="st"><h2>${msg||txt.emailWillLook}</h2><p class="mut">${S.me.test?txt.testNoMail+' ':''}${txt.emailNotConnected}PDF ${txt.andSendIt}</p><div><b>${txt.emailTo}</b> <bdi>${esc(d.id?c.mail||txt.noClientEmail:'client@example.com')}</bdi></div><div><b>${txt.emailSubjectLabel}</b> ${esc(fill(S.me.subj||SUBJ,d))}</div><div class="mail">${esc(fill(S.me.body||BODY,d))}</div><div class="row">${d.id?`<button class="main" data-a="pdf" data-i="${d.id}">${txt.download} PDF</button>`:''}<button data-a="close">${txt.close}</button></div></div>`,1)};
const put=(name,data)=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
/* Opens with the whole page in view; without this the library asks the reader to fill the width of the window */
const newPdf=()=>{const p=new jspdf.jsPDF({unit:'mm',format:'a4'});p.setDisplayMode('fullpage');return p};
/* Right-to-left order for one line, as in the Unicode rules: a PDF stores letters in the order they are seen */
const visual=str=>{const run=(a,base)=>{const n=a.length,t=a.map(c=>Array.isArray(c)?'N':/[\u0590-\u05ff]/.test(c)?'R':/[0-9]/.test(c)?'E':/\p{L}/u.test(c)?'L':/[-+]/.test(c)?'S':/[,.:\/\u00a0]/.test(c)?'C':/[%#$\u20aa\u20ac\u00a3\u00b0]/.test(c)?'T':'N');
 for(let i=1;i<n-1;i++)if((t[i]=='S'||t[i]=='C')&&t[i-1]=='E'&&t[i+1]=='E')t[i]='E';
 for(let i=0;i<n;i++)if(t[i]=='T'){let j=i;while(t[j]=='T')j++;if(t[i-1]=='E'||t[j]=='E')t.fill('E',i,j);i=j}
 let last=base;for(let i=0;i<n;i++){if('SCT'.includes(t[i]))t[i]='N';if(t[i]=='R'||t[i]=='L')last=t[i];else if(t[i]=='E'&&last=='L')t[i]='L'}
 for(let i=0;i<n;i++)if(t[i]=='N'){let j=i;while(t[j]=='N')j++;const q=v=>v==null?base:v=='L'?'L':'R',l=q(t[i-1]),g=q(t[j]);t.fill(l==g?l:base,i,j);i=j}
 const lv=t.map(v=>base=='R'?v=='R'?1:2:v=='L'?0:v=='R'?1:2),o=a.map((c,i)=>Array.isArray(c)?run(c,'L'):lv[i]%2?({'(':')',')':'(','[':']',']':'[','<':'>','>':'<'})[c]||c:c);
 for(let k=2;k>0;k--)for(let i=0;i<n;i++)if(lv[i]>=k){let j=i;while(j<n&&lv[j]>=k)j++;const z=o.slice(i,j).reverse(),y=lv.slice(i,j).reverse();o.splice(i,j-i,...z);lv.splice(i,j-i,...y);i=j}
 return o.join('')};
 const all=[],st=[all];for(const c of str){if(c=='\u2066'){const a=[];st.at(-1).push(a);st.push(a)}else if(c=='\u2069'){if(st.length>1)st.pop()}else st.at(-1).push(c)}return run(all,'R')};
/* Font files for the PDF, loaded on the first download */
let faces=null;
const pdfFonts=()=>faces||=Promise.all([400,500,600,700].map(async w=>{const a=await fetch(`fonts/heebo-${w}.ttf`);if(!a.ok)throw Error('Failed to fetch');let b='';for(const c of new Uint8Array(await a.arrayBuffer()))b+=String.fromCharCode(c);return[w,btoa(b)]})).catch(e=>{faces=null;throw e});
/* The four Rtl and Visual options below stop the library from reordering a line that is already in order: without them it reverses digits */
/* A pen with the canvas commands that the drawings use, writing real text and shapes into a PDF page */
const pdfPen=p=>{const K=210/1240,own=['fillStyle','strokeStyle','lineWidth','globalAlpha','font','textAlign','ox','oy','rot'],stack=[];let path=[];
 const rgba=c=>c[0]=='#'?[...(c.length==4?[...c.slice(1)].map(h=>h+h):c.slice(1).match(/../g)).map(h=>parseInt(h,16)),1]:c.match(/[\d.]+/g).map(Number);
 const paint=(c,f)=>{const [a,b,g,o=1]=rgba(c),v=o*x.globalAlpha;p.saveGraphicsState();if(v<1)p.setGState(new p.GState({opacity:v,'stroke-opacity':v}));p.setFillColor(a,b,g);p.setDrawColor(a,b,g);p.setTextColor(a,b,g);p.setLineWidth(x.lineWidth*K);p.setLineCap('round');p.setLineJoin('round');f();p.restoreGraphicsState()};
 const face=()=>{const [w,z]=x.font.split(' ');p.setFont('Heebo'+w,'normal');p.setFontSize(parseFloat(z)*K*72/25.4)};
 const X=v=>(v+x.ox)*K,Y=v=>(v+x.oy)*K,shape=k=>{for(const [t,a,b,w,h,q] of path)t=='o'?p.circle(X(a),Y(b),w*K,k):q?p.roundedRect(X(a),Y(b),w*K,h*K,q*K,q*K,k):p.rect(X(a),Y(b),w*K,h*K,k)};
 const x={fillStyle:'#000',strokeStyle:'#000',lineWidth:1,globalAlpha:1,font:'400 20px',textAlign:'right',ox:0,oy:0,rot:0,scale(){},
  save(){stack.push(Object.fromEntries(own.map(k=>[k,x[k]])));p.saveGraphicsState()},restore(){Object.assign(x,stack.pop());p.restoreGraphicsState()},translate(a,b){x.ox+=a;x.oy+=b},rotate(a){x.rot=a},
  beginPath(){path=[]},rect(a,b,w,h){path.push(['r',a,b,w,h])},roundRect(a,b,w,h,q){path.push(['r',a,b,w,h,q])},arc(a,b,q){path.push(['o',a,b,q])},fill(){paint(x.fillStyle,()=>shape('F'))},stroke(){paint(x.strokeStyle,()=>shape('S'))},clip(){shape(null);p.clip();p.discardPath()},
  fillRect(a,b,w,h){paint(x.fillStyle,()=>p.rect(X(a),Y(b),w*K,h*K,'F'))},
  measureText(s){face();return{width:p.getTextWidth(String(s).replace(/[\u2066\u2069]/g,''))/K}},
  fillText(s,a,b,most=1e4){s=String(s);if(!s.trim())return;const v=visual(s);face();const m=p.getFont().metadata;for(const c of v)if(!m.characterToGlyph(c.codePointAt(0)))throw Error('no glyph');
   let w=p.getTextWidth(v)/K;if(w>most){p.setFontSize(p.getFontSize()*most/w);w=most}const l=x.textAlign=='right'?-w:x.textAlign=='center'?-w/2:0,z=p.getFontSize();
   paint(x.fillStyle,()=>{p.setFontSize(z);p.text(v,X(a+l*Math.cos(x.rot)),Y(b+l*Math.sin(x.rot)),{angle:-x.rot*180/Math.PI,isInputVisual:true,isOutputVisual:true,isInputRtl:true,isOutputRtl:true})})},
  drawImage(i,a,b,w,h){const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);p.addImage(c.toDataURL('image/png'),'PNG',X(a),Y(b),w*K,h*K,undefined,'FAST')},
  ink(d,fill){const ops=d.match(/[MLCZ][^MLCZ]*/g);paint(fill?x.fillStyle:x.strokeStyle,()=>{for(const o of ops){const n=(o.slice(1).match(/-?[\d.]+/g)||[]).map((v,i)=>i%2?Y(+v):X(+v));if(o[0]=='M')p.moveTo(...n);else if(o[0]=='L')p.lineTo(...n);else if(o[0]=='C')for(let i=0;i<n.length;i+=6)p.curveTo(...n.slice(i,i+6));else p.close()}fill?p.fill():p.stroke()})}};
 return x};
/* Draws pages as real text. A letter that the font does not have, such as an emoji, turns the file into pictures instead of losing it */
const drawPdf=async(f,title)=>{const fonts=await pdfFonts();for(const real of [true,false]){const p=newPdf();p.setProperties({title,creator:'recibo'});p.setLanguage('he');
  try{if(real){for(const [w,b] of fonts){p.addFileToVFS(`heebo-${w}.ttf`,b);p.addFont(`heebo-${w}.ttf`,'Heebo'+w,'normal')}f(p,g=>g({getContext:()=>pdfPen(p)}))}
   else f(p,g=>{const c=document.createElement('canvas');g(c);p.addImage(c.toDataURL('image/jpeg',.92),'JPEG',0,0,210,297)});return p.output('blob')}
  catch(e){if(!real||e.message!='no glyph')throw e}}};
const docPdf=async d=>{await docFonts();const im=d.imp?[]:[look(d).logo,look(d).sign].filter(Boolean);if((await Promise.all(im.map(getImg))).includes(null))throw Error('image missing');return drawPdf((p,on)=>on(cv=>draw(cv,d)),`${TN[d.t]} ${d.n}`)};
const kindOf=d=>d.st=='cancel'?'cancelled':d.imp||d.copied?'copy':'original';
const fileName=(d,kind)=>`${d.t=='r'?'receipt':'invoice'}-${d.n}${kind=='copy'?'-copy':''}.pdf`;
/* Another device may have cancelled the document since this screen was loaded, so the server is asked before a file leaves */
const stillValid=async d=>{if(d.st=='cancel')return true;const x=ok(await sb.from('documents').select('status').eq('id',d.id).single());if(x.status!='cancelled')return true;
 await load();if($('#dlg').open)A.close();render();toast(txt.cancelledElsewhere);return false};
/* A file that leaves the system. It is ready before the original is taken, so a failure does not use it up */
const leave=async d=>{if(!await stillValid(d))return null;let kind=kindOf(d),f=await pdfOf(d,kind);if(kind=='original'){const first=await rpc('take_original',{p_document:d.id});d.copied=true;if(!first){if(!await stillValid(d))return null;kind='copy';f=await pdfOf(d,kind)}}return{f,first:kind=='original',name:fileName(d,kind)}};
/* Shared from a phone: the original is taken only once the share went through, so closing the sheet does not use it up */
let sharing=null;
const shareNow=async()=>{const {d,file,kind}=sharing;await navigator.share({files:[file]});if(kind=='original'){await rpc('take_original',{p_document:d.id});d.copied=true}A.close();redraw();toast(txt.shared)};
/* Israeli numbers to the form WhatsApp expects. Anything unclear stays empty, and the chat is picked by hand */
const waPhone=v=>{const n=String(v||'').replace(/[^\d+]/g,'');return/^05\d{8}$/.test(n)?'972'+n.slice(1):/^\+?9725\d{8}$/.test(n)?n.replace('+',''):/^\+\d{8,15}$/.test(n)?n.slice(1):''};
/* The files of an issued document are kept in storage, where they can be added but never replaced or deleted, so a later
   design does not change them. Test documents are drawn again each time, unless the switch in config.js is on */
const keeps=d=>!d.imp&&(!d.biz.test||RECIBO.keepTestPdfs),keptName=(d,k)=>`${d.t=='r'?'receipt':'invoice'}-${d.n}-${k}.pdf`;
/* S.kept holds the names of the stored files, and stays empty until the list has arrived. saving holds documents being stored right now */
const saving=new Set,lacks=d=>S.kept&&keeps(d)&&!saving.has(d.id)?['original','copy',...(d.st=='cancel'?['cancelled']:[])].filter(k=>!S.kept.has(keptName(d,k))):[],lacking=()=>S.docs.filter(d=>lacks(d).length);
const calm=()=>{if(S.me.id&&['home','docs'].includes(view())&&!/^(INPUT|SELECT)$/.test(document.activeElement?.tagName))render()}; // never while she types
const loadKept=async()=>{const s=S,o=new Set;if(!s.docs.some(keeps))return;for(let i=0;;i+=1000){const l=ok(await sb.storage.from('files').list(`${s.me.id}/documents`,{limit:1000,offset:i,sortBy:{column:'name',order:'asc'}}));l.forEach(f=>o.add(f.name));if(l.length<1000)break}
 s.kept=o;if(s==S&&lacking().length)calm()};
/* A file that could not be stored is still handed over. With must, that is an error, so the caller can say so */
const pdfOf=async(d,kind,must)=>{const make=()=>docPdf({...d,copied:kind=='copy',...(kind=='cancelled'?{}:{st:d.st=='cancel'?'ok':d.st})});if(!keeps(d))return make();
 const s=S,box=sb.storage.from('files'),name=keptName(d,kind),p=`${s.me.id}/documents/${name}`,read=async()=>{const {data,error:e}=await box.download(p);if(!e)return data;const c=+(e.status||e.statusCode||e.originalError?.status);if(c==400||c==404||/not.?found/i.test(e.message))return null;throw e},have=f=>{s.kept?.add(name);if(s==S&&$('#lack'))calm();return f};
 const kept=await read();if(kept)return have(kept);const f=await make(),{error}=await box.upload(p,f,{contentType:'application/pdf'});if(!error)return have(f);
 const other=await read().catch(()=>null);if(other)return have(other);console.warn(error);if(must)throw error;return f};
/* Stores the fixed files. True when all of them are in place */
const keepPdfs=async(d,...kinds)=>{if(!keeps(d))return true;let good=true;saving.add(d.id);for(const k of kinds)await pdfOf(d,k,true).catch(e=>{good=false;console.warn(e)});saving.delete(d.id);return good};
/* After issuing or cancelling, in the background. The document itself is already safe, so only the missing file is reported */
const keepNow=async(d,...kinds)=>{const s=S;if(!keeps(d))return;const good=await keepPdfs(d,...kinds);if(s!=S)return;if(!s.kept)await loadKept().catch(console.warn);if(good)return;calm();
 const w=$(`#dlg .done[data-i="${d.id}"] .whatnext`);if(w)w.insertAdjacentHTML('beforebegin',`<p class="x" role="alert">${txt.keepFailed}</p>`);else toast(txt.keepFailed)};
const lackBox=()=>{const n=lacking().length;return n?`<div class="row sp wr demo" id="lack"><span><b>${n==1?txt.lackOne:`${txt.lackMany} ${n}`}</b><br>${txt.lackHint}</span><button data-a="rekeep">${txt.tryAgain}</button></div>`:''};
const A={
 close(){$('#dlg').close()},new(i){guard(()=>fresh(()=>newDoc(i)))},newr(){fresh(()=>newDoc('','r'))},newd(){fresh(()=>newDoc('','d'))},startnew(){S.draft=null;remember();A.close();after()},save(_,b){saveThen(()=>{},b)},discard(){discard();render()},gsave(_,b){A.close();saveThen(after,b)},gdrop(){A.close();discard();render();after()},month(i){yr=+i.slice(0,4);fm=i.length>4?+i.slice(5):'y';ft='r';q='';location.hash='docs'},hist(i){A.close();location.hash='client-'+i},
 type(i){sync();S.draft.t=i;form()},addpay(){if(document.querySelectorAll('.pay').length>9)return toast(txt.maxRows);sync();S.draft.t=='r'?S.draft.pays.push({m:'bank',date:today(),amt:''}):S.draft.items.push({name:'',qty:1,price:''});form()},delpay(_,b){if(document.querySelectorAll('.pay').length<2)return toast(txt.minRows);b.closest('.pay').remove();sync()},
 big(){S.draft=readDraft();remember();bigDlg(`<div class="st"><div class="row sp"><h2>${txt.preview}</h2><button class="ic" data-a="edit" aria-label="${txt.backToEdit}">${ic('x')}</button></div><div class="zoom" data-a="zoom"><canvas id="prevcv" role="img" aria-label="${txt.documentPreview}"></canvas></div><div class="bar row"><button class="main" data-a="edit">${txt.backToEdit}</button></div></div>`)},pick(i,b){if(b.closest('.cb').dataset.x=='r'){rep.c=i;render();return}$('#n-c').value=i;closeList('n');sync();$('#n-desc').focus()},disc(){sync();S.draft.dopen=true;form();$('#n-dv').focus()},undisc(){sync();Object.assign(S.draft,{dv:'',du:'n',disc:0,pct:0,dopen:false,amt:r2((S.draft.t=='d'?S.draft.disc:0)+S.draft.amt)});form()},
 issue(_,b){if(ready(S.draft.t))issue(b)},edit(){form()},keep(_,b){keepDraft(b)},draft(i){if(S.draft?.did==i)return form();fresh(()=>A.draft2(i))},draft2(i){S.draft={...blank(),...S.drafts.find(w=>w.id==i).data,did:i};form()},
 askdrop(i){dlg(`<div class="st"><h2>${txt.deleteDraftAsk}</h2><button class="main" data-a="drop" data-i="${i}">${txt.deleteDraft}</button><button data-a="close">${txt.close}</button></div>`,1)},drop(i,b){run(async()=>{ok(await sb.from('drafts').delete().eq('id',i).select('id').single());if(S.draft?.did==i){S.draft=null;remember()}await load();A.close();render();toast(txt.draftDeleted)},b)},
 /* A new form filled from an existing document. Dates start from today, and it is not tied to the invoice of the first one */
 dup(i){fresh(()=>{const d=S.docs.find(d=>d.id==i),b=blank();S.draft={...b,t:d.t,c:S.clients.some(c=>c.id==d.c)?d.c:'',desc:d.desc,notes:d.notes||'',foot:d.foot||'',amt:d.amt,pays:d.pays.length?d.pays.map(p=>({...p,date:today()})):b.pays,items:d.items.length?d.items.map(p=>({...p})):b.items,dv:d.disc>0?d.pct||d.disc:'',du:d.disc>0&&d.pct?'p':'n',disc:d.disc,pct:d.pct,from:`${TN[d.t]} ${d.n}`};form()})},
 rcpt(i){fresh(()=>A.rcpt2(i))},rcpt2(i){const d=S.docs.find(d=>d.id==i);S.draft={...blank(),c:d.c,desc:d.desc,ref:d.id,amt:bal(d),pays:[{m:'bank',date:today(),amt:bal(d)}]};form()},
 page(i){pg+=+i;render();($('.pager')?.previousElementSibling||$('#main')).scrollIntoView({block:'start'})},demo(_,b){run(fillDemo,b)},sort(i){so=so.k==i?{k:i,d:-so.d}:{k:i,d:i=='sum'?-1:1};render()},kind(i){kind=i;try{localStorage.setItem('recibo-chart',i)}catch{}render()},compare(){compare=!compare;try{localStorage.setItem('recibo-compare',compare?'on':'off')}catch{}render()},allr(){q=fm='';ft='r';location.hash='docs'},theme(i){setTheme(i);try{localStorage.setItem('recibo-theme',i)}catch{}render()},
 menu(i){const d=S.docs.find(d=>d.id==i),b=(a,l)=>`<button data-a="${a}" data-i="${i}">${l}</button>`;dlg(`<div class="row sp"><h2>${TN[d.t]} ${d.n}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="menu">${b('view',txt.view)}${b('pdf',(txt.download+' PDF'))}${d.imp?(d.url?`<a href="${esc(d.url)}" target="_blank" rel="noopener">${txt.originalDoc}</a>`:''):b('mail',d.st=='open'?txt.sendReminder:txt.sendEmail)}${d.st=='open'?b('rcpt',txt.issueReceipt):''}${b('wa',txt.whatsapp)}${d.amt<0?'':b('dup',txt.duplicate)}${d.st=='cancel'||d.imp?'':b('cancel',txt.cancelDocument)}</div>`,1)},
 gaps(){const span=([a,b])=>a==b?`<bdi>${a}</bdi>`:`<bdi>${a}</bdi> ${txt.until} <bdi>${b}</bdi>`;
  dlg(`<div class="st"><h2>${txt.gapsTitle}</h2>${[['r',txt.receipts],['d',txt.invoices]].map(([t,name])=>{const g=gaps(t);return`<section class="gap"><h2>${name}</h2>${g.l.length?`<p>${span([g.l[0],g.l.at(-1)])}, ${txt.gapsTotal} ${g.l.length}</p><p class="${g.n?'x':''}">${g.n?`${g.n==1?txt.gapsOne:`${txt.gapsMissing} ${g.n} ${txt.gapsNumbers}`}: ${g.o.slice(0,30).map(span).join(', ')}${g.o.length>30?'\u2026':''}`:txt.gapsNone}</p>${g.x.length?`<p class="mut">${txt.gapsCancelled} ${g.x.map(n=>`<bdi>${n}</bdi>`).join(', ')}</p>`:''}${g.n&&S.docs.some(d=>d.t==t&&d.imp)?`<p class="mut">${txt.gapsImported}</p>`:''}`:none(txt.noDocuments)}</section>`}).join('')}<div class="row"><button class="main" data-a="close">${txt.close}</button></div></div>`,1)},
 cmenu(i){const b=(a,l)=>`<button data-a="${a}" data-i="${i}">${l}</button>`;dlg(`<div class="row sp"><h2 class="cut">${esc(cl(i).name)}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="menu">${b('new',txt.newDocument)}${b('hist',txt.allDocuments)}${b('client',txt.editDetails)}</div>`,1)},
 zoom(_,b){b.classList.toggle('in');redraw()},full(){bigDlg(`<div class="st"><div class="row sp"><h2>${txt.preview}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="zoom" data-a="zoom"><canvas id="fullcv" role="img" aria-label="${txt.templatePreview}"></canvas></div></div>`)},
 view(i){const d=S.docs.find(d=>d.id==i);bigDlg(`<div class="st"><div class="row sp"><h2>${TN[d.t]} ${d.n}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><div class="zoom" data-a="zoom"><canvas id="viewcv" data-id="${d.id}" role="img" aria-label="${TN[d.t]} ${d.n}, ${esc(cl(d.c).name)}, ${nis(d.amt)}"></canvas></div>${d.t=='d'&&got(d.id).length?`<p class="mut">${txt.receipts}: ${got(d.id).map(x=>`<span class="go" data-a="view" data-i="${x.id}">${x.n} (${nis(x.amt)})</span>`).join(', ')}${d.st=='open'?`. ${txt.balance} ${nis(bal(d))}`:''}</p>`:''}<div class="bar row"><button class="main" data-a="pdf" data-i="${d.id}">${txt.download} PDF</button>${d.imp?'':`<button data-a="mail" data-i="${d.id}">${txt.sendEmail}</button>`}<button data-a="wa" data-i="${d.id}">${txt.whatsapp}</button>${d.amt<0?'':`<button data-a="dup" data-i="${d.id}">${txt.duplicate}</button>`}</div></div>`)},
 pdf(i,b){run(async()=>{const d=S.docs.find(d=>d.id==i),x=await leave(d);if(!x)return;put(x.name,x.f);if(b.closest('.menu'))A.close();redraw();toast(d.st=='cancel'?txt.fileDone:x.first?txt.originalDone:txt.copyDone)},b)},
 /* On a phone the file goes through the share sheet. On a computer it is downloaded, and a link opens WhatsApp to attach it to */
 wa(i,b){run(async()=>{const d=S.docs.find(d=>d.id==i);if(!await stillValid(d))return;const kind=kindOf(d),f=await pdfOf(d,kind),file=new File([f],fileName(d,kind),{type:'application/pdf'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){sharing={d,file,kind};try{await shareNow()}catch(e){if(e.name=='AbortError')return;if(e.name!='NotAllowedError')throw e;
   dlg(`<div class="st done"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><h2>${txt.fileReady}</h2><button class="main" data-a="wago" autofocus>${txt.sendNow}</button></div>`,1)}return}
  const x=await leave(d);if(!x)return;put(x.name,x.f);redraw();const tel=S.me.test?'':waPhone(cl(d.c).phone||d.cs?.phone),url=`https://wa.me/${tel}?text=${encodeURIComponent(fill(S.me.body||BODY,d))}`;
  dlg(`<div class="st done"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><h2>${x.first?txt.waOriginal:txt.waCopy}</h2><p>${txt.waHow}</p>${tel?'':`<p class="mut">${S.me.test?txt.waTest:txt.waNoPhone}</p>`}<a class="btn main" href="${esc(url)}" target="_blank" rel="noopener">${txt.waOpen}</a></div>`,1)},b)},
 wago(_,b){run(()=>shareNow().catch(e=>{if(e.name!='AbortError')throw e}),b)},
 mail(i){mailDlg(i?S.docs.find(d=>d.id==i):sample())},
 cancel(i){const d=S.docs.find(d=>d.id==i);dlg(`<form id="xf" data-i="${i}" class="st"><h2>${txt.cancellation} ${TN[d.t]} ${d.n}</h2><p>${txt.cancelWarning}</p><label>${txt.reason}<input id="x-why" maxlength="300"></label><div class="row"><button class="main">${txt.cancelDocument}</button><button type="button" data-a="close">${txt.back}</button></div></form>`,1)},
 cimport(){guard(()=>dlg(`<div class="st"><div class="row sp"><h2>${txt.importClients}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><p>${txt.importClientsHint}</p><label class="fl"><input type="file" id="cimp" accept=".csv,text/csv" aria-label="${txt.clientsFile}"><span class="fb">${txt.chooseFile}</span></label><div id="cimpo" role="status"></div><p class="mut">${txt.importClientsNote}</p></div>`,1))},
 docimport(_,b){if(foundClients)run(async()=>{const r=await rpc('import_clients',{p_business:S.me.id,p_rows:foundClients});foundClients=null;await load();cq='';A.close();location.hash='clients';render();toast(`${txt.clientsAdded}: ${r.added}. ${txt.clientsUpdated}: ${r.updated}.`)},b)},
 client(i){const c=i?cl(i):{name:'',mail:'',phone:''};dlg(`<form id="cf" data-i="${i||''}" class="st"><h2>${i?txt.editClient:txt.newClient}</h2><label>${txt.name}<input id="c-name" required value="${esc(c.name)}"></label><label>${txt.email}<input id="c-mail" type="email" multiple value="${esc(c.mail)}"></label><label>${txt.phone}<input id="c-phone" type="tel" value="${esc(c.phone)}"></label><label class="chk"><input type="checkbox" id="c-ok"${c.ok?" checked":""}>${txt.clientConsent}</label><div class="row"><button class="main">${txt.save}</button><button type="button" data-a="close">${txt.close}</button></div></form>`,1)},
 import(){guard(()=>dlg(`<div class="st"><div class="row sp"><h2>${txt.importReceipts}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><p>${txt.importHint}</p><label class="fl"><input type="file" id="imp" accept=".zip,.csv,application/zip,text/csv" aria-label="${txt.reportFile}"><span class="fb">${txt.chooseFile}</span></label><div id="impo" role="status"></div><p class="mut">${txt.importNote}</p></div>`,1))},
 doimport(_,b){if(found)run(async()=>{const r=await rpc('import_receipts',{p_business:S.me.id,p_rows:found.docs.map(d=>({number:d.n,date:d.date,client:found.clients.find(c=>c.key==d.key).name,client_key:d.key,description:d.desc,url:d.url,payments:d.pays.map(p=>({method:p.m,paid_on:p.date,amount:p.amt}))}))});found=null;await load();S.hp=null;q=fm=ft=cq='';A.close();location.hash='home';render();toast(`${txt.imported} ${r.added} ${txt.receipts}${r.skipped?`, ${r.skipped} ${txt.alreadyThere}`:''}`);if(r.clash?.length)dlg(`<div class="st"><h2>${txt.clashTitle}</h2><p>${txt.clashHint}</p><p>${r.clash.join(', ')}</p><button data-a="close">${txt.close}</button></div>`,1)},b)},
 rekeep(_,b){run(async()=>{for(const d of lacking())await keepPdfs({...d},...lacks(d));await loadKept();render();const n=lacking().length;toast(n?txt.keepStill:txt.keepDone)},b)},
 rpdf(){if(!window.jspdf)return toast((txt.thePart+'PDF '+txt.didNotLoad));run(async()=>{await docFonts();const D=repData(),N=25,o={title:repTitle(),sub:repSub(),total:D.total,count:D.count},pages=[],add=(c,l)=>{for(let i=0;i<l.length;i+=N)pages.push([c,l.slice(i,i+N)])},R=1150,L=90;
  if(rep.by!='receipt')add([[rep.by=='month'&&rep.y=='all'?txt.year:txt.repBy[rep.by],R-16,'right',380],[txt.receipts,R-420,'right',120],[txt.share,R-570,'right',90],...(D.prev?[[rep.p=='x'?txt.yearBefore:String(rep.y-1),R-700,'right',160]]:[]),[txt.amount,L+16,'left',170]],D.g.map(g=>[g.n,g.c,share(g.v,D.total),...(D.prev?[g.p?nis(g.p):'']:[]),nis(g.v)]));
  if(rep.by=='receipt'||rep.list)add([[txt.date,R-16,'right',150],[txt.receipt,R-180,'right',90],[txt.client,R-290,'right',230],[txt.description,R-535,'right',255],[txt.payment,R-805,'right',130],[txt.amount,L+16,'left',130]],[...D.docs].reverse().map(d=>[dt(d.date),d.n,who(d).name,d.desc,d.pays.length>1?txt.split:PM[d.pays[0].m][0],nis(d.amt)]));
  put(repFile()+'.pdf',await drawPdf((p,on)=>pages.forEach(([c,l],i)=>{if(i)p.addPage();on(cv=>repPage(cv,o,c,l,i+1,pages.length))}),repTitle()))})},
 csv(){const f=v=>typeof v=='number'?v:'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"',D=repData();put(repFile()+'.csv',new Blob(['\ufeff'+[[txt.date,txt.receiptNumber,txt.client,txt.description,txt.paymentMethod,txt.paidOnCol,txt.amount],...D.rows.map(x=>[dt(x.d.date),x.d.n,who(x.d).name,x.d.desc,PM[x.m][1],dt(x.paid),x.amt]),['','','','','',txt.total,D.total]].map(r=>r.map(f).join(',')).join('\r\n')],{type:'text/csv'}))},
 repby(i){rep.by=i;render()},unrep(i){rep[i]='';render()},drill(i){if(rep.by=='month'){if(rep.y=='all')rep.y=+i;else{rep.y=+i.slice(0,4);rep.p='m-'+ +i.slice(5);rep.by='receipt'}}else if(rep.by=='client'){rep.c=i;rep.by='month'}else{rep.m=i;rep.by='client'}render();scrollTo(0,0)},
 tpl(i){set({tpl:i})},color(i){set({color:i})},nologo(i){set({[i]:''})},
 logout(){guard(()=>{S.draft=null;remember();sb.auth.signOut({scope:'local'})})}};
/* A click beside a window closes it, unless something is being filled in there */
const beside=e=>{const d=$('#dlg'),b=d.getBoundingClientRect();return e.target==d&&!d.querySelector('form')&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)};
let downBeside=false;
document.addEventListener('pointerdown',e=>{downBeside=beside(e)});
document.addEventListener('click',e=>{if(downBeside&&beside(e))A.close();downBeside=false});
/* Variables go into the email field used last, at the cursor */
let mailField='me-body';
document.addEventListener('focusin',e=>{if(e.target.id=='me-subj'||e.target.id=='me-body')mailField=e.target.id});
document.addEventListener('pointerup',e=>{if(e.target.id=='me-subj'||e.target.id=='me-body')e.target.dataset.used=1});
document.addEventListener('keyup',e=>{if(e.target.id=='me-subj'||e.target.id=='me-body')e.target.dataset.used=1});
A.addvar=v=>{const t=$('#'+mailField),used=t.dataset.used;t.focus();const[a,b]=used?[t.selectionStart,t.selectionEnd]:[t.value.length,t.value.length];t.setRangeText(v,a,b,'end');t.dataset.used=1;t.dispatchEvent(new Event('input',{bubbles:true}))};
A.lst=v=>set({lst:v});
A.mailreset=()=>set({subj:SUBJ,body:BODY});
/* Backup: one ZIP with every stored row, tables that open in a spreadsheet, the PDFs and the uploaded pictures */
const BK=()=>'recibo-backup-'+S.me.id;
const lastBackup=()=>{let v;try{v=localStorage.getItem(BK())}catch{}return v?`${txt.backupLast} ${dt(v)}`:txt.backupNever};
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n>>>0});
/* Files are stored as they are. Names are ASCII */
const zip=files=>{const E=new TextEncoder,now=new Date(),T=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1,D=now.getFullYear()-1980<<9|now.getMonth()+1<<5|now.getDate(),out=[],dir=[];let at=0,dz=0;
 for(const [name,data] of files){const n=E.encode(name);let c=~0;for(const b of data)c=CRC[(c^b)&255]^c>>>8;c=~c>>>0;
  const h=(len,sig)=>{const b=new Uint8Array(len+n.length),v=new DataView(b.buffer),o=len==46?2:0;v.setUint32(0,sig,true);if(o)v.setUint16(4,20,true);v.setUint16(4+o,20,true);v.setUint16(10+o,T,true);v.setUint16(12+o,D,true);v.setUint32(14+o,c,true);v.setUint32(18+o,data.length,true);v.setUint32(22+o,data.length,true);v.setUint16(26+o,n.length,true);if(o)v.setUint32(42,at,true);b.set(n,len);return b};
  const a=h(30,0x04034b50),d=h(46,0x02014b50);out.push(a,data);dir.push(d);at+=a.length+data.length;dz+=d.length}
 const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,dir.length,true);e.setUint16(10,dir.length,true);e.setUint32(12,dz,true);e.setUint32(16,at,true);return new Blob([...out,...dir,e.buffer],{type:'application/zip'})};
const makeBackup=async step=>{const q=(t,c='*',o='id')=>all(()=>sb.from(t).select(c).order(o)),[businesses,clients,documents,drafts,audit_log]=await Promise.all([q('businesses'),q('clients'),q('documents','*,document_payments(*),document_items(*),document_originals(at)'),q('drafts'),q('audit_log')]);
 const E=new TextEncoder,files=[],bytes=async b=>new Uint8Array(await b.arrayBuffer()),cell=v=>typeof v=='number'?v:'"'+String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"',table=(n,rows)=>files.push([n,E.encode('\ufeff'+rows.map(w=>w.map(cell).join(',')).join('\r\n'))]);
 const ds=documents.map(toDoc).sort((a,b)=>a.t.localeCompare(b.t)||a.n-b.n),own=ds.filter(d=>!d.imp),name=new Map(clients.map(c=>[c.id,c.name]));
 const paths=[...new Set([...businesses,...documents.map(d=>d.business_snapshot)].flatMap(b=>[b?.logo_path,b?.signature_path]).filter(Boolean))],n=own.length+paths.length;let i=0;step(0,n);
 files.push(['README.txt',E.encode('\ufeff'+txt.backupReadme.replaceAll('\n','\r\n'))],['data.json',E.encode(JSON.stringify({app:'recibo',format:1,created_at:new Date().toISOString(),counts:{clients:clients.length,documents:documents.length,drafts:drafts.length},businesses,clients,documents,drafts,audit_log},null,1))]);
 table('documents.csv',[[txt.documentType,txt.placeholders.number.slice(1,-1),txt.date,txt.client,txt.description,txt.discount,txt.total,txt.backupStatus,txt.payBy,txt.backupSource],...ds.map(d=>[TN[d.t],d.n,dt(d.date),d.cs.name||name.get(d.c),d.desc,d.disc||'',d.amt,txt.backupStates[d.st],d.due?dt(d.due):'',d.imp?txt.backupImported:'recibo'])]);
 table('payments.csv',[[txt.receiptNumber,txt.date,txt.client,txt.paymentMethod,txt.amount],...ds.flatMap(d=>d.pays.map(p=>[d.n,dt(p.date),d.cs.name||name.get(d.c),PM[p.m][1],p.amt]))]);
 table('clients.csv',[[txt.client,txt.email,txt.phone],...clients.map(c=>[c.name,c.email,c.phone])]);
 for(const d of own){files.push([`documents/${d.t=='r'?'receipt':'invoice'}-${d.n}.pdf`,await bytes(await pdfOf(d,d.st=='cancel'?'cancelled':'copy'))]);step(++i,n)}
 for(const p of paths){files.push(['files/'+p.split('/').slice(1).join('/'),await bytes(ok(await sb.storage.from('files').download(p)))]);step(++i,n)}
 return{blob:zip(files),docs:documents.length,clients:clients.length,pdfs:own.length}};
A.backup=(_,b)=>guard(()=>run(async()=>{dlg(`<div class="st done"><h2>${txt.backupWorking}</h2><p class="mut" id="bk-n"></p></div>`,1);
 try{const x=await makeBackup((i,n)=>{const e=$('#bk-n');if(e)e.textContent=n?`${i} ${txt.of} ${n}`:''}),day=today();put(`recibo-backup-${day}.zip`,x.blob);try{localStorage.setItem(BK(),day)}catch{}
  if(view()=='details')render();dlg(`<div class="st done"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div>${TICK}<h2>${txt.backupDone}</h2><p>${x.docs} ${txt.backupDocs}, ${x.clients} ${txt.clients}, ${x.pdfs} PDF</p><p class="mut">${txt.backupKeep}</p></div>`,1)}
 catch(e){A.close();throw e}},b));
/* Settings are edited in memory and stored only by the save button */
let pend={},orig=null;
const bar=()=>document.querySelectorAll('#main .bar button').forEach(b=>b.disabled=!orig);
const edit=o=>{orig||={...S.me};Object.assign(S.me,o);Object.assign(pend,o);bar()};
const set=o=>{edit(o);render()};
const discard=()=>{if(orig)S.me=orig;orig=null;pend={}};
const save=async()=>{
 if($('#me-num')&&!allGood([...Object.keys(pend).filter(k=>NEED[k]).map(k=>'me-'+k),...(pend.pf?PF.map(k=>'pf-'+k):[])]))throw QUIET;
 if('name' in pend&&!pend.name.trim())throw toast(txt.nameRequired),QUIET;
 if('days' in pend&&!(+pend.days>=1&&+pend.days<=365))throw toast(txt.daysRange),QUIET;
 const pay=pend.pf&&payLine(pend.pf),done=(...k)=>k.forEach(k=>{orig[k]=S.me[k];delete pend[k]});
 const k=Object.keys(pend).filter(k=>ME[k]);
 if(k.length){ok(await sb.from('businesses').update(Object.fromEntries(k.map(k=>[ME[k],k=='days'?+pend[k]:pend[k]===''&&(k=='logo'||k=='sign')?null:pend[k]]))).eq('id',S.me.id).select('id').single());done(...k)}
 for(const t of ['r','d'])if('num'+t in pend){S.next[t]=await rpc('set_next_number',{p_business:S.me.id,p_type:t=='r'?'receipt':'invoice',p_number:Math.trunc(+pend['num'+t])});delete S.me['num'+t];done('num'+t)}
 if(pay){await rpc('set_bank_details',{p_business:S.me.id,p_details:pay.line,p_fields:pay.p});S.me.pf=pay.p;S.me.bank=pay.line;done('pf','bank')}
 orig=null;pend={}};
const QUIET=Symbol(); // the message was already shown
let after=null;
const saveThen=(f,b)=>{after=f;return run(async()=>{try{await save();render();f();toast(txt.saved)}catch(e){if(e===QUIET)return $('#dlg').open&&A.close();if(!/recent sign-in/.test(e?.message))throw e;
 dlg(`<form id="rf" class="st"><h2>${txt.confirmPassword}</h2><p>${txt.confirmPasswordWhy}</p><label>${txt.password}<input id="r-pw" type="password" autocomplete="current-password" required></label><button class="main">${txt.save}</button><button type="button" data-a="close">${txt.close}</button></form>`,1)}},b)};
const guard=f=>{if(!orig)return f();after=f;dlg(`<div class="st"><h2>${txt.saveChangesAsk}</h2><button class="main" data-a="gsave">${txt.save}</button><button data-a="gdrop">${txt.dontSave}</button><button class="txt" data-a="close">${txt.keepEditing}</button></div>`,1)};
addEventListener('beforeunload',e=>{if(orig)e.preventDefault()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!(e.detail>1&&b.dataset.a=='view'))A[b.dataset.a](b.dataset.i,b)});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.k;
 if(/^(me|mf)-num$|^(pf|mp)-branch$/.test(t.id)&&/\D/.test(t.value))t.value=t.value.replace(/\D/g,'');
 if(!k&&checkKey(t)&&t.getAttribute('aria-invalid')=='true')check(t);
 if(k){const v=t.type=='checkbox'?t.checked:t.value;edit({[k]:v});$('#biz').textContent=S.me.name;if(NEED[k]){const m=missing();if(t.getAttribute('aria-invalid')=='true'&&t.value.trim())check(t);if(!m.length)$('#dhint')?.remove()}redraw()}
 else if(t.id.startsWith('pf-'))edit({pf:readPay('pf')});
 else if(t.id=='num-r'||t.id=='num-d')edit({['num'+t.id.slice(4)]:t.value});
 else if(t.id=='r-q'){const p=t.selectionStart;rep.q=t.value;render();const n=$('#r-q');n.focus();n.setSelectionRange(p,p)}
 else if(t.id=='q'||t.id=='cq'){const p=t.selectionStart;t.id=='q'?q=t.value:cq=t.value;render();const n=$('#'+t.id);n.focus();n.setSelectionRange(p,p)}
 else if(isCb(t)){const x=isCb(t);if(x=='n')$('#n-c').value='';checkClient();openList(x,t.value);if(x=='n')sync()}
 else if(t.closest('#nf')&&t.id!='n-send')sync()});
document.addEventListener('change',e=>{const t=e.target;if(t.id.startsWith('r-')){const k=t.id.slice(2);if(k=='q'||k=='cq')return;if(k=='f'||k=='t'){if(!t.value)return;rep[k]=t.value;if(rep.f>rep.t)[rep.f,rep.t]=[rep.t,rep.f];rep.y=+rep.f.slice(0,4);render();return}if(k=='p'&&t.value=='x'){const[a,b]=repSpan();rep.f=a;rep.t=b>today()?today():b}rep[k]=k=='list'?t.checked:k=='y'&&t.value!='all'?+t.value:t.value;if(k=='y'&&t.value=='all')rep.p='';if(k!='list')render();return}if(t.id=='n-dv'&&t.value&&+t.value!=r2(t.value))t.value=r2(t.value);if(/^(pf|mp)-/.test(t.id)){if(t.id.endsWith('-bank'))$(`#${t.id.slice(0,2)}-ob`).hidden=t.value!='other';return}if(t.id.startsWith('mf-'))return;if(t.id=='hp'){if(t.value=='x')[S.hf,S.ht]=range();S.hp=t.value}else if(t.id=='hf'||t.id=='ht'){[S.hf,S.ht]=range();S[t.id]=t.value}else if(t.id=='ft')ft=t.value;else if(t.id=='fm')fm=t.value;else if(t.id=='logo'||t.id=='sign'){const f=t.files[0];if(!f)return;const i=new Image,u=URL.createObjectURL(f);i.onload=()=>{const r=Math.min(1,520/i.width,300/i.height),c=document.createElement('canvas');c.width=i.width*r;c.height=i.height*r;c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);const k=t.id;c.toBlob(b=>run(async()=>{const p=`${S.me.id}/brand/${k}-${Date.now()}.png`;ok(await sb.storage.from('files').upload(p,b,{contentType:'image/png'}));await getImg(p);set({[k]:p});toast(txt.imageLoaded)}),'image/png')};i.onerror=()=>toast(txt.imageFailed);i.src=u;return}else if(t.id=='num-r'||t.id=='num-d')return;else if(t.id=='cimp'){const f=t.files[0],o=$('#cimpo');if(!f)return;foundClients=null;readClients(f).catch(e=>{console.warn(e);return{why:txt.importNotCsv}}).then(x=>{if(!x.length){o.innerHTML=unfit(x.why||txt.importClientsEmpty,Object.values(txt.clientColumns));return}foundClients=x;const L=(a,b)=>`<div class="hb" style="grid-template-columns:1fr auto"><span>${a}</span><span>${b}</span></div>`;o.innerHTML=`<div class="list">${L(txt.clients,x.length)}${L(txt.withEmail,x.filter(c=>c.email).length)}${L(txt.withPhone,x.filter(c=>c.phone).length)}</div><button class="main" data-a="docimport" style="margin-top:12px">${txt.importAction}</button>`});return}else if(t.id=='imp'){const f=t.files[0],o=$('#impo');if(!f)return;found=null;readImport(f).catch(e=>{console.warn(e);return{why:txt.importNotCsv}}).then(x=>{
 if(x.why){o.innerHTML=unfit(x.why,IMPORT_NEEDS.map(k=>txt.importColumns[k]));return}
 if(x.bad.length){o.innerHTML=stopped(txt.importBad,x.bad.map(r=>[esc(r.l),r.v]),[txt.importBadHow]);return}
 /* One future date would block issuing until that day, so the file is stopped whole. The database refuses it too */
 const late=x.docs.filter(d=>d.date>today()).sort((a,b)=>a.n-b.n);if(late.length){o.innerHTML=stopped(txt.importFuture,late.map(d=>[`${txt.receipt} ${d.n}, ${esc(x.clients.find(c=>c.key==d.key).name)}`,dt(d.date)]),[txt.importFutureHow]);return}
 found=x;const ds=x.docs.map(d=>d.date).sort(),neg=x.docs.filter(d=>d.amt<0).length;
 o.innerHTML=`${pairs([[txt.receipts,x.docs.length],...(neg?[[txt.importNegative,neg]]:[]),[txt.clients,x.clients.length],[txt.total,nis(r2(sum(x.docs)))],[txt.dates,`${dt(ds[0])} ${txt.until} ${dt(ds.at(-1))}`]])}${x.skip?`<p class="mut">${x.skip} ${txt.rowsSkipped}</p>`:''}${x.other?`<p class="mut">${txt.filesSkipped} ${x.other}</p>`:''}<button class="main" data-a="doimport" style="margin-top:12px">${txt.importAction}</button>`});return}else return;render()});
/* A document is issued only from the full preview */
const previewDraft=()=>{bigDlg(`<div class="st"><div class="row sp"><h2>${txt.approveTitle}</h2><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div><p class="mut">${txt.previewHint}</p><div class="zoom" data-a="zoom"><canvas id="prevcv" role="img" aria-label="${txt.documentPreview}"></canvas></div><div class="bar row"><button class="main" data-a="issue">${txt.approve}</button><button data-a="edit">${txt.backToEdit}</button><button data-a="keep">${txt.saveDraft}</button></div></div>`)};
const keepDraft=b=>run(async()=>{if($('#nf'))S.draft=readDraft();const{did,...d}=S.draft;d.rid||=crypto.randomUUID(); // kept with the draft, so it can be issued only once
  if(did)ok(await sb.from('drafts').update({data:d,updated_at:new Date().toISOString()}).eq('id',did).select('id').single());else ok(await sb.from('drafts').insert({business_id:S.me.id,data:d}));
  S.draft=null;remember();await load();q=fm=ft='';A.close();location.hash='docs';render();toast(txt.draftSaved)},b);
const TICK='<svg class="tick" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/><path d="M15 24.5l6.5 6.5L34 18"/></svg>';
/* After issuing: a short confirmation and what to do next, without showing the document again */
const issued=(d,m)=>{dlg(`<div class="st done" data-i="${d.id}"><div class="row sp"><span></span><button class="ic" data-a="close" aria-label="${txt.close}">${ic('x')}</button></div>${TICK}<h2>${m}</h2><p class="mut">${esc(who(d).name)}, ${nis(d.amt)}</p><p class="whatnext">${txt.whatNext}</p><button class="main" data-a="pdf" data-i="${d.id}" autofocus>${txt.download} PDF</button><button data-a="wa" data-i="${d.id}">${txt.whatsapp}</button><button data-a="mail" data-i="${d.id}">${txt.sendEmail}</button></div>`,1);TOAST.textContent=''};
/* The first try went through but its answer was lost, and the form was changed since: say what exists, issue nothing */
const already=n=>dlg(`<div class="st"><h2>${TN[n.t]} ${n.n} ${txt.alreadyIssued}</h2><p>${esc(who(n).name)}, ${nis(n.amt)}, ${dt(n.date)}</p><p>${txt.alreadyWhy}</p><p>${txt.alreadyNext}</p><button class="main" data-a="view" data-i="${n.id}">${txt.view}</button><button data-a="edit">${txt.backToEdit}</button></div>`,1);
const issue=b=>run(async()=>{const d=S.draft;
  d.rid||=crypto.randomUUID(); // the same id on a retry never issues twice
  let x;try{x=await rpc('issue_document',{p:{type:d.t=='r'?'receipt':'invoice',request_id:d.rid,business_id:S.me.id,client_id:d.c,issue_date:d.date,description:d.desc,notes:d.notes,footer:d.foot,due_date:d.t=='d'?d.due:null,source_invoice_id:d.t=='r'?d.ref:null,discount:d.disc||0,discount_percent:d.pct||null,payments:d.t=='r'?d.pays.map(p=>({method:p.m,paid_on:p.date,amount:p.amt})):null,items:d.t=='d'?d.items.map(p=>({name:p.name,quantity:p.qty,unit_price:p.price})):null}})}
  catch(e){if(!/request was used/.test(e?.message))throw e;await load();const n=S.docs.find(x=>x.id==e.details);if(!n)throw e;
   d.rid=crypto.randomUUID();remember();render();return already(n)} // only after the refresh worked, so a retry never slips through as new
  S.draft=null;remember();A.close();toast(`${TN[d.t]} ${x.number} ${d.t=='r'?txt.createdReceipt:txt.createdInvoice}`); // shown before the refresh, which may be slow
  try{if(d.did)await sb.from('drafts').delete().eq('id',d.did);await load()}catch(e){console.error(e);toast(`${TN[d.t]} ${x.number} ${d.t=='r'?txt.createdReceipt:txt.createdInvoice}. ${txt.refreshLater}`);return}
  yr=+x.issue_date.slice(0,4);render();const n=S.docs.find(d=>d.id==x.id),m=`${TN[n.t]} ${n.n} ${n.t=='r'?txt.issuedReceipt:txt.issuedInvoice}`;issued(n,m);keepNow({...n},'original','copy')},b);
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,b=f.querySelector('button.main');
 if(f.id=='nf'){S.draft=readDraft();if(!(S.draft.amt>0)||S.draft.disc>0&&S.draft.du=='p'&&!S.draft.pct||S.draft.du=='p'&&+S.draft.dv>=100)return toast(txt.errDiscount);if(!draw(document.createElement('canvas'),S.draft))return toast(txt.tooLong);previewDraft()}
 if(f.id=='xf')run(async()=>{await rpc('cancel_document',{p_document:f.dataset.i,p_reason:$('#x-why').value.trim()});await load();A.close();render();toast(txt.documentCancelled);const d=S.docs.find(d=>d.id==f.dataset.i);keepNow({...d},...new Set([...lacks(d),'cancelled']))},b);
 if(f.id=='cf'){const o=f.dataset.i?cl(f.dataset.i):{};if(!allGood([['c-mail',o.mail],['c-phone',o.phone]].filter(([i,v])=>$('#'+i).value.trim()!=(v||'')).map(x=>x[0])))return}
 if(f.id=='cf')run(async()=>{const i=f.dataset.i,old=i&&cl(i),yes=$('#c-ok').checked,v={name:$('#c-name').value.trim(),email:$('#c-mail').value.trim(),phone:$('#c-phone').value.trim()};if(!old||old.ok!=yes)v.consent_at=yes?new Date().toISOString():null;
  ok(i?await sb.from('clients').update(v).eq('id',i).select('id').single():await sb.from('clients').insert({...v,business_id:S.me.id}).select('id').single());await load();A.close();render();toast(txt.clientSaved)},b);
 if(f.id=='mf')fillMissing(b);
 if(f.id=='rf')run(async()=>{const{data:{session:x}}=await sb.auth.getSession();const{error}=await sb.auth.signInWithPassword({email:x.user.email,password:$('#r-pw').value});if(error)return toast(txt.wrongPassword);A.close();setTimeout(()=>saveThen(after))},b);
 if(f.id=='gf')gateSubmit(b);
});
addEventListener('hashchange',()=>{if(S.me.id){if(orig&&view()!='details'){const to=location.hash;history.replaceState(null,'','#details');guard(()=>{location.hash=to});return}render();scrollTo(0,0)}});

/* Invented data for an empty test business: two years of receipts, clients, open charges and a draft */
const fillDemo=async()=>{if(!S.me.test||S.docs.length||S.clients.length)return;
 const D=txt.demo,id=S.me.id,pick=(l,i)=>l[i%l.length],y=+today().slice(0,4),clients=D.clients.map((name,i)=>({key:'demo-'+i,name,email:`client${i+1}@example.com`,phone:'050-555-'+String(1000+i)}));
 await rpc('import_clients',{p_business:id,p_rows:clients});
 const rows=[];let n=2001,k=7;const rnd=m=>(k=(k*7919+13)%10007)%m; // fixed sequence, the same data every time
 for(const m of months(y-1+'-01',today().slice(0,7)))for(let j=0,c=2+rnd(4);j<c;j++){const date=`${m}-${String(3+Math.floor(j*24/c)).padStart(2,'0')}`;if(date>=today())continue;const cl=clients[Math.min(rnd(clients.length),rnd(clients.length))],amt=(4+rnd(36))*(m<y+''?45:55),two=rnd(9)==0;
  rows.push({number:n++,date,client:cl.name,client_key:cl.key,description:pick(D.work,rnd(D.work.length)),url:'',payments:two?[{method:'bit',paid_on:date,amount:100},{method:'cash',paid_on:date,amount:amt-100}]:[{method:pick(['bank','bank','bit','bank','paybox','cash'],rnd(6)),paid_on:date,amount:amt}]})}
 await rpc('import_receipts',{p_business:id,p_rows:rows});
 const v={tax_id:'000000000',phone:'050-555-0100',email:'demo@example.com',address:D.address};ok(await sb.from('businesses').update(v).eq('id',id).select('id').single());
 const pf={bank:'12',branch:'000',account:'000000',bit:'050-555-0100'};await rpc('set_bank_details',{p_business:id,p_details:payLine(pf).line,p_fields:pf});
 S.me=toMe(ok(await sb.from('businesses').select('*').single()));S.me.subj||=SUBJ;S.me.body||=BODY;await load();
 for(const [i,days,price,disc] of [[1,14,1200,0],[3,30,2400,240],[5,5,650,0]])await rpc('issue_document',{p:{type:'invoice',request_id:crypto.randomUUID(),business_id:id,client_id:S.clients.find(c=>c.name==D.clients[i]).id,description:pick(D.work,i),notes:'',footer:'',due_date:plus(days),discount:disc,discount_percent:disc?10:null,items:[{name:pick(D.work,i),quantity:1,unit_price:price}]}});
 ok(await sb.from('drafts').insert({business_id:id,data:{...blank(),c:S.clients.find(c=>c.name==D.clients[2]).id,desc:D.work[2],amt:800,pays:[{m:'bit',date:today(),amt:800}],rid:crypto.randomUUID()}}));
 await load();yr=years()[0];S.hp=null;render();toast(txt.demoDone)};

const repFile=()=>`income-${rep.p=='x'?rep.f+'_'+rep.t:rep.y+(rep.p?'-'+rep.p.replace('-',''):'')}-${rep.by}`;

/* Sign-in */
const START=RECIBO.emailCode?'mail':'pw'; // email codes stay off until the mail server is set up
let G={step:START,mail:''};
const gate=(err='')=>{$('#app').hidden=true;const g=$('#gate');g.hidden=false;const back=('<button type="button" class="txt" data-a="gback">'+txt.otherEmail+'</button>');
 g.innerHTML=`<form id="gf"><h1>recibo</h1>${{
 mail:`<label>${txt.email}<input id="mail" type="email" autocomplete="username" required value="${esc(G.mail)}"></label><button class="main">${txt.sendCode}</button><button type="button" data-a="gpw">${txt.signInWithPassword}</button>`,
 code:`<p>${txt.codeSentTo} <bdi>${esc(G.mail)}</bdi></p><label>${txt.code}<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><button class="main">${txt.signIn}</button>${back}`,
 pw:`<label>${txt.email}<input id="mail" type="email" autocomplete="username" required value="${esc(G.mail)}"></label><label>${txt.password}<input id="pw" type="password" autocomplete="current-password" required></label><button class="main">${txt.signIn}</button>${RECIBO.emailCode?`<button type="button" class="txt" data-a="gback">${txt.signInWithCode}</button>`:''}`,
 name:`<p>${txt.askBusinessName}</p><label>${txt.businessName}<input id="bname" required maxlength="120"></label><button class="main">${txt.continue}</button><button type="button" class="txt" data-a="logout">${txt.signOut}</button>`,
 wait:('<p class="mut">'+txt.loading+'</p>')}[G.step]}<div class="err" role="alert">${esc(err)}</div></form>`;g.querySelector('input:not([value]),input')?.focus()};
A.gpw=()=>{G.mail=$('#mail').value.trim();G.step='pw';gate()};A.gback=()=>{G.step='mail';gate()};
const gateErr=e=>{const c=e?.code||'',m=String(e?.message||e);
 if(c=='otp_expired'||c=='invalid_credentials'||/token has expired|invalid login/i.test(m))return G.step=='pw'?txt.wrongPassword:txt.wrongCode;
 if(c=='otp_disabled'||c=='signup_disabled'||c=='user_not_found'||/signups not allowed/i.test(m))return txt.unknownEmail;
 if(c.startsWith('over_')||e?.status==429)return txt.tooManyRequests;
 if(c=='email_address_not_authorized')return txt.emailNotAuthorized;return say(e)};
const gateSubmit=async b=>{if(busy)return;busy=true;b.disabled=true;try{
 if(G.step=='mail'){G.mail=$('#mail').value.trim();ok(await sb.auth.signInWithOtp({email:G.mail,options:{shouldCreateUser:false}}));G.step='code';gate()}
 else if(G.step=='code')ok(await sb.auth.verifyOtp({email:G.mail,token:$('#code').value.trim(),type:'email'}));
 else if(G.step=='pw'){G.mail=$('#mail').value.trim();ok(await sb.auth.signInWithPassword({email:G.mail,password:$('#pw').value}))}
 else if(G.step=='name'){await rpc('create_business',{p_name:$('#bname').value.trim()});await enter()}
}catch(e){gate(gateErr(e))}finally{busy=false;b.disabled=false}};
const enter=async()=>{const kind=await rpc('account_kind');
 if(!kind||RECIBO.beta&&kind!='test'){await sb.auth.signOut({scope:'local'});G.step=START;gate(kind?txt.betaOnly:txt.notOnList);return}
 const b=ok(await sb.from('businesses').select('*').maybeSingle());if(!b){G.step='name';gate();return}
 S.me=toMe(b);S.me.subj||=SUBJ;S.me.body||=BODY;await load();loadKept().catch(console.warn);recall();$('#beta').hidden=!S.me.test;$('#gate').hidden=true;$('#gate').innerHTML='';$('#app').hidden=false;yr=years()[0];render()};
let uid=null;
sb.auth.onAuthStateChange((ev,s)=>{const id=s?.user?.id||null;
 if(id&&id!=uid){uid=id;setTimeout(()=>{G.step='wait';gate();enter().catch(e=>{G.step=START;uid=null;gate(say(e))})})}
 else if(!id&&(uid||ev=='INITIAL_SESSION')){uid=null;orig=null;pend={};S={me:{},clients:[],docs:[],next:{r:1001,d:1001},draft:null};imgs.clear();$('#main').innerHTML='';if($('#dlg').open)$('#dlg').close();$('#dlg').innerHTML='';if($('#gate').hidden||G.step!=START){G={step:START,mail:G.mail};gate()}}});
docFonts().then(redraw).catch(()=>{});
$('#nav').setAttribute('aria-label',txt.mainMenu);$('#beta').textContent=txt.betaBanner;$('#gear').innerHTML=ic('gear');$('#gear').setAttribute('aria-label',txt.myDetails);$('#gear').title=txt.myDetails;
}
