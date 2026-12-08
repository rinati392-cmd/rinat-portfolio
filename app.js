/* YESH. CONFIG — fill these before launch. Never invent an email destination. */
const SITE_CONFIG = {
  contactEmail: '', // fallback only: your REAL inbox. Opens the visitor's mail app; nothing is sent by the site.
  formEndpoint: '', // preferred: '/api/contact' once api/contact.js is deployed with its env vars (see README).
  gaId: '',         // optional Google Analytics 4 id (G-XXXX). Empty = no analytics and no cookie banner.
};

const $ = (sel,root=document)=>root.querySelector(sel);
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Mobile menu */
const navToggle=$('#menu-toggle');
const overlay=$('#mobile-menu');
function setMenu(open) {
  navToggle.setAttribute('aria-expanded',String(open));
  navToggle.setAttribute('aria-label', open?'סגירת תפריט':'פתיחת תפריט');
  overlay.setAttribute('aria-hidden',String(!open));
  overlay.inert=!open;
  overlay.classList.toggle('is-open',open);
  document.body.classList.toggle('no-scroll',open);
  if(open) requestAnimationFrame(()=>overlay.querySelector('a')?.focus()); else navToggle.focus();
}
if(navToggle && overlay){
  navToggle.addEventListener('click',()=>setMenu(navToggle.getAttribute('aria-expanded')!=='true'));
  overlay.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setMenu(false)));
  document.addEventListener('keydown', e=>{if(e.key==='Escape' && overlay.classList.contains('is-open')) setMenu(false)});
}

/* Header state + reading progress */
const header=$('#site-header');
const progress=$('.reading-progress');
let scrolling=false;
function updateScroll(){
  header?.classList.toggle('scrolled',window.scrollY>30);
  const doc=document.documentElement;
  if(progress) progress.style.transform=`scaleX(${Math.min(1,Math.max(0,window.scrollY/Math.max(1,doc.scrollHeight-innerHeight)))})`;
  scrolling=false;
}
window.addEventListener('scroll',()=>{if(!scrolling){scrolling=true;requestAnimationFrame(updateScroll)}},{passive:true});
updateScroll();

/* Restrained reveal */
if('IntersectionObserver' in window && !reduceMotion) {
  const observer=new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}
    });
  },{threshold:.08,rootMargin:'0px 0px -40px 0px'});
  document.querySelectorAll('.reveal').forEach((el,i)=>{
    if(el.closest('.hero')) el.style.transitionDelay=`${Math.min(i*120,240)}ms`;
    observer.observe(el);
  });
} else document.querySelectorAll('.reveal').forEach(el=>el.classList.add('is-visible'));

/* Manifesto: types itself once, the first time it scrolls into view (skilled-typist pace, blinking caret). */
(()=>{
  const title=document.getElementById('manifesto-title');
  if(!title || reduceMotion || !('IntersectionObserver' in window)) return;
  title.setAttribute('aria-label',title.innerText.replace(/\s*\n\s*/g,' ').trim());
  const chars=[];
  const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT);
  const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node=>{
    const frag=document.createDocumentFragment();
    for(const ch of node.textContent){ const c=document.createElement('span'); c.className='type-char'; c.textContent=ch; frag.append(c); chars.push(c); }
    if(frag.lastChild) frag.lastChild.dataset.pause='';   // each text run ends a line
    node.replaceWith(frag);
  });
  if(!chars.length) return;
  title.classList.add('is-typing');
  const caret=document.createElement('span'); caret.className='type-caret'; caret.setAttribute('aria-hidden','true');
  chars[0].before(caret);
  const typeNext=i=>{
    if(i>=chars.length){ setTimeout(()=>title.classList.add('is-typed'),1600); return; }
    const c=chars[i]; c.classList.add('is-on'); c.after(caret);
    const next=chars[i+1];
    let delay=55+Math.random()*45;               // ~75 wpm with a human rhythm
    if(c.textContent===' ') delay+=25;
    if(c.textContent==='.') delay+=380;
    if('pause' in c.dataset) delay+=260;          // short pause at each line break
    setTimeout(()=>typeNext(i+1),delay);
  };
  const io=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting) return;
    io.disconnect(); setTimeout(()=>typeNext(0),350);
  },{threshold:.45});
  io.observe(title);
})();

