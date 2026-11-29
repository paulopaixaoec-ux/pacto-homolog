/* PACTOX · PX LINK (Convites e conexões) · interface (NB-31/32).
   · Tela NEUTRA do convidado: só mostra o propósito do PACTOX. Abrir o link (GET, pré-visualização do WhatsApp ou robô) nunca consome nada:
     o token fica no fragmento da URL, é guardado só na aba (sessionStorage) e só viaja num POST autenticado, depois de um toque da pessoa.
   · Compartilhar: Web Share API no celular, com wa.me (WhatsApp) e mailto como alternativas. Mensagem institucional sem valores nem dados.
   · Primeiro cadastro: "Como podemos ajudar você?" (7 cartões, múltipla escolha) + apresentação de 4 telas. Nunca a cada login.
   Só desenha o que o servidor liberou (flags pxlink/onboarding desligadas = nada aparece). Renderização só por DOM (sem innerHTML). */
(function (root) {
  'use strict';
  const U = root.UI, P = root.PxLink; if (!U || !P) return;
  const { h, s, icon } = U;
  const KEY = 'pacto8:pxl:invite', TOK = 'pacto8:pxl:tok:';
  const ST = { host: null, status: null, statusFor: null, onb: null, onbFor: null, phase: null, step: 0, replay: false, goals: new Set(), rec: null, busy: false, err: '',
    el: null, view: 'start', signupAllowed: false, inv: {}, invLoading: {}, mineChecked: null, redeemErr: null, prevFocus: null, running: false };
  const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} }, del: (k) => { try { sessionStorage.removeItem(k); } catch {} } };
  const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const api = () => ST.host && ST.host.api && typeof ST.host.api.pxlink === 'function' ? ST.host.api : null;
  const meId = () => ST.host && ST.host.me && ST.host.me() && ST.host.me().id;

  /* ---------- token do convite recebido: capturado do fragmento ANTES de qualquer coisa e tirado da barra de endereço ---------- */
  function capture() {
    const t = P.parseInviteHash(root.location.hash);
    if (!t) return false;
    ss.set(KEY, JSON.stringify({ t, at: Date.now() }));
    try { root.history.replaceState(null, '', root.location.pathname + root.location.search); } catch {}
    return true;
  }
  function pending() { try { const o = JSON.parse(ss.get(KEY) || 'null'); if (o && P.TOKEN_RE.test(o.t) && Date.now() - o.at < 6 * 3600e3) return o.t; } catch {} ss.del(KEY); return null; }
  const clearPending = () => ss.del(KEY);
  capture();
  root.addEventListener('hashchange', () => { if (capture()) { ST.view = 'start'; ST.redeemErr = null; ST.dismissedInvite = false; ST.mineChecked = null; ST.host && ST.host.render && ST.host.render(); tick(); } });

  /* ---------- servidor ---------- */
  async function ensureStatus() {
    const a = api(), uid = meId(); if (!a || !uid) return { link: false, onboarding: false };
    if (ST.status && ST.statusFor === uid) return ST.status;
    try { ST.status = await a.pxlink('pxlink.status', {}); } catch { ST.status = { link: false, onboarding: false }; }
    ST.statusFor = uid; return ST.status;
  }
  async function loadOnb() {
    const a = api(), uid = meId(); if (!a || !uid) return null;
    if (ST.onb && ST.onbFor === uid) return ST.onb;
    try { ST.onb = await a.pxlink('onboarding.get', {}); } catch { ST.onb = null; }
    ST.onbFor = uid; return ST.onb;
  }
  const dt = (v) => (v ? new Date(v).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }) : '');

  /* ====================================================================================================
     1) TELA NEUTRA DO CONVIDADO (sem login) — nunca mostra dados da proposta, do proponente ou de valores
     ==================================================================================================== */
  function pwaTips() {
    const col = (title, steps) => h('div', { class: 'pxl-pwa-col' }, h('b', { text: title }), h('ol', null, steps.map((x) => h('li', { text: x }))));
    return h('details', { class: 'pxl-pwa' }, h('summary', null, icon('download', 16), h('span', { text: 'Instalar o PACTOX no celular (opcional)' })),
      h('div', { class: 'pxl-pwa-body' }, col('iPhone', P.PWA.ios), col('Android', P.PWA.android), h('p', { class: 'small muted', text: P.PWA.note })));
  }
  function landing() {
    if (!pending() || (ST.host && ST.host.me && ST.host.me()) || ST.view === 'login' || ST.view === 'auth') return null;
    const err = h('div', { class: 'err', role: 'alert' });
    const brand = h('div', { class: 'auth-brand' }, h('span', { class: 'logo', role: 'img', 'aria-label': 'PACTOX' }, U.brandMark(40), h('span', { class: 'logo-text', 'aria-hidden': 'true' }, h('span', { class: 'logo-word' }, 'PACTOX'))), h('h1', { text: P.NEUTRAL.title }), h('p', { text: P.NEUTRAL.text }));
    let body;
    if (ST.view === 'signup') {
      const email = h('input', { id: 'pxl-email', type: 'email', autocomplete: 'email', inputmode: 'email', required: true, placeholder: 'voce@exemplo.com', 'aria-describedby': 'pxl-hint' });
      const go = h('button', { class: 'btn block', type: 'submit' }, 'Continuar');
      body = h('form', { class: 'pxl-form', on: { submit: async (e) => {
        e.preventDefault(); err.textContent = ''; go.disabled = true;
        try { await ST.host.api.pxlinkSignup(pending(), email.value); ST.signupAllowed = true; ST.view = 'auth'; ST.host.openSignup(email.value.trim()); }
        catch (ex) { err.textContent = ex.code === 'RATE_LIMIT' ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' : (ex.message || 'Não foi possível continuar agora.'); }
        finally { go.disabled = false; }
      } } },
      h('div', { class: 'field' }, h('label', { for: 'pxl-email', text: 'Seu e-mail' }), email, h('small', { class: 'hint', id: 'pxl-hint', text: 'Use o mesmo e-mail que a pessoa que convidou você informou. Vamos pedir a confirmação dele.' })), err, go,
      U.backButton ? U.backButton(() => { ST.view = 'start'; ST.host.render(); }, { hint: 'o início do convite' }) : h('button', { class: 'link-btn', type: 'button', on: { click: () => { ST.view = 'start'; ST.host.render(); } } }, 'Voltar'));   // int.6: Voltar padrão (usabilidade-conta)
    } else {
      body = h('div', { class: 'pxl-actions' },
        h('button', { class: 'btn block', id: 'pxl-login', on: { click: () => { ST.view = 'login'; ST.host.render(); } } }, icon('key', 18), 'Já tenho conta · Entrar'),
        h('button', { class: 'btn ghost block', id: 'pxl-signup', on: { click: () => { ST.view = 'signup'; ST.host.render(); } } }, icon('user', 18), 'Criar conta pelo convite'),
        h('p', { class: 'small muted pxl-note', text: 'Você só verá a proposta depois de entrar. Ter o link não dá acesso a nenhum dado.' }));
    }
    return h('div', { class: 'auth pxl-landing' }, h('div', { class: 'auth-card glass-strong' }, brand, body, pwaTips(), h('p', { class: 'pxl-sign', text: P.SIGNATURE })));
  }
  /** Faixa discreta na tela de login quando a pessoa chegou por um convite. */
  function authBanner() { return pending() ? h('div', { class: 'note pxl-auth-note', role: 'status' }, icon('shield', 18), h('span', { text: 'Você chegou por um convite. Depois de entrar, a proposta abre direto.' })) : null; }
  const signupAllowed = () => ST.signupAllowed;

  /* ====================================================================================================
     2) CONVIDAR (proponente): WhatsApp / copiar / e-mail / reenviar / revogar
     ==================================================================================================== */
  const base = () => root.location.origin + root.location.pathname;
  const cached = (id) => { try { const o = JSON.parse(ss.get(TOK + id) || 'null'); return o && o.exp > Date.now() + 60000 ? o : null; } catch { return null; } };
  async function listInv(agId, force) {
    if (!force && ST.inv[agId]) return ST.inv[agId];
    const r = await api().pxlink('pxlink.list', { agreementId: agId }); ST.inv[agId] = r.invites || []; return ST.inv[agId];
  }
  async function ensureLink(a, { forceNew = false } = {}) {
    const c = cached(a.id);
    if (!forceNew && c) { const l = await listInv(a.id, true); if (l.some((x) => x.id === c.inviteId && x.status === 'active')) return c; }
    const r = await api().pxlink('pxlink.create', { agreementId: a.id });
    const o = { inviteId: r.inviteId, token: r.token, exp: Date.parse(r.expiresAt) }; ss.set(TOK + a.id, JSON.stringify(o)); delete ST.inv[a.id]; return o;
  }
  /** Compartilha o convite. channel: 'whatsapp' | 'copy' | 'email'. Devolve true se o compartilhamento foi iniciado. NÃO significa entrega nem leitura. */
  async function share(a, channel, opts = {}) {
    const toast = ST.host.toast || U.toast;
    if (ST.busy) return false; ST.busy = true;
    try {
      const lk = await ensureLink(a, { forceNew: !!opts.forceNew });
      const link = P.inviteUrl(base(), lk.token), text = P.inviteMessage(link);
      const how = P.pickShare(channel, { share: root.navigator.share && root.navigator.share.bind(root.navigator), userAgent: root.navigator.userAgent });
      let rec = how === 'web_share' ? 'web_share' : how === 'wa_me' ? 'whatsapp' : how === 'mailto' ? 'email' : 'copy';
      if (how === 'web_share') { try { await root.navigator.share({ title: 'PACTOX', text }); } catch (e) { if (e && e.name === 'AbortError') return false; rec = 'copy'; await copyText(text); toast('Convite copiado. Cole na conversa.'); } }
      else if (how === 'wa_me') { const w = root.open(P.waMeUrl(text), '_blank', 'noopener'); if (!w) { rec = 'copy'; await copyText(text); toast('Convite copiado. Cole no WhatsApp.'); } }
      else if (how === 'mailto') { root.location.href = P.mailtoUrl(a.buyerId ? '' : a.buyerEmail || '', text); }
      else { await copyText(text); toast('Convite copiado. Cole na conversa com a outra pessoa.'); }
      try { await api().pxlink('pxlink.shared', { inviteId: lk.inviteId, channel: rec }); } catch { /* o compartilhamento já aconteceu; a contagem é só estatística */ }
      delete ST.inv[a.id]; ST.host.render(); return true;
    } catch (e) { ST.host.err ? ST.host.err(e) : (ST.host.toast || U.toast)(e.message || 'Não foi possível gerar o convite.', 'err'); return false; }
    finally { ST.busy = false; }
  }
  async function copyText(t) { try { await root.navigator.clipboard.writeText(t); return true; } catch { return false; } }
  async function revoke(a) {
    const inv = (await listInv(a.id, true)).find((x) => x.status === 'active'); if (!inv) return;
    await api().pxlink('pxlink.revoke', { inviteId: inv.id, reason: 'manual' }); ss.del(TOK + a.id); delete ST.inv[a.id]; (ST.host.toast || U.toast)('Link revogado. Ele deixou de valer agora.'); ST.host.render();
  }
  const canInvite = (a, me) => !!(ST.status && ST.status.link && a && a.status === 'proposed' && (a.createdBy || a.sellerId) === me && me);
  /** int.6: o cartão próprio de convite (inviteBox) foi removido para não duplicar os botões do cartão da proposta (mais-opcoes):
      os botões WhatsApp / Copiar / E-mail / Reenviar do app chamam share(a, canal [, { forceNew }]). Aqui fica só a linha de estado
      do link ativo (validade, compartilhamentos iniciados, aberto pela pessoa) — sem valores, nomes ou e-mails. */
  function inviteMeta(a, { me } = {}) {
    if (!api() || !a || a.status !== 'proposed') return null;
    if (!ST.status) { ensureStatus().then(() => ST.host.render()); return null; }
    if (!canInvite(a, me)) return null;
    if (!ST.inv[a.id] && !ST.invLoading[a.id]) { ST.invLoading[a.id] = true; listInv(a.id).catch(() => { ST.inv[a.id] = []; }).finally(() => { ST.invLoading[a.id] = false; ST.host.render(); }); }
    const act = (ST.inv[a.id] || []).find((x) => x.status === 'active');
    return h('div', { class: 'pxl-meta small muted', id: 'pxl-meta', role: 'status' },
      icon('shield', 14),
      h('span', { text: act ? `Link individual, vale até ${dt(act.expiresAt)}. ` + (act.shares ? `${act.shares} compartilhamento(s) iniciado(s). O PACTOX não sabe se a mensagem foi entregue ou lida.` : 'Ainda não compartilhado.') : 'O convite gera um link seguro e individual. Ele só funciona para a pessoa convidada, depois do login.' }),
      act && act.opened ? h('span', { class: 'pill ok', text: 'Convite aberto pela pessoa' }) : null);
  }
  const hasActive = (a) => !!(a && (ST.inv[a.id] || []).some((x) => x.status === 'active'));

  /* ====================================================================================================
     3) PRIMEIRO CADASTRO: "Como podemos ajudar você?" + apresentação de 4 telas (e Convite recebido)
     ==================================================================================================== */
  const trapKeys = (e) => {
    const el = ST.el; if (!el) return;
    if (e.key === 'Escape' && ST.phase === 'story') { e.preventDefault(); finishStory('skipped'); return; }
    if (e.key === 'ArrowRight' && ST.phase === 'story' && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); nextStory(); return; }
    if (e.key === 'ArrowLeft' && ST.phase === 'story' && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); prevStory(); return; }
    if (e.key !== 'Tab') return;
    const f = [...el.querySelectorAll('button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  function openOverlay(phase) {
    if (!ST.el) {
      ST.prevFocus = document.activeElement;
      ST.el = h('div', { id: 'pxx', class: 'pxx', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pxx-title' });
      document.body.appendChild(ST.el); document.body.classList.add('has-pxx');
      const r = document.getElementById('root'); if (r) { r.setAttribute('inert', ''); r.setAttribute('aria-hidden', 'true'); }
      document.addEventListener('keydown', trapKeys);
    }
    ST.phase = phase; drawOverlay();
  }
  function closeOverlay() {
    ST.phase = null; ST.lastKey = null; document.removeEventListener('keydown', trapKeys);
    if (ST.el) { ST.el.remove(); ST.el = null; }
    document.body.classList.remove('has-pxx');
    const r = document.getElementById('root'); if (r) { r.removeAttribute('inert'); r.removeAttribute('aria-hidden'); }
    const f = ST.prevFocus; ST.prevFocus = null; if (f && f.isConnected && f.focus) try { f.focus(); } catch {}
  }
  const brandTop = (right) => h('div', { class: 'pxx-top' }, h('span', { class: 'logo', role: 'img', 'aria-label': 'PACTOX' }, U.brandMark(30), h('span', { class: 'logo-text', 'aria-hidden': 'true' }, h('span', { class: 'logo-word', text: 'PACTOX' }))), right || h('span'));
  const progressBar = (n, total, label) => h('div', { class: 'pxx-prog' }, h('div', { class: 'eyebrow', 'aria-live': 'polite', text: label || `Passo ${n} de ${total}` }),
    h('div', { class: 'pxx-dots', role: 'progressbar', 'aria-valuemin': '1', 'aria-valuemax': String(total), 'aria-valuenow': String(n), 'aria-label': label || `Passo ${n} de ${total}` }, Array.from({ length: total }, (_, i) => h('i', { class: i + 1 === n ? 'on' : i + 1 < n ? 'done' : '' }))));

  /* ilustrações minimalistas (traços, sem logotipo): cores só das variáveis do sistema */
  function art(kind) {
    const A = (...k) => s('svg', { viewBox: '0 0 220 130', class: 'pxx-art', 'aria-hidden': 'true', focusable: 'false' }, ...k);
    if (kind === 'valor') return A(s('circle', { cx: 78, cy: 65, r: 40, class: 'a1' }), s('circle', { cx: 142, cy: 65, r: 40, class: 'a2' }), s('path', { d: 'M96 65h28', class: 'a3' }));
    if (kind === 'clareza') return A(s('rect', { x: 22, y: 26, width: 78, height: 78, rx: 18, class: 'a1' }), s('rect', { x: 120, y: 26, width: 78, height: 78, rx: 18, class: 'a2' }), s('path', { d: 'M40 52h42M40 68h30M138 52h42M138 68h30', class: 'a3' }), s('path', { d: 'M104 65h12', class: 'a3' }));
    if (kind === 'leve') return A(s('path', { d: 'M18 86c28-34 54 22 84-8s52-34 100-12', class: 'a1 fill-none' }), s('path', { d: 'M18 104c28-34 54 22 84-8s52-34 100-12', class: 'a2 fill-none' }), s('circle', { cx: 160, cy: 40, r: 10, class: 'a3' }));
    return A(s('path', { d: 'M110 18l62 22v34c0 28-26 44-62 54-36-10-62-26-62-54V40l62-22z', class: 'a1' }), s('path', { d: 'M84 68l18 18 34-36', class: 'a3 fill-none' }));
  }
  const btn = (cls, label, fn, o = {}) => h('button', Object.assign({ class: cls, type: 'button', on: { click: fn } }, o.attrs || {}), o.ic ? icon(o.ic, 18) : null, label);

  function drawOverlay() {
    const el = ST.el; if (!el) return;
    const kids = ST.phase === 'goals' ? drawGoals() : ST.phase === 'rec' ? drawRec() : ST.phase === 'story' ? drawStory() : drawInvite();
    const key = ST.phase + ':' + ST.step; if (key !== ST.lastKey && !reduced()) kids.classList.add('pxx-step'); ST.lastKey = key;   // anima só ao trocar de tela (não a cada toque num cartão)
    el.replaceChildren(h('div', { class: 'pxx-bg', 'aria-hidden': 'true' }, h('i', { class: 'o1' }), h('i', { class: 'o2' })), kids);
    requestAnimationFrame(() => { const t = el.querySelector('#pxx-title'); if (t) t.focus({ preventScroll: true }); });
  }
  /* --- etapa obrigatória de personalização --- */
  function drawGoals() {
    const err = h('div', { class: 'err', role: 'alert', text: ST.err || '' });
    const cards = P.PURPOSES.map((p) => {
      const on = ST.goals.has(p.id);
      return h('button', { class: 'pxx-pick' + (on ? ' on' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(on), dataset: { goal: p.id }, on: { click: () => { on ? ST.goals.delete(p.id) : ST.goals.add(p.id); ST.err = ''; drawOverlay(); const b = ST.el.querySelector(`[data-goal="${p.id}"]`); if (b) b.focus({ preventScroll: true }); } } },
        h('span', { class: 'pxx-pick-ic', 'aria-hidden': 'true' }, icon(p.icon, 18)), h('span', { class: 'pxx-pick-t', text: p.label }), h('span', { class: 'pxx-pick-ck', 'aria-hidden': 'true' }, on ? icon('check', 16) : null));
    });
    const go = btn('btn block', ST.busy ? 'Aguarde…' : 'Continuar', async () => {
      if (!ST.goals.size || ST.busy) return; ST.busy = true; ST.err = ''; drawOverlay();
      try { const r = await api().pxlink('onboarding.saveGoals', { goals: [...ST.goals] }); ST.rec = r.recommended || P.recommend([...ST.goals]); ST.onb = Object.assign({}, ST.onb, { goalsDone: true, goals: [...ST.goals], recommended: ST.rec }); ST.phase = 'rec'; }
      catch (e) { if (e && e.code === 'CONFLICT') { ST.rec = P.recommend([...ST.goals]); ST.phase = 'story'; ST.step = 0; } else ST.err = (e && e.message) || 'Não foi possível salvar agora. Tente de novo.'; }
      finally { ST.busy = false; drawOverlay(); }
    }, { attrs: { id: 'pxx-go', disabled: !ST.goals.size || ST.busy || null } });
    return h('div', { class: 'pxx-wrap' }, brandTop(), h('div', { class: 'pxx-body' },
      h('div', { class: 'eyebrow', text: 'Personalização' }), h('h1', { id: 'pxx-title', class: 'pxx-h', tabindex: '-1', text: 'Como podemos ajudar você?' }),
      h('p', { class: 'muted pxx-sub', text: 'Escolha quantas quiser. Isso só personaliza o seu início, e você continua com acesso a tudo.' }),
      h('div', { class: 'pxx-picks', role: 'group', 'aria-label': 'Como podemos ajudar você?' }, cards), err),
      h('div', { class: 'pxx-foot' }, go, h('p', { class: 'small muted pxx-hint', text: ST.goals.size ? `${ST.goals.size} selecionada(s)` : 'Escolha ao menos uma opção para continuar.' })));
  }
  function drawRec() {
    const R = P.RECOMMENDATION[ST.rec] || P.RECOMMENDATION.px_one;
    return h('div', { class: 'pxx-wrap' }, brandTop(), h('div', { class: 'pxx-body pxx-center' },
      h('span', { class: 'pxx-badge', 'aria-hidden': 'true' }, icon('spark', 22)), h('h1', { id: 'pxx-title', class: 'pxx-h', tabindex: '-1', text: R.title }), h('p', { class: 'muted pxx-sub', text: R.text }),
      h('p', { class: 'small muted', text: 'É só uma sugestão: nenhum módulo fica bloqueado.' })),
      h('div', { class: 'pxx-foot' }, btn('btn block', 'Continuar', () => { ST.phase = 'story'; ST.step = 0; drawOverlay(); }, { attrs: { id: 'pxx-go' } })));
  }
  /* --- apresentação: 4 telas, textos exatos --- */
  const invitedRole = () => (ST.invitedRole || null);
  function drawStory() {
    const n = P.STORY.length, st = P.STORY[ST.step], last = ST.step === n - 1, first = ST.step === 0;
    const k = first ? P.kicker(invitedRole()) : '';
    const ctaLabel = last ? (pending() || ST.inviteTarget ? 'Ver minha proposta' : ST.replay ? 'Concluir' : 'Começar') : 'Continuar';
    return h('div', { class: 'pxx-wrap', dataset: { step: st.id } },
      brandTop(last ? h('span') : btn('link-btn pxx-skip', 'Pular', () => finishStory('skipped'), { attrs: { id: 'pxx-skip' } })),
      h('div', { class: 'pxx-body pxx-center' }, art(st.id), k ? h('p', { class: 'pxx-kicker', text: k }) : null,
        h('h1', { id: 'pxx-title', class: 'pxx-h', tabindex: '-1', text: st.title }),
        h('div', { class: 'pxx-lines' }, st.lines.map((t, i) => h('p', { class: i === st.lines.length - 1 ? 'pxx-em' : 'muted', text: t }))),
        last ? h('p', { class: 'pxx-central', text: P.CENTRAL }) : null),
      h('div', { class: 'pxx-foot' }, progressBar(ST.step + 1, n),
        h('div', { class: 'pxx-nav' }, btn('btn ghost', 'Voltar', prevStory, { ic: 'left', attrs: { id: 'pxx-back', disabled: first || null } }), btn('btn', ctaLabel, last ? () => finishStory('completed') : nextStory, { attrs: { id: 'pxx-next' } })),
        last ? h('p', { class: 'pxl-sign', text: P.SIGNATURE }) : null));
  }
  function nextStory() { if (ST.step < P.STORY.length - 1) { ST.step++; drawOverlay(); } }
  function prevStory() { if (ST.step > 0) { ST.step--; drawOverlay(); } }
  async function finishStory(status) {
    const a = api(); const replay = ST.replay; closeOverlay(); ST.replay = false;
    if (a && !replay) { a.pxlink('onboarding.markWelcome', { status }).catch(() => {}); if (ST.onb) ST.onb.welcomeStatus = status === 'completed' || !ST.onb.welcomeStatus ? status : ST.onb.welcomeStatus; }
    if (replay) return;
    if (ST.host.tourSeen) ST.host.tourSeen();   // sem boas-vindas duplicadas: o tour de dicas continua em Perfil
    // concluir NÃO é aceite: só leva à proposta que motivou o cadastro (abrir ≠ aceitar)
    if (pending()) { await openInvite(); return; }
    if (ST.inviteTarget) { const id = ST.inviteTarget; ST.inviteTarget = null; ST.host.openAgreement(id); }
  }
  /* --- convite recebido: um toque da pessoa autenticada consome o convite (POST) e abre a proposta --- */
  function drawInvite() {
    const failed = !!ST.redeemErr;
    return h('div', { class: 'pxx-wrap' }, brandTop(), h('div', { class: 'pxx-body pxx-center' },
      h('span', { class: 'pxx-badge', 'aria-hidden': 'true' }, icon(failed ? 'alert' : 'handshake', 22)),
      h('h1', { id: 'pxx-title', class: 'pxx-h', tabindex: '-1', text: failed ? 'Este convite não está disponível' : 'Você recebeu um convite' }),
      h('p', { class: 'muted pxx-sub', text: failed ? 'Ele pode ter vencido, sido substituído ou ser de outra conta. Peça um novo link a quem enviou. Seus acordos continuam seguros.' : 'Toque para ver a proposta. Ver não é aceitar: nenhum acordo é ativado sem a confirmação das duas partes.' }),
      failed ? null : h('p', { class: 'small muted', text: 'O convite só funciona na conta com o e-mail da pessoa convidada.' })),
      h('div', { class: 'pxx-foot' }, failed ? btn('btn block', 'Ir para o início', () => { clearPending(); ST.redeemErr = null; closeOverlay(); ST.host.go('#/inicio'); }, { attrs: { id: 'pxx-go' } })
        : h('div', { class: 'pxx-nav' }, btn('btn ghost', 'Agora não', () => { ST.dismissedInvite = true; closeOverlay(); }, { attrs: { id: 'pxx-later' } }), btn('btn', ST.busy ? 'Aguarde…' : 'Ver a proposta', () => openInvite(), { attrs: { id: 'pxx-go', disabled: ST.busy || null } }))));
  }
  async function openInvite() {
    const t = pending(), a = api(); if (!t || !a) return;
    ST.busy = true; if (ST.phase) drawOverlay();
    try {
      const r = await a.pxlink('pxlink.redeem', { token: t });
      clearPending(); ST.busy = false; ST.redeemErr = null; closeOverlay(); await (ST.host.refresh ? ST.host.refresh({ fresh: true }) : null); ST.host.openAgreement(r.agreementId);
    } catch (e) {
      ST.busy = false;
      if (e && ['NOT_FOUND', 'RATE_LIMIT'].includes(e.code)) { ST.redeemErr = e.code; openOverlay('invite'); }
      else { closeOverlay(); (ST.host.err ? ST.host.err(e) : null); }
    }
  }

  /* ---------- orquestração (chamada pelo app depois de cada atualização com sessão) ---------- */
  async function tick() {
    const a = api(); if (!a || !ST.host.me || !ST.host.me() || ST.running || ST.phase) return;
    if (ST.host.blocked && ST.host.blocked()) return;       // bloqueio por inatividade, MFA, recuperação: a apresentação espera
    ST.running = true;
    try {
      const had = !!ST.status, f = await ensureStatus(); if (!had && f.link) ST.host.render();   // int.6: o cartão da proposta passa a usar o link seguro assim que o status chega
      if (!f.link && !f.onboarding) return;
      if (f.onboarding) {
        const o = await loadOnb();
        if (o && o.eligible && (!o.goalsDone || !o.welcomeStatus)) {
          if (f.link) { try { const m = await a.pxlink('pxlink.mine', {}); if (m && m.length) { ST.inviteTarget = m[0].agreementId; ST.invitedRole = m[0].role; } } catch {} }
          if (f.link && pending()) { ST.invitedRole = ST.invitedRole || 'buyer'; }
          ST.goals = new Set(o.goals || []); ST.err = ''; ST.step = 0; ST.replay = false; ST.rec = o.recommended || null;
          openOverlay(o.goalsDone ? 'story' : 'goals'); return;
        }
      }
      if (f.link && pending() && !ST.redeemErr && !ST.dismissedInvite) { openOverlay('invite'); return; }
      if (f.link && ST.mineChecked !== meId()) { ST.mineChecked = meId(); /* sem token: nada é forçado; a proposta já aparece nas notificações e na lista */ }
    } finally { ST.running = false; }
  }
  /** Revisitar a apresentação pelo Perfil: só as 4 telas, sem gravar nada de novo. */
  function replay() { ST.replay = true; ST.step = 0; ST.invitedRole = null; ST.inviteTarget = null; openOverlay('story'); }

  root.PxLinkUI = {
    init(host) { ST.host = host; },
    landing, authBanner, signupAllowed, tick, replay, inviteMeta, share, canInvite, hasActive,
    revoke: (a) => revoke(a).catch((e) => (ST.host.err ? ST.host.err(e) : null)),
    busy: () => !!(ST.phase || ST.running),
    pending: () => !!pending(),
    resetSession() { ST.status = null; ST.statusFor = null; ST.onb = null; ST.onbFor = null; ST.inv = {}; ST.view = 'start'; ST.signupAllowed = false; ST.mineChecked = null; ST.redeemErr = null; ST.dismissedInvite = false; if (ST.phase) closeOverlay(); },
    _st: ST,
  };
})(self);
