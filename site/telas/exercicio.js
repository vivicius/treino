// Folha de um exercício: evolução, histórico, o que está combinado na ficha e os dados dele.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { COMO } from '../ganho.js';
import { esc, ic, graficoLinha } from '../desenhos.js';
import { dm, feitoTxt, posicao, treinos } from './hoje.js';

const GRUPOS = ['peito', 'costas', 'ombro', 'bíceps', 'tríceps', 'pernas', 'glúteos', 'abdômen', 'cardio', 'alongamento', 'outros'], maius = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const TIPOS = { carga: 'com carga', corpo: 'só o peso do corpo', tempo: 'por tempo', cardio: 'esteira, bicicleta…' };
const TITULO = { carga: 'Carga da melhor série', corpo: 'Repetições na melhor série', tempo: 'Tempo da melhor série', dist: 'Tempo do percurso', vel: 'Velocidade média', nivel: 'Nível' };
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const passo = (rotulo, valor, a, d) => `<div class="campo"><span>${rotulo}</span><span class="passo"><button data-a="${a}" ${d} data-v="-1" aria-label="Diminuir ${rotulo.toLowerCase()}">${ic('menos')}</button><output>${valor}</output><button data-a="${a}" ${d} data-v="1" aria-label="Aumentar ${rotulo.toLowerCase()}">${ic('mais')}</button></span></div>`;

