/* PACTOX estrutural · item 5 · PX PRO (Empresas) no app real.
   Só aparece com empresas_enabled=true (o servidor decide). Reaproveita o registro de áreas e o visual do protótipo.
   Identificadores técnicos (ws.*, contacts.*, routes internas) inalterados; rótulos visíveis: PX ONE / PX PRO. */
(function (root) {
  'use strict';
  const U = root.UI; if (!U) return;
  const CAT = root.PXCAT || { AREAS: [], BY_ID: {} };
  const { h, icon, brandMark, money, avatar, toast, seg } = U;

  const ST = {
    host: null, enabled: false, list: [],
    ctx: (function () { try { return sessionStorage.getItem('pacto8:ctx') || 'pessoal'; } catch { return 'pessoal'; } })(),
    area: (function () { try { return sessionStorage.getItem('pacto8:area') || null; } catch { return null; } })(),
    contacts: null, appts: null, quotes: null, wags: [], fields: {}, form: null, passo: 1, diaSel: null, drafts: {}, saved: null, clientQ: '',
  };
  const persist = () => { try { sessionStorage.setItem('pacto8:ctx', ST.ctx); if (ST.area) sessionStorage.setItem('pacto8:area', ST.area); } catch {} };
  const api = () => ST.host && ST.host.api;
  const me = () => ST.host && ST.host.me && ST.host.me();
  const A = () => CAT.BY_ID[ST.area] || CAT.AREAS[0] || { id: 'outros', curto: 'Outros', nome: 'Outros', icone: 'grid', termos: { cliente: 'Cliente', clientes: 'Clientes', compromisso: 'Compromisso', agenda: 'Agenda' }, camposCliente: [], tiposCompromisso: [], modelo: { titulo: 'Orçamento', itens: [['Serviço', 10000]], parcelas: 1, sinal: 0 }, acoes: [], widgets: [], ferramentas: [], etapas: [] };
  const emp = () => (ST.list || []).find((w) => w.kind === 'empresas') || null;
  const pes = () => (ST.list || []).find((w) => w.kind === 'pessoal') || null;
  const active = () => !!(ST.enabled && ST.ctx === 'empresas' && emp());
  const wsId = () => emp() && emp().id;
  const areaOf = () => ST.area || (emp() && emp().profile && emp().profile.activeArea) || (emp() && emp().profile && emp().profile.areas && emp().profile.areas[0]) || 'outros';

  async function boot() {
    const a = api(); if (!a || typeof a.ws !== 'function') { ST.enabled = false; return; }
    if (!(me && me())) return; // init roda antes do login; refresh() depois da sessão é quem liga o módulo
    try {
      ST.list = await a.ws('ws.list', {});
      ST.enabled = true;
      ST.area = areaOf();
      if (ST.ctx === 'empresas' && !emp()) ST.ctx = 'pessoal';
    } catch (e) {
      if (e && e.code === 'NOT_FOUND') { ST.enabled = false; ST.list = []; if (ST.ctx === 'empresas') ST.ctx = 'pessoal'; }
      else if (e && e.code === 'UNAUTHENTICATED') return; // ainda sem sessão (ou expirou); não assusta no console
      else console.warn('PX PRO', e);
    }
  }
  const invalidate = () => { ST.contacts = ST.appts = ST.quotes = null; ST.wags = []; ST.fields = {}; };
  async function loadContacts() { if (!active()) return []; if (!ST.contacts) ST.contacts = await api().px('contacts.list', { workspaceId: wsId() }); return ST.contacts; }
  async function loadAppts(from, to) { if (!active()) return []; ST.appts = await api().px('appointments.list', { workspaceId: wsId(), from, to }); return ST.appts; }
  async function loadQuotes() { if (!active()) return []; if (!ST.quotes) ST.quotes = await api().px('quotes.list', { workspaceId: wsId() }); return ST.quotes; }

  const pillSt = { pago: ['ok', 'Pago'], analise: ['info', 'Em análise'], hoje: ['warn', 'Vence hoje'], atrasado: ['danger', 'Atrasada'], avencer: ['', 'A vencer'],
    feito: ['ok', 'Concluído'], confirmado: ['ok', 'Confirmado'], agendado: ['', 'Agendado'], cancelado: ['muted', 'Cancelado'],
    rascunho: ['', 'Rascunho'], enviado: ['info', 'Enviado'], aceito: ['ok', 'Virou acordo'], recusado: ['danger', 'Recusado'], proposed: ['info', 'Aguardando aceite'], active: ['ok', 'Ativo'] };
  const pill = (st) => { const [c, l] = pillSt[st] || ['', st]; return h('span', { class: 'pill ' + c, text: l }); };
  const card = (...kids) => h('section', { class: 'glass px-card' }, ...kids);
  const head = (t, extra) => h('div', { class: 'px-card-head' }, h('h2', { text: t }), extra || null);
  const dShort = (iso) => { const s = String(iso || '').slice(0, 10); if (!s) return '—'; return new Date(s + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };
  const hhmm = (iso) => { try { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }); } catch { return ''; } };

  function switcher() {
    if (!ST.enabled) return null;
    const on = ST.ctx === 'empresas';
    return h('button', { class: 'px-ctx-btn', title: 'Trocar entre PX ONE e PX PRO', on: { click: (e) => { e.stopPropagation(); toggleMenu(); } } },
      h('span', { class: 'px-ctx-dot ' + ST.ctx }),
      h('span', { class: 'px-ctx-txt' }, h('b', { text: on ? 'PX PRO' : 'PX ONE' }), h('small', { text: on ? (A().curto) : 'Finanças pessoais' })));
  }
  function toggleMenu() {
    const goEmp = () => {
      if (!emp()) { ST.ctx = 'empresas'; persist(); ST.host.go('#/areas'); return; }
      ST.ctx = 'empresas'; persist();
      const stay = (ST.host.go && (location.hash === '#/inicio' || location.hash === '#/experiencia' || !location.hash));
      refreshLists().then(() => { if (stay) ST.host.go('#/inicio'); ST.host.render(); });
    };
    const goPes = () => { ST.ctx = 'pessoal'; persist(); ST.host.go('#/inicio'); ST.host.render(); };
    // troca direta ao clicar (menu curto)
    if (ST.ctx === 'empresas') goPes(); else goEmp();
  }

  function experiencia() {
    const opt = (ctx, ic, kicker, nome, txt, bullets, extra) => h('button', { class: ['glass px-exp sheen lift', ST.ctx === ctx && 'on'], 'aria-pressed': String(ST.ctx === ctx), dataset: { ctx }, on: { click: () => { ST.ctx = ctx; persist(); if (ctx === 'empresas' && !emp()) ST.host.go('#/areas'); else if (ctx === 'empresas') refreshLists().then(() => { if (!location.hash || location.hash === '#/experiencia' || location.hash === '#/inicio') ST.host.go('#/inicio'); ST.host.render(); }); else ST.host.go('#/inicio'); } } },
      h('span', { class: 'px-exp-ico' }, icon(ic, 26)),
      h('span', { class: 'px-exp-name' }, h('small', { text: kicker }), nome),
      h('span', { class: 'px-exp-txt', text: txt }),
      h('ul', null, bullets.map((b) => h('li', null, icon('check', 14), b))),
      extra || null,
      h('span', { class: 'px-exp-go' }, 'Entrar no ' + nome, icon('right', 16)));
    return h('div', { class: 'px-welcome' }, ST.host.canBack && ST.host.canBack() ? h('div', { class: 'back-row px-welcome-back' }, h('button', { class: 'link-btn back-btn', type: 'button', 'data-repeat': '1', on: { click: () => ST.host.back() } }, icon('left', 16), 'Voltar')) : null, h('div', { class: 'px-welcome-in' },
      h('span', { class: 'logo px-logo with-tag', role: 'img', 'aria-label': 'PACTOX' }, brandMark(46), h('span', { class: 'logo-text' }, h('span', { class: 'logo-word', text: 'PACTOX' }), h('span', { class: 'logo-tag', text: 'O combinado tem valor.' }))),
      h('h1', { text: 'Como você quer usar o PACTOX?' }),
      h('p', { class: 'px-lead', text: 'É a mesma conta e o mesmo login. Você troca quando quiser, pelo seletor no topo.' }),
      h('div', { class: 'px-exp-grid' },
        opt('pessoal', 'handshake', 'PX ONE', 'Finanças pessoais', 'Para combinar com pessoas de confiança.', ['Empréstimos e acordos entre pessoas', 'Compras e vendas parceladas', 'Parcelas, comprovantes e histórico']),
        opt('empresas', 'briefcase', 'PX PRO', 'Gestão de negócios', 'Sua secretária digital para trabalhar por conta própria.', ['Clientes, agenda e orçamentos', 'Contratos, cobranças e recebimentos', 'O acordo continua o mesmo do PACTOX'],
          h('span', { class: 'px-exp-note' }, icon('shield', 13), 'CNPJ é opcional.'))),
      h('div', { class: 'px-welcome-foot' }, icon('lock', 14), 'Os dados pessoais e os do negócio ficam separados no servidor.')));
  }

  function areasPage() {
    if (!ST.areaForm) ST.areaForm = { areas: ((emp() && emp().profile && emp().profile.areas) || []).slice(), name: (emp() && emp().name) || '', cnpj: '' };
    const F = ST.areaForm;
    const toggle = (id) => { const i = F.areas.indexOf(id); if (i >= 0) F.areas.splice(i, 1); else F.areas.push(id); ST.host.render(); };
    const save = async () => {
      try {
        if (!F.areas.length) { toast('Marque ao menos uma área.', 'err'); return; }
        if (emp()) await api().ws('ws.updateProfile', { workspaceId: emp().id, areas: F.areas, name: F.name || emp().name });
        else await api().ws('ws.createEmpresas', { name: F.name || 'Meu negócio', areas: F.areas, cnpj: F.cnpj || undefined });
        await boot(); ST.area = F.areas[0]; ST.ctx = 'empresas'; persist(); invalidate(); await refreshLists(); toast('PX PRO pronto.'); ST.host.go('#/inicio');
      } catch (e) { err(e, { write: true, what: 'áreas' }); }
    };
    return h('div', { class: 'px-areas' },
      h('p', { class: 'px-lead', text: 'Marque uma ou mais áreas. A tela inicial, os campos do cliente e a agenda se ajustam a cada uma.' }),
      h('div', { class: 'px-area-grid', role: 'group', 'aria-label': 'Áreas de atuação' },
        CAT.AREAS.map((a) => h('button', { class: ['glass px-area lift', F.areas.includes(a.id) && 'on'], 'aria-pressed': String(F.areas.includes(a.id)), on: { click: () => toggle(a.id) } },
          h('span', { class: 'px-area-ico' }, icon(a.icone, 22)), h('span', { class: 'px-area-check' }, icon('check', 14)),
          h('b', { text: a.nome }), h('small', { text: a.exemplo })))),
      card(head('Dados do negócio', h('span', { class: 'pill', text: 'CNPJ opcional' })),
        h('div', { class: 'px-form2' },
          h('label', null, 'Nome do negócio', h('input', { class: 'field', value: F.name, on: { input: (e) => { F.name = e.target.value; } }, placeholder: 'Ex.: Estúdio Ana' })),
          h('label', null, 'CNPJ (opcional)', h('input', { class: 'field', value: F.cnpj, on: { input: (e) => { F.cnpj = e.target.value; } }, placeholder: 'somente se houver' })))),
      h('div', { class: 'px-actions' }, h('button', { class: 'btn lime', on: { click: save } }, icon('check', 16), emp() ? 'Salvar áreas' : 'Criar espaço Empresas')));
  }

  function inicioEmpresas() {
    const a = A(), cts = ST.contacts || [], qs = ST.quotes || [], ap = ST.appts || [];
    const today = new Date(); const ini = new Date(today); ini.setHours(0, 0, 0, 0); const fim = new Date(ini); fim.setDate(fim.getDate() + 1);
    const hoje = ap.filter((x) => x.status !== 'cancelado' && new Date(x.startsAt) < fim && new Date(x.endsAt) > ini);
    const wags = ST.wags || [];
    return h('div', { class: 'px-grid' },
      h('section', { class: 'px-hero glass sheen', dataset: { area: a.id } },
        h('div', { class: 'px-hero-mark', 'aria-hidden': 'true' }, brandMark(150)),
        h('div', { class: 'px-hero-top' }, h('span', { class: 'px-hero-ico' }, icon(a.icone, 22)), h('div', null, h('small', { text: (emp() && emp().name) + ' · ' + a.nome }), h('h2', { text: 'Olá, ' + ((me() && me().name) || '') }))),
        (emp() && emp().profile && emp().profile.areas && emp().profile.areas.length > 1) ? h('div', { class: 'px-hero-areas' }, emp().profile.areas.map((id) => h('button', { class: 'chip sm', 'aria-pressed': String(id === a.id), on: { click: () => { ST.area = id; persist(); ST.host.render(); } } }, icon((CAT.BY_ID[id] || {}).icone || 'grid', 14), (CAT.BY_ID[id] || {}).curto || id))) : null,
        h('div', { class: 'px-widgets' }, h('div', { class: 'px-w' }, h('b', { class: 'num', text: String(hoje.length) }), h('span', { text: a.termos.agenda + ' hoje' })), h('div', { class: 'px-w' }, h('b', { class: 'num', text: String(cts.length) }), h('span', { text: a.termos.clientes })), h('div', { class: 'px-w' }, h('b', { class: 'num', text: String((wags || []).length) }), h('span', { text: 'Acordos deste espaço' }))),
        h('div', { class: 'px-actions' },
          h('button', { class: 'btn sm lime', on: { click: () => ST.host.go('#/agenda') } }, icon('plus', 16), 'Agendar'),
          h('button', { class: 'btn sm ghost', on: { click: () => ST.host.go('#/orcamento') } }, icon('list', 16), 'Novo orçamento'),
          h('button', { class: 'btn sm ghost', on: { click: () => ST.host.go('#/clientes') } }, icon('users', 16), a.termos.clientes))),
      card(head('Hoje', h('button', { class: 'px-link', on: { click: () => ST.host.go('#/agenda') } }, 'Ver agenda', icon('right', 14))),
        hoje.length ? h('ul', { class: 'px-list' }, hoje.map((x) => h('li', { class: 'px-row', on: { click: () => ST.host.go('#/cliente/' + x.contactId) } }, h('span', { class: 'px-time num', text: hhmm(x.startsAt) }), h('span', { class: 'px-row-main' }, h('b', { text: x.kind }), h('small', { text: x.contactName })), pill(x.status)))) : h('p', { class: 'small muted', text: 'Nenhum compromisso para hoje.' })),
      card(head('Orçamentos'), (qs.length ? h('ul', { class: 'px-list' }, qs.slice(0, 5).map((q) => h('li', { class: 'px-row', on: { click: () => { openQuote(q); ST.host.go('#/orcamento'); } } }, h('span', { class: 'px-row-main' }, h('b', { text: q.title }), h('small', { text: q.contactName })), h('span', { class: 'num', text: money(q.totalCents) }), pill(q.status)))) : h('p', { class: 'small muted', text: 'Nenhum orçamento ainda.' }))),
      h('div', { class: 'note ok' }, icon('layers', 16), 'Os acordos deste espaço usam o mesmo motor do PACTOX (aceite, parcelas, comprovantes). A contraparte vê só o acordo, nunca a ficha ou a agenda.'));
  }

  /* ---------- clientes e alunos (t104u): cadastro organizado, confirmação só depois do servidor, sem duplicar, com Voltar e rascunho ---------- */
  const R = () => root.PactoRes;
  const digits = (v) => String(v || '').replace(/\D/g, '');
  const isMail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || '').trim());
  function maskPhone(v) {
    v = String(v || ''); if (v.trim().startsWith('+')) return v.slice(0, 22);
    const d = digits(v).slice(0, 11); if (!d) return '';
    if (d.length <= 2) return '(' + d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }
  const TAGLBL = { cliente: 'Cliente', fornecedor: 'Fornecedor', parceiro: 'Parceiro' };
  const err = (e, o = {}) => { if (ST.host && ST.host.err) ST.host.err(e, o); else toast((e && e.message) || 'Não foi possível concluir.', 'err'); };
  /* rascunho do cadastro: fica em memória e (sem os campos sensíveis) no sessionStorage, para sobreviver a bloqueio de tela, troca de tela e recarga */
  const DRAFT_KEY = 'pactox:draft:cliente';
  function readDrafts() { try { const o = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}'); return o && o.ws === wsId() ? (o.items || {}) : {}; } catch { return {}; } }
  function writeDrafts() {
    try {
      const items = {}; Object.keys(ST.drafts).forEach((k) => { const f = ST.drafts[k]; if (!f || f.saved) return; const fich = {}; Object.keys(f.fichas || {}).forEach((a) => { fich[a] = { data: f.fichas[a].data || {} }; });
        items[k] = { displayName: f.displayName, email: f.email, phoneHint: f.phoneHint, tags: f.tags, fichas: fich, requestId: f.requestId, savedId: f.savedId || null, dirty: !!f.dirty }; });
      if (Object.keys(items).length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ws: wsId(), items })); else sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
  }
  function blankForm() { return { displayName: '', email: '', phoneHint: '', tags: ['cliente'], fichas: {}, requestId: R().uuid(), savedId: null, dirty: false, errors: {}, saving: false, dup: null }; }
  function draftFor(id) {
    if (!ST.drafts) ST.drafts = {};
    if (!ST.drafts[id]) {
      const saved = readDrafts()[id];
      if (saved) { const f = blankForm(); Object.assign(f, saved); f.fichas = f.fichas || {}; f.errors = {}; ST.drafts[id] = f; }
      else if (id === 'novo') ST.drafts[id] = blankForm();
      else { const c = (ST.contacts || []).find((x) => x.id === id); if (!c) return null; ST.drafts[id] = Object.assign(blankForm(), { id, displayName: c.displayName, email: c.email || '', phoneHint: c.phoneHint || '', tags: (c.tags || ['cliente']).slice() }); }
    }
    return ST.drafts[id];
  }
  const clearDraft = (id) => { if (ST.drafts) delete ST.drafts[id]; writeDrafts(); };
  const fichaOf = (F, a) => (F.fichas[a.id] = F.fichas[a.id] || { data: {}, sensitive: {} });

  function clientes() {
    const a = A(), all = ST.contacts || [], q = (ST.clientQ || '').trim().toLowerCase();
    const list = q ? all.filter((c) => (c.displayName + ' ' + (c.email || '') + ' ' + (c.phoneHint || '')).toLowerCase().includes(q)) : all;
    const draftNovo = ST.drafts && ST.drafts.novo && ST.drafts.novo.dirty && !ST.drafts.novo.saved;
    const openNew = () => { ST.saved = null; ST.host.go('#/cliente/novo'); };
    const term = a.termos.cliente.toLowerCase();
    return h('div', { class: 'px-stack' },
      h('div', { class: 'px-c-bar' },
        h('div', { class: 'px-c-search' }, icon('search', 16), h('input', { type: 'search', class: 'px-c-q', 'aria-label': 'Buscar ' + a.termos.clientes.toLowerCase(), placeholder: 'Buscar por nome, e-mail ou telefone', value: ST.clientQ || '', autocomplete: 'off', on: { input: (e) => { ST.clientQ = e.target.value; const pos = e.target.selectionStart; ST.host.render(); const n = document.querySelector('.px-c-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } } } })),
        h('button', { class: 'btn lime sm', type: 'button', on: { click: openNew } }, icon('plus', 16), 'Novo ' + term)),
      draftNovo ? h('div', { class: 'note warn px-c-draft' }, icon('clock', 16), h('span', { text: 'Você deixou um cadastro pela metade. Os dados estão guardados.' }), h('button', { class: 'link-btn', type: 'button', on: { click: openNew } }, 'Continuar')) : null,
      card(h('div', { class: 'px-c-count small muted', text: all.length ? (list.length + (q ? ' de ' + all.length : '') + ' ' + (list.length === 1 ? term : a.termos.clientes.toLowerCase())) : '' }),
        list.length ? h('ul', { class: 'px-list' }, list.map((c) => h('li', { class: 'px-row tall', tabindex: '0', role: 'link', on: { click: () => ST.host.go('#/cliente/' + c.id), keydown: (e) => { if (e.key === 'Enter') ST.host.go('#/cliente/' + c.id); } } }, avatar({ name: c.displayName }, 44),
          h('span', { class: 'px-row-main' }, h('b', { text: c.displayName }), h('small', { text: [c.email, c.phoneHint].filter(Boolean).join(' · ') || 'sem e-mail ou telefone' })),
          (c.tags || []).filter((t) => t !== 'cliente').map((t) => h('span', { class: 'pill muted', text: TAGLBL[t] || t })), icon('right', 16))))
          : h('div', { class: 'px-c-empty' }, icon('users', 28), h('b', { text: q ? 'Nada encontrado' : 'Nenhum ' + term + ' ainda' }), h('small', { text: q ? 'Tente outro nome, e-mail ou telefone.' : 'Cadastre o primeiro para agendar e criar orçamentos.' }), q ? null : h('button', { class: 'btn lime sm', type: 'button', on: { click: openNew } }, icon('plus', 16), 'Cadastrar ' + term))));
  }

  function savedPanel() {
    const a = A(), S2 = ST.saved, term = a.termos.cliente.toLowerCase();
    const again = () => { ST.saved = null; ST.drafts.novo = blankForm(); writeDrafts(); ST.host.render(); setTimeout(() => { const n = document.getElementById('px-name'); if (n) n.focus(); }, 60); };
    const act = (ico, label, sub, fn, cls) => h('button', { class: ['px-ok-act', cls], type: 'button', on: { click: fn } }, h('span', { class: 'px-ok-ico' }, icon(ico, 20)), h('span', { class: 'px-ok-txt' }, h('b', { text: label }), sub ? h('small', { text: sub }) : null), icon('right', 16));
    return h('div', { class: 'px-stack px-narrow px-saved' },
      h('section', { class: 'glass px-card px-ok-card', role: 'status', 'aria-live': 'polite' },
        h('div', { class: 'px-ok-badge' }, icon('check', 30)),
        h('h2', { text: 'Cadastro realizado com sucesso' }),
        h('div', { class: 'px-ok-who' }, avatar({ name: S2.name }, 56), h('div', null, h('b', { text: S2.name }), h('small', { text: [S2.email, S2.phone].filter(Boolean).join(' · ') || a.termos.cliente + ' · ' + a.curto })))),
      h('div', { class: 'px-ok-acts' },
        act('plus', 'Cadastrar outro ' + term, 'Limpa os campos e continua aqui', again, 'primary'),
        act('users', 'Voltar para a listagem', a.termos.clientes, () => { ST.saved = null; ST.host.go('#/clientes'); }),
        act('eye', 'Visualizar cadastro', 'Ver e editar a ficha completa', () => { ST.saved = null; ST.host.go('#/cliente/' + S2.id); }),
        act('list', 'Criar orçamento', 'Já com este cadastro escolhido', () => { ST.saved = null; ST.form = null; ST.passo = 1; ST.form = { contactId: S2.id }; ST.host.go('#/orcamento'); }),
        act('calendar', 'Agendar atendimento', 'Já com este cadastro escolhido', () => { ST.saved = null; ST.apptForm = { appt: true, contactId: S2.id, kind: a.tiposCompromisso[0] || 'Compromisso', start: '', dur: 60 }; ST.host.go('#/agenda'); })));
  }

  function cliente(id) {
    const a = A();
    const isNew = id === 'novo';
    if (isNew && ST.saved) return savedPanel();
    if (!isNew && !(ST.contacts || []).find((x) => x.id === id) && !(ST.drafts && ST.drafts[id])) return h('div', { class: 'px-stack' }, h('p', { class: 'muted', text: ST.contacts ? 'Cadastro não encontrado.' : 'Carregando…' }));
    const F = draftFor(id); if (!F) return h('p', { class: 'muted', text: 'Cadastro não encontrado.' });
    const fich = fichaOf(F, a);
    // ficha já gravada no servidor (carrega uma vez; o que a pessoa já digitou tem prioridade)
    if (!isNew && ST.fields[id] === undefined && !ST._loadingFields) {
      ST._loadingFields = true;
      api().px('contacts.fields', { workspaceId: wsId(), contactId: id }).then((r) => {
        ST.fields[id] = Array.isArray(r) ? r : []; ST._loadingFields = false;
        ST.fields[id].forEach((f) => { const t = fichaOf(F, { id: f.areaId }); t.data = { ...f.data, ...t.data }; t.sensitive = { ...f.sensitive, ...t.sensitive }; });
        ST.host.render();
      }).catch((e) => { ST.fields[id] = []; ST._loadingFields = false; err(e, { what: 'cadastro', retry: () => { ST.fields[id] = undefined; ST.host.render(); } }); });
    }
    const touch = () => { F.dirty = true; writeDrafts(); };
    const E = F.errors || (F.errors = {});
    const errEl = {}; const setErr = (k, msg) => { if (msg) E[k] = msg; else delete E[k]; const n = errEl[k]; if (n) { n.textContent = msg || ''; n.parentElement.classList.toggle('bad', !!msg); const inp = n.parentElement.querySelector('input,textarea'); if (inp) inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); } };
    const fld = (k, label, input, hint) => { const hint2 = h('small', { class: 'hint', text: hint || '' }); const e2 = h('small', { class: 'px-f-err', role: 'alert', text: E[k] || '' }); errEl[k] = e2; const box = h('div', { class: ['field px-f', E[k] && 'bad'] }, h('label', { for: input.id, text: label }), input, hint ? hint2 : null, e2); return box; };
    const av = avatar({ name: F.displayName || '?' }, 72);
    const refreshAv = () => { const n = avatar({ name: F.displayName || '?' }, 72); av.replaceChildren(...n.childNodes); av.style.background = n.style.background; };
    const nameIn = h('input', { id: 'px-name', value: F.displayName, maxlength: '80', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next', placeholder: 'Nome completo', 'aria-required': 'true', on: { input: (e) => { F.displayName = e.target.value; touch(); refreshAv(); if (E.name) setErr('name', ''); } } });
    const mailIn = h('input', { id: 'px-mail', type: 'email', inputmode: 'email', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'next', value: F.email, placeholder: 'nome@exemplo.com', on: { input: (e) => { F.email = e.target.value; touch(); if (E.email) setErr('email', ''); F.dup = null; } } });
    const telIn = h('input', { id: 'px-tel', type: 'tel', inputmode: 'tel', autocomplete: 'off', enterkeyhint: 'done', value: maskPhone(F.phoneHint), placeholder: '(11) 91234-5678', on: { input: (e) => { const m = maskPhone(e.target.value); if (m !== e.target.value) e.target.value = m; F.phoneHint = m; touch(); if (E.tel) setErr('tel', ''); F.dup = null; } } });
    const tagBtn = (t) => h('button', { class: 'chip', type: 'button', 'data-repeat': '1', 'aria-pressed': String(F.tags.includes(t)), on: { click: (e) => { const on = F.tags.includes(t); if (on && F.tags.length === 1) return; F.tags = on ? F.tags.filter((x) => x !== t) : [...F.tags, t]; e.currentTarget.setAttribute('aria-pressed', String(!on)); touch(); } } }, t === 'cliente' ? a.termos.cliente : TAGLBL[t]);
    const campos = a.camposCliente || [];
    const fichaInput = (f) => {
      const store = () => (f.sensivel ? (fich.sensitive = fich.sensitive || {}) : (fich.data = fich.data || {}));
      const inp = h('input', { id: 'px-f-' + f.k, value: store()[f.k] || '', maxlength: '300', placeholder: f.ex || '', autocomplete: 'off', on: { input: (e) => { store()[f.k] = e.target.value; touch(); } } });
      return h('div', { class: 'field px-f' }, h('label', { for: inp.id }, f.label, f.sensivel ? h('span', { class: 'px-lock' }, icon('lock', 12), 'só você vê') : null), inp);
    };

    // ----- validação e gravação -----
    const validate = () => {
      let first = null; const bad = (k, m, el) => { setErr(k, m); if (!first) first = el; };
      const n = String(F.displayName || '').trim(); if (!n) bad('name', 'Informe o nome.', nameIn); else if (n.length > 80) bad('name', 'Use até 80 letras no nome.', nameIn); else setErr('name', '');
      const em = String(F.email || '').trim(); if (em && !isMail(em)) bad('email', 'Esse e-mail parece incompleto. Exemplo: nome@exemplo.com', mailIn); else setErr('email', '');
      const ph = digits(F.phoneHint); if (F.phoneHint && (ph.length < 8 || ph.length > 15)) bad('tel', 'Telefone incompleto. Use DDD e número.', telIn); else setErr('tel', '');
      if (first) { first.focus(); try { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch {} }
      return !first;
    };
    const localDup = () => {
      const em = String(F.email || '').trim().toLowerCase(), ph = digits(F.phoneHint);
      return (ST.contacts || []).find((c) => c.id !== F.savedId && c.id !== id && ((em && (c.email || '').toLowerCase() === em) || (ph.length >= 8 && digits(c.phoneHint) === ph))) || null;
    };
    const saveBtn = h('button', { class: 'btn lime px-save', type: 'button', id: 'px-save' });
    const setBusy = (on) => { F.saving = on; saveBtn.disabled = on; saveBtn.replaceChildren(on ? h('span', { class: 'px-spin', 'aria-hidden': 'true' }) : icon('check', 18), on ? 'Salvando…' : (isNew ? 'Salvar cadastro' : 'Salvar alterações')); };
    const save = async (opts = {}) => {
      if (F.saving) return; // duplo toque: a segunda ativação é ignorada
      if (!validate()) return;
      if (isNew && !F.savedId && !opts.allowDuplicate) {
        if (!ST.contacts) { try { await loadContacts(); } catch {} }
        const d = localDup(); if (d) { F.dup = { existingId: d.id, existingName: d.displayName, field: (F.email && (d.email || '').toLowerCase() === String(F.email).trim().toLowerCase()) ? 'email' : 'phone' }; ST.host.render(); return; }
      }
      F.dup = null; setBusy(true);
      try {
        const body = { workspaceId: wsId(), displayName: String(F.displayName).trim(), email: String(F.email || '').trim() || undefined, phoneHint: String(F.phoneHint || '').trim() || undefined, tags: F.tags };
        let up;
        if (isNew && !F.savedId) up = await api().px('contacts.upsert', { ...body, requestId: F.requestId, allowDuplicate: opts.allowDuplicate === true ? true : undefined });
        else up = await api().px('contacts.upsert', { ...body, id: F.savedId || id });
        F.savedId = up.id; writeDrafts();
        if (campos.length) { // a ficha é gravada com o id do servidor; se ela falhar, o cadastro NÃO é refeito (só a ficha é repetida)
          const data = {}, sensitive = {}; campos.forEach((f) => { const v = (f.sensivel ? (fich.sensitive || {}) : (fich.data || {}))[f.k] || ''; if (f.sensivel) sensitive[f.k] = v; else data[f.k] = v; });
          await api().px('contacts.setFields', { workspaceId: wsId(), contactId: up.id, areaId: a.id, data, sensitive });
        }
        // conferência: só confirma depois de reler do servidor e achar o cadastro
        ST.contacts = null; ST.fields = {}; let seen = true;
        try { const l = await loadContacts(); seen = !!(l || []).find((c) => c.id === up.id); } catch { seen = true; /* a gravação já foi confirmada pelo servidor; a lista atualiza depois */ }
        if (!seen) throw Object.assign(new Error('não conferido'), { code: 'NETWORK' });
        setBusy(false);
        if (isNew) { ST.saved = { id: up.id, name: up.displayName, email: up.email, phone: up.phoneHint }; clearDraft('novo'); }
        else { F.dirty = false; writeDrafts(); toast('Alterações salvas.'); }
        Promise.resolve(refreshLists()).catch(() => {}); // atualiza as outras listas sem redesenhar a tela
        ST.host.render();
      } catch (e) {
        setBusy(false);
        if (e && e.code === 'DUPLICATE_CONTACT') { const d = e.details || {}; F.dup = { existingId: d.existingId, existingName: d.existingName, field: d.field || 'email' }; ST.host.render(); return; }
        err(e, { write: true, what: 'cadastro', retry: () => save(opts) }); // seguro repetir: o servidor reconhece o mesmo pedido (requestId) e a ficha é idempotente
      }
    };
    saveBtn.addEventListener('click', () => save());
    setBusy(false);
    const dupBox = F.dup ? h('div', { class: 'note warn px-dup', role: 'alert' }, icon('alert', 16),
      h('div', { class: 'px-dup-in' }, h('b', { text: F.dup.field === 'phone' ? 'Já existe um cadastro com este telefone' : 'Já existe um cadastro com este e-mail' }),
        h('span', { text: (F.dup.existingName ? F.dup.existingName + ' já está na sua lista.' : 'Já está na sua lista.') + (F.dup.field === 'phone' ? ' Pode ser a mesma pessoa.' : '') }),
        h('div', { class: 'px-dup-acts' },
          F.dup.existingId ? h('button', { class: 'btn sm ghost', type: 'button', on: { click: () => ST.host.go('#/cliente/' + F.dup.existingId) } }, icon('eye', 14), 'Abrir o cadastro existente') : null,
          F.dup.field === 'phone' ? h('button', { class: 'btn sm', type: 'button', on: { click: () => { save({ allowDuplicate: true }); } } }, 'Salvar mesmo assim') : h('button', { class: 'btn sm ghost', type: 'button', on: { click: () => { F.dup = null; ST.host.render(); setTimeout(() => mailIn.focus(), 50); } } }, 'Corrigir o e-mail')))) : null;
    const created = !isNew && (ST.contacts || []).find((x) => x.id === id);
    return h('div', { class: 'px-form-page px-grid' },
      h('section', { class: 'glass px-card px-f-head px-span' }, av,
        h('div', { class: 'px-f-head-in' }, h('small', { class: 'px-f-kick', text: isNew ? 'Novo cadastro · ' + a.termos.cliente : 'Cadastro · ' + a.termos.cliente }),
          fld('name', 'Nome', nameIn),
          h('div', { class: 'px-f-tags', role: 'group', 'aria-label': 'Tipo de contato' }, ['cliente', 'fornecedor', 'parceiro'].map(tagBtn)))),
      !isNew ? h('section', { class: 'glass px-card px-quick' },
        h('button', { class: 'px-quick-btn', type: 'button', on: { click: () => { ST.form = { contactId: id }; ST.passo = 1; ST.host.go('#/orcamento'); } } }, h('span', { class: 'px-quick-ico' }, icon('list', 18)), h('span', { text: 'Criar orçamento' })),
        h('button', { class: 'px-quick-btn', type: 'button', on: { click: () => { ST.apptForm = { appt: true, contactId: id, kind: a.tiposCompromisso[0] || 'Compromisso', start: '', dur: 60 }; ST.host.go('#/agenda'); } } }, h('span', { class: 'px-quick-ico' }, icon('calendar', 18)), h('span', { text: 'Agendar atendimento' }))) : null,
      card(head('Contato', h('span', { class: 'pill muted', text: 'opcional' })), fld('email', 'E-mail', mailIn, 'Necessário para o orçamento virar acordo.'), fld('tel', 'Telefone', telIn, 'Com DDD. Só você vê.'), dupBox),
      campos.length ? card(head('Ficha · ' + a.curto), h('div', { class: 'px-f-fichas' }, campos.map(fichaInput)),
        campos.some((f) => f.sensivel) ? h('div', { class: 'note warn', style: { marginTop: '8px' } }, icon('shield', 16), 'Anote só o que o cliente informou e permitiu. Campos “só você vê” nunca vão para a outra parte nem para o PX CORE.') : null) : null,
      h('div', { class: 'px-savebar px-span' }, saveBtn,
        h('button', { class: 'btn ghost', type: 'button', on: { click: () => (ST.host.back ? ST.host.back() : ST.host.go('#/clientes')) } }, isNew ? 'Cancelar' : 'Voltar'),
        h('span', { class: 'px-savehint small muted', text: F.dirty ? 'Rascunho guardado neste aparelho.' : (created ? 'Cadastrado em ' + new Date(created.createdAt).toLocaleDateString('pt-BR') : '') })));
  }

  function agenda() {
    const a = A(), list = (ST.appts || []).filter((x) => x.status !== 'cancelado');
    const byDay = {};
    list.forEach((x) => { const d = new Date(x.startsAt).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); (byDay[d] = byDay[d] || []).push(x); });
    const days = Object.keys(byDay).sort();
    const F = ST.apptForm && ST.apptForm.appt ? ST.apptForm : (ST.apptForm = { appt: true, contactId: (ST.contacts && ST.contacts[0] && ST.contacts[0].id) || '', kind: a.tiposCompromisso[0] || 'Compromisso', start: '', dur: 60 });
    const save = async () => {
      if (F.busy) return; // toque duplo / reenvio: um agendamento por vez
      try {
        if (!F.contactId || !F.start) { toast('Escolha o contato e o horário.', 'err'); return; }
        F.busy = true;
        const start = new Date(F.start);
        const end = new Date(start.getTime() + (Number(F.dur) || 60) * 60000);
        await api().px('appointments.upsert', { workspaceId: wsId(), contactId: F.contactId, areaId: a.id, kind: F.kind || 'Compromisso', startsAt: start.toISOString(), endsAt: end.toISOString() });
        ST.appts = null; ST.apptForm = null; toast('Compromisso agendado.'); await refreshLists(); ST.host.render();
      } catch (e) { F.busy = false; err(e, { write: true, what: 'agenda' }); }
    };
    return h('div', { class: 'px-stack' },
      h('div', { class: 'px-legend' }, (a.tiposCompromisso || []).map((t) => h('span', { class: 'chip sm', text: t }))),
      card(head('Agendar ' + a.termos.compromisso.toLowerCase()),
        h('div', { class: 'px-form2' },
          h('label', null, a.termos.cliente, h('select', { class: 'field', on: { change: (e) => { F.contactId = e.target.value; } } },
            h('option', { value: '', text: 'Escolha…' }), ...(ST.contacts || []).map((c) => h('option', { value: c.id, selected: c.id === F.contactId || null, text: c.displayName })))),
          h('label', null, 'Tipo', h('input', { class: 'field', value: F.kind, on: { input: (e) => { F.kind = e.target.value; } } })),
          h('label', null, 'Início', h('input', { class: 'field', type: 'datetime-local', value: F.start, on: { input: (e) => { F.start = e.target.value; } } })),
          h('label', null, 'Duração (min)', h('input', { class: 'field', type: 'number', value: String(F.dur), on: { input: (e) => { F.dur = e.target.value; } } }))),
        h('div', { class: 'px-actions' }, h('button', { class: 'btn lime sm', on: { click: save } }, icon('plus', 16), 'Agendar'))),
      card(head(a.termos.agenda), days.length ? days.map((d) => h('div', { class: 'px-day' }, h('div', { class: 'px-day-h' }, h('b', { text: dShort(d) })),
        h('ul', { class: 'px-list' }, byDay[d].map((x) => h('li', { class: 'px-row', on: { click: () => ST.host.go('#/cliente/' + x.contactId) } }, h('span', { class: 'px-time num', text: hhmm(x.startsAt) }), h('span', { class: 'px-row-main' }, h('b', { text: x.kind }), h('small', { text: x.contactName })), pill(x.status)))))) : h('p', { class: 'small muted', text: 'Nenhum compromisso neste período.' })));
  }

  function openQuote(q) {
    if (!q) return;
    const passo = q.status === 'aceito' ? 4 : q.status === 'enviado' ? 2 : q.status === 'rascunho' ? 1 : 2;
    ST.passo = passo;
    ST.form = { quoteReady: true, contactId: q.contactId, title: q.title, items: q.items || [], installments: q.installments, downPaymentCents: q.downPaymentCents || 0, firstDue: q.firstDue || '', passo, current: q, agreement: q.agreementId ? { id: q.agreementId, status: q.status === 'aceito' ? 'proposed' : '' } : null };
  }

  function orcamento() {
    const a = A();
    const F = (ST.form && ST.form.quoteReady) ? ST.form : (ST.form = {
      quoteReady: true, contactId: (ST.form && ST.form.contactId) || (ST.contacts && ST.contacts[0] && ST.contacts[0].id) || '',
      title: a.modelo.titulo, items: (a.modelo.itens || [['Serviço', 10000]]).map(([l, c]) => ({ label: l, cents: c })),
      installments: a.modelo.parcelas || 3, downPaymentCents: a.modelo.sinal || 0, firstDue: '', passo: ST.passo || 1, current: null,
    });
    const total = F.items.reduce((s, i) => s + (Number(i.cents) || 0), 0);
    const contact = (ST.contacts || []).find((c) => c.id === F.contactId);
    const goStep = (n) => { F.passo = n; ST.passo = n; ST.host.render(); };
    const enviar = async () => {
      if (F.busy) return; // toque duplo: um envio por vez
      try {
        if (!F.contactId) { toast('Escolha o cliente.', 'err'); return; }
        if (!F.firstDue) { toast('Informe o primeiro vencimento.', 'err'); return; }
        F.busy = true;
        const q = await api().px('quotes.upsert', { workspaceId: wsId(), id: F.draftQuoteId || undefined, contactId: F.contactId, areaId: a.id, title: F.title, items: F.items, installments: Number(F.installments) || 1, downPaymentCents: Number(F.downPaymentCents) || 0, firstDue: F.firstDue, downDue: F.downPaymentCents ? F.firstDue : undefined });
        F.draftQuoteId = q.id; // se o envio falhar, repetir reaproveita este rascunho (não cria outro orçamento)
        const sent = await api().px('quotes.send', { workspaceId: wsId(), quoteId: q.id });
        F.busy = false; F.current = sent; ST.quotes = null; goStep(2); toast('Orçamento enviado (ainda não é dívida).');
      } catch (e) { F.busy = false; err(e, { write: true, what: 'orçamento' }); }
    };
    const virar = async () => {
      if (F.busy) return; // um acordo por vez (o servidor também recusa orçamento que já virou acordo)
      try {
        F.busy = true;
        const r = await api().px('quotes.toAgreement', { workspaceId: wsId(), quoteId: F.current.id });
        F.busy = false; F.current = r.quote; F.agreement = r.agreement; ST.quotes = null; goStep(4); toast('Virou acordo. A outra parte ainda precisa aceitar.');
      } catch (e) { F.busy = false; err(e, { write: true, what: 'acordo' }); }
    };
    const steps = ['Orçamento', 'Enviado', 'Gerar acordo', 'Acordo'];
    const stepper = h('ol', { class: 'px-stepper' }, steps.map((s, i) => h('li', { class: [i + 1 < F.passo && 'done', i + 1 === F.passo && 'cur'] }, h('i', null, i + 1 < F.passo ? icon('check', 12) : String(i + 1)), h('span', { text: s }))));
    const itens = h('table', { class: 'px-table' }, h('tbody', null, F.items.map((it) => h('tr', null, h('td', { text: it.label }), h('td', { class: 'num', text: money(it.cents) }))), h('tr', { class: 'tot' }, h('td', { text: 'Total' }), h('td', { class: 'num', text: money(total) }))));
    let body;
    if (F.passo === 1) body = [
      h('div', { class: 'px-form2' },
        h('label', null, a.termos.cliente, h('select', { class: 'field', on: { change: (e) => { F.contactId = e.target.value; } } }, h('option', { value: '', text: 'Escolha…' }), ...(ST.contacts || []).map((c) => h('option', { value: c.id, selected: c.id === F.contactId || null, text: c.displayName + (c.email ? '' : ' (sem e-mail)') })))),
        h('label', null, 'Título', h('input', { class: 'field', value: F.title, on: { input: (e) => { F.title = e.target.value; } } })),
        h('label', null, 'Parcelas', h('input', { class: 'field', type: 'number', value: String(F.installments), on: { input: (e) => { F.installments = e.target.value; } } })),
        h('label', null, 'Primeiro vencimento', h('input', { class: 'field', type: 'date', value: F.firstDue, on: { input: (e) => { F.firstDue = e.target.value; } } }))),
      itens, h('div', { class: 'px-actions' }, h('button', { class: 'btn lime', on: { click: enviar } }, 'Enviar orçamento', icon('right', 16)))];
    else if (F.passo === 2) body = [h('div', { class: 'note ok' }, icon('clock', 16), 'Orçamento enviado. Nada é cobrado antes do aceite do acordo. A contraparte não vê este orçamento, só o acordo quando ele for gerado.'), itens, h('div', { class: 'px-actions' }, h('button', { class: 'btn lime', on: { click: () => goStep(3) } }, 'Gerar o acordo', icon('right', 16)))];
    else if (F.passo === 3) body = [h('div', { class: 'note ok' }, icon('layers', 16), 'Isso chama o mesmo createAgreement da 8.2 e coloca o acordo neste espaço Empresas. A outra parte aceita pelo fluxo usual (com verificação em duas etapas).'), itens, h('div', { class: 'px-actions' }, h('button', { class: 'btn lime', on: { click: virar } }, 'Gerar acordo', icon('right', 16)))];
    else body = [
      h('div', { class: 'px-agree glass' }, h('div', { class: 'px-agree-h' }, brandMark(26), h('div', null, h('b', { text: F.title }), h('small', { text: 'Acordo ' + (F.agreement && F.agreement.id || '') + ' · ' + (contact && contact.displayName || '') }))), pill((F.agreement && F.agreement.status) || 'proposed')),
      h('div', { class: 'note ok' }, icon('handshake', 16), 'É o mesmo acordo do PACTOX. Ele aparece no PX PRO para você e no PX ONE (Pessoal) para a outra parte, até ela escolher outro contexto.'),
      h('div', { class: 'px-actions' }, h('button', { class: 'btn ghost', on: { click: () => ST.host.go('#/acordo/' + (F.agreement && F.agreement.id)) } }, 'Abrir o acordo'), h('button', { class: 'btn ghost', on: { click: () => { ST.form = null; ST.passo = 1; ST.host.go('#/orcamento'); } } }, 'Novo orçamento'))];
    return h('div', { class: 'px-stack px-narrow' }, stepper, card(head(F.title), h('div', { class: 'small muted', style: { margin: '-6px 0 12px' }, text: contact ? ('Para ' + contact.displayName) : 'Escolha o cliente' }), body));
  }

  async function refreshLists() {
    if (!active()) return;
    const now = new Date();
    const from = new Date(now); from.setDate(from.getDate() - 1);
    const to = new Date(now); to.setDate(to.getDate() + 21);
    try {
      const jobs = [loadContacts(), loadAppts(from.toISOString(), to.toISOString()), loadQuotes()];
      const wags = api().ws('ws.agreements', { workspaceId: wsId() }).then((r) => { ST.wags = r || []; });
      await Promise.all([...jobs, wags]);
    } catch (e) { console.warn(e); }
  }

  const PAGES = { experiencia: () => ({ title: 'Como você quer usar o PACTOX?', sub: 'PX ONE ou PX PRO · mesma conta', content: experiencia(), bare: true }),
    areas: () => ({ title: 'Áreas de atuação', sub: 'PX PRO · personalize sua tela', content: areasPage() }),
    inicio: () => ({ title: A().curto, sub: 'PX PRO · ' + (emp() && emp().name || 'Gestão de negócios'), content: inicioEmpresas() }),
    clientes: () => ({ title: A().termos.clientes, sub: 'Contatos da sua Minha Rede neste espaço', content: clientes() }),
    cliente: (id) => ({ title: id === 'novo' ? (ST.saved ? 'Cadastro feito' : 'Cadastro') : 'Ficha', sub: A().termos.cliente + ' · ' + A().curto, content: cliente(id) }),
    agenda: () => ({ title: A().termos.agenda, sub: 'Compromissos deste espaço · fuso de Brasília', content: agenda() }),
    orcamento: () => ({ title: 'Orçamento → acordo', sub: 'O orçamento preenche o acordo comum do PACTOX', content: orcamento() }),
  };

  root.PactoEmpresas = {
    init(host) { ST.host = host; if (host.me && host.me()) boot().then(() => host.render && host.render(), () => {}); },
    refresh() { return boot().then(refreshLists); },
    reset() { ST.enabled = false; ST.list = []; ST.contacts = ST.appts = ST.quotes = null; ST.wags = []; ST.fields = {}; ST.form = null; ST.apptForm = null; ST.areaForm = null; ST.passo = 1; ST.drafts = {}; ST.saved = null; ST.clientQ = ''; ST.ctx = 'pessoal'; try { sessionStorage.setItem('pacto8:ctx', 'pessoal'); sessionStorage.removeItem('pactox:draft:cliente'); } catch {} },
    get enabled() { return ST.enabled; },
    get active() { return active(); },
    get ctx() { return ST.ctx; },
    enterEmpresas() { if (!ST.enabled || !emp()) return false; ST.ctx = 'empresas'; persist(); return true; },
    switcher,
    handles(page) {
      if (!ST.enabled) return false;
      if (page === 'experiencia' || page === 'areas') return true;
      return active() && ['inicio', 'clientes', 'cliente', 'agenda', 'orcamento'].includes(page);
    },
    page(page, id) {
      if (!(page === 'cliente' && id === 'novo')) ST.saved = null;
      const fn = PAGES[page] || PAGES.inicio;
      return fn(id);
    },
    moreItems() {
      if (!active()) return ST.enabled ? [['experiencia', 'swap', 'PX ONE / PX PRO', 'Trocar a experiência']] : [];
      const a = A();
      return [['agenda', 'calendar', a.termos.agenda, 'Compromissos deste espaço'], ['orcamento', 'list', 'Orçamentos', 'Vira o acordo comum do PACTOX'], ['areas', 'grid', 'Áreas de atuação', 'Personalize o PX PRO'], ['experiencia', 'swap', 'Trocar para PX ONE', 'Finanças pessoais']];
    },
  };
})(self);
