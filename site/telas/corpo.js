// Peso, altura e IMC. O peso é por dia, do site ou do relógio; a altura vale para sempre.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { esc, ic, graficoLinha } from '../desenhos.js';
import { dm } from './hoje.js';

const sinal = v => (v > 0 ? '+' : v < 0 ? '−' : '') + N.num(Math.abs(v), 1);
const dica = '<p class="ajuda">O IMC só junta peso e altura: não separa músculo de gordura. Para ganhar massa, olhe mais a linha do peso subindo devagar.</p>';

export function corpoHTML(larg) {
  const P = G.pesos(), u = P.at(-1), alt = G.ajuste('altura'), m = N.mudancaPeso(P), i = u && N.imc(u.kg, alt);
  const pts = P.slice(-60).map(p => ({ dia: p.d, v: p.kg, txt: `${N.num(p.kg, 1)} kg` }));
  return `<section class="medidas"><header><h2>Corpo</h2><a class="bt" href="#/historico~corpo">${ic('mais')}Anotar o peso</a></header>${u ? `<ul class="numeros"><li><b>${N.num(u.kg, 1)} kg</b><span>em ${dm(u.d)}</span></li>${m ? `<li><b>${sinal(m.kg)} kg</b><span>em ${m.dias} ${m.dias === 1 ? 'dia' : 'dias'}</span></li>` : ''}${i ? `<li><b>${N.num(i, 1)}</b><span>de IMC, ${N.faixaImc(i)}</span></li>` : ''}</ul>${graficoLinha(pts, { larg, unid: 'kg', nome: 'Peso' })}${i ? '' : '<p class="vazio"><a href="#/historico~corpo">Diga a sua altura</a> para ver o IMC.</p>'}` : '<p class="vazio">Anote o peso uma vez por semana, de manhã, sempre na mesma balança. Aqui aparece a linha dele e o IMC.</p>'}<a class="bt" href="#/historico~dicas">Dicas para ganhar músculo</a></section>`;
}

export function folhaCorpo({ hoje, E }) {
  const P = G.pesos(), d = E.diaPeso && E.diaPeso <= hoje ? E.diaPeso : hoje, x = P.find(p => p.d === d), alt = G.ajuste('altura'), u = P.at(-1), i = u && N.imc(u.kg, alt);
  return { titulo: 'Corpo', sub: i ? `IMC ${N.num(i, 1)}, ${N.faixaImc(i)}` : '', html: `<section><label class="campo"><span>Dia</span><input type="date" data-m="diaPeso" value="${d}" max="${hoje}"></label>
    <label class="campo"><span>Peso em kg</span><input inputmode="decimal" data-m="peso" data-d="${d}" value="${x ? N.num(x.kg, 1) : ''}" placeholder="${u ? `antes: ${N.num(u.kg, 1)}` : '62,5'}" maxlength="6"></label>
    <label class="campo"><span>Altura em metros</span><input inputmode="decimal" data-m="altura" value="${alt ? N.num(alt / 100) : ''}" placeholder="1,75" maxlength="5"></label></section>${i ? dica : ''}
    ${P.length ? `<section><h3>Já anotado</h3><table class="feitos datas"><tbody>${[...P].reverse().slice(0, 20).map(p => `<tr><th scope="row">${dm(p.d)}</th><td><b>${N.num(p.kg, 1)} kg</b></td><td class="fim"><button class="tirar" data-a="tirarPeso" data-d="${esc(p.d)}" aria-label="Apagar o peso de ${dm(p.d)}">${ic('x')}</button></td></tr>`).join('')}</tbody></table></section>` : ''}` };
}

const numero = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
export const acoesCorpo = {
  tirarPeso: (d, el, E) => { const p = G.pesos().find(p => p.d === d.d); if (!p) return; G.anotarPeso(p.d, null); E.avisar(`Peso de ${dm(p.d)} apagado`, () => G.anotarPeso(p.d, p.kg)); },
};
export const mudancasCorpo = {
  diaPeso: (v, d, el, E) => { E.diaPeso = /^\d{4}-\d\d-\d\d$/.test(v) ? v : null; },
  peso: (v, d, el, E) => { const n = numero(v); if (n >= 25 && n <= 300) { G.anotarPeso(d.d, Math.round(n * 10) / 10); E.avisar('Peso anotado'); } else if (v.trim()) E.avisar('Não entendi o peso. Escreva assim: 62,5'); },
  altura: (v, d, el, E) => { let n = numero(v); if (n && n < 3) n *= 100; if (n >= 100 && n <= 230) G.mudarAjuste('altura', Math.round(n)); else if (!v.trim()) G.mudarAjuste('altura', null); else E.avisar('Não entendi a altura. Escreva assim: 1,75'); },
};
