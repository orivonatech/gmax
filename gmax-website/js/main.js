'use strict';

function makeFooterLogoBackgroundTransparent(){
  /* Keep the real footer asset visible. Do not canvas-rewrite or replace it.
     This avoids browser/security/CORS failures and preserves image quality. */
  document.querySelectorAll('.footer-logo img').forEach(img=>{
    img.style.visibility='visible';
    img.style.opacity='1';
  });
}

function initGmaxInteractions(){
  makeFooterLogoBackgroundTransparent();

  const menuButton=document.querySelector('.menu-toggle');
  const navigation=document.querySelector('.site-nav');
  const header=document.querySelector('.site-header');

  if(menuButton&&navigation&&!menuButton.dataset.bound){
    menuButton.dataset.bound='1';
    menuButton.addEventListener('click',()=>{
      const open=navigation.classList.toggle('open');
      menuButton.classList.toggle('is-open',open);
      menuButton.setAttribute('aria-expanded',String(open));
      menuButton.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    });
    navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
      navigation.classList.remove('open');
      menuButton.classList.remove('is-open');
      menuButton.setAttribute('aria-expanded','false');
      menuButton.setAttribute('aria-label','Open navigation');
    }));
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape' && navigation.classList.contains('open')){
        navigation.classList.remove('open');
        menuButton.classList.remove('is-open');
        menuButton.setAttribute('aria-expanded','false');
        menuButton.setAttribute('aria-label','Open navigation');
        menuButton.focus();
      }
    });
  }

  document.querySelectorAll('[data-mission-vision]').forEach(group=>{
    const toggles=group.querySelectorAll('.mission-vision-toggle');
    const panels=group.querySelectorAll('.mission-vision-panel');
    toggles.forEach(toggle=>{
      if(toggle.dataset.bound==='1')return;
      toggle.dataset.bound='1';
      toggle.addEventListener('click',()=>{
        const target=toggle.dataset.panel;
        const isOpen=toggle.getAttribute('aria-expanded')==='true';
        toggles.forEach(item=>item.setAttribute('aria-expanded','false'));
        panels.forEach(panel=>panel.hidden=true);
        if(!isOpen){
          toggle.setAttribute('aria-expanded','true');
          const panel=group.querySelector('[data-panel-content="'+target+'"]');
          if(panel)panel.hidden=false;
        }
      });
    });
  });

  /* Pricing is rendered asynchronously by content-loader.js.
     Use one delegated handler so tabs work even when the pricing DOM
     is created after main.js has already initialized. */
  if(!window.gmaxPricingTabsBound){
    window.gmaxPricingTabsBound=true;
    document.addEventListener('click',event=>{
      const tab=event.target.closest('.pricing-tab');
      if(!tab)return;
      document.querySelectorAll('.pricing-tab,.price-panel').forEach(el=>el.classList.remove('active'));
      document.querySelectorAll('.pricing-tab').forEach(item=>item.setAttribute('aria-selected','false'));
      tab.classList.add('active');
      tab.setAttribute('aria-selected','true');
      const panel=document.getElementById(tab.dataset.target);
      if(panel)panel.classList.add('active');
    });
  }

  document.querySelectorAll('.faq-page details').forEach(detail=>{
    if(detail.dataset.bound==='1')return;
    detail.dataset.bound='1';
    detail.addEventListener('toggle',()=>{
      if(detail.open)detail.parentElement.querySelectorAll('details').forEach(other=>{
        if(other!==detail)other.removeAttribute('open');
      });
    });
  });

  if(header&&!header.dataset.bound){
    header.dataset.bound='1';
    const updateHeader=()=>header.classList.toggle('is-scrolled',window.scrollY>8);
    updateHeader();
    window.addEventListener('scroll',updateHeader,{passive:true});
  }

  const scrollDownButton=document.querySelector('.scroll-down-widget');
  if(scrollDownButton&&!scrollDownButton.dataset.bound){
    scrollDownButton.dataset.bound='1';
    scrollDownButton.addEventListener('click',()=>{
      const nextSection=document.querySelector('#about')||document.querySelector('main > section:nth-of-type(2)');
      if(nextSection)nextSection.scrollIntoView({behavior:'smooth',block:'start'});
    });
  }

  initGmaxMotion();

  initGmaxActiveNavigation();
}


