// Folha das dicas para ganhar músculo: primeiro o que vale agora, com os seus números; o resto fica fechado até tocar.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import * as W from '../ganho.js';
import { esc } from '../desenhos.js';
import { passo } from './exercicio.js';
import { dm } from './hoje.js';

const g = kg => Math.round(kg * 1000 / 10) * 10, faixa = kg => W.faixaDeGanho(kg).map(g).join(' a ');

function doPeso(P) {
  const u = P.at(-1); if (!u) return ['Peso', 'Anote o seu <a href="#/historico~corpo">peso</a> uma vez por semana. É ele que diz se a comida está dando.'];
  const r = W.ritmoPeso(P), alvo = `O bom para você é ganhar de ${faixa(u.kg)} g por semana.`;
  if (!r) return ['Peso', `${alvo} Anote uma vez por semana, de manhã: com 3 pesos em 2 semanas eu digo como está indo.`];
  const v = `${r.kg < 0 ? 'perdendo' : 'ganhando'} ${Math.abs(g(r.kg))} g por semana`;
  return ['Peso', r.da === 'pouco' ? `Você está ${v}. É pouco: ${alvo.toLowerCase()} Ponha mais uns 300 kcal por dia, como uma banana com duas colheres de pasta de amendoim.` : r.da === 'muito' ? `Você está ${v}. Passou do ponto: ${alvo.toLowerCase()} Acima disso vem mais gordura que músculo.` : `Você está ${v}. É o ritmo certo, continue assim.`];
}
const mais = (k, titulo, html, E) => `<details class="dados"${E.abertos[k] ? ' open' : ''} data-abre="${k}"><summary>${titulo}</summary>${html}</details>`;
const sobraHoje = (P, hoje) => N.sobraEm(P, hoje) ?? (N.fasesDe(P).find(f => f.sobra >= 0) || {}).sobra ?? 2; // antes de o plano começar, a da primeira fase
const lista = L => `<ul class="pontos">${L.map(x => `<li>${x}</li>`).join('')}</ul>`;

