// Hoje: a comida do dia, a semana e a ficha do próximo treino.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { esc, ic, caixinha, riscos } from '../desenhos.js';
import { sobraTxt } from '../ganho.js';

export const CORES = ['amarela', 'azul', 'rosa', 'verde', 'laranja', 'lilas'];
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const dm = dia => dia.slice(8) + '/' + dia.slice(5, 7);
export const letra = (id, nome) => (/^[A-Z]$/.test(id || '') ? id : (nome || '?').replace(/^treino\s+/i, '').slice(0, 1).toUpperCase() || '?');
export const treinos = () => N.vivos(G.plano().treinos).sort(N.porOrdem);

// o que foi feito num exercício, do jeito que se anota na ficha
export function feitoTxt(i) {
  const S = i.series || []; if (!S.length) return ['', ''];
  if (i.dist) return [S.map(s => N.relogio(s.seg || 0)).join(' '), N.ritmoTxt(S[0])];
  if (i.tipo === 'cardio') { const r = N.ritmo(S[0]), v = r && r.length > 1 ? `${N.num(r[0])} km/h${r[1] ? ` · ${N.num(r[1])}%` : ''}` : r ? `nível ${N.num(r[0])}` : ''; return [S.map(s => N.relogio(s.seg || 0)).join(' '), v || (S[0].km ? N.num(S[0].km) + ' km' : '')]; }
  if (i.tipo === 'tempo') return [S.map(s => N.serieTxt('tempo', s)).join('  '), ''];
  const reps = L => L.map(s => s.reps ?? '?').join(' · ');
  if (i.tipo === 'corpo') return [reps(S), ''];
  return S.every(s => s.kg === S[0].kg) ? [N.pesoTxt(S[0].kg, i.unid), reps(S)] : [N.pesoTxt(Math.max(...S.map(s => s.kg || 0)), i.unid), S.map(s => `${N.num(s.kg || 0)}×${s.reps ?? '?'}`).join('  ')];
}
// casa cada linha da ficha com a mesma aparição do exercício na sessão (a esteira aparece no começo e no fim)
export const doItem = (s, itens, k) => { const ex = itens[k].ex, v = itens.slice(0, k).filter(i => i.ex === ex).length, L = (s.itens || []).filter(i => i.ex === ex); return L[v] || null; };

export const pratos = (dia, recem) => {
  const R = N.refeicoesDe(G.plano()), C = G.comida();
  return R.length ? `<div class="pratos">${R.map(r => { const ok = N.comeu(C, dia, r.id); return `<button class="prato" aria-pressed="${ok}" data-a="comer" data-d="${dia}" data-r="${esc(r.id)}">${caixinha(ok, recem === dia + r.id)}<span><b>${esc(r.nome)}</b>${r.combinado ? `<small>${esc(r.combinado)}</small>` : ''}</span></button>`; }).join('')}</div>` : '<p class="vazio">Nenhuma refeição cadastrada. <a href="#/comida~refeicoes">Escolher as refeições</a></p>';
};

function semana(hoje) {
  const S = G.sessoes().filter(N.valeTreino), P = G.plano(), C = G.comida(), total = N.refeicoesDe(P).length, meta = N.metaEm(P, hoje), D = N.semanaDe(hoje);
  const n = new Set(S.filter(s => D.includes(s.dia)).map(s => s.dia)).size;
  return `<section class="semana" aria-label="Esta semana"><div class="dias">${D.map((d, i) => {
    const s = S.filter(x => x.dia === d).at(-1), c = N.marcadas(P, C, d);
    return `<div class="dia${d === hoje ? ' hoje' : ''}${d > hoje ? ' depois' : ''}"><span>${DIAS[i]}</span>${s ? `<a class="selo cor-${esc(s.cor || 'amarela')}" href="#/historico~treino/${s.id}" aria-label="${esc(s.nome)}, ${dm(d)}">${esc(letra(s.treino, s.nome))}</a>` : `<i class="selo vago">${Number(d.slice(8))}</i>`}<em style="--n:${total ? c / total : 0}" title="${c} de ${total} refeições"></em></div>`;
  }).join('')}</div><p class="conta">${riscos(n, meta)}<span>${n >= meta ? (n > meta ? `${n} treinos, passou da meta` : 'meta da semana fechada') : n ? `${n} de ${meta} treinos na semana` : `meta de ${meta} treinos na semana`}</span></p></section>`;
}

