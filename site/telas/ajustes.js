// Ajustes: meta, batimentos, nuvem, relógio e TickTick.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { esc, ic } from '../desenhos.js';
import { passo } from './exercicio.js';
import { dm } from './hoje.js';

const horaDe = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const NUVEM = {
  parada: ['esperando', ''], indo: ['sincronizando…', ''], ok: ['tudo guardado na nuvem', 'ok'], 'sem-chave': ['só neste aparelho', 'falta'],
  'sem-internet': ['sem internet, guardado aqui', 'falta'], 'chave-ruim': ['a chave não vale mais', 'ruim'], erro: ['não consegui enviar', 'ruim'],
};

export function telaAjustes() {
  const e = G.estado, P = G.plano(), max = N.fcMaxima(P), fixa = G.ajuste('fcmax'), nasc = G.ajuste('nascimento'), daFicha = G.chaveDaFicha(), tem = !!G.chave(), tt = !!G.chaveTT(), hoje = N.diaDe(Date.now()), meta = N.metaEm(P, hoje), vem = N.fasesDe(P).find(f => f.de > hoje && f.meta && f.meta !== meta);
  const TT = { ok: 'ligado', indo: 'sincronizando…', parada: 'ligado', 'chave-ruim': 'o TickTick recusou a chave', 'sem-lista': 'não achei a lista Treino lá', erro: e.erroTT || 'não consegui falar com o TickTick' }[e.tt];
  return `<div class="ajustes"><section><h2>Treino</h2>${passo('Meta de treinos na semana', meta, 'meta', '')}<p class="ajuda">Cada semana com a meta cheia vale 1 ponto no nível de Saúde da Ficha, até 8. As semanas que já passaram ficam com a meta que tinham.${vem ? ` Em ${dm(vem.de)} ela passa para ${vem.meta}.` : ''}</p></section>
    <section><h2>Batimentos</h2><label class="campo"><span>Ano em que você nasceu</span><input inputmode="numeric" maxlength="4" data-m="nascimento" value="${nasc ?? ''}" placeholder="2000"></label><label class="campo"><span>Batimento máximo, se já mediu</span><input inputmode="numeric" maxlength="3" data-m="fcmax" value="${fixa ?? ''}" placeholder="${max || 'pela idade'}"></label>
      <p class="ajuda">${max ? `Com máximo de ${max}, a zona leve começa em ${Math.round(max * .5)} e a forte em ${Math.round(max * .8)}. É uma conta aproximada.` : 'Sem isso o relógio mostra os batimentos, mas não as zonas.'}</p></section>
    <section><h2>Nuvem</h2><p class="situacao ${NUVEM[e.nuvem][1]}">${NUVEM[e.nuvem][0]}${e.nuvem === 'ok' && e.quando ? ` às ${horaDe(e.quando)}` : ''}</p>${e.nuvem === 'erro' ? `<p class="ajuda">${esc(e.erro)}</p>` : ''}
      ${daFicha ? '<p class="ajuda">Usa a mesma ligação da Ficha do Vini. Os treinos ficam no seu repositório particular.</p>' : `<p class="ajuda">Abra a Ficha do Vini neste aparelho e ligue a sincronia lá, que aqui liga junto. Ou cole a chave:</p><form class="chave" data-f="chave"><input type="password" autocomplete="off" aria-label="Chave da sincronia" placeholder="${tem ? 'chave guardada' : 'cole a chave aqui'}"><button class="bt">${tem ? 'Trocar' : 'Ligar'}</button></form>`}
      ${tem ? `<button class="bt" data-a="nuvem">Sincronizar agora</button>` : ''}</section>
    <section><h2>Relógio</h2><p class="ajuda">O relógio usa a mesma chave. Na instalação, copie aqui e cole quando o instalador pedir.</p><button class="bt" data-a="copiarChave"${tem ? '' : ' disabled'}>${ic('copiar')}Copiar a chave para o relógio</button></section>
    <section><h2>TickTick</h2>${tt ? `<p class="situacao ${e.tt === 'ok' || e.tt === 'parada' || e.tt === 'indo' ? 'ok' : 'ruim'}">${esc(TT)}</p><p class="ajuda">A lista Treino tem uma tarefa para cada dia de treino. Quando um treino chega do relógio, a do dia é concluída sozinha; se você faltar, as próximas mudam para o treino certo.</p><div class="botoes"><button class="bt" data-a="desligarTT">Desligar neste aparelho</button></div>` : `<p class="ajuda">Conclui a tarefa do dia, na lista Treino do TickTick, quando o treino chega do relógio.</p><ol class="passos"><li>No TickTick do computador: foto, Configurações, Conta, Senha da API.</li><li>Crie uma senha, copie e cole aqui. Ela fica só neste aparelho.</li></ol><form class="chave" data-f="ticktick"><input type="password" autocomplete="off" aria-label="Senha da API do TickTick" placeholder="cole a senha da API"><button class="bt">Ligar</button></form>`}</section></div>`;
}

export const acoesAjustes = {
  meta: d => G.mudarFase({ meta: Math.min(7, Math.max(1, N.metaEm(G.plano(), N.diaDe(Date.now())) + +d.v)) }),
  nuvem: () => G.sincronizarJa(),
  copiarChave: async (d, el, E) => { try { await navigator.clipboard.writeText(G.chave()); E.avisar('Chave copiada. Cole no instalador do relógio.'); } catch { E.avisar('O navegador não deixou copiar.'); } },
  desligarTT: (d, el, E) => { G.porChaveTT(''); E.pintar(); E.avisar('TickTick desligado neste aparelho. O que está lá continua.'); },
};
export const mudancasAjustes = {
  nascimento: v => { const n = parseInt(v, 10), a = new Date().getFullYear(); G.mudarAjuste('nascimento', n > a - 100 && n < a - 8 ? n : null); },
  fcmax: v => { const n = parseInt(v, 10); G.mudarAjuste('fcmax', n >= 120 && n <= 230 ? n : null); },
};
export const formulariosAjustes = {
  chave: v => v && G.porChave(v),
  ticktick: (v, E) => { if (v) { G.porChaveTT(v); E.pintar(); } },
};
