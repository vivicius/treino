// Tudo que está neste aparelho: guarda no IndexedDB, avisa as telas e manda para a nuvem.
import { juntar, iguais, mesDe, vivos, maisNova, diaDe, segundaDe, fasesCom, pesosDe } from './nucleo.js';
import { planoInicial } from './semente.js';
import { criarNuvem, sincronizar, ChaveRecusada } from './nuvem.js';
import { criarTickTick, sincronizarTickTick, acharLista, ChaveTickTick, ListaSumiu } from './ticktick.js';

// Aberto neste PC (localhost), conversa só com a nuvem de mentira dos testes. Assim um teste nunca encosta nos dados de verdade.
export const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = LOCAL ? location.origin + '/github' : 'https://api.github.com';
const API_TT = LOCAL ? location.origin + '/ticktick' : 'https://api.ticktick.com';

const arqs = new Map(), ouvintes = new Set(); // nome ('plano', '2026-12') → { dados, sha, sujo }
const canal = 'BroadcastChannel' in self ? new BroadcastChannel('treino') : null;
let banco = null, versao = 0, cache = {}, agendado = 0, rodando = null;

export const aoMudar = f => ouvintes.add(f);
function avisar() { versao++; cache = {}; for (const f of ouvintes) f(); }
const lembrar = (k, f) => k in cache ? cache[k] : (cache[k] = f());

/* ---------- no aparelho ---------- */
const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const loja = modo => banco.transaction('arqs', modo).objectStore('arqs');

export async function abrir() {
  try {
    const r = indexedDB.open('treino', 1); r.onupgradeneeded = () => r.result.createObjectStore('arqs');
    banco = await pedido(r);
    const l = loja('readonly'), [nomes, valores] = await Promise.all([pedido(l.getAllKeys()), pedido(l.getAll())]);
    nomes.forEach((n, i) => arqs.set(n, valores[i]));
  } catch (e) { console.warn('sem memória neste navegador, só a nuvem', e); }
  if (!arqs.has('plano')) arqs.set('plano', { dados: planoInicial(), sha: null, sujo: false });
  // outra aba do site mudou alguma coisa
  if (canal) canal.onmessage = async e => { if (!banco) return; const v = await pedido(loja('readonly').get(e.data)); if (!v) return; const a = arqs.get(e.data); arqs.set(e.data, a ? { dados: juntar(a.dados, v.dados), sha: v.sha, sujo: a.sujo || v.sujo } : v); avisar(); };
  avisar();
}
async function salvar(nome) { if (!banco) return; await pedido(loja('readwrite').put(arqs.get(nome), nome)); canal && canal.postMessage(nome); }

/* ---------- ler ---------- */
export const plano = () => lembrar('plano', () => ({ exercicios: {}, treinos: {}, refeicoes: {}, ajustes: {}, ...arqs.get('plano').dados }));
const meses = () => [...arqs].filter(([n]) => n !== 'plano').map(([, a]) => a.dados);
export const sessoes = () => lembrar('sessoes', () => meses().flatMap(d => vivos(d.sessoes)).sort(maisNova));
export const sessao = id => sessoes().find(s => s.id === id);
export const comida = () => lembrar('comida', () => Object.assign({}, ...meses().map(d => d.comida || {})));
export const pesos = () => lembrar('pesos', () => pesosDe(Object.assign({}, ...meses().map(d => d.corpo || {}))));
const ligadasTT = () => Object.assign({}, ...meses().map(d => d.ticktick || {}));
export const ajuste = (k, senao = null) => { const a = plano().ajustes[k]; return a && !a.del && a.val != null ? a.val : senao; };

/* ---------- mudar ---------- */
// toda mudança carimba a hora; se o relógio de outro aparelho estava adiantado, passa na frente mesmo assim
export function mudar(nome, colecao, id, item) {
  const a = arqs.get(nome) || { dados: { v: 1 }, sha: null }, c = a.dados[colecao] || {}, velho = c[id];
  const { id: _id, ...x } = typeof item === 'function' ? item(velho ? structuredClone(velho) : {}) : item;
  x.m = Math.max(Date.now(), ((velho && velho.m) || 0) + 1);
  arqs.set(nome, { ...a, dados: { ...a.dados, [colecao]: { ...c, [id]: x } }, sujo: true });
  salvar(nome).catch(e => console.warn(e)); avisar(); enviarDepois();
  return x;
}
export const apagar = (nome, colecao, id) => mudar(nome, colecao, id, { del: true });
export const mudarPlano = (colecao, id, item) => mudar('plano', colecao, id, item);
export const mudarAjuste = (k, val) => mudarPlano('ajustes', k, { val });
export const mudarFase = novo => mudarAjuste('fases', fasesCom(plano(), segundaDe(diaDe(Date.now())), novo)); // { meta } ou { sobra }
export const anotarPeso = (dia, kg) => mudar(mesDe(dia), 'corpo', dia, kg ? { d: dia, kg } : { del: true });
export const mudarSessao = (s, f) => mudar(mesDe(s.dia), 'sessoes', s.id, f);
export const marcarComida = (dia, r, ok) => mudar(mesDe(dia), 'comida', `${dia}_${r}`, v => ({ ...v, d: dia, r, ok, del: undefined }));
export const notaComida = (dia, r, nota) => mudar(mesDe(dia), 'comida', `${dia}_${r}`, v => ({ ...v, d: dia, r, ok: !!v.ok, del: undefined, nota: nota.trim() || undefined }));

