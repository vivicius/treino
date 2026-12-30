// Comida: só o geral. Uma grade por semana, um toque por refeição, sem calorias.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { esc, ic, caixinha } from '../desenhos.js';
import { dm } from './hoje.js';

const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
// o dia pode vir do endereço da página: só vale AAAA-MM-DD
const ehDia = d => /^\d{4}-\d\d-\d\d$/.test(d || '');
const nomeDia = d => DIA[N.dataDe(d).getDay()];

export function telaComida({ arg, hoje, E }) {
  const P = G.plano(), C = G.comida(), R = N.refeicoesDe(P), ini = N.segundaDe(ehDia(arg) ? arg : hoje), D = N.semanaDe(ini), atual = D.includes(hoje);
  if (!R.length) return '<p class="vazio">Nenhuma refeição cadastrada.</p><a class="bt forte" href="#/comida~refeicoes">Escolher as refeições</a>';
  const grade = `<table class="grade"><thead><tr><th scope="col"><span class="so-leitor">Dia</span></th>${R.map(r => `<th scope="col">${esc(r.nome)}${r.combinado ? `<small>${esc(r.combinado)}</small>` : ''}</th>`).join('')}</tr></thead><tbody>${D.map(d => {
    const temNota = R.some(r => (C[N.chaveComida(d, r.id)] || {}).nota);
    return `<tr class="${d === hoje ? 'hoje' : d > hoje ? 'depois' : ''}"><th scope="row"><a href="#/comida${atual ? '' : '/' + ini}~dia/${d}" aria-label="${nomeDia(d)}, ${dm(d)}: ver e anotar"><b>${CURTO[N.dataDe(d).getDay()]}</b><span>${dm(d)}</span>${temNota ? ic('nota') : ''}</a></th>${R.map(r => { const ok = N.comeu(C, d, r.id); return `<td><button data-a="comer" data-d="${esc(d)}" data-r="${esc(r.id)}" aria-pressed="${ok}" aria-label="${esc(r.nome)}, ${nomeDia(d)}"${d > hoje ? ' disabled' : ''}>${caixinha(ok, E.recem === d + r.id)}</button></td>`; }).join('')}</tr>`;
  }).join('')}</tbody></table>`;

  // quatro semanas até ontem: qual refeição mais escapa
  const dias = Array.from({ length: 28 }, (_, i) => N.somaDias(hoje, -1 - i)), prim = Object.values(C).filter(c => c.ok && !c.del).map(c => c.d).sort()[0], conta = prim ? dias.filter(d => d >= prim) : [];
  const linhas = R.map(r => ({ r, n: conta.filter(d => N.comeu(C, d, r.id)).length })), pior = [...linhas].sort((a, b) => a.n - b.n)[0];
  const geral = conta.length >= 3 ? `<section class="geral"><h2>${conta.length >= 28 ? 'Últimas 4 semanas' : `Últimos ${conta.length} dias`}</h2><table><tbody>${linhas.map(({ r, n }) => `<tr><th scope="row">${esc(r.nome)}</th><td aria-hidden="true"><div class="tira">${[...conta].reverse().map(d => `<i${N.comeu(C, d, r.id) ? ' class="s"' : ''}></i>`).join('')}</div></td><td>${n} de ${conta.length}</td></tr>`).join('')}</tbody></table>${pior.n < conta.length * .75 ? `<p class="recado">A que mais escapa: ${esc(pior.r.nome.toLowerCase())}${pior.r.combinado ? `, ${esc(pior.r.combinado)}` : ''}.</p>` : ''}</section>` : '';
  return `<div class="comida"><section class="bloco"><header class="nav-semana"><a class="bt so-ic" href="#/comida/${N.somaDias(ini, -7)}" aria-label="Semana anterior">${ic('esq')}</a><h2>${atual ? 'Esta semana' : `${dm(ini)} a ${dm(D[6])}`}</h2>${atual ? '<span class="so-ic"></span>' : `<a class="bt so-ic" href="#/comida${N.somaDias(ini, 7) >= N.segundaDe(hoje) ? '' : '/' + N.somaDias(ini, 7)}" aria-label="Próxima semana">${ic('dir')}</a>`}</header>${grade}</section>${geral}<a class="bt" href="#/comida~refeicoes">${ic('lapis')}Refeições e lembretes</a></div>`;
}