export function folhaEx({ args: [id, k], tela, E }) {
  const P = G.plano(), ex = P.exercicios[id]; if (!ex || ex.del) return { titulo: 'Exercício', html: '<p class="vazio">Este exercício foi apagado.</p>' };
  const nivel = (ex.campos || [])[0] === 'nivel', dist = N.porDist(ex), H = G.sessoes().filter(N.valeTreino).flatMap(s => s.itens.filter(i => i.ex === id && (i.series || []).length).map(i => ({ s, i })));
  const maqs = [...new Set(H.map(h => h.i.maq || ''))], maq = maqs.includes(E.maq) ? E.maq : maqs[0], h = H.filter(x => (x.i.maq || '') === maq);

  // no gráfico entra um ponto por dia, sempre da mesma máquina: carga de uma não se compara com a de outra
  const porDia = new Map(); for (const { s, i } of [...h].reverse()) {
    if (dist !== !!i.dist || (dist && i.dist !== (ex.km ?? 1))) continue;
    const b = N.melhorSerie(dist ? 'percurso' : i.tipo, i.series), v = dist ? Math.round(b.seg / .6) / 100 : i.tipo === 'carga' ? b.kg : i.tipo === 'corpo' ? b.reps : i.tipo === 'tempo' ? b.seg : nivel ? (N.ritmo(b) || [0])[0] : b.km && b.seg ? b.km / b.seg * 3600 : 0;
    if (v && !(porDia.has(s.dia) && porDia.get(s.dia).v > v)) porDia.set(s.dia, { dia: s.dia, v, txt: dist ? `${N.relogio(b.seg)}, ${N.ritmoTxt(b)}` : ex.tipo === 'cardio' && !nivel ? `${N.num(v, 1)} km/h em ${N.relogio(b.seg)}` : N.serieTxt(i.tipo, b, i.unid) });
  }
  const pts = [...porDia.values()], tit = TITULO[dist ? 'dist' : ex.tipo === 'cardio' ? (nivel ? 'nivel' : 'vel') : ex.tipo], un = dist ? 'min' : ex.tipo === 'carga' ? (ex.unid === 'placa' ? 'placas' : 'kg') : ex.tipo === 'tempo' ? 's' : ex.tipo === 'cardio' && !nivel ? 'km/h' : '';
  const along = N.ehAlong(ex), graf = pts.length > 1 && !along ? `<section><h3>${tit}${un ? ` <small>em ${un}</small>` : ''}</h3>${graficoLinha(pts, { larg: E.largFolha, unid: un, nome: ex.nome })}</section>` : '';
  const filtro = maqs.length > 1 ? `<div class="filtro" role="group" aria-label="Máquina">${maqs.map(m => `<button data-a="verMaq" data-q="${esc(m)}" aria-pressed="${m === maq}">${esc(m || 'sem máquina')}</button>`).join('')}</div>` : '';
  const hist = h.length ? `<section><h3>Já feito</h3><table class="feitos datas"><tbody>${h.slice(0, 12).map(({ s, i }) => { const [a, b] = feitoTxt(i); return `<tr><th scope="row"><a href="#/historico~treino/${s.id}">${dm(s.dia)}</a></th><td><b>${a}</b> <span>${b}</span>${i.nota ? `<small>${esc(i.nota)}</small>` : ''}</td></tr>`; }).join('')}</tbody></table></section>` : '<p class="vazio">Ainda não foi feito nenhuma vez. O histórico aparece aqui depois do primeiro treino.</p>';

  const t = tela.nome === 'hoje' && k !== undefined ? P.treinos[tela.arg] : null, p = t && posicao(tela.arg, +k), it = t && p !== undefined ? t.itens[p] : null; let plano = '';
  if (it && it.ex === id) {
    const d = c => `data-t="${esc(tela.arg)}" data-i="${p}" data-c="${c}"`, q = (r, c, v) => passo(r, v, 'item', d(c));
    plano = `<section class="combinado"><h3>Na ficha ${esc(t.nome)}</h3>${it.de || it.ate ? `<p class="validade"><span>Vale ${[it.de ? `a partir de ${dm(it.de)}` : '', it.ate ? `até ${dm(it.ate)}` : ''].filter(Boolean).join(' e ')}.</span><button class="bt" data-a="semData" ${d('')}>Valer sempre</button></p>` : ''}${dist ? `<p class="ajuda">São ${N.kmTxt(ex.km ?? 1)}. No relógio, toque em Saí ao começar e em Cheguei no fim.</p>` : along ? '' : ex.tipo === 'cardio'
      ? q('Minutos', 'min', it.min ?? 10) + (nivel ? q('Nível', 'nivel', N.num(it.nivel ?? 5)) : q('Velocidade', 'vel', N.num(it.vel ?? 6) + ' km/h') + q('Inclinação', 'inc', N.num(it.inc ?? 0) + '%'))
      : q('Séries', 'series', it.series ?? 1) + (ex.tipo === 'tempo' ? q('Segundos', 'seg', it.seg ?? 30) : q('Repetições, de', 'reps0', N.repsMin(it)) + q('até', 'reps1', N.repsMax(it))) + q('Descanso', 'desc', `${it.desc ?? 60} s`)}
      ${ex.tipo === 'carga' && !H.length ? `<label class="campo"><span>Carga para começar</span><input inputmode="decimal" data-m="itemKg" ${d('kg')} value="${it.kg ?? ''}" placeholder="${ex.unid === 'placa' ? 'placas' : 'kg'}"></label>` : ''}
      <label class="campo largo"><span>Recado que aparece no relógio</span><input data-m="itemObs" ${d('obs')} value="${esc(it.obs || '')}" maxlength="60" placeholder="descer devagar"></label></section>`;
  }
  const dado = `data-e="${esc(id)}"`;
  return { titulo: ex.nome, sub: maius(ex.grupo), html: `${along ? posicoes(id, ex, E) : COMO[id] ? `<section><h3>Como fazer</h3><p>${esc(COMO[id])}</p></section>` : ''}${filtro}${graf}${hist}${plano}<details class="dados"${E.abertos.dados ? ' open' : ''} data-abre="dados"><summary>Dados do exercício</summary>
    <label class="campo"><span>Nome</span><input data-m="exCampo" ${dado} data-c="nome" value="${esc(ex.nome)}" maxlength="40"></label>
    <label class="campo"><span>Grupo</span><select data-m="exCampo" ${dado} data-c="grupo">${[...new Set([...GRUPOS, ex.grupo].filter(Boolean))].map(g => `<option value="${esc(g)}"${g === ex.grupo ? ' selected' : ''}>${esc(maius(g))}</option>`).join('')}</select></label>
    ${ex.tipo === 'carga' ? `<label class="campo"><span>A carga é em</span><select data-m="exCampo" ${dado} data-c="unid"><option value="kg"${ex.unid !== 'placa' ? ' selected' : ''}>quilos</option><option value="placa"${ex.unid === 'placa' ? ' selected' : ''}>placas</option></select></label><label class="campo"><span>Quanto a carga sobe de cada vez</span><input inputmode="decimal" data-m="exNum" ${dado} data-c="passo" value="${N.num(ex.passo ?? 2.5)}"></label>` : ''}
    ${dist ? `<label class="campo"><span>Distância em km</span><input inputmode="decimal" data-m="exNum" ${dado} data-c="km" value="${N.num(ex.km ?? 1)}"></label>` : ''}
    <label class="campo largo"><span>Máquinas ou lugares, separados por vírgula</span><input data-m="exMaqs" ${dado} value="${esc((ex.maqs || []).join(', '))}" placeholder="articulada, polia"></label>
    <button class="bt perigo" data-a="apagarEx" ${dado}>${ic('lixo')}Apagar exercício</button></details>` };
}