/* Hero film: seamless endless loop. A twin <video> starts from 0 just before the end and crossfades in,
   so the cut from the last frame (sky) back to the first (close-up) is never seen and playback never stops.
   Reduced motion / data saver: poster only. */
const heroVideo=$('.hero-video');
if(heroVideo){
  if(reduceMotion || navigator.connection?.saveData){ heroVideo.removeAttribute('autoplay'); heroVideo.querySelector('source')?.remove(); heroVideo.load(); }
  else{
    const FADE=1.2; // seconds of overlap between the end and the next start
    const twin=heroVideo.cloneNode(true);
    twin.removeAttribute('autoplay');
    twin.muted=true;
    twin.classList.add('is-back');
    heroVideo.classList.add('is-front');
    heroVideo.after(twin);
    let front=heroVideo, back=twin, fading=false;
    const tick=()=>{
      const d=front.duration;
      if(!fading && d && front.currentTime>=d-FADE){
        fading=true;
        back.currentTime=0;
        back.play().then(()=>{
          back.classList.replace('is-back','is-front');
          front.classList.replace('is-front','is-leaving');
          setTimeout(()=>{
            front.pause();
            front.classList.replace('is-leaving','is-back');
            [front,back]=[back,front];
            fading=false;
          },FADE*1000);
        }).catch(()=>{ front.loop=true; }); // autoplay refused for the twin: fall back to a plain loop
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

const year=$('#year'); if(year) year.textContent=String(new Date().getFullYear());

/* Contact form */
const form=$('#lead-form');
if(form){
  const status=$('#form-status');
  const startedAt=Date.now();
  const showStatus=(message,error=false)=>{status.textContent=message;status.classList.toggle('is-error',error)};
  if(!SITE_CONFIG.formEndpoint && !SITE_CONFIG.contactEmail) showStatus('הטופס עדיין לא פעיל, ולכן הפרטים לא יישלחו.');
  const validateContact=v=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)||/^[+\d()\s-]{9,20}$/.test(v);
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const data=new FormData(form);
    const field=k=>String(data.get(k)||'').trim();
    const name=field('name'), contact=field('contact');
    form.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
    const fail=(id,msg)=>{const el=$(id);el.setAttribute('aria-invalid','true');el.focus();showStatus(msg,true)};
    if(name.length<2) return fail('#lead-name','נא לכתוב שם.');
    if(!validateContact(contact)) return fail('#lead-contact','נא לכתוב טלפון או אימייל תקינים.');
    if(!$('#lead-consent').checked) return fail('#lead-consent','נא לסמן הסכמה למדיניות הפרטיות.');
    if(field('website')) return; // honeypot

    if(SITE_CONFIG.formEndpoint){
      const button=form.querySelector('button[type=submit]');button.disabled=true;showStatus('שולחים את הפנייה…');
      const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
      try{
        const payload={name,company:field('company'),contact,type:field('type'),message:field('message'),consent:true,website:field('website'),elapsed:Date.now()-startedAt};
        const response=await fetch(SITE_CONFIG.formEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});
        const result=await response.json().catch(()=>({}));
        if(!response.ok||!result.ok) throw new Error(result.error||`HTTP ${response.status}`);
        showStatus('הפנייה נשלחה. נחזור אליך בהקדם — תודה!');form.reset();
      }catch{showStatus('לא ניתן היה לשלוח את הפנייה. אפשר לנסות שוב בעוד רגע.',true)}
      finally{clearTimeout(timer);button.disabled=false}
      return;
    }
    if(SITE_CONFIG.contactEmail){
      const message=`שם: ${name}\nחברה: ${field('company')||'—'}\nיצירת קשר: ${contact}\nסוג פרויקט: ${field('type')||'—'}\nפרטים: ${field('message')||'—'}`;
      showStatus('תיפתח תוכנת הדוא״ל לשליחת הפנייה. נא להשלים את השליחה שם.');
      window.location.href=`mailto:${SITE_CONFIG.contactEmail}?subject=${encodeURIComponent('פנייה חדשה מאתר YESH. — '+name)}&body=${encodeURIComponent(message)}`;
      return;
    }
    showStatus('הטופס עדיין לא מחובר לכתובת יעד, ולכן הפרטים לא נשלחו.',true);
  });
}