export function folhaDia({ args: [d] }) {
  if (!ehDia(d)) return { titulo: 'Comida', html: '<p class="vazio">Este dia não existe.</p>' };
  const C = G.comida(), R = N.refeicoesDe(G.plano());
  return { titulo: `${nomeDia(d)[0].toUpperCase()}${nomeDia(d).slice(1)}, ${dm(d)}`, html: `<ul class="dia-comida">${R.map(r => { const c = C[N.chaveComida(d, r.id)] || {}, ok = N.comeu(C, d, r.id); return `<li><button class="prato" aria-pressed="${ok}" data-a="comer" data-d="${esc(d)}" data-r="${esc(r.id)}">${caixinha(ok)}<span><b>${esc(r.nome)}</b>${r.combinado ? `<small>${esc(r.combinado)}</small>` : ''}</span></button><label><span class="so-leitor">Anotação de ${esc(r.nome)}</span><input class="caneta" data-m="notaComida" data-d="${esc(d)}" data-r="${esc(r.id)}" value="${esc(c.nota || '')}" maxlength="120" placeholder="o que foi (se quiser)"></label></li>`; }).join('')}</ul>` };
}

const HORAS = { cafe: '08:00', almoco: '12:00', tarde: '16:00', janta: '20:00' };
export function folhaRefeicoes() {
  const R = N.refeicoesDe(G.plano());
  return { titulo: 'As refeições', sub: 'Valem no site e no relógio', html: `<ol class="refeicoes">${R.map((r, k) => `<li><span class="setas"><button data-a="moverRef" data-r="${esc(r.id)}" data-v="-1" aria-label="Subir ${esc(r.nome)}"${k ? '' : ' disabled'}>${ic('cima')}</button><button data-a="moverRef" data-r="${esc(r.id)}" data-v="1" aria-label="Descer ${esc(r.nome)}"${k < R.length - 1 ? '' : ' disabled'}>${ic('baixo')}</button></span><div><input aria-label="Nome da refeição" data-m="refCampo" data-r="${esc(r.id)}" data-c="nome" value="${esc(r.nome)}" maxlength="24"><input aria-label="Combinado de ${esc(r.nome)}" class="caneta" data-m="refCampo" data-r="${esc(r.id)}" data-c="combinado" value="${esc(r.combinado || '')}" maxlength="60" placeholder="o combinado (uma fruta, com carboidrato…)">${r.aviso ? `<span class="lembrete"><label>${ic('sino')}<input type="time" aria-label="Hora do lembrete: ${esc(r.nome)}" data-m="refAviso" data-r="${esc(r.id)}" value="${esc(r.aviso)}"></label><button class="bt" data-a="avisoRef" data-r="${esc(r.id)}" data-v="">Desligar</button></span>` : `<button class="bt lembrar" data-a="avisoRef" data-r="${esc(r.id)}" data-v="${HORAS[r.id] || '12:00'}">${ic('sino')}Lembrar no relógio</button>`}</div><button class="tirar" data-a="tirarRef" data-r="${esc(r.id)}" aria-label="Tirar ${esc(r.nome)}">${ic('x')}</button></li>`).join('')}</ol><button class="bt forte" data-a="novaRef">${ic('mais')}Refeição</button><p class="ajuda">O lembrete vibra no relógio, com um botão para marcar que comeu. Se a refeição já estiver marcada, ele não aparece. O relógio busca o que você mudou aqui de tempos em tempos (até 4 horas) ou assim que você abre o app nele.</p>` };
}

export const acoesComida = {
  moverRef: d => { const R = N.refeicoesDe(G.plano()), i = R.findIndex(r => r.id === d.r), j = i + +d.v; if (!R[j]) return; [R[i], R[j]] = [R[j], R[i]]; R.forEach((r, k) => { if (r.ordem !== k + 1) G.mudarPlano('refeicoes', r.id, x => ({ ...x, ordem: k + 1 })); }); },
  tirarRef: (d, el, E) => { const r = G.plano().refeicoes[d.r]; G.apagar('plano', 'refeicoes', d.r); E.avisar(`${r.nome} saiu da lista`, () => G.mudarPlano('refeicoes', d.r, r)); },
  avisoRef: d => G.mudarPlano('refeicoes', d.r, r => ({ ...r, aviso: d.v || undefined })),
  novaRef: () => { const R = N.refeicoesDe(G.plano()); G.mudarPlano('refeicoes', N.novoId('r'), { nome: 'Refeição nova', combinado: '', ordem: Math.max(0, ...R.map(r => r.ordem || 0)) + 1 }); },
};
export const mudancasComida = {
  notaComida: (v, d) => G.notaComida(d.d, d.r, v),
  refAviso: (v, d) => { if (/^\d\d:\d\d$/.test(v)) G.mudarPlano('refeicoes', d.r, r => ({ ...r, aviso: v })); },
  refCampo: (v, d) => { if (v.trim() || d.c !== 'nome') G.mudarPlano('refeicoes', d.r, r => ({ ...r, [d.c]: v.trim() })); },
};
