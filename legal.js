import config from './site.config.js';
import { resolveLocale } from './i18n.js';

const KEY='paper-knights-locale';
let saved;
try { saved=localStorage.getItem(KEY); } catch { /* Storage can be unavailable in private contexts. */ }

function show(locale) {
  document.documentElement.lang=locale;
  document.querySelectorAll('.legal').forEach((article) => {
    article.hidden=article.lang!==locale;
    if(!article.hidden)document.title=article.dataset.title;
  });
  document.querySelectorAll('[data-locale]').forEach((button) => button.setAttribute('aria-pressed',String(button.dataset.locale===locale)));
}

document.querySelectorAll('[data-locale]').forEach((button) => button.addEventListener('click',() => {
  const locale=button.dataset.locale;
  try { localStorage.setItem(KEY,locale); } catch { /* Nonessential preference. */ }
  const url=new URL(location.href);url.searchParams.set('lang',locale);history.replaceState(null,'',url);
  show(locale);
}));
show(resolveLocale(new URL(location.href).searchParams.get('lang'),saved,navigator.language,config.defaultLocale));
