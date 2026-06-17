import trPatch, { fallbackWords as trFallback } from './languages/tr.js';
import tkPatch, { fallbackWords as tkFallback } from './languages/tk.js';
import faPatch, { fallbackWords as faFallback } from './languages/fa.js';
import kuPatch, { fallbackWords as kuFallback } from './languages/ku.js';
import ruPatch, { fallbackWords as ruFallback } from './languages/ru.js';
import dePatch, { fallbackWords as deFallback } from './languages/de.js';
import hiPatch, { fallbackWords as hiFallback } from './languages/hi.js';
import zhPatch, { fallbackWords as zhFallback } from './languages/zh.js';

export const languageFilePatches = {
  tr: trPatch,
  tk: tkPatch,
  fa: faPatch,
  ku: kuPatch,
  ru: ruPatch,
  de: dePatch,
  hi: hiPatch,
  zh: zhPatch,
};

export const fallbackLexicons = {
  tr: trFallback,
  tk: tkFallback,
  fa: faFallback,
  ku: kuFallback,
  ru: ruFallback,
  de: deFallback,
  hi: hiFallback,
  zh: zhFallback,
};

const keepOriginal = new Set(['app_name', 'pdf', 'excel', 'word']);

export function localizedFallbackLabel(lang, key) {
  if (keepOriginal.has(key)) return null;
  const lexicon = fallbackLexicons[lang];
  if (!lexicon) return null;
  const tokens = String(key || '').split('_').filter(Boolean);
  if (!tokens.length) return null;
  const translated = tokens.map((token) => lexicon[token] || '').filter(Boolean);
  if (translated.length < Math.ceil(tokens.length * 0.6)) return null;
  return translated.join(' ');
}