/* Analytics — loaded only after explicit opt-in, and only when gaId is configured */
(function consent(){
  if(!SITE_CONFIG.gaId) return;
  const KEY='yesh-consent';
  const read=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
  const write=v=>{try{localStorage.setItem(KEY,v)}catch{}};
  const load=()=>{
    if(window.gtag) return;
    const s=document.createElement('script');s.async=true;s.src=`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(SITE_CONFIG.gaId)}`;document.head.append(s);
    window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
    gtag('js',new Date());gtag('config',SITE_CONFIG.gaId,{anonymize_ip:true});
  };
  const root=document.documentElement.dataset.root||'';
  const banner=document.createElement('div');
  banner.className='consent-banner';banner.setAttribute('role','region');banner.setAttribute('aria-label','הגדרות עוגיות');
  banner.innerHTML=`<p>אנחנו משתמשים בעוגיות מדידה רק אם תאשרו. <a href="${root}privacy.html">מדיניות הפרטיות</a></p><div><button type="button" class="btn btn--primary" data-v="granted">מאשר/ת</button><button type="button" class="btn btn--secondary" data-v="denied">רק הכרחיות</button></div>`;
  banner.addEventListener('click',e=>{const v=e.target.dataset?.v;if(!v)return;write(v);banner.remove();if(v==='granted')load()});
  const show=()=>{if(!banner.isConnected)document.body.append(banner);banner.querySelector('button').focus()};
  document.querySelectorAll('[data-consent-open]').forEach(b=>{b.hidden=false;b.addEventListener('click',show)});
  const state=read();
  if(state==='granted') load(); else if(!state) document.body.append(banner);
})();

/* rinat-portfolio: accessible lightbox for project galleries (keyboard: ←/→, Esc; focus returns to the image) */
(()=>{
  const imgs=[...document.querySelectorAll('.case-gallery img')];
  if(!imgs.length || typeof HTMLDialogElement==='undefined') return;
  const dlg=document.createElement('dialog');
  dlg.className='lb'; dlg.setAttribute('aria-label','גלריית תמונות');
  dlg.innerHTML='<div class="lb-top"><span class="lb-count" aria-live="polite"></span><button type="button" class="lb-close" aria-label="סגירה">✕</button></div><div class="lb-stage"><button type="button" class="lb-prev" aria-label="התמונה הקודמת">→</button><img alt=""><button type="button" class="lb-next" aria-label="התמונה הבאה">←</button></div><p class="lb-cap"></p>';
  document.body.append(dlg);
  const big=dlg.querySelector('img'),cap=dlg.querySelector('.lb-cap'),count=dlg.querySelector('.lb-count');
  let i=0,opener=null;
  const show=n=>{i=(n+imgs.length)%imgs.length;const im=imgs[i];big.src=im.currentSrc||im.src;big.alt=im.alt;cap.textContent=im.closest('figure')?.querySelector('figcaption')?.textContent||'';count.textContent=`${i+1} / ${imgs.length}`};
  imgs.forEach((im,n)=>{
    const b=document.createElement('button');b.type='button';b.className='gal-btn';
    b.setAttribute('aria-label',`הגדלת התמונה: ${im.alt}`);
    im.replaceWith(b);b.append(im);
    b.addEventListener('click',()=>{opener=b;show(n);dlg.showModal();dlg.querySelector('.lb-close').focus()});
  });
  dlg.querySelector('.lb-close').addEventListener('click',()=>dlg.close());
  dlg.querySelector('.lb-prev').addEventListener('click',()=>show(i-1));
  dlg.querySelector('.lb-next').addEventListener('click',()=>show(i+1));
  dlg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')show(i+1);else if(e.key==='ArrowRight')show(i-1)});
  dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.classList.contains('lb-stage'))dlg.close()});
  dlg.addEventListener('close',()=>{opener?.focus()});
})();

