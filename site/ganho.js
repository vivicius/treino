// Ganho de músculo: as contas e os textos das dicas. Só contas puras aqui, para dar para testar.
import * as N from './nucleo.js';

/* ---------- séries por semana de cada músculo ---------- */
// o músculo principal conta 1; o que ajuda conta meia série. Exercício criado por você entra pelo grupo dele
const empurra = { 'peito': 1, 'tríceps': .5, 'ombro': .5 }, puxa = { 'costas': 1, 'bíceps': .5 }, coxa = { 'coxa, frente': 1 }, tras = { 'coxa, atrás': 1 };
const MUSCULOS = {
  'supino-reto': empurra, 'supino-inclinado': empurra, 'supino-halteres': empurra, 'flexao': empurra, 'mergulho': { 'tríceps': 1, 'peito': .5 }, 'desenvolvimento': { 'ombro': 1, 'tríceps': .5 },
  'puxada-frente': puxa, 'puxada-triangulo': puxa, 'remada-baixa': puxa, 'remada-maquina': puxa, 'remada-banco': puxa, 'serrote': puxa, 'remada-curvada': puxa, 'barra-fixa': puxa,
  'levantamento-terra': { 'coxa, atrás': 1, 'costas': .5 }, 'agachamento': coxa, 'leg-press': coxa, 'cadeira-extensora': coxa, 'afundo': coxa, 'mesa-flexora': tras, 'stiff': tras, 'panturrilha': { 'panturrilha': 1 },
};
const ORDEM = ['peito', 'costas', 'ombro', 'bíceps', 'tríceps', 'coxa, frente', 'coxa, atrás', 'panturrilha', 'abdômen'], FORA = ['cardio', 'alongamento'];
export function seriesDaSemana(plano, dia) {
  const T = N.treinosEm(plano, dia), vezes = T.length ? N.metaEm(plano, dia) / T.length : 0, r = {};
  for (const t of T) for (const i of N.itensEm(plano, t, dia)) {
    const ex = plano.exercicios[i.ex]; if (FORA.includes(ex.grupo) || ex.tipo === 'cardio' || N.ehAlong(ex)) continue;
    for (const [m, q] of Object.entries(MUSCULOS[i.ex] || { [ex.grupo || 'outros']: 1 })) r[m] = (r[m] || 0) + q * (i.series ?? 1) * vezes;
  }
  for (const m in r) r[m] = Math.round(r[m]);
  return r;
}
// hoje e cada data já marcada em que a conta muda: { dias, linhas: [[músculo, [séries em cada dia]]] }
export function seriesNoTempo(plano, hoje, max = 4) {
  const F = N.fasesDe(plano), T = N.vivos(plano.treinos), I = T.flatMap(t => t.itens || []), ini = F.length && F[0].de > hoje ? F[0].de : hoje; // plano que ainda não começou
  const D = [ini, ...[...F, ...T, ...I].flatMap(x => [x.de, x.ate && N.somaDias(x.ate, 1)]).filter(d => d > ini)];
  const C = []; for (const dia of [...new Set(D)].sort()) { const s = seriesDaSemana(plano, dia), u = C.at(-1); if (!u || !N.iguais(u.s, s)) C.push({ dia, s }); }
  const cols = C.slice(0, max), nomes = [...new Set([...ORDEM, ...cols.flatMap(c => Object.keys(c.s))])].filter(m => cols.some(c => c.s[m]));
  return { dias: cols.map(c => c.dia), linhas: nomes.map(m => [m, cols.map(c => c.s[m] || 0)]) };
}

/* ---------- peso e comida ---------- */
// quilos por semana nas últimas 5 semanas, pela reta que passa no meio dos pesos. Menos de 3 pesos ou de 14 dias é só variação de um dia para o outro
export function ritmoPeso(P) {
  const u = P.at(-1), L = u ? P.filter(p => p.d >= N.somaDias(u.d, -35)) : []; if (L.length < 3) return null;
  const x = L.map(p => (N.dataDe(p.d) - N.dataDe(L[0].d)) / 6048e5), y = L.map(p => p.kg), mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
  if (x.at(-1) < 2) return null;
  const v = x.reduce((s, a, i) => s + (a - mx) * (y[i] - my), 0) / x.reduce((s, a) => s + (a - mx) ** 2, 0), [min, max] = faixaDeGanho(u.kg);
  return { kg: N.arred(v), da: v < min * .8 ? 'pouco' : v > max * 1.2 ? 'muito' : 'bom' };
}
export const faixaDeGanho = kg => [kg * .0025, kg * .005]; // 0,25 a 0,5% do peso por semana
export const proteina = kg => [Math.round(kg * 1.6 / 5) * 5, Math.round(kg * 2.2 / 5) * 5]; // gramas por dia

