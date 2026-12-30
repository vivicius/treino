// Leva as refeições para o TickTick e traz de volta o que foi marcado lá.
// Uma tarefa por dia, de hoje até daqui a 6 dias, com as refeições como itens da checklist.
// "base" é o último estado em que os dois lados concordaram: é ela que diz qual dos dois mudou.
import { refeicoesDe, comeu, somaDias, dataDe, diaDe, canon } from './nucleo.js';

const LISTA = 'Comida', DIAS = 7;
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export class ChaveTickTick extends Error {}
export class ListaSumiu extends Error {}

export const tituloDia = dia => `Comida de ${SEMANA[dataDe(dia).getDay()]}`;
export const tituloItem = r => r.combinado ? `${r.nome}: ${r.combinado}` : r.nome;
const hora = ms => new Date(ms).toISOString().slice(0, 19) + '+0000';
const inicioDoDia = dia => { const [a, m, d] = dia.split('-').map(Number); return hora(new Date(a, m - 1, d).getTime()); };
const diaDaTarefa = t => t.startDate || t.dueDate ? diaDe(Date.parse((t.startDate || t.dueDate).replace(/\+0000$/, 'Z'))) : null;

export function criarTickTick({ api, chave }) {
  async function pedir(metodo, caminho, corpo) {
    const r = await fetch(`${api}/open/v1${caminho}`, {
      method: metodo, cache: 'no-store', body: corpo && JSON.stringify(corpo),
      headers: { Authorization: 'Bearer ' + chave, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    });
    if (r.status === 401 || r.status === 403) throw new ChaveTickTick('o TickTick recusou a chave');
    if (r.status === 429) throw new Error('o TickTick pediu uma pausa, tento de novo daqui a pouco');
    if (!r.ok) throw new Error('o TickTick respondeu ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  return {
    listas: () => pedir('GET', '/project'),
    novaLista: () => pedir('POST', '/project', { name: LISTA, color: '#e0a920', viewMode: 'list', kind: 'TASK' }),
    tarefas: (lista, de, ate) => pedir('POST', '/task/filter', { projectIds: [lista], startDate: inicioDoDia(de), endDate: inicioDoDia(ate), status: [0, 2] }),
    criar: t => pedir('POST', '/task', t),
    mudar: t => pedir('POST', '/task/' + t.id, t),
  };
}

// Acha a lista "Comida" ou cria. id = a que já estava em uso.
export async function acharLista(tt, id) {
  const L = (await tt.listas() || []).filter(l => !l.closed);
  if (id) { if (L.some(l => l.id === id)) return id; throw new ListaSumiu('a lista Comida não está mais no TickTick'); }
  return (L.find(l => l.name === LISTA) || await tt.novaLista()).id;
}

/**
 * plano, comida: do site. base: { dia: {lista, tarefa, itens: {refeição: {id, ok}}, fechada?} }
 * marcar(dia, refeicao, ok): chamado quando a novidade veio do TickTick
 * guardar(dia, base): chamado só quando a base do dia mudou
 */
export async function sincronizarTickTick({ tt, lista, plano, comida, base, hoje, marcar, guardar }) {
  const R = refeicoesDe(plano), fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fim = somaDias(hoje, DIAS - 1), T = await tt.tarefas(lista, somaDias(hoje, -30), somaDias(hoje, DIAS)) || [];
  const abertas = Object.keys(base).filter(d => d < hoje && d >= somaDias(hoje, -30) && !base[d].del && base[d].lista === lista && !base[d].fechada);
  const dias = [...abertas, ...Array.from({ length: DIAS }, (_, i) => somaDias(hoje, i))];
  let mudou = 0;

  for (const dia of dias) {
    const b = base[dia] && !base[dia].del && base[dia].lista === lista ? base[dia] : null, bi = (b && b.itens) || {};
    const t = T.find(x => b && x.id === b.tarefa) || T.find(x => !b && x.title === tituloDia(dia) && diaDaTarefa(x) === dia);

    if (!t) {
      if (b || dia < hoje) { if (b && !b.fechada) { await guardar(dia, { ...b, fechada: true }); } continue; } // apagou lá: respeita, não cria de novo
      if (!R.length) continue;
      const nova = await tt.criar({
        title: tituloDia(dia), projectId: lista, isAllDay: true, startDate: inicioDoDia(dia), dueDate: inicioDoDia(dia), timeZone: fuso, kind: 'CHECKLIST',
        items: R.map((r, i) => itemPara(r, i, comeu(comida, dia, r.id))),
      });
      await guardar(dia, { lista, tarefa: nova.id, itens: casar(R, nova.items || [], {}, r => comeu(comida, dia, r.id)) }); mudou++; continue;
    }

    // três lados, refeição por refeição: quem saiu da base é quem mudou
    const I = t.items || [], de = {}; for (const r of R) de[r.id] = I.find(x => bi[r.id] && x.id === bi[r.id].id) || I.find(x => x.title === tituloItem(r));
    const tudoDeUmaVez = t.status === 2 && !(b && b.fechada) && !I.some(x => x.status) && !R.some(r => bi[r.id] && bi[r.id].ok); // concluiu a tarefa sem marcar item nenhum
    const ok = {}; let daqui = false;
    for (const r of R) {
      const aqui = comeu(comida, dia, r.id), antes = !!(bi[r.id] && bi[r.id].ok), la = tudoDeUmaVez || !!(de[r.id] && de[r.id].status);
      ok[r.id] = de[r.id] && la !== antes ? la : aqui;
      if (aqui !== antes && la === antes) daqui = true;
      if (ok[r.id] !== aqui) { await marcar(dia, r.id, ok[r.id]); mudou++; }
    }

    const conhecidos = new Set([...Object.values(bi).map(x => x.id), ...R.map(r => de[r.id] && de[r.id].id)]);
    const items = [...R.map((r, i) => itemPara(r, i, ok[r.id], de[r.id])), ...I.filter(x => !conhecidos.has(x.id))]; // o que você acrescentou lá continua
    const passou = dia < hoje, todas = R.every(r => ok[r.id]), alguma = R.some(r => ok[r.id]);
    let status = t.status;
    if (passou && !t.status) status = alguma ? 2 : -1; // dia que passou não fica cobrando
    else if (!passou && todas && R.length) status = 2;
    else if (!passou && t.status === 2 && daqui) status = 0;
    const resumo = L => canon(L.map(x => [x.id, x.title, x.status ? 1 : 0]));
    let x = t;
    if (status !== t.status || (!(t.status && !daqui) && resumo(items) !== resumo(I))) {
      x = await tt.mudar({ id: t.id, projectId: t.projectId || lista, title: t.title, isAllDay: t.isAllDay, startDate: t.startDate, dueDate: t.dueDate, timeZone: t.timeZone, kind: 'CHECKLIST', status, items }) || { ...t, items };
      mudou++;
    }
    const nova = { lista, tarefa: t.id, itens: casar(R, x.items || items, de, r => ok[r.id]), ...(passou ? { fechada: true } : {}) };
    const { m: _m, ...velha } = b || {};
    if (canon(nova) !== canon(velha)) await guardar(dia, nova);
  }
  return mudou;
}

const itemPara = (r, i, ok, velho) => ({
  ...(velho ? { id: velho.id } : {}), title: tituloItem(r), sortOrder: i, status: ok ? 1 : 0,
  ...(ok ? { completedTime: (velho && velho.status && velho.completedTime) || hora(Date.now()) } : {}),
});
// refeição → { id do item lá, marcado? }
function casar(R, items, de, ok) {
  const o = {}; for (const r of R) { const x = items.find(i => i.title === tituloItem(r)) || de[r.id]; o[r.id] = { ...(x && x.id ? { id: x.id } : {}), ok: !!ok(r) }; }
  return o;
}
