// Os dias de treino no TickTick. As tarefas já existem na lista Treino, uma por dia, sem horário: daqui não sai tarefa nova.
// Treinou: a tarefa do dia é concluída. Faltou ou trocou de dia: as próximas passam a dizer o treino que cai em cada uma.
import { valeTreino, sequencia, itensEm, metaTxt, somaDias, segundaDe, diaDe } from './nucleo.js';

export class ChaveTickTick extends Error {}
export class ListaSumiu extends Error {}

const ATRAS = 14, FRENTE = 120;
const hora = ms => new Date(ms).toISOString().slice(0, 19) + '+0000';
const inicioDoDia = dia => { const [a, m, d] = dia.split('-').map(Number); return hora(new Date(a, m - 1, d).getTime()); };
const diaDaTarefa = t => t.startDate || t.dueDate ? diaDe(Date.parse((t.startDate || t.dueDate).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))) : null;
const limpo = s => String(s || '').split('\n').map(l => l.trim()).filter(Boolean);

export const tituloTreino = t => t.sub ? `${t.nome} · ${t.sub}` : t.nome;
export const linhasTreino = (plano, t, dia) => itensEm(plano, t, dia).map(i => `${plano.exercicios[i.ex].nome}: ${metaTxt(i, plano.exercicios[i.ex])}`);
// linha escrita por linhasTreino (mesmo de exercício que mudou de nome). O que você escrever na tarefa fica
const linhaNossa = plano => { const nomes = Object.values(plano.exercicios || {}).map(e => e.nome && e.nome + ': ').filter(Boolean); return l => /^.+: (\d+ [×x] \d+( a \d+| s)?|[\d,]+ (min|km|m))$/.test(l) || nomes.some(n => l.startsWith(n)); };
// Cada exercício é um item de marcar. O que já estava marcado continua marcado, mesmo se mudarem as séries; item e texto seus ficam, no fim
function checklist(plano, tr, t, daqui) {
  const tem = itensDe(t), nome = l => String(l).split(': ')[0], nossos = tem.filter(i => daqui(i.title));
  const pega = l => { const k = [i => i.title === l, i => nome(i.title) === nome(l)].map(f => nossos.findIndex(f)).find(k => k >= 0); return k === undefined ? null : nossos.splice(k, 1)[0]; };
  const items = [...linhasTreino(plano, tr, t.dia).map(l => { const i = pega(l); return { ...i, title: l, status: i?.status || 0 }; }), ...tem.filter(i => !daqui(i.title))].map((i, sortOrder) => ({ ...i, sortOrder }));
  return { items, desc: [...new Set([...limpo(t.desc), ...limpo(t.content)])].filter(l => !daqui(l)).join('\n') };
}
const itensDe = t => [...(t.items || [])].map(i => ({ ...i, title: String(i.title || '') })).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
const nossa = plano => { const nomes = Object.values(plano.treinos || {}).map(t => t.nome).filter(Boolean); return t => /^Treino [A-Z]( ·|$)/.test(t.title || '') || nomes.some(n => t.title === n || String(t.title).startsWith(n + ' · ')); };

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
    tarefas: (lista, de, ate) => pedir('POST', '/task/filter', { projectIds: [lista], startDate: inicioDoDia(de), endDate: inicioDoDia(ate), status: [0, 2] }),
    mudar: t => pedir('POST', '/task/' + t.id, t),
    concluir: t => pedir('POST', `/project/${t.projectId}/task/${t.id}/complete`),
  };
}

// a lista já usada ou, na primeira vez, a que se chama Treino (com ou sem figurinha no nome)
export async function acharLista(tt, id) {
  const L = (await tt.listas() || []).filter(l => !l.closed), l = L.find(l => l.id === id) || L.find(l => String(l.name).replace(/[^\p{L} ]/gu, '').trim() === 'Treino');
  if (!l) throw new ListaSumiu('não achei a lista Treino no TickTick'); return l.id;
}

/**
 * sessoes: os treinos feitos. ligadas: { sessão: { tarefa } }, o que já foi concluído por causa de cada treino.
 * ligar(sessao, tarefa): guarda essa ligação, para o mesmo treino não concluir duas tarefas.
 * escrito: { tarefa: texto } do que já foi mandado. Se o TickTick guardar de outro jeito, não fica mandando de novo.
 */
export async function sincronizarTickTick({ tt, lista, plano, sessoes, ligadas, hoje, ligar, escrito = {} }) {
  const T = (await tt.tarefas(lista, somaDias(hoje, -ATRAS), somaDias(hoje, FRENTE)) || []).filter(nossa(plano)).map(t => ({ ...t, projectId: t.projectId || lista, dia: diaDaTarefa(t) })).filter(t => t.dia).sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : a.id < b.id ? -1 : 1));
  const usadas = new Set(Object.values(ligadas).filter(l => l && !l.del).map(l => l.tarefa)), S = sessoes.filter(valeTreino);
  let mudou = 0;

  // um treino por dia: dois no mesmo dia concluem uma tarefa só
  const dias = new Map(); for (const s of S.filter(s => s.dia >= somaDias(hoje, -ATRAS) && s.dia <= hoje).sort((a, b) => a.ini - b.ini)) dias.set(s.dia, [...(dias.get(s.dia) || []), s]);
  for (const [dia, L] of dias) {
    if (L.some(s => ligadas[s.id] && !ligadas[s.id].del)) continue;
    const s = L.find(s => s.treino) || L[0], livres = T.filter(t => !usadas.has(t.id)), seg = segundaDe(dia), dom = somaDias(seg, 6);
    let t = livres.find(t => t.dia === dia);
    if (!t && s.treino) t = livres.filter(t => t.status && t.dia < dia && t.dia >= seg).at(-1) // você mesmo concluiu a de outro dia
      || livres.filter(t => !t.status && t.dia < dia && t.dia >= somaDias(dia, -6)).at(-1) // fez atrasado
      || livres.find(t => !t.status && t.dia > dia && t.dia <= dom); // adiantou
    if (!t) continue;
    if (!t.status) { await tt.concluir(t); t.status = 2; mudou++; }
    usadas.add(t.id); await ligar(s, t);
  }

  const prox = T.filter(t => !t.status && t.dia >= hoje), seq = sequencia(plano, S, prox.map(t => t.dia)), daqui = linhaNossa(plano);
  for (const [i, t] of prox.entries()) {
    const tr = seq[i]; if (!tr) continue;
    const title = tituloTreino(tr), { items, desc } = checklist(plano, tr, t, daqui), nomes = L => L.map(i => i.title).join('\n'), novo = ['checklist', title, nomes(items), desc].join('\n');
    if (t.title === title && t.kind === 'CHECKLIST' && !limpo(t.content).length && limpo(t.desc).join('\n') === desc && nomes(itensDe(t)) === nomes(items)) continue;
    if (escrito[t.id] === novo) continue;
    await tt.mudar({ id: t.id, projectId: t.projectId, title, kind: 'CHECKLIST', content: '', desc, items, isAllDay: t.isAllDay, startDate: t.startDate, dueDate: t.dueDate, timeZone: t.timeZone });
    escrito[t.id] = novo; mudou++;
  }
  return mudou;
}
