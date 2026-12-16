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

  initGmaxPricingNavigation();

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


/* Keep the selected pricing table open until explicit visitor activation.
   Mobile shows the selected category and its next real category, in a loop. */
function selectGmaxPricingTab(list,selected){
  const tabs=Array.from(list.querySelectorAll('.pricing-tab'));
  if(!tabs.includes(selected)||!tabs.length)return false;
  const page=list.closest('.pricing-page');
  const panels=Array.from(page?.querySelectorAll('.price-panel')||[]);
  if(!panels.some(panel=>panel.id===selected.dataset.target))return false;
  const next=tabs[(tabs.indexOf(selected)+1)%tabs.length];
  tabs.forEach((tab,i)=>{
    const active=tab===selected;
    tab.classList.toggle('active',active);
    tab.classList.toggle('gmax-pricing-upcoming',tab===next&&!active);
    tab.setAttribute('aria-selected',String(active));
    tab.id='gmax-pricing-tab-'+tab.dataset.target;
    tab.setAttribute('aria-controls',tab.dataset.target);
    tab.tabIndex=active?0:-1;
  });
  panels.forEach(panel=>{
    const active=panel.id===selected.dataset.target;
    panel.classList.toggle('active',active);
    panel.hidden=!active;
    panel.setAttribute('aria-labelledby','gmax-pricing-tab-'+panel.id);
  });
  list.classList.add('gmax-pricing-ready');
  return true;
}
function initGmaxPricingNavigation(){
  document.querySelectorAll('.pricing-tabs').forEach(list=>{
    const selected=list.querySelector('.pricing-tab.active')||list.querySelector('.pricing-tab');
    if(selected)selectGmaxPricingTab(list,selected);
  });
  if(window.gmaxPricingTabsBound)return;
  window.gmaxPricingTabsBound=true;
  document.addEventListener('click',event=>{
    const tab=event.target.closest('.pricing-tab');
    const list=tab?.closest('.pricing-tabs');
    if(list)selectGmaxPricingTab(list,tab);
  });
  document.addEventListener('keydown',event=>{
    const tab=event.target.closest('.pricing-tab');
    const list=tab?.closest('.pricing-tabs');
    if(!list||!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    const all=Array.from(list.querySelectorAll('.pricing-tab'));
    const mobile=window.matchMedia('(max-width: 800px)').matches;
    const tabs=mobile?all.filter(t=>t.classList.contains('active')).concat(all.filter(t=>t.classList.contains('gmax-pricing-upcoming'))):all;
    const index=tabs.indexOf(tab);
    if(index<0||!tabs.length)return;
    const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    event.preventDefault();
    // Focus only. Enter/Space activates the real button through its native click.
    tabs[next].focus();
  });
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