function ficha(t, prox, hoje, edita) {
  const P = G.plano(), todas = G.sessoes().filter(s => N.valeTreino(s)), S = todas.filter(s => s.treino === t.id), cols = S.slice(0, 5), itens = N.itensEm(P, t, hoje), sobra = N.sobraEm(P, hoje);
  if (edita) return editar(t, N.itensEm(P, t));
  const vezes = {};
  const linhas = itens.map((i, n) => {
    const ex = P.exercicios[i.ex], k = i.k, v = (vezes[i.ex] = (vezes[i.ex] ?? -1) + 1), sobe = N.podeSubir(i, ex, N.ultimaVez(todas, i.ex, null, v));
    const r = i.desc && ex.tipo !== 'cardio' ? ` · ${i.desc} s` : '', extra = ex.tipo === 'cardio' && !N.porDist(ex) ? (ex.campos || [])[0] === 'nivel' ? ` · nível ${N.num(i.nivel ?? 5)}` : ` · ${N.num(i.vel ?? 6)} km/h` : N.ehAlong(ex) ? ` · ${ex.posicoes.length} posições` : '';
    return `<tr><th scope="row"><a href="#/hoje/${esc(t.id)}~ex/${esc(i.ex)}/${k}">${esc(ex.nome)}</a><span class="plano">${N.metaTxt(i, ex)}${r}${extra}</span>${sobe ? `<span class="sobe">${ic('cima')}${N.pesoTxt(sobe, ex.unid)}</span>` : ''}</th>${cols.map((s, c) => { const f = doItem(s, itens, n), [a, b] = f ? feitoTxt(f) : ['', '']; return `<td class="k${c}">${a ? `<b>${a}</b>` : '<i class="nao">–</i>'}${b ? `<span>${b}</span>` : ''}</td>`; }).join('')}${cols.length ? '' : '<td class="k0"></td>'}</tr>`;
  }).join('');
  return `<article class="ficha cor-${esc(t.cor || 'amarela')}" aria-label="${esc(t.nome)}"><header><div><h2>${esc(t.nome)}</h2>${t.sub ? `<p>${esc(t.sub)}</p>` : ''}</div><button class="bt" data-a="editar" data-t="${esc(t.id)}">${ic('lapis')}Editar</button></header>
    <div class="faixa"><dl class="cab"><div><dt>Aluno</dt><dd>Vini</dd></div><div><dt>Feito</dt><dd>${S.length ? `${S.length} ${S.length === 1 ? 'vez' : 'vezes'}` : 'ainda não'}</dd></div>${S.length ? `<div><dt>Último</dt><dd>${dm(S[0].dia)}</dd></div>` : ''}${sobra === null ? '' : `<div><dt>Esforço</dt><dd><a href="#/hoje/${esc(t.id)}~dicas">${sobraTxt(sobra)}</a></dd></div>`}</dl><a class="bt" href="#/hoje/${esc(t.id)}~descansos/${esc(t.id)}">${ic('relogio')}Descansos</a></div>
    <table><thead><tr><th scope="col">Exercício</th>${cols.map((s, c) => `<th scope="col" class="k${c}"><a href="#/historico~treino/${s.id}">${dm(s.dia)}</a></th>`).join('')}${cols.length ? '' : '<th class="k0" scope="col"><span class="plano">primeira vez</span></th>'}</tr></thead><tbody>${linhas || '<tr><td class="vazio">Nenhum exercício ainda. Toque em Editar.</td></tr>'}</tbody></table>${vemAi(P, t, hoje)}
    <footer>${prox ? `<p class="recado">${S.some(s => s.dia === hoje) ? '' : 'é o próximo no relógio'}</p>` : '<span></span>'}<button class="bt" data-a="anotarTreino" data-t="${esc(t.id)}">Anotar que fiz</button></footer></article>`;
}

