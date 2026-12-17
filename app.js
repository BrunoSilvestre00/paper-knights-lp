import config from './site.config.js';
import { translations, resolveLocale } from './i18n.js';
import { realms, characters } from './game-data.js';
import { platformIcons } from './platform-icons.js';

const $ = (selector) => document.querySelector(selector);
let savedLocale;
try { savedLocale = localStorage.getItem('paper-knights-locale'); } catch { /* Storage can be unavailable in private contexts. */ }
let locale = resolveLocale(new URL(location.href).searchParams.get('lang'),savedLocale,navigator.language,config.defaultLocale);
let selectedWorld = 0;
let selectedRole = 'tank';

// Each card's art has its own ribbon and badge slot: [x, y, width, height] as fractions, from the game.
function place(element,[x,y,width,height]) {
  Object.assign(element.style,{left:`${x*100}%`,top:`${y*100}%`,width:`${width*100}%`,height:`${height*100}%`});
}

function renderRealms() {
  const visible = realms.filter((realm) => realm.world === selectedWorld);
  $('#realms-track').replaceChildren(...visible.map((realm) => {
    const article = document.createElement('article');
    article.className = 'realm-card';
    const art = document.createElement('img');
    art.src = `./assets/realms/${realm.id}.webp`;art.alt = '';art.loading='lazy';art.width=700;art.height=536;
    const badge = document.createElement('img');
    badge.className='realm-badge';badge.src=`./assets/badges/${realm.id}.webp`;badge.alt='';badge.loading='lazy';badge.width=233;badge.height=250;
    const title = document.createElement('h3');title.textContent=realm.names[locale];
    place(badge,realm.badge);place(title,realm.title);
    // Two-line names shrink with the ribbon's height, as in the game (height in % of the card's width).
    if(title.textContent.includes('\n'))title.style.fontSize=`${Math.min(6,realm.title[3]*76.6*.36)}cqw`;
    article.append(art,badge,title);
    return article;
  }));
  $('#realm-panel').setAttribute('aria-labelledby',`world-tab-${selectedWorld}`);
  document.querySelectorAll('[data-world]').forEach((button) => {
    const active=Number(button.dataset.world)===selectedWorld;
    button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
  });
  syncCarousel();
}

