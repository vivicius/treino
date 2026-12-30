// Folha dos descansos: todos os exercícios de uma ficha juntos, com o que você descansou de verdade ao lado.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { esc, ic } from '../desenhos.js';
import { posicao } from './hoje.js';

export function folhaDescansos({ args: [id], hoje }) {
  const P = G.plano(), t = P.treinos[id]; if (!t || t.del) return { titulo: 'Descansos', html: '<p class="vazio">Esta ficha foi apagada.</p>' };
  const S = G.sessoes(), L = N.itensEm(P, t, hoje).filter(i => P.exercicios[i.ex].tipo !== 'cardio' && !N.ehAlong(P.exercicios[i.ex]));
  const linha = i => {
    const ex = P.exercicios[i.ex], p = posicao(id, i.k), r = N.descansoReal(i, ex, S), d = `data-t="${esc(id)}" data-i="${p}" data-c="desc"`;
    const feito = r && r.media ? `<small>de verdade: ${r.media} s</small>` : '';
    const dica = !r || !r.da ? '' : r.da === 'mais' ? `<p class="recado">as repetições caíram muito <button class="bt" data-a="descUsar" ${d} data-v="${r.para}">Usar ${r.para} s</button></p>` : '<p class="recado">as repetições caíram muito: espere o tempo todo</p>';
    return `<li><div><b>${esc(ex.nome)}</b>${feito}</div><span class="passo"><button data-a="item" ${d} data-v="-1" aria-label="Diminuir o descanso: ${esc(ex.nome)}">${ic('menos')}</button><output>${i.desc ?? 60} s</output><button data-a="item" ${d} data-v="1" aria-label="Aumentar o descanso: ${esc(ex.nome)}">${ic('mais')}</button></span>${dica}</li>`;
  };
  return { titulo: 'Descanso entre séries', sub: t.nome, cor: t.cor, html: L.length ? `<p class="ajuda">É o tempo que o relógio conta depois de cada série. “De verdade” é o que você descansou nas últimas vezes. Se as repetições caem muito da primeira série para a última, falta descanso.</p>
    <ul class="descansos"><li class="todos"><div><b>Todos de uma vez</b></div><span class="passo"><button data-a="descTodos" data-t="${esc(id)}" data-v="-1" aria-label="Diminuir todos os descansos">${ic('menos')}</button><output>± 15 s</output><button data-a="descTodos" data-t="${esc(id)}" data-v="1" aria-label="Aumentar todos os descansos">${ic('mais')}</button></span></li>${L.map(linha).join('')}</ul>` : '<p class="vazio">Esta ficha ainda não tem exercício com séries.</p>' };
}

const limite = s => Math.min(600, Math.max(0, s));
const mudar = (t, f) => G.mudarPlano('treinos', t, x => ({ ...x, itens: x.itens.map(f) }));
export const acoesDescansos = {
  descTodos: d => { const E = G.plano().exercicios; mudar(d.t, y => E[y.ex] && E[y.ex].tipo !== 'cardio' && !N.ehAlong(E[y.ex]) ? { ...y, desc: limite((y.desc ?? 60) + d.v * 15) } : y); },
  descUsar: d => mudar(d.t, (y, k) => k === +d.i ? { ...y, desc: limite(+d.v) } : y),
};