// alongamento: o que fazer em cada posição, na ordem em que o relógio conta
function posicoes(id, ex, E) {
  const d = k => `data-e="${esc(id)}" data-k="${k}"`;
  return `<ol class="posicoes">${ex.posicoes.map(p => `<li><b>${esc(p.nome)}</b><span class="plano">${p.seg} s${p.lados === 2 ? ' de cada lado' : ''}</span>${p.dica ? `<p>${esc(p.dica)}</p>` : ''}</li>`).join('')}</ol><p class="ajuda">São ${N.metaTxt({}, ex)}. O relógio vibra na hora de trocar. Tem que esticar forte, sem dor aguda nem formigamento.</p>
    <details class="dados"${E.abertos.posicoes ? ' open' : ''} data-abre="posicoes"><summary>Mudar as posições</summary><ul class="descansos tres">${ex.posicoes.map((p, k) => `<li><div><b>${esc(p.nome)}</b></div><span class="passo"><button data-a="posSeg" ${d(k)} data-v="-5" aria-label="Diminuir ${esc(p.nome)}">${ic('menos')}</button><output>${p.seg} s</output><button data-a="posSeg" ${d(k)} data-v="5" aria-label="Aumentar ${esc(p.nome)}">${ic('mais')}</button></span><button class="tirar" data-a="posTirar" ${d(k)} aria-label="Tirar ${esc(p.nome)}">${ic('x')}</button></li>`).join('')}</ul>
    <label class="campo largo"><span>Pôr outra posição no fim, com 45 s de cada lado</span><input data-m="posNova" data-e="${esc(id)}" maxlength="24" placeholder="nome da posição"></label></details>`;
}

export function folhaEscolher({ tela, E }) {
  const P = G.plano(), t = P.treinos[tela.arg], b = semAcento(E.busca || ''), T = N.vivos(P.exercicios).filter(e => !b || semAcento(e.nome + ' ' + (e.grupo || '')).includes(b)).sort((x, y) => x.nome.localeCompare(y.nome));
  const grupos = [...new Set([...GRUPOS, ...T.map(e => e.grupo || 'outros')])].map(g => [g, T.filter(e => (e.grupo || 'outros') === g)]).filter(g => g[1].length), igual = T.some(e => semAcento(e.nome) === b.trim());
  return { titulo: 'Pôr na ficha', sub: t ? t.nome : '', html: `<label class="busca"><span class="so-leitor">Procurar exercício</span><input id="busca" type="search" data-i="buscaEx" value="${esc(E.busca || '')}" placeholder="Procurar ou criar um exercício" autocomplete="off"></label>
    ${b.trim() && !igual ? `<section class="criar"><h3>Criar “${esc(E.busca.trim())}”</h3><div class="opcoes">${Object.entries(TIPOS).map(([k, v]) => `<button class="bt" data-a="criarEx" data-t="${esc(tela.arg)}" data-tipo="${k}">${v}</button>`).join('')}</div></section>` : ''}
    ${grupos.map(([g, L]) => `<section class="grupo"><h3>${esc(maius(g))}</h3><ul>${L.map(e => `<li><button data-a="porEx" data-t="${esc(tela.arg)}" data-e="${esc(e.id)}">${ic('mais')}${esc(e.nome)}</button></li>`).join('')}</ul></section>`).join('')}` };
}

const itemNovo = (id, ex) => N.ehAlong(ex) ? { ex: id, series: 1, desc: 0 } : N.porDist(ex) ? { ex: id } : ex.tipo === 'cardio' ? ((ex.campos || [])[0] === 'nivel' ? { ex: id, min: 10, nivel: 5 } : { ex: id, min: 10, vel: 6, inc: 0 }) : ex.tipo === 'tempo' ? { ex: id, series: 3, seg: 30, desc: 45 } : { ex: id, series: 3, reps: ex.tipo === 'corpo' ? [8, 15] : [8, 12], desc: 60 };
const mexer = (t, i, f) => G.mudarPlano('treinos', t, x => ({ ...x, itens: x.itens.map((y, k) => k === i ? f({ ...y }) : y) }));
const naPosicao = (id, f) => G.mudarPlano('exercicios', id, e => ({ ...e, posicoes: f([...e.posicoes]) }));
const entre = (v, a, b) => Math.min(b, Math.max(a, v)), numero = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const porNaFicha = (d, id, E) => { const ex = G.plano().exercicios[id]; G.mudarPlano('treinos', d.t, t => ({ ...t, itens: [...(t.itens || []), itemNovo(id, ex)] })); E.busca = ''; E.avisar(`${ex.nome} entrou na ficha`); E.fechar(); };

