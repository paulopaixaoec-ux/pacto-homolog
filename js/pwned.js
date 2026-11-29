/* PACTOX · checagem de senha vazada (Pwned Passwords, k-anonymity) + lista local de contingência.
   PRIVACIDADE (regras fixas):
   - a senha NUNCA sai do aparelho; o SHA-1 é calculado aqui (WebCrypto) e só os 5 PRIMEIROS caracteres do hash vão para
     api.pwnedpasswords.com/range/<prefixo> (GET, sem corpo, sem cookies, sem referrer, com Add-Padding: true);
   - o sufixo é comparado AQUI, no aparelho; nem o hash completo nem o sufixo saem;
   - nada disso é gravado em log, armazenamento, monitoramento (HIX SENTINEL) ou enviado a IA: o resultado devolvido
     contém só { status, source, degraded } — nunca a senha, o hash ou o sufixo;
   - se a consulta falhar, demorar mais de 3 s ou voltar malformada, vale a lista local (só hashes truncados). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./pwned-local.js'));
  else root.PactoPwned = factory(root.PactoPwnedLocal);
})(typeof self !== 'undefined' ? self : this, function (LOCAL) {
  'use strict';
  const RANGE_URL = 'https://api.pwnedpasswords.com/range/';
  const TIMEOUT_MS = 3000;
  const MAX_BODY = 400000; // a resposta com padding tem ~1–2 mil linhas (~60 KB); acima disso é suspeita

  function getSubtle() {
    if (typeof crypto !== 'undefined' && crypto.subtle) return crypto.subtle;
    if (typeof require === 'function') { try { return require('node:crypto').webcrypto.subtle; } catch { /* sem WebCrypto */ } }
    throw new Error('WebCrypto indisponível');
  }
  /** SHA-1 em hexadecimal maiúsculo (formato do Pwned Passwords). Uso interno: o valor não é exportado nem registrado. */
  async function sha1Hex(text) {
    const buf = await getSubtle().digest('SHA-1', new TextEncoder().encode(String(text)));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  /** Procura o sufixo (35 hex) na resposta "SUFIXO:CONTAGEM". Linhas de preenchimento (contagem 0) não contam. Devolve a contagem, ou -1 se a resposta for inválida. */
  function parseRange(text, suffix) {
    if (typeof text !== 'string' || text.length > MAX_BODY) return -1;
    let valid = 0, found = 0;
    for (const raw of text.split('\n')) {
      const line = raw.trim(); if (!line) continue;
      const m = /^([0-9A-F]{35}):(\d{1,12})$/i.exec(line);
      if (!m) return -1; // qualquer linha fora do formato: resposta adulterada ou quebrada
      valid++;
      if (m[1].toUpperCase() === suffix) found = Math.max(found, Number(m[2]));
    }
    return valid ? found : -1;
  }

  function withTimeout(promise, ms, onTimeout) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { try { onTimeout && onTimeout(); } catch {} reject(new Error('timeout')); }, ms);
      promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
  }

  /** Consulta o Pwned Passwords. Devolve { found, count }. Lança em falha de rede/tempo/resposta inválida. */
  async function queryApi(hash, { fetchImpl, timeoutMs = TIMEOUT_MS } = {}) {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!f) throw new Error('sem fetch');
    const prefix = hash.slice(0, 5), suffix = hash.slice(5);
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const res = await withTimeout(Promise.resolve().then(() => f(RANGE_URL + prefix, {
      method: 'GET', headers: { 'Add-Padding': 'true' }, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors',
      ...(ctl ? { signal: ctl.signal } : {}),
    })), timeoutMs, () => ctl && ctl.abort());
    if (!res || !res.ok) throw new Error('http');
    const text = await withTimeout(Promise.resolve(res.text()), timeoutMs, () => ctl && ctl.abort());
    const count = parseRange(text, suffix);
    if (count < 0) throw new Error('resposta inválida');
    return { found: count > 0, count };
  }

  let localBytes = null;
  function localTable(local) {
    if (local !== LOCAL) return decode(local);
    if (!localBytes) localBytes = decode(local);
    return localBytes;
  }
  function decode(local) {
    if (!local || !local.b64) return new Uint8Array(0);
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(local.b64, 'base64'));
    const bin = atob(local.b64); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
  }
  /** Busca binária da senha (em minúsculas) na lista local de hashes truncados. */
  async function inLocalList(password, local = LOCAL) {
    const tbl = localTable(local); const w = (local && local.bytes) || 5; if (!tbl.length) return false;
    const h = await sha1Hex(String(password).toLowerCase());
    const key = []; for (let i = 0; i < w; i++) key.push(parseInt(h.substr(i * 2, 2), 16));
    let lo = 0, hi = tbl.length / w - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1; let c = 0;
      for (let i = 0; i < w && !c; i++) c = tbl[mid * w + i] - key[i];
      if (c === 0) return true; if (c < 0) lo = mid + 1; else hi = mid - 1;
    }
    return false;
  }

  /** Resultado: { status: 'compromised' | 'ok', source: 'local' | 'api', degraded: boolean }.
      degraded = a consulta online não respondeu e só a lista local valeu. Nunca inclui senha, hash ou sufixo. */
  async function check(password, opts = {}) {
    const pw = String(password == null ? '' : password);
    const local = opts.local === undefined ? LOCAL : opts.local;
    if (await inLocalList(pw, local)) return { status: 'compromised', source: 'local', degraded: false };
    let hash = null;
    try { hash = await sha1Hex(pw); } catch { return { status: 'ok', source: 'local', degraded: true }; }
    try {
      const r = await queryApi(hash, opts);
      return { status: r.found ? 'compromised' : 'ok', source: 'api', degraded: false };
    } catch {
      return { status: 'ok', source: 'local', degraded: true }; // contingência: a lista local já foi consultada acima
    } finally { hash = null; }
  }

  /** Remove de um texto qualquer coisa que pareça segredo: hash SHA-1/256, JWT, Bearer, chaves sb_, e as senhas indicadas. Uso: toda mensagem que possa ir a log. */
  function redact(value, secrets = []) {
    let s = typeof value === 'string' ? value : (() => { try { return JSON.stringify(value); } catch { return String(value); } })();
    if (s == null) return '';
    for (const x of secrets) if (x && String(x).length >= 4) s = s.split(String(x)).join('[removido]');
    s = s.replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, '[token removido]')
      .replace(/Bearer\s+[A-Za-z0-9._~+\/-]+=*/gi, 'Bearer [removido]')
      .replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, '[chave removida]')
      .replace(/\b[A-Fa-f0-9]{32,64}\b/g, '[hash removido]')
      .replace(/("?(?:password|current_password|senha|refresh_token|access_token|token|nonce|apikey|authorization)"?\s*[:=]\s*)("[^"]*"|[^\s,;&}]+)/gi, '$1"[removido]"');
    return s;
  }

  return { check, inLocalList, queryApi, parseRange, sha1Hex, redact, RANGE_URL, TIMEOUT_MS };
});