// o que já está marcado para mudar nesta ficha, com a data
const juntaNomes = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' + L.at(-1) : L[0];
function vemAi(P, t, hoje) {
  const D = {}, em = (d, k, i) => { const n = P.exercicios[i.ex].nome.toLowerCase(); (D[d] ??= { entra: [], sai: [], n: {} })[k].push(n); D[d].n[k + n] = i.series; }, F = N.faseEm(P, hoje), depois = N.fasesDe(P).find(f => f.de > hoje), L = [];
  if (t.de && hoje < t.de) L.push(`Esta ficha começa em ${dm(t.de)}.`);
  else for (const i of N.itensEm(P, t)) { if (i.de > hoje) em(i.de, 'entra', i); if (i.ate >= hoje) em(N.somaDias(i.ate, 1), 'sai', i); }
  if (F && F.series && depois && !(t.de && hoje < t.de)) L.push(`Até ${dm(N.somaDias(depois.de, -1))} são só ${F.series} séries de cada, para o corpo voltar.`);
  for (const x of Object.values(D)) { const os2 = x.entra.filter(n => x.sai.includes(n)); x.entra = x.entra.filter(n => !os2.includes(n)); x.sai = x.sai.filter(n => !os2.includes(n)); x.muda = os2.filter(n => x.n['entra' + n] !== x.n['sai' + n]).map(n => `${n} passa para ${x.n['entra' + n]} séries`); }
  for (const d of Object.keys(D).sort()) if (D[d].entra.length || D[d].sai.length || D[d].muda.length) L.push(`Em ${dm(d)} ${[...D[d].muda, D[d].entra.length ? `entra ${juntaNomes(D[d].entra)}` : '', D[d].sai.length ? `sai ${juntaNomes(D[d].sai)}` : ''].filter(Boolean).join(' e ')}.`);
  return L.length ? `<p class="vem">${esc(L.join(' '))}</p>` : '';
}
const datas = i => [i.de ? `a partir de ${dm(i.de)}` : '', i.ate ? `até ${dm(i.ate)}` : ''].filter(Boolean).join(', ');

function editar(t, itens) {
  const P = G.plano();
  return `<article class="ficha editando cor-${esc(t.cor || 'amarela')}"><header><div class="campos"><label>Nome<input data-m="treinoCampo" data-t="${esc(t.id)}" data-c="nome" value="${esc(t.nome)}" maxlength="24"></label><label>O que treina<input data-m="treinoCampo" data-t="${esc(t.id)}" data-c="sub" value="${esc(t.sub || '')}" maxlength="40" placeholder="Costas e bíceps"></label></div><button class="bt forte" data-a="editar" data-t="">Pronto</button></header>
    <fieldset class="cores"><legend>Cor da ficha</legend>${CORES.map(c => `<button class="cor cor-${c}" aria-pressed="${t.cor === c}" aria-label="${c === 'lilas' ? 'lilás' : c}" data-a="treinoCor" data-t="${esc(t.id)}" data-c="${c}"></button>`).join('')}</fieldset>
    <ol class="ordem">${itens.map((i, k) => { const ex = P.exercicios[i.ex]; return `<li><span class="setas"><button data-a="mover" data-t="${esc(t.id)}" data-k="${k}" data-v="-1" aria-label="Subir ${esc(ex.nome)}"${k ? '' : ' disabled'}>${ic('cima')}</button><button data-a="mover" data-t="${esc(t.id)}" data-k="${k}" data-v="1" aria-label="Descer ${esc(ex.nome)}"${k < itens.length - 1 ? '' : ' disabled'}>${ic('baixo')}</button></span><a href="#/hoje/${esc(t.id)}~ex/${esc(i.ex)}/${k}"><b>${esc(ex.nome)}</b><span class="plano">${N.metaTxt(i, ex)}${i.desc && ex.tipo !== 'cardio' ? ` · descanso ${i.desc} s` : ''}${i.de || i.ate ? ` · ${datas(i)}` : ''}</span></a><button class="tirar" data-a="tirar" data-t="${esc(t.id)}" data-k="${k}" aria-label="Tirar ${esc(ex.nome)}">${ic('x')}</button></li>`; }).join('')}</ol>
    <footer><a class="bt forte" href="#/hoje/${esc(t.id)}~escolher">${ic('mais')}Exercício</a><button class="bt" data-a="apagarTreino" data-t="${esc(t.id)}">Apagar esta ficha</button></footer></article>`;
}