export const acoesEx = {
  verMaq: (d, el, E) => { E.maq = d.q; E.pintar(); },
  item: d => mexer(d.t, +d.i, y => {
    const v = +d.v, ex = G.plano().exercicios[y.ex];
    if (d.c === 'series') y.series = entre((y.series ?? 1) + v, 1, 10);
    if (d.c === 'seg') y.seg = entre((y.seg ?? 30) + v * 5, 5, 600);
    if (d.c === 'desc') y.desc = entre((y.desc ?? 60) + v * 15, 0, 600);
    if (d.c === 'min') y.min = entre((y.min ?? 10) + v, 1, 120);
    if (d.c === 'vel') y.vel = entre((y.vel ?? 6) + v * .5, 1, 20);
    if (d.c === 'inc') y.inc = entre((y.inc ?? 0) + v * .5, 0, 15);
    if (d.c === 'nivel') y.nivel = entre((y.nivel ?? 5) + v, 1, 25);
    if (d.c.startsWith('reps')) { let [a, b] = [N.repsMin(y) ?? 8, N.repsMax(y) ?? 12]; if (d.c === 'reps0') { a = entre(a + v, 1, 100); b = Math.max(a, b); } else { b = entre(b + v, 1, 100); a = Math.min(a, b); } y.reps = [a, b]; }
    return ex ? y : y;
  }),
  posSeg: d => naPosicao(d.e, L => L.map((p, k) => k === +d.k ? { ...p, seg: entre(p.seg + +d.v, 10, 300) } : p)),
  posTirar: (d, el, E) => { const L = G.plano().exercicios[d.e].posicoes, x = L[+d.k]; if (L.length < 2) return E.avisar('Deixe ao menos uma posição'); naPosicao(d.e, L => (L.splice(+d.k, 1), L)); E.avisar(`${x.nome} saiu`, () => naPosicao(d.e, L => (L.splice(+d.k, 0, x), L))); },
  semData: d => mexer(d.t, +d.i, ({ de: _d, ate: _a, ...y }) => y),
  porEx: (d, el, E) => porNaFicha(d, d.e, E),
  criarEx: (d, el, E) => {
    const nome = E.busca.trim(), base = semAcento(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercicio', id = base in G.plano().exercicios ? base + '-' + N.novoId('') : base;
    G.mudarPlano('exercicios', id, { nome: nome[0].toUpperCase() + nome.slice(1), grupo: d.tipo === 'cardio' ? 'cardio' : 'outros', tipo: d.tipo, ...(d.tipo === 'carga' ? { unid: 'kg', passo: 2.5 } : {}), ...(d.tipo === 'cardio' ? { campos: /esteira|corr|caminh/.test(base) ? ['vel', 'inc'] : ['nivel'] } : {}), maqs: [] });
    porNaFicha(d, id, E);
  },
  apagarEx: (d, el, E) => { const ex = G.plano().exercicios[d.e], usa = treinos().filter(t => (t.itens || []).some(i => i.ex === d.e)); G.apagar('plano', 'exercicios', d.e); E.avisar(`${ex.nome} apagado${usa.length ? ` e fora de ${usa.map(t => t.nome).join(', ')}` : ''}. O histórico continua.`, () => G.mudarPlano('exercicios', d.e, ex)); E.fechar(); },
};
export const mudancasEx = {
  itemKg: (v, d) => mexer(d.t, +d.i, y => ({ ...y, kg: numero(v) ?? undefined })),
  itemObs: (v, d) => mexer(d.t, +d.i, y => ({ ...y, obs: v.trim() || undefined })),
  posNova: (v, d) => { if (v.trim()) naPosicao(d.e, L => [...L, { nome: v.trim(), seg: 45, lados: 2 }]); },
  exCampo: (v, d) => { if (v.trim()) G.mudarPlano('exercicios', d.e, e => ({ ...e, [d.c]: v.trim() })); },
  exNum: (v, d) => { const n = numero(v); if (n > 0) G.mudarPlano('exercicios', d.e, e => ({ ...e, [d.c]: n })); },
  exMaqs: (v, d) => G.mudarPlano('exercicios', d.e, e => ({ ...e, maqs: [...new Set(v.split(',').map(x => x.trim()).filter(Boolean))] })),
};
export const digitandoEx = { buscaEx: (v, d, el, E) => { E.busca = v; E.pintar(true); } };