// Realms carousel: native scrolling (touch, trackpad, arrow keys) plus buttons that move one full page.
function carousel() {
  const track=$('#realms-track');
  const cards=track.children;
  const step=cards.length>1?cards[1].offsetLeft-cards[0].offsetLeft:track.clientWidth;
  const perPage=Math.max(1,Math.round(track.clientWidth/step));
  const pages=Math.ceil(cards.length/perPage);
  const end=track.scrollWidth-track.clientWidth;
  const page=track.scrollLeft>=end-4?pages-1:Math.min(pages-1,Math.round(track.scrollLeft/(step*perPage)));
  return {track,step,perPage,pages,page};
}
function syncCarousel() {
  const {pages,page}=carousel();
  const dots=$('#realms-dots');
  if(dots.children.length!==pages)dots.replaceChildren(...Array.from({length:pages},() => document.createElement('span')));
  [...dots.children].forEach((dot,index) => dot.classList.toggle('is-active',index===page));
  // aria-disabled keeps the keyboard focus on the button at either end.
  $('#realms-prev').setAttribute('aria-disabled',String(page===0));
  $('#realms-next').setAttribute('aria-disabled',String(page===pages-1));
}
function moveCarousel(direction) {
  const {track,step,perPage,pages,page}=carousel();
  const target=Math.max(0,Math.min(pages-1,page+direction));
  track.scrollTo({left:target*step*perPage,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}

function renderCharacters() {
  const visible=characters.filter((entry) => entry.role===selectedRole && !entry.id.startsWith('default_')).slice(0,6);
  $('#character-grid').replaceChildren(...visible.map((entry) => {
    const article=document.createElement('article');article.className='character-card';
    const image=document.createElement('img');image.src=`./assets/characters/${entry.id}.webp`;image.alt='';image.loading='lazy';image.width=300;image.height=420;
    const name=document.createElement('h3');name.textContent=entry.names[locale];
    article.append(image,name);return article;
  }));
  $('#role-description').textContent=translations[locale][selectedRole+'Description'];
  $('#character-panel').setAttribute('aria-labelledby',`role-tab-${selectedRole}`);
  document.querySelectorAll('[data-role]').forEach((button) => {
    const active=button.dataset.role===selectedRole;
    button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
  });
}

function renderStores() {
  $('#store-links').replaceChildren(...Object.entries({steam:'Steam',itch:'itch.io',play:'Google Play'}).map(([id,name]) => {
    const value=config.stores[id];
    const url=typeof value==='string' && /^https:\/\//i.test(value)?value:'';
    const element=document.createElement(url?'a':'div');element.className='store-button';
    if(url){element.href=url;element.target='_blank';element.rel='noopener noreferrer';}
    else {element.setAttribute('aria-disabled','true');}
    element.innerHTML=platformIcons[id];
    const label=document.createElement('span');
    const title=document.createElement('strong');title.textContent=name;
    const status=document.createElement('small');status.textContent=translations[locale][url?'storeAction':'soon'];
    label.append(title,status);element.append(label);return element;
  }));
}

function setLocale(next,{updateUrl=true}={}) {
  locale=next;
  document.documentElement.lang=locale;
  document.title=translations[locale].pageTitle;
  document.querySelector('meta[name=description]').content=translations[locale].metaDescription;
  document.querySelector('meta[property="og:title"]').content=translations[locale].pageTitle;
  document.querySelector('meta[property="og:description"]').content=translations[locale].metaDescription;
  document.querySelector('meta[property="og:locale"]').content=locale.replace('-','_');
  document.querySelectorAll('[data-i18n]').forEach((element) => { element.textContent=translations[locale][element.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-aria]').forEach((element) => { element.setAttribute('aria-label',translations[locale][element.dataset.i18nAria]); });
  document.querySelectorAll('[data-locale]').forEach((button) => button.setAttribute('aria-pressed',String(button.dataset.locale===locale)));
  renderRealms();renderCharacters();renderStores();
  try { localStorage.setItem('paper-knights-locale',locale); } catch { /* Nonessential preference. */ }
  if(updateUrl){const url=new URL(location.href);url.searchParams.set('lang',locale);history.replaceState(null,'',url);}
}

function keyboardTabs(selector,callback) {
  const tabs=[...document.querySelectorAll(selector)];
  tabs.forEach((button,index) => button.addEventListener('keydown',(event) => {
    let next=index;
    if(event.key==='ArrowRight')next=(index+1)%tabs.length;
    else if(event.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=tabs.length-1;
    else return;
    event.preventDefault();callback(tabs[next]);tabs[next].focus();
  }));
}

document.querySelectorAll('[data-locale]').forEach((button) => button.addEventListener('click',() => setLocale(button.dataset.locale)));
function selectWorld(button){selectedWorld=Number(button.dataset.world);$('#realms-track').scrollTo({left:0,behavior:'instant'});renderRealms();}
function selectRole(button){selectedRole=button.dataset.role;renderCharacters();}
document.querySelectorAll('[data-world]').forEach((button) => button.addEventListener('click',() => selectWorld(button)));
document.querySelectorAll('[data-role]').forEach((button) => button.addEventListener('click',() => selectRole(button)));
keyboardTabs('[data-world]',selectWorld);keyboardTabs('[data-role]',selectRole);
$('#realms-prev').addEventListener('click',() => moveCarousel(-1));
$('#realms-next').addEventListener('click',() => moveCarousel(1));
$('#realms-track').addEventListener('scroll',syncCarousel,{passive:true});
window.addEventListener('resize',syncCarousel);
$('#year').textContent=String(new Date().getFullYear());
// YouTube only loads after the click; without JavaScript the cover is a plain link to the video.
function startTeaser(event){
  const cover=$('#play-teaser');
  if(event.currentTarget===cover)event.preventDefault();
  if(!cover)return;
  const player=document.createElement('iframe');
  player.src='https://www.youtube-nocookie.com/embed/7-XAPHKuKpM?autoplay=1&rel=0&playsinline=1';
  player.title=translations[locale].teaserLabel;
  player.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
  player.allowFullscreen=true;
  player.referrerPolicy='strict-origin-when-cross-origin';
  cover.replaceWith(player);player.focus({preventScroll:true});
}
$('#play-teaser').addEventListener('click',startTeaser);
$('#watch').addEventListener('click',startTeaser);
const menuToggle=$('.nav-toggle');
function toggleMenu(open){menuToggle.setAttribute('aria-expanded',String(open));$('.nav-links').classList.toggle('is-open',open);}
menuToggle.addEventListener('click',() => toggleMenu(menuToggle.getAttribute('aria-expanded')!=='true'));
document.querySelectorAll('.nav-links a').forEach(link => link.addEventListener('click',() => toggleMenu(false)));
document.addEventListener('keydown',event => {if(event.key==='Escape' && menuToggle.getAttribute('aria-expanded')==='true'){toggleMenu(false);menuToggle.focus();}});
setLocale(locale,{updateUrl:false});