export function telaHoje({ arg, hoje, E }) {
  const T = treinos(), prox = N.proximoTreino(G.plano(), G.sessoes(), hoje), t = T.find(x => x.id === arg) || T.find(x => prox && x.id === prox.id) || T[0], ult = G.sessoes().find(N.valeTreino);
  let ultimo = ''; if (ult) { const r = N.resumo(ult), R = N.recordes(G.sessoes(), ult); ultimo = `<section class="ultimo"><h2>Último treino</h2><a class="linha" href="#/historico~treino/${ult.id}"><i class="selo cor-${esc(ult.cor || 'amarela')}">${esc(letra(ult.treino, ult.nome))}</i><span><b>${ult.dia === hoje ? 'hoje' : ult.dia === N.somaDias(hoje, -1) ? 'ontem' : dm(ult.dia)}, ${r.min} min</b><small>${r.series} séries${ult.fc ? `, ${ult.fc.med} bpm de média` : ''}</small></span></a>${R.length ? `<p class="recado">${R.slice(0, 2).map(x => `${esc(x.nome)}: melhor marca, ${N.serieTxt(x.tipo, x.serie, x.unid)}`).join('<br>')}</p>` : ''}</section>`; }
  return `<div class="hoje"><section class="comida-hoje"><h2>Comida de hoje</h2>${pratos(hoje, E.recem)}</section>${semana(hoje)}
    <section class="fichario"><nav class="orelhas" aria-label="Fichas de treino">${T.map(x => `<a class="orelha cor-${esc(x.cor || 'amarela')}" href="#/hoje/${esc(x.id)}"${t && x.id === t.id ? ' aria-current="true"' : ''}>${esc(letra(x.id, x.nome))}${prox && x.id === prox.id ? '<em>próximo</em>' : ''}</a>`).join('')}<button class="orelha nova" data-a="novoTreino" aria-label="Nova ficha de treino">${ic('mais')}</button></nav>${t ? ficha(t, prox && prox.id === t.id, hoje, E.editando === t.id) : '<p class="vazio">Nenhuma ficha. Toque no + para criar a primeira.</p>'}</section>${ultimo}</div>`;
}

/* ---------- mexer na ficha ---------- */
const mudarItens = (id, f) => G.mudarPlano('treinos', id, t => ({ ...t, itens: f([...(t.itens || [])]) }));
// a posição na tela ignora exercícios apagados; aqui volta para a posição de verdade
export const posicao = (id, k) => { const P = G.plano(), I = P.treinos[id].itens || [], vis = I.map((x, i) => i).filter(i => P.exercicios[I[i].ex] && !P.exercicios[I[i].ex].del); return vis[k]; };
export const acoesHoje = {
  comer: (d, el, E) => { const ok = !N.comeu(G.comida(), d.d, d.r); if (ok) E.recem = d.d + d.r; G.marcarComida(d.d, d.r, ok); },
  editar: (d, el, E) => { E.editando = d.t || null; E.pintar(); },
  treinoCor: d => G.mudarPlano('treinos', d.t, t => ({ ...t, cor: d.c })),
  mover: d => mudarItens(d.t, I => { const a = posicao(d.t, +d.k), b = posicao(d.t, +d.k + +d.v); if (b === undefined) return I; [I[a], I[b]] = [I[b], I[a]]; return I; }),
  tirar: (d, el, E) => { const a = posicao(d.t, +d.k), x = G.plano().treinos[d.t].itens[a], nome = G.plano().exercicios[x.ex].nome; mudarItens(d.t, I => (I.splice(a, 1), I)); E.avisar(`${nome} saiu da ficha`, () => mudarItens(d.t, I => (I.splice(a, 0, x), I))); },
  novoTreino: (d, el, E) => {
    const T = treinos(), l = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c => !(c in G.plano().treinos)) || N.novoId('t');
    G.mudarPlano('treinos', l, { nome: 'Treino ' + l, sub: '', cor: CORES.find(c => !T.some(t => t.cor === c)) || CORES[T.length % CORES.length], ordem: Math.max(0, ...T.map(t => t.ordem || 0)) + 1, itens: [] }); E.editando = l; E.ir('#/hoje/' + l);
  },
  apagarTreino: (d, el, E) => { const t = G.plano().treinos[d.t]; G.apagar('plano', 'treinos', d.t); E.editando = null; E.avisar(`${t.nome} apagado. O histórico continua.`, () => G.mudarPlano('treinos', d.t, t)); E.ir('#/hoje'); },
};
export const mudancasHoje = { treinoCampo: (v, d) => G.mudarPlano('treinos', d.t, t => ({ ...t, [d.c]: v.trim() || (d.c === 'nome' ? t.nome : '') })) };
