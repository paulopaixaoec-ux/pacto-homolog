/* PACTOX · identificação de dispositivo a partir do user-agent (só leitura; nada é guardado). Puro: sem rede, sem DOM, sem armazenamento.
   Entrada: texto do user-agent que o Supabase Auth JÁ registra na sessão (ou o do próprio navegador). Saída: tipo, sistema, navegador, ícone e rótulos prontos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PactoDevice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KIND = { phone: { label: 'Celular', icon: 'phone' }, tablet: { label: 'Tablet', icon: 'tablet' }, computer: { label: 'Computador', icon: 'laptop' }, unknown: { label: 'Dispositivo', icon: 'laptop' } };
  function osOf(ua) {
    let m;
    if ((m = /(?:iPhone|iPad|iPod).*?OS (\d+)[_.]?(\d+)?/i.exec(ua))) return { os: 'iOS ' + m[1], family: 'ios' };
    if ((m = /Android[ /]?(\d+(?:\.\d+)?)?/i.exec(ua))) return { os: 'Android' + (m[1] ? ' ' + m[1].split('.')[0] : ''), family: 'android' };
    if (/CrOS/i.test(ua)) return { os: 'ChromeOS', family: 'cros' };
    if (/Windows NT 10/i.test(ua)) return { os: 'Windows 10/11', family: 'windows' };
    if (/Windows NT 6\.[23]/i.test(ua)) return { os: 'Windows 8', family: 'windows' };
    if (/Windows/i.test(ua)) return { os: 'Windows', family: 'windows' };
    if (/Mac OS X|Macintosh/i.test(ua)) return { os: 'macOS', family: 'mac' };
    if (/Linux|X11/i.test(ua)) return { os: 'Linux', family: 'linux' };
    return { os: '', family: '' };
  }
  function browserOf(ua) {
    if (/EdgiOS|EdgA|Edg\//i.test(ua)) return 'Edge';
    if (/OPR\/|OPiOS|Opera/i.test(ua)) return 'Opera';
    if (/SamsungBrowser/i.test(ua)) return 'Samsung Internet';
    if (/FxiOS|Firefox\//i.test(ua)) return 'Firefox';
    if (/CriOS|Chrome\/|Chromium/i.test(ua)) return 'Chrome';
    if (/Safari\//i.test(ua) && /Version\/|iPhone|iPad|Macintosh/i.test(ua)) return 'Safari';
    if (/AppleWebKit/i.test(ua)) return 'Safari'; // app instalado na tela inicial (PWA) no iOS não traz "Safari/"
    return '';
  }
  /** parse(ua) → { kind, kindLabel, icon, device, os, browser, title, detail } ; user-agent vazio ou desconhecido vira "Dispositivo desconhecido". */
  function parse(ua) {
    ua = String(ua == null ? '' : ua).slice(0, 400);
    const { os, family } = osOf(ua), browser = browserOf(ua);
    let kind = 'unknown', device = '';
    if (/iPad/i.test(ua) || (family === 'android' && !/Mobile/i.test(ua)) || /Tablet/i.test(ua)) { kind = 'tablet'; device = /iPad/i.test(ua) ? 'iPad' : 'Tablet Android'; }
    else if (/iPhone|iPod/i.test(ua)) { kind = 'phone'; device = 'iPhone'; }
    else if (family === 'android') { kind = 'phone'; device = 'Celular Android'; }
    else if (family === 'windows') { kind = 'computer'; device = 'PC com Windows'; }
    else if (family === 'mac') { kind = 'computer'; device = 'Mac'; }
    else if (family === 'cros') { kind = 'computer'; device = 'Chromebook'; }
    else if (family === 'linux') { kind = 'computer'; device = 'Computador Linux'; }
    const k = KIND[kind];
    const title = device || 'Dispositivo desconhecido';
    const detail = [os, browser].filter(Boolean).join(' · ');
    return { kind, kindLabel: k.label, icon: k.icon, device: device || '', os, browser, title, detail: detail || 'Sistema e navegador não identificados' };
  }
  return { parse };
});