/* ---------- como fazer cada exercício ---------- */
export const sobraTxt = n => n > 0 ? `${n} sobrando` : 'até o fim';
export const COMO = {
  'supino-reto': 'Escápulas juntas no banco. Desça em 2 ou 3 segundos até quase encostar no peito.',
  'supino-inclinado': 'Banco baixo, uns 30°. Desça devagar até sentir o peito esticar.',
  'supino-halteres': 'Desça até os halteres ficarem na altura do peito e suba sem bater um no outro.',
  'crucifixo': 'Cotovelo levemente dobrado. Abra até esticar o peito, sem forçar o ombro.',
  'voador': 'Abra até esticar o peito, segure 1 segundo e feche.',
  'crossover': 'Um passo à frente. Deixe o cabo abrir os braços e feche apertando o peito.',
  'flexao': 'Corpo reto como uma prancha. Peito quase no chão em todas.',
  'puxada-frente': 'Deixe o braço esticar todo em cima e puxe pelos cotovelos até o queixo, sem jogar o corpo.',
  'puxada-triangulo': 'Deixe o braço esticar todo em cima e puxe até a parte de cima do peito.',
  'pull-down': 'Braço quase reto o tempo todo. Suba até esticar as costas e desça até a coxa.',
  'remada-baixa': 'Deixe o ombro ir à frente no começo e puxe até a barriga, com as costas retas.',
  'remada-maquina': 'Peito no apoio. Estique bem os braços e puxe os cotovelos para trás.',
  'remada-banco': 'Peito no banco. Estique o braço embaixo e puxe o cotovelo para trás, sem impulso.',
  'serrote': 'Costas retas. Puxe o cotovelo na direção do quadril, não do ombro.',
  'remada-curvada': 'Costas retas e joelhos dobrados. Puxe até o umbigo, sem subir o tronco.',
  'barra-fixa': 'Comece com o braço esticado. Não chegou no mínimo? Complete subindo com um apoio e descendo bem devagar.',
  'levantamento-terra': 'Barra encostada na perna e costas retas do começo ao fim. Curvou, acabou a série.',
  'desenvolvimento': 'Desça até perto da orelha e suba sem arquear as costas.',
  'elevacao-lateral': 'Carga leve e sem balanço. Suba até a altura do ombro e desça devagar.',
  'elevacao-frontal': 'Suba até a altura dos olhos e desça devagar, sem balançar.',
  'crucifixo-inverso': 'Abra pelos cotovelos, com o ombro longe da orelha. Carga leve.',
  'encolhimento': 'Suba o ombro reto para cima, segure 1 segundo e desça tudo.',
  'rosca-direta': 'Cotovelo parado do lado do corpo. Estique tudo embaixo.',
  'rosca-alternada': 'Cotovelo parado e um braço de cada vez, esticando tudo embaixo.',
  'rosca-martelo': 'Palma virada para dentro e cotovelo parado.',
  'rosca-45': 'O braço fica para trás do corpo e estica tudo embaixo: é isso que faz ela valer.',
  'rosca-corda': 'Cotovelo parado. Suba até apertar e desça até esticar.',
  'rosca-maquina': 'Não solte o peso embaixo: desça em 2 ou 3 segundos.',
  'triceps-corda': 'Cotovelo colado no corpo. Deixe a corda subir até dobrar bem o braço.',
  'triceps-barra': 'Cotovelo colado no corpo e punho firme. Estique tudo embaixo.',
  'triceps-testa': 'Desça até atrás da cabeça, não na testa: assim ele estica mais.',
  'triceps-frances': 'É o que mais estica o tríceps. Desça bem atrás da cabeça, devagar.',
  'mergulho': 'Desça até o braço ficar na altura do banco. Doeu o ombro, pare antes.',
  'agachamento': 'Desça o mais fundo que der com as costas firmes e o calcanhar no chão. Aqui deixe sempre 2 repetições sobrando.',
  'leg-press': 'Desça fundo, sem o quadril descolar do banco. Em cima, não trave o joelho.',
  'cadeira-extensora': 'Segure 1 segundo em cima e desça devagar.',
  'mesa-flexora': 'Desça devagar até esticar. Se tiver a cadeira flexora, a que se usa sentado, prefira ela: num estudo o músculo cresceu mais.',
  'stiff': 'Quadril para trás e costas retas, até esticar a parte de trás da coxa. As costas curvaram? O limite é ali.',
  'afundo': 'Passo grande e joelho de trás quase no chão.',
  'cadeira-abdutora': 'Abra, segure 1 segundo e volte devagar.', 'cadeira-adutora': 'Volte devagar, até esticar a parte de dentro da coxa.',
  'panturrilha': 'De pé e com o joelho reto. Desça o calcanhar até esticar bem e pare 1 segundo embaixo.',
  'prancha': 'Aperte o glúteo e a barriga. O quadril caiu, acabou a série.',
  'abdominal': 'Enrole a coluna, sem puxar o pescoço.', 'abdominal-maquina': 'Enrole a coluna e solte o ar em cima. Não é só dobrar o quadril.',
  'elevacao-joelhos': 'Suba o quadril no fim, enrolando a coluna, e desça sem balançar.',
};

export const FONTES = [
  ['Mais séries na semana, mais músculo, com ganho cada vez menor', 'Pelland e outros, 2026', '41343037'], ['Menos de 5, de 5 a 9 e 10 ou mais séries por semana', 'Schoenfeld e outros, 2017', '27433992'],
  ['Chegar perto do limite em cada série', 'Robinson e outros, 2024', '38393985'], ['Quanto descansar', 'Singer e outros, 2024', '39205815'],
  ['Comida e ritmo do peso para ganhar massa', 'Iraki e outros, 2019', '31247944'], ['Creatina', 'Kreider e outros, 2017', '28615996'],
  ['Corrida junto com musculação', 'Schumann e outros, 2022', '34757594'], ['Alongar logo antes tira repetições e crescimento', 'Junior e outros, 2017', '28251401'],
  ['Quanto o alongamento curto e o longo tiram de força', 'Behm e outros, 2016', '26642915'], ['Flexora sentada ou deitada', 'Maeo e outros, 2021', '33009197'],
];