/* Select one link using actual section positions, not menu order or offset parents. */
function chooseGmaxNav(entries,marker,atBottom){
  if(!entries.length)return null;
  const ordered=entries.slice().sort((a,b)=>a.top-b.top);
  if(atBottom)return ordered[ordered.length-1].link;
  let current=ordered[0];
  for(const item of ordered){if(item.top<=marker)current=item;else break}
  return current.link;
}
function initGmaxActiveNavigation(){
  const nav=document.querySelector('.site-nav');
  if(!nav)return;
  const update=()=>{
    const links=Array.from(nav.querySelectorAll('a'));
    const entries=[];
    for(const link of links){
      if(link.hidden||link.style.display==='none')continue;
      let target;
      try{
        const url=new URL(link.getAttribute('href')||'',location.href);
        if(url.origin!==location.origin||url.pathname!==location.pathname||!url.hash)continue;
        target=document.getElementById(decodeURIComponent(url.hash.slice(1)));
      }catch(e){continue}
      if(!target||!target.getClientRects().length)continue;
      entries.push({link,top:target.getBoundingClientRect().top});
    }
    if(!entries.length)return;
    const marker=Math.max(0,document.querySelector('.site-header')?.getBoundingClientRect().bottom||0)+Math.min(96,window.innerHeight*.15);
    const maxScroll=document.documentElement.scrollHeight-window.innerHeight;
    const current=chooseGmaxNav(entries,marker,maxScroll>0&&window.scrollY>=maxScroll-3);
    links.forEach(link=>{
      const active=link===current;
      link.classList.toggle('active',active);
      if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
    });
  };
  if(!window.gmaxNavBound){
    window.gmaxNavBound=true;
    let queued=false;
    const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;update()})};
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('hashchange',schedule);
    window.addEventListener('load',schedule,{once:true});
  }
  update();
}

/* gmax-motion-v1: animate once on entry, never hide content while waiting. */
function initGmaxMotion(){
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  if(!window.gmaxMotionState){
    const progress=document.createElement('div');
    progress.className='gmax-scroll-progress';progress.setAttribute('aria-hidden','true');document.body.appendChild(progress);
    const state={pending:false,observer:null,running:new Set()};window.gmaxMotionState=state;
    const update=()=>{state.pending=false;const max=document.documentElement.scrollHeight-window.innerHeight;progress.style.transform='scaleX('+Math.max(0,Math.min(1,max>0?window.scrollY/max:0))+')'};
    const schedule=()=>{if(!state.pending){state.pending=true;requestAnimationFrame(update)}};
    window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});schedule();
    if('IntersectionObserver' in window){state.observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(!entry.isIntersecting)return;
        const el=entry.target;state.observer.unobserve(el);
        if(preference.matches||typeof el.animate!=='function'||el.contains(document.activeElement))return;
        const animation=el.animate([{opacity:.7,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:550,delay:Number(el.dataset.gmaxMotionDelay)||0,easing:'cubic-bezier(.22,.61,.36,1)',fill:'none'});
        state.running.add(animation);animation.finished.catch(()=>{}).finally(()=>state.running.delete(animation));
      });
    },{threshold:0.08});}
    preference.addEventListener?.('change',()=>{if(preference.matches)state.running.forEach(animation=>animation.cancel());});
  }
  const state=window.gmaxMotionState;
  const selectors='.about-showcase-copy h2,.about-lead,.promo-image,.showcase-commitments li,.services-showcase-title,.service-card,.gmax-principles-heading,.gmax-principle,.everywhere-image,.everywhere-copy,.page-hero h1,.faq-page details,.contact-details,.custom-section-inner,.footer-brand,.footer-nav,.footer-contact';
  document.querySelectorAll(selectors).forEach((el,i)=>{
    if(el.dataset.gmaxMotionBound)return;
    el.dataset.gmaxMotionBound='1';el.dataset.gmaxMotionDelay=String((i%4)*45);
    if(!preference.matches)state.observer?.observe(el);
  });
}

document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('year')?.append(new Date().getFullYear());
  initGmaxInteractions();
});
window.addEventListener('gmax-content-ready',initGmaxInteractions);
