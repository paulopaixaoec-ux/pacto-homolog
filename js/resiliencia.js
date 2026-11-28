/* PACTOX · resiliência (t104u) — erros amigáveis, log técnico protegido (pronto para o HIX SENTINEL), repetição com espera,
   chamadas únicas (sem duplicar), toasts sem repetição e pilha de navegação do "Voltar".
   Tudo local: NADA daqui sai do aparelho. Sem chaves, sem dados financeiros, sem rede. Chave nova de armazenamento: pactox:diag:v1 (log) e pactox:nav (Voltar).
   Os identificadores técnicos existentes (pacto82-*, pacto8:*, PACTO_CONFIG, pacto-api) NÃO são tocados. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PactoRes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- 1) redação: nada de token, senha, e-mail, telefone, documento ou texto livre no log ---------- */
  const SECRET_KEY = /pass|senha|token|secret|authorization|apikey|api_key|cookie|e-?mail|phone|telefone|fone|name|nome|cpf|cnpj|document|doc\b|sensitive|sens|body|payload|data|ficha|address|endereco|endereço|note|nota|reason|motivo|code|codigo|código|proof/i;
  function redact(v, depth = 0) {
    if (v == null) return v;
    if (typeof v === 'string') {
      return v
        .replace(/https?:\/\/[^\s"'<>)]+/gi, (u) => { try { const x = new URL(u); return x.pathname.length > 1 ? x.pathname : '[url]'; } catch { return '[url]'; } })
        .replace(/eyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]*/g, '[token]')
        .replace(/\bBearer\s+[\w.~+/=-]+/gi, 'Bearer [token]')
        .replace(/\b(apikey|api_key|access_token|refresh_token|authorization|password|senha|token|secret|code|proof)(["']?\s*[:=]\s*["']?)[^\s"',;&}]+/gi, '$1$2[oculto]')
        .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, (m) => m.slice(0, 8) + '…')
        .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[e-mail]')
        .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[documento]')
        .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[documento]')
        .replace(/\(?\+?\d[\d\s().-]{7,}\d/g, '[número]')
        .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[segredo]')
        .slice(0, 400);
    }
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    if (depth > 3) return '[…]';
    if (Array.isArray(v)) return v.slice(0, 10).map((x) => redact(x, depth + 1));
    if (typeof v === 'object') {
      const o = {}; Object.keys(v).slice(0, 20).forEach((k) => { o[k] = SECRET_KEY.test(k) ? '[oculto]' : redact(v[k], depth + 1); }); return o;
    }
    return String(typeof v);
  }

  /* ---------- 2) classificação e mensagens para a pessoa ---------- */
  const TECH = /TypeError|ReferenceError|SyntaxError|Load failed|Failed to fetch|NetworkError|network (request|connection)|AbortError|JWT|PGRST|SQLSTATE|postgres|supabase|Unexpected (token|end)|is not (a function|defined|an object)|undefined|ECONN|ETIMEDOUT|status code|\bat \S+:\d+|Falha ao ler|AuthRetryableFetchError|AuthApiError|AuthSessionMissing|violates|constraint|\bfetch\b|stack/i;
  const NET_MSG = /Load failed|Failed to fetch|NetworkError|network (request|connection)|connection (was )?(lost|reset)|timed? ?out|ECONNRESET|ETIMEDOUT|AuthRetryableFetchError|The Internet connection appears to be offline|offline/i;
  const AUTH_MSG = /JWT|expired|invalid.*token|not authenticated|401/i;
  const online = () => (typeof navigator === 'undefined' || navigator.onLine !== false);

  function isTransient(e) {
    if (!e) return false;
    const code = String(e.code || ''), msg = String(e.message || e.detail || ''), st = Number(e.httpStatus || e.status || 0);
    if (['LOCKED', 'UNAUTHENTICATED', 'EXPIRED', 'MFA_REQUIRED', 'MFA_ENROLL_REQUIRED', 'FORBIDDEN', 'VALIDATION', 'DUPLICATE_CONTACT', 'CONFLICT', 'BAD_CODE', 'RATE_LIMIT'].includes(code)) return false;
    if ([408, 425, 502, 503, 504].includes(st)) return true;
    if (code === 'NETWORK' || code === 'TIMEOUT') return true;
    if (e.name === 'TypeError' || e.name === 'AbortError' || e.name === 'AuthRetryableFetchError') return true;
    return NET_MSG.test(msg);
  }
  const looksTechnical = (m) => TECH.test(String(m || ''));
  const WHAT = { perfil: 'dados', contatos: 'contatos', acordos: 'acordos', 'unificações': 'acordos', 'histórico': 'dados', 'notificações': 'notificações', 'saída': 'dados' };

  /** { message, kind, retryable, key } — nunca devolve texto técnico. `ctx.what`: o que a pessoa tentava ('contatos', 'cadastro', …). */
  function friendly(e, ctx = {}) {
    const what = (WHAT[(e && e.what) || ctx.what] || (e && e.what) || ctx.what || 'dados');
    const code = String((e && e.code) || '');
    const write = !!ctx.write;
    let kind = 'unknown', message, retryable = false;
    if (code === 'LOCKED') { kind = 'locked'; message = 'Sessão bloqueada por inatividade. Digite sua senha para continuar.'; }
    else if (code === 'EXPIRED' || code === 'UNAUTHENTICATED') { kind = 'auth'; message = 'Sua sessão terminou. Entre novamente.'; }
    else if (isTransient(e) || !online()) {
      kind = online() ? 'network' : 'offline'; retryable = true;
      message = write
        ? (online() ? 'Não foi possível concluir agora. Seus dados continuam na tela. Tente novamente.' : 'Sem conexão com a internet. Seus dados continuam na tela. Tente novamente quando voltar.')
        : (online() ? `Não foi possível atualizar seus ${what}.` : `Sem conexão com a internet. Não foi possível atualizar seus ${what}.`);
    } else if (e && e.message && !looksTechnical(e.message)) {
      kind = code === 'DUPLICATE_CONTACT' ? 'duplicate' : (code === 'VALIDATION' ? 'validation' : 'server'); message = String(e.message);
    } else {
      kind = 'server'; retryable = true;
      message = write ? 'Não foi possível salvar agora. Seus dados continuam na tela. Tente novamente.' : `Não foi possível atualizar seus ${what}.`;
    }
    return { message, kind, retryable, key: kind + ':' + what + ':' + (write ? 'w' : 'r') };
  }

  /* ---------- 3) log técnico protegido (local; interface estável para o futuro HIX SENTINEL) ---------- */
  const DIAG_KEY = 'pactox:diag:v1', DIAG_MAX = 60;
  function createLog({ storage, max = DIAG_MAX, nowFn = () => Date.now(), env = () => ({}) } = {}) {
    let mem = []; const st = storage === undefined ? (function () { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } })() : storage;
    const load = () => { if (!st) return mem; try { const r = JSON.parse(st.getItem(DIAG_KEY) || '[]'); return Array.isArray(r) ? r : []; } catch { return []; } };
    const save = (a) => { mem = a; if (st) { try { st.setItem(DIAG_KEY, JSON.stringify(a)); } catch {} } };
    const sentinel = {
      name: 'HIX SENTINEL', schema: 'hix-sentinel/log@1', enabled: false, sink: null,
      /** futuro: o app liga um receptor LOCAL; este módulo nunca envia nada pela rede. Só vale com enabled=true (exige autorização expressa). */
      connect(fn) { this.sink = typeof fn === 'function' ? fn : null; },
      disconnect() { this.sink = null; this.enabled = false; },
    };
    function add(kind, e, ctx = {}) {
      try {
        const en = env() || {};
        const entry = {
          t: new Date(nowFn()).toISOString(), k: String(kind).slice(0, 24), code: String((e && e.code) || (e && e.name) || '').slice(0, 24),
          op: String(ctx.op || ctx.what || '').slice(0, 40), status: Number((e && (e.httpStatus || e.status)) || 0) || undefined,
          msg: redact(String((e && (e.detail || e.message)) || e || '')), online: en.online, vis: en.vis, route: en.route, n: 1,
        };
        const a = load(); const last = a[a.length - 1];
        if (last && last.k === entry.k && last.code === entry.code && last.op === entry.op && last.msg === entry.msg && Date.parse(entry.t) - Date.parse(last.t) < 10000) { last.n = (last.n || 1) + 1; last.t = entry.t; }
        else a.push(entry);
        save(a.slice(-max));
        if (sentinel.enabled && sentinel.sink) { try { sentinel.sink({ ...entry }); } catch {} }
        return entry;
      } catch { return null; }
    }
    return {
      add, list: () => load().slice(), clear: () => save([]), sentinel,
      /** exportação para diagnóstico: já redigida, sem credenciais nem dados pessoais */
      export: (app = {}) => ({ schema: sentinel.schema, app: 'PACTOX', version: app.version || '', entries: load() }),
    };
  }

  /* ---------- 4) repetição com espera crescente (só para o que é seguro repetir) ---------- */
  const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function waitOnline(maxMs = 15000) {
    if (online() || typeof window === 'undefined') return Promise.resolve();
    return new Promise((res) => { let t; const on = () => { clearTimeout(t); window.removeEventListener('online', on); res(); }; window.addEventListener('online', on); t = setTimeout(on, maxMs); });
  }
  async function retry(fn, { tries = 3, delays = [700, 2000, 5000], shouldRetry = isTransient, sleep = defaultSleep, onRetry, jitter = true, waitForOnline = false } = {}) {
    let last;
    for (let i = 0; i < tries; i++) {
      try { return await fn(i); } catch (e) {
        last = e;
        if (i >= tries - 1 || !shouldRetry(e)) throw e;
        if (onRetry) { try { await onRetry(e, i); } catch (e2) { throw e2; } }
        const base = delays[Math.min(i, delays.length - 1)] || 0;
        await sleep(jitter && base ? Math.round(base * (0.8 + Math.random() * 0.4)) : base);
        if (waitForOnline) await waitOnline();
      }
    }
    throw last;
  }
  /** várias chamadas ao mesmo tempo viram UMA (as que chegam durante o voo recebem a mesma promessa); `trailing`: se chegou pedido durante o voo, roda mais uma vez depois */
  function coalesce(fn, { trailing = true } = {}) {
    let p = null, again = false;
    function run(...a) {
      if (p) { again = true; return p; }
      p = (async () => { try { return await fn(...a); } finally { p = null; if (again && trailing) { again = false; Promise.resolve().then(() => run(...a)).catch(() => {}); } else again = false; } })();
      return p;
    }
    run.pending = () => !!p;
    return run;
  }

  /* ---------- 5) toasts sem repetição ---------- */
  function createToastGate({ nowFn = () => Date.now(), windowMs = { err: 8000, ok: 2500 } } = {}) {
    const seen = new Map();
    return {
      /** true = mostrar; false = igual a um que acabou de aparecer */
      allow(key, kind = 'ok') { const t = nowFn(); const w = windowMs[kind] ?? 3000; const last = seen.get(key); if (last != null && t - last < w) return false; seen.set(key, t); if (seen.size > 50) { for (const [k, v] of seen) if (t - v > 60000) seen.delete(k); } return true; },
      reset() { seen.clear(); },
    };
  }

  /* ---------- 6) Voltar: pilha de navegação (origem) com fallback para a tela "pai" ---------- */
  function createNav({ storage, key = 'pactox:nav', max = 40 } = {}) {
    const st = storage === undefined ? (function () { try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch { return null; } })() : storage;
    let stack = []; try { stack = st ? JSON.parse(st.getItem(key) || '[]') : []; if (!Array.isArray(stack)) stack = []; } catch { stack = []; }
    const persist = () => { if (st) { try { st.setItem(key, JSON.stringify(stack)); } catch {} } };
    return {
      /** chame a cada tela exibida */
      visit(hash) {
        if (!hash) return; const top = stack[stack.length - 1];
        if (top === hash) return;
        if (stack.length >= 2 && stack[stack.length - 2] === hash) stack.pop(); // voltou por outro caminho (botão do aparelho): acompanha
        else { stack.push(hash); if (stack.length > max) stack.splice(0, stack.length - max); }
        persist();
      },
      /** para onde "Voltar" leva a partir de `hash`: a tela de origem; sem origem, o fallback */
      target(hash, fallback) {
        const i = stack.lastIndexOf(hash); const prev = i > 0 ? stack[i - 1] : null;
        return prev && prev !== hash ? prev : fallback;
      },
      pop(hash) { const i = stack.lastIndexOf(hash); if (i >= 0) stack.splice(i); persist(); },
      get size() { return stack.length; }, snapshot: () => stack.slice(), clear() { stack = []; persist(); },
    };
  }
  const PAGE_PARENT = {
    acordo: '#/acordos', novo: '#/acordos', unificar: '#/negociacoes', pagamentos: '#/mais', projecoes: '#/mais', notificacoes: '#/inicio', perfil: '#/mais',
    clientes: '#/inicio', cliente: '#/clientes', assistente: '#/mais', studio: '#/mais', areas: '#/mais', experiencia: '#/mais', orcamento: '#/clientes', agenda: '#/inicio',
  };
  const ROOT_PAGES = ['inicio', 'acordos', 'calendario', 'negociacoes', 'mais'];

  /* ---------- 7) toque duplo: ignora a 2ª ativação do mesmo botão de ação em poucos instantes ---------- */
  function installDoubleTapGuard(doc, { ms = 650, nowFn = () => Date.now() } = {}) {
    if (!doc || !doc.addEventListener) return () => {};
    const h = (ev) => {
      const b = ev.target && ev.target.closest && ev.target.closest('button.btn, button[type=submit]');
      if (!b || b.disabled || b.hasAttribute('data-repeat')) return;
      const t = nowFn(); const last = Number(b.dataset.tapAt || 0);
      if (last && t - last < ms) { ev.stopImmediatePropagation(); ev.preventDefault(); return; }
      b.dataset.tapAt = String(t);
    };
    doc.addEventListener('click', h, true);
    return () => doc.removeEventListener('click', h, true);
  }

  const uuid = () => { try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch {} return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); };
  const diagEnv = () => ({ online: online(), vis: typeof document !== 'undefined' ? document.visibilityState : undefined, route: typeof location !== 'undefined' ? String(location.hash || '').split('/').slice(0, 2).join('/') : undefined });

  const log = createLog({ env: diagEnv });
  return { redact, isTransient, looksTechnical, friendly, createLog, log, retry, waitOnline, coalesce, createToastGate, createNav, PAGE_PARENT, ROOT_PAGES, installDoubleTapGuard, uuid, online };
});
