/* PACTOX · pedido de link de recuperação de senha: UM e-mail por pedido, sem disparo duplicado, espera de 120 s que sobrevive ao recarregar.
   Puro (UMD): recebe a função de envio, o armazenamento e o relógio. Não guarda e-mail nem senha: só o instante em que o próximo pedido fica liberado.
   A resposta para a tela é sempre neutra (não revela se a conta existe). O limite real também é do servidor (Supabase Auth); este é o da tela. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PactoReset = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEY = 'pacto8:reset-cooldown'; // mesmo prefixo das chaves existentes; guarda só { until }
  const WAIT_MS = 120000, DEBOUNCE_MS = 1200;
  function create({ send, storage, now = () => Date.now(), waitMs = WAIT_MS } = {}) {
    if (typeof send !== 'function') throw new Error('send obrigatório');
    let inflight = null, lastDone = -Infinity;
    const read = () => { try { const v = JSON.parse((storage && storage.getItem(KEY)) || 'null'); return v && Number.isFinite(v.until) ? v.until : 0; } catch { return 0; } };
    const write = (until) => { try { if (storage) storage.setItem(KEY, JSON.stringify({ until })); } catch {} };
    /** segundos até poder pedir de novo (0 = liberado); nunca passa de waitMs (relógio adulterado não trava a tela) */
    function remaining() { const r = read() - now(); if (r <= 0) return 0; return Math.ceil(Math.min(r, waitMs) / 1000); }
    /** pede o link. Pedidos repetidos enquanto um está em andamento devolvem a MESMA promessa (um único envio).
        Devolve { sent: true, wait } (neutro) ou lança o erro que a pessoa precisa ver (rede, CAPTCHA, e-mail inválido, limite geral). */
    function request(email, captchaToken) {
      if (inflight) return inflight;
      const left = remaining();
      if (left > 0) return Promise.resolve({ sent: false, wait: left, cooling: true });
      if (now() - lastDone < DEBOUNCE_MS) return Promise.resolve({ sent: false, wait: remaining(), debounced: true });
      inflight = (async () => {
        try {
          const r = await send(email, captchaToken);
          // o servidor pode pedir mais espera ("só depois de N s"): vale o maior dos dois prazos
          const extra = r && Number(r.retryAfter) > 0 ? Number(r.retryAfter) * 1000 : 0;
          write(now() + Math.max(waitMs, extra));
          return { sent: true, wait: remaining() };
        } finally { inflight = null; lastDone = now(); }
      })();
      return inflight;
    }
    return { request, remaining, get busy() { return !!inflight; }, clear: () => { try { storage && storage.removeItem(KEY); } catch {} } };
  }
  const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  return { create, fmt, KEY, WAIT_MS };
});
