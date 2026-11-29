/* PACTOX · PX LINK (Convites e conexões) · lógica pura do cliente (sem DOM e sem rede). Navegador: window.PxLink · Node: require.
   Aqui ficam as regras que PRECISAM ser iguais no teste e na tela: mensagem do convite, links de compartilhamento, leitura do token na URL,
   finalidades do cadastro, recomendação PX ONE/PX PRO e os textos da apresentação.
   Regras de segurança refletidas aqui:
   · o token vai SÓ no fragmento da URL (#/convite/<token>): fragmento nunca é enviado ao servidor, ao GitHub Pages, nem a robôs de pré-visualização do WhatsApp;
   · a mensagem e a URL NUNCA levam valores, dívidas, documentos, nomes ou e-mails;
   · assinatura institucional exatamente: powered by HINGABEXIT. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PxLink = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SIGNATURE = 'powered by HINGABEXIT';
  const TOKEN_RE = /^[A-Za-z0-9_-]{43,86}$/;
  const HASH_RE = /^#\/convite\/([A-Za-z0-9_-]{43,86})\/?$/;

  /** Mensagem institucional do WhatsApp (item 4 do t111u), linha a linha, sem nenhum dado financeiro. */
  function inviteMessage(link) {
    return ['PACTOX | O combinado tem valor.',
      'Quero registrar nosso acordo pelo PACTOX, para que possamos acompanhar os pagamentos, prazos e condições com transparência e segurança.',
      'Acesse meu convite para consultar a proposta:',
      String(link),
      SIGNATURE].join('\n');
  }
  const EMAIL_SUBJECT = 'PACTOX | O combinado tem valor.';

  /** Link seguro individual: base do app + fragmento com o token. Nada de query string, nada de identificador do acordo. */
  function inviteUrl(base, token) {
    if (!TOKEN_RE.test(String(token || ''))) throw new Error('token inválido');
    const b = String(base || '').split('#')[0].split('?')[0];
    return b + '#/convite/' + token;
  }
  /** Lê o token de um fragmento (#/convite/<token>). Devolve null se não for um convite. */
  function parseInviteHash(hash) { const m = HASH_RE.exec(String(hash || '')); return m ? m[1] : null; }

  const waMeUrl = (text) => 'https://wa.me/?text=' + encodeURIComponent(String(text));
  /** mailto: o endereço (se houver) vai só no "para" do e-mail do próprio proponente; assunto e corpo seguem a mensagem institucional. */
  function mailtoUrl(to, text) {
    const rcpt = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(String(to || '')) ? String(to) : '';
    return 'mailto:' + encodeURIComponent(rcpt).replace('%40', '@') + '?subject=' + encodeURIComponent(EMAIL_SUBJECT) + '&body=' + encodeURIComponent(String(text));
  }
  /** Quem pode usar o compartilhamento nativo (Web Share API): celular com navigator.share. Sem isso, wa.me (WhatsApp) / mailto (e-mail). */
  function pickShare(channel, nav) {
    const n = nav || {};
    const canNative = typeof n.share === 'function';
    if (channel === 'copy') return 'copy';
    if (channel === 'email') return 'mailto';
    if (channel === 'whatsapp') return canNative && /android|iphone|ipad|ipod/i.test(String(n.userAgent || '')) ? 'web_share' : 'wa_me';
    return canNative ? 'web_share' : 'copy';
  }

  /* ---------- finalidades (item 5) ---------- */
  const PURPOSES = [
    { id: 'financas', label: 'Organizar minhas finanças', icon: 'wallet', module: 'px_one' },
    { id: 'compras', label: 'Controlar compras e pagamentos', icon: 'box', module: 'px_one' },
    { id: 'vendas', label: 'Gerenciar vendas e recebimentos', icon: 'store', module: 'px_pro' },
    { id: 'emprestimos', label: 'Controlar empréstimos', icon: 'coins', module: 'px_one' },
    { id: 'negocio', label: 'Administrar meu negócio', icon: 'briefcase', module: 'px_pro' },
    { id: 'clientes', label: 'Gerenciar clientes ou alunos', icon: 'users', module: 'px_pro' },
    { id: 'explorar', label: 'Explorar o PACTOX', icon: 'spark', module: 'px_one' },
  ];
  /** Mesma regra do servidor (pxlink.js · recommend): a recomendação nunca restringe o acesso. */
  function recommend(goals) {
    const mods = new Set((goals || []).map((g) => (PURPOSES.find((p) => p.id === g) || {}).module).filter(Boolean));
    if (mods.has('px_one') && mods.has('px_pro')) return 'both';
    if (mods.has('px_pro')) return 'px_pro';
    return 'px_one';
  }
  const RECOMMENDATION = {
    px_one: { title: 'Recomendamos começar pelo PX ONE', text: 'PX ONE · Finanças pessoais. Você pode usar o PX PRO quando quiser.' },
    px_pro: { title: 'Recomendamos começar pelo PX PRO', text: 'PX PRO · Gestão de negócios. O PX ONE continua disponível para as suas finanças pessoais.' },
    both: { title: 'PX ONE e PX PRO combinam com você', text: 'PX ONE para as finanças pessoais e PX PRO para o negócio. Os dois ficam disponíveis, sem restrição.' },
  };

  /* ---------- apresentação (itens 6 e 7): textos EXATOS do t111u ---------- */
  const STORY = [
    { id: 'valor', title: 'O combinado tem valor.',
      lines: ['O PACTOX nasceu de uma necessidade real: organizar compromissos financeiros sem desgastar relações, perder informações ou depender apenas da memória.', 'Porque dinheiro não precisa ser motivo de conflito.'] },
    { id: 'clareza', title: 'Clareza para os dois lados.',
      lines: ['Quem paga e quem recebe acompanham o mesmo acordo, com valores, prazos, condições e histórico em um único lugar.', 'Menos dúvidas. Mais transparência.'] },
    { id: 'leve', title: 'Sua vida financeira, mais leve.',
      lines: ['Organize compras, vendas, empréstimos, parcelas e negociações.', 'Saiba o que precisa pagar e o que tem a receber.', 'Mais controle sobre seus compromissos.'] },
    { id: 'confianca', title: 'A confiança começa aqui.',
      lines: ['Você decide quais propostas aceitar.', 'Nenhum acordo é ativado no aplicativo sem a confirmação das duas partes.', 'Seu dinheiro. Suas decisões. Seus acordos.'] },
  ];
  const CENTRAL = 'O PACTOX nasceu para organizar acordos sem desorganizar relações.';
  /** Linha discreta conforme o tipo de convite recebido (não substitui nenhum texto da narrativa). */
  function kicker(role) {
    if (role === 'buyer') return 'Você foi convidado(a) para consultar uma proposta.';
    if (role === 'seller') return 'Você foi convidado(a) para registrar e acompanhar um combinado.';
    return '';
  }

  /** Orientação de instalação (PWA): opcional; o navegador continua seguro e a instalação não substitui login nem MFA. */
  const PWA = {
    note: 'Instalar é opcional. O PACTOX também funciona com segurança no navegador, e a instalação não substitui o login nem a verificação em duas etapas.',
    ios: ['Abra este endereço no Safari.', 'Toque em Compartilhar.', 'Escolha “Adicionar à Tela de Início”.'],
    android: ['Abra este endereço no Chrome.', 'Toque no menu ⋮.', 'Escolha “Instalar app” (ou “Adicionar à tela inicial”).'],
  };

  /** Texto de usuário → seguro para mostrar/guardar (mesma regra do servidor): sem controles, bidi, zero-width, "tags" Unicode; emojis preservados. */
  function sanitizeText(v, max = 200) {
    const s = String(v == null ? '' : v).normalize('NFC')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B\u200C\u200E\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\uFE00-\uFE0E\uFEFF\uFFF9-\uFFFC\uFFFD]/g, '')
      .replace(/[\u{E0000}-\u{E007F}]/gu, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, max).join('');
  }
  /** O convite está "aberto" na URL? (usado para decidir se o app mostra a tela neutra do convidado). Robôs de pré-visualização nunca chegam aqui com o token. */
  const NEUTRAL = { title: 'Você recebeu um convite no PACTOX', text: 'O PACTOX ajuda duas pessoas a acompanhar um acordo com clareza. Nada é ativado sem a confirmação das duas partes.' };

  return { SIGNATURE, EMAIL_SUBJECT, TOKEN_RE, inviteMessage, inviteUrl, parseInviteHash, waMeUrl, mailtoUrl, pickShare, PURPOSES, recommend, RECOMMENDATION, STORY, CENTRAL, kicker, PWA, sanitizeText, NEUTRAL };
});