export function folhaDicas({ hoje, E }) {
  const P = G.plano(), pesos = G.pesos(), kg = (pesos.at(-1) || {}).kg, F = N.fasesDe(P), sobra = sobraHoje(P, hoje), vem = F.filter(f => f.de > hoje && f.sobra >= 0);
  const [a, b] = kg ? W.proteina(kg) : [], s = W.seriesNoTempo(P, hoje);
  const agora = [doPeso(pesos), ['Proteína', kg ? `De ${a} a ${b} g por dia, dividida em umas 4 refeições de ${Math.round(kg * .4)} a ${Math.round(kg * .55)} g.` : 'De 1,6 a 2,2 g por quilo do seu peso, por dia.'], ['Esforço', `Em cada série, ${sobra > 0 ? `pare quando ainda daria para fazer mais ${sobra}` : 'vá até não dar mais'}, sem perder a forma.`]];
  return { titulo: 'Dicas para ganhar músculo', sub: 'com os seus números', html: `<dl class="agora">${agora.map(([t, x]) => `<div><dt>${t}</dt><dd>${x}</dd></div>`).join('')}</dl>
    ${s.linhas.length ? `<section><h3>Séries por semana</h3><table class="volume"><thead><tr><th scope="col"><span class="so-leitor">Músculo</span></th>${s.dias.map(d => `<th scope="col">${d <= hoje ? 'agora' : dm(d)}</th>`).join('')}</tr></thead><tbody>${s.linhas.map(([m, L]) => `<tr><th scope="row">${esc(m)}</th>${L.map(n => `<td class="${n >= 10 ? 'cheio' : n < 5 ? 'pouco' : ''}">${n || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="ajuda">Em caneta, 10 ou mais: a faixa em que mais se cresce. De 5 a 9 já cresce bem para quem está voltando. Exercício que só ajuda o músculo conta meia série.</p></section>` : ''}
    <div class="mais">${mais('d-esforco', 'Quanto forçar em cada série', `${passo('Repetições sobrando', sobra, 'sobra', '')}${vem.length ? `<p class="ajuda">Já marcado: ${vem.map(f => `${f.sobra} a partir de ${dm(f.de)}`).join(', ')}.</p>` : ''}${lista(['Se no fim da série você faria mais 5, a carga está leve.', 'Nos exercícios de máquina e de braço, a última série pode ir até quase não sair mais.', 'No agachamento e no stiff deixe sempre 2 sobrando: ali, cansado, a postura vai embora.', 'Repetição roubada não conta.'])}`, E)}
    ${mais('d-carga', 'Quando subir a carga', lista(['Fez o máximo de repetições em todas as séries? Suba. O relógio e a ficha avisam: “pode subir”.', 'Subiu e caiu para o mínimo de repetições? É assim mesmo. Volte a somar uma por treino.', 'Caiu em dois treinos seguidos? Veja sono e comida, e faça uma semana com 2 séries de cada.']), E)}
    ${mais('d-forma', 'Como fazer cada repetição', lista(['Desça em 2 ou 3 segundos e suba com força.', 'Vá até o músculo esticar bem. Meia repetição com muito peso rende menos.', 'Cada exercício tem a dica dele: toque no nome, na ficha.']), E)}
    ${mais('d-comida', 'O que comer', lista(['Mais ou menos: 100 g de frango ou carne têm 30 g de proteína; 3 ovos, 18 g; um copo de leite, 8 g; uma concha de feijão, 5 g.', 'Arroz, pão, macarrão e fruta dão a força do treino. Quem quer ganhar peso não corta.', 'Sem fome? Beba: vitamina de leite, banana, aveia e pasta de amendoim.', 'Creatina é opcional: 3 a 5 g por dia, todo dia. É o suplemento mais estudado. Com problema nos rins, fale antes com um médico.']), E)}
    ${mais('d-descanso', 'Descanso, sono e corrida', lista(['Durma de 7 a 9 horas.', 'Entre as séries, de 1 minuto a 1 minuto e meio basta. No agachamento e no leg, 2.', 'A corrida não atrapalha o músculo, se a comida cobrir o que ela gasta.']), E)}
    ${mais('d-along', 'Alongar antes sem perder força', lista(['Alongar muito um músculo logo antes de treinar ele tira repetições e, com os meses, crescimento.', 'Por isso cada rotina vai fundo no que não trabalha no dia e fica em 25 ou 30 segundos no que vai trabalhar.', 'Tem que esticar forte, sem dor aguda nem formigamento. Dolorido do treino? Vá mais leve.', 'Só alongar fica guardado no histórico, mas não conta como treino.']), E)}
    ${mais('d-depois', 'Depois de uns dois meses', lista(['Troque um ou dois exercícios por ficha, não tudo: sem repetir, não dá para ver a carga subir.', 'Com 4 dias por semana, uma boa divisão é duas vezes a parte de cima e duas a de baixo. Cabem mais séries sem um dia enorme.', 'Uma semana leve a cada 6 ou 8 ajuda a continuar subindo.']), E)}
    ${mais('d-fontes', 'De onde isso saiu', `<ul class="pontos">${W.FONTES.map(([t, q, id]) => `<li>${t}: <a href="https://pubmed.ncbi.nlm.nih.gov/${id}/" target="_blank" rel="noopener">${q}</a></li>`).join('')}</ul><p class="ajuda">São médias de muita gente e não trocam um profissional que veja você treinar.</p>`, E)}</div>` };
}
export const acoesDicas = { sobra: d => { const P = G.plano(), hoje = N.diaDe(Date.now()); G.mudarFase({ sobra: Math.min(5, Math.max(0, sobraHoje(P, hoje) + +d.v)) }); } };
