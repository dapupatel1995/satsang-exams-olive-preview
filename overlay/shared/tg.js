/* Telegram Mini App glue: theme, header colours, swipes, back button, haptics.
   Works as a normal web page too when opened outside Telegram. */
(function(){
const tg=window.Telegram&&window.Telegram.WebApp;
const inTg=!!(tg&&tg.initData);
const has=v=>inTg&&tg.isVersionAtLeast(v);
const root=document.documentElement;
// Native custom header colours require Telegram 6.9 or newer.
root.dataset.theme='light';
function colors(){
  const cream='#f6f1e9';
  if(has('6.9'))try{tg.setHeaderColor(cream)}catch(e){}
  if(has('6.1'))try{tg.setBackgroundColor(cream)}catch(e){}
  if(has('7.10'))try{tg.setBottomBarColor(cream)}catch(e){}
}
if(inTg){
  root.classList.add('in-tg');
  tg.ready();tg.expand();colors();
  if(has('7.7'))tg.disableVerticalSwipes();
  tg.onEvent('themeChanged',colors);
  /* Fullscreen on phones (Bot API 8.0+), whatever way the app was opened. Desktop keeps the normal window. */
  const phone=/^(ios|android|android_x)$/.test(tg.platform||'');
  function insets(){
    const set=(n,o)=>{if(!o)return;['top','bottom','left','right'].forEach(k=>root.style.setProperty('--tg-'+n+'-inset-'+k,(o[k]||0)+'px'))};
    set('safe-area',tg.safeAreaInset);set('content-safe-area',tg.contentSafeAreaInset);
    root.classList.toggle('tg-full',!!tg.isFullscreen);
    /* Telegram normally draws Close/Back and its menu over the top of a fullscreen app.
       If it ever doesn't (no content inset reported), show our own small close button. */
    const need=!!tg.isFullscreen&&!((tg.contentSafeAreaInset||{}).top>0);
    let x=document.getElementById('tgx');
    if(need&&!x&&document.body){
      x=document.createElement('button');x.id='tgx';x.type='button';x.setAttribute('aria-label','Close app');x.textContent='\u2715';
      x.style.cssText='position:fixed;z-index:99;right:max(10px,var(--sr));top:calc(var(--tg-safe-area-inset-top,0px) + 8px);width:36px;height:36px;border-radius:50%;border:0;background:color-mix(in srgb,var(--ink) 12%,transparent);color:var(--ink);font-size:16px;font-weight:700';
      x.onclick=()=>{try{tg.close()}catch(e){}};document.body.appendChild(x);
    }
    if(x)x.hidden=!need;
    root.style.setProperty('--tgx-pad',need?'52px':'0px');
  }
  if(has('8.0')){
    insets();
    ['safeAreaChanged','contentSafeAreaChanged','fullscreenChanged','viewportChanged'].forEach(e=>tg.onEvent(e,insets));
    tg.onEvent('fullscreenFailed',()=>{try{tg.expand()}catch(e){}});
    /* Ask again whenever we might have dropped out of fullscreen: on load, a moment later,
       when the app comes back from being minimised, when it's shown again, and on the first tap. */
    const goFull=()=>{if(phone&&!tg.isFullscreen&&tg.isActive!==false){try{tg.requestFullscreen()}catch(e){}}};
    goFull();setTimeout(goFull,400);
    tg.onEvent('activated',()=>setTimeout(goFull,150));
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(goFull,150)});
    document.addEventListener('pointerdown',goFull,{capture:true,passive:true});
  }
}
let backFn=null;
window.App={
  tg:inTg?tg:null,inTg,
  user:inTg&&tg.initDataUnsafe?tg.initDataUnsafe.user||null:null,
  /* the ?startapp= value of the t.me link that opened the app, e.g. 'daily' */
  startParam:(inTg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||new URLSearchParams(location.search).get('tgWebAppStartParam')||'',
  haptic(kind){
    if(has('6.1')){try{const h=tg.HapticFeedback;kind==='sel'?h.selectionChanged():kind==='ok'?h.notificationOccurred('success'):kind==='bad'?h.notificationOccurred('error'):h.impactOccurred(kind||'light')}catch(e){}return}
    try{navigator.vibrate&&navigator.vibrate(kind==='bad'?[10,40,10]:kind==='sel'?8:15)}catch(e){}
  },
  /* Show Telegram's back button (or nothing outside Telegram; pages draw their own). href: a URL or a function to run. */
  back(href){
    if(!has('6.1'))return false;
    if(backFn)tg.BackButton.offClick(backFn);
    backFn=typeof href==='function'?href:()=>{location.href=href};tg.BackButton.onClick(backFn);tg.BackButton.show();return true
  },
  noBack(){if(has('6.1'))tg.BackButton.hide()}
};
})();