/* rinat-portfolio: work tiles open an inline project panel (button semantics, Esc closes, focus managed) */
(()=>{
  const grid=document.querySelector('.wtiles'),src=document.getElementById('work-data');
  if(!grid||!src) return;
  let data; try{data=JSON.parse(src.textContent)}catch{return}
  const tiles=[...grid.querySelectorAll('.wt')];
  const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
  let row=null,current=null;
  const close=(refocus=true)=>{
    if(!row) return;
    row.remove();row=null;
    tiles.forEach(t=>t.setAttribute('aria-expanded','false'));
    if(refocus&&current) current.focus();
    current=null;
  };
  const build=d=>{
    const li=h('li','wp-row');const p=h('section','wp');p.id='wp-'+d.id;p.setAttribute('aria-label',d.name);
    // slider
    const sl=h('div','wp-slider');const tr=h('div','wp-track');tr.tabIndex=0;tr.setAttribute('aria-label','תמונות הפרויקט, אפשר לגלול עם החיצים');
    d.slides.forEach(s=>{const f=h('figure');const im=h('img');im.src=s.src;im.alt=s.alt;im.loading='lazy';f.append(im);tr.append(f)});
    const nav=h('div','wp-nav');const prev=h('button','wp-btn','→');prev.type='button';prev.setAttribute('aria-label','התמונה הקודמת');
    const next=h('button','wp-btn','←');next.type='button';next.setAttribute('aria-label','התמונה הבאה');
    const cnt=h('span','',`1 / ${d.slides.length}`);cnt.setAttribute('aria-live','polite');
    const idx=()=>Math.round(Math.abs(tr.scrollLeft)/Math.max(1,tr.clientWidth));
    const go=n=>{const k=(n+d.slides.length)%d.slides.length;tr.children[k].scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest',inline:'start'})};
    prev.onclick=()=>go(idx()-1);next.onclick=()=>go(idx()+1);
    tr.addEventListener('scroll',()=>{cnt.textContent=`${idx()+1} / ${d.slides.length}`},{passive:true});
    tr.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();go(idx()+1)}else if(e.key==='ArrowRight'){e.preventDefault();go(idx()-1)}});
    nav.append(prev,cnt,next);sl.append(tr,nav);
    // info
    const info=h('div','wp-info');const t=h('h3','',d.name);t.tabIndex=-1;t.dir='auto';t.style.textAlign='right';
    const dl=h('dl','wp-meta');d.meta.forEach(([k,v])=>{const r=h('div');r.append(h('dt','',k),h('dd','',v));dl.append(r)});
    const st=h('div','wp-story');d.story.forEach(([k,v])=>st.append(h('h4','',k),h('p','',v)));
    const act=h('div','wp-actions');const x=h('button','wp-close','✕');x.type='button';x.setAttribute('aria-label','סגירת הפרויקט');x.onclick=()=>close();
    const op=h('a','wp-open');op.href=d.href;op.append(h('span','','לפרויקט המלא'),h('span','','←'));op.lastChild.setAttribute('aria-hidden','true');
    act.append(op,x);info.append(t,dl,st,act);
    p.append(info,sl);li.append(p);
    li.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
    return {li,t};
  };
  tiles.forEach((tile,i)=>{
    tile.setAttribute('role','button');
    tile.setAttribute('aria-controls','wp-'+tile.dataset.work);
    tile.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();tile.click()}});
    tile.addEventListener('click',e=>{
      e.preventDefault();
      if(current===tile){close();return}
      close(false);
      const d=data.find(x=>x.id===tile.dataset.work);if(!d) return;
      const {li,t}=build(d);tile.closest('li').after(li); // grid-auto-flow:dense keeps the row intact; the panel drops below it
      row=li;current=tile;tile.setAttribute('aria-expanded','true');
      t.focus({preventScroll:true});
      li.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});
    });
  });
})();