/* ---------- nuvem ---------- */
const guarda = {
  nomes: () => [...arqs.keys()], ler: n => arqs.get(n) && arqs.get(n).dados, sha: n => arqs.get(n) && arqs.get(n).sha, sujo: n => !!(arqs.get(n) && arqs.get(n).sujo),
  async receber(n, dados, sha) { const j = juntar(guarda.ler(n), dados); arqs.set(n, { dados: j, sha, sujo: !iguais(j, dados) }); await salvar(n); avisar(); },
  async enviado(n, dados, sha) { const a = arqs.get(n); arqs.set(n, { ...a, sha, sujo: a.dados !== dados }); await salvar(n); },
};

// a mesma chave da Ficha; só usa a própria quando a Ficha nunca foi ligada neste aparelho
export function chave() {
  try { const t = JSON.parse(localStorage.getItem('rede-afinidades-sync') || '{}').token; if (t) return t; } catch { /* segue */ }
  return localStorage.getItem('treino-chave') || '';
}
export const chaveDaFicha = () => { try { return !!JSON.parse(localStorage.getItem('rede-afinidades-sync') || '{}').token; } catch { return false; } };
export const porChave = c => { if (c) localStorage.setItem('treino-chave', c.trim()); else localStorage.removeItem('treino-chave'); return sincronizarJa(); };
export const chaveTT = () => localStorage.getItem('treino-ticktick') || '';
export const porChaveTT = c => { if (c) localStorage.setItem('treino-ticktick', c.trim()); else localStorage.removeItem('treino-ticktick'); return sincronizarJa(); };

export const estado = { nuvem: 'parada', quando: 0, erro: '', tt: 'parada', erroTT: '' }; // parada | indo | ok | sem-chave | sem-internet | chave-ruim | erro
const contar = (o) => { Object.assign(estado, o); for (const f of ouvintes) f('estado'); };
export const temPendente = () => [...arqs.values()].some(a => a.sujo);

export function enviarDepois(ms = 2500) { clearTimeout(agendado); agendado = setTimeout(sincronizarJa, ms); }
export function sincronizarJa() { return rodando || (rodando = rodar().finally(() => { rodando = null; if (temPendente() && estado.nuvem === 'ok') enviarDepois(); })); }

async function rodar() {
  clearTimeout(agendado); const c = chave();
  if (!c) return contar({ nuvem: 'sem-chave' });
  if (!navigator.onLine) return contar({ nuvem: 'sem-internet' });
  const nuvem = criarNuvem({ api: API, chave: c }); contar({ nuvem: 'indo' });
  try {
    await sincronizar(guarda, nuvem);
    if (chaveTT()) { await rodarTT(); if (temPendente()) await sincronizar(guarda, nuvem); }
    if (!temPendente()) clearTimeout(agendado);
    contar({ nuvem: 'ok', quando: Date.now(), erro: '' });
  } catch (e) {
    console.warn(e); contar(e instanceof ChaveRecusada ? { nuvem: 'chave-ruim', erro: e.message } : e instanceof TypeError ? { nuvem: 'sem-internet' } : { nuvem: 'erro', erro: e.message });
  }
}
async function rodarTT() { // o TickTick falhar nunca atrapalha a nuvem
  contar({ tt: 'indo' });
  try {
    const tt = criarTickTick({ api: API_TT, chave: chaveTT() }), lista = await acharLista(tt, ajuste('listaTreino'));
    if (lista !== ajuste('listaTreino')) mudarAjuste('listaTreino', lista);
    let escrito = {}; try { escrito = JSON.parse(localStorage.getItem('treino-tt-escrito')) || {}; } catch { /* começa vazio */ }
    await sincronizarTickTick({ tt, lista, plano: plano(), sessoes: sessoes(), ligadas: ligadasTT(), hoje: diaDe(Date.now()), escrito, ligar: (s, t) => mudar(mesDe(s.dia), 'ticktick', s.id, { tarefa: t.id }) })
      .finally(() => localStorage.setItem('treino-tt-escrito', JSON.stringify(escrito)));
    contar({ tt: 'ok', erroTT: '' });
  } catch (e) { console.warn(e); contar({ tt: e instanceof ChaveTickTick ? 'chave-ruim' : e instanceof ListaSumiu ? 'sem-lista' : 'erro', erroTT: e.message }); }
}
