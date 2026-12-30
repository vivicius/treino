// Contas e regras, sem tela e sem internet.
// As mesmas regras existem em Kotlin (relogio/nucleo). Os casos de testes/casos são conferidos pelos dois.

export const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const p2 = n => String(n).padStart(2, '0');
export const arred = (v, casas = 2) => Math.round((v + Number.EPSILON) * 10 ** casas) / 10 ** casas;

/* ---------- juntar versões: item por item, vence o mais novo ---------- */
// JSON com as chaves em ordem: serve para comparar dois itens
export function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (isObj(v)) return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}
export function vence(x, y) {
  if (x === undefined) return y;
  if (y === undefined) return x;
  const a = (isObj(x) && x.m) || 0, b = (isObj(y) && y.m) || 0;
  if (a !== b) return a > b ? x : y;
  return canon(x) >= canon(y) ? x : y;
}
export function juntar(a, b) {
  a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
  const o = {}, chaves = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])].sort();
  for (const k of chaves(a, b)) {
    if (k === 'v') o.v = Math.max(a.v || 1, b.v || 1);
    else if (isObj(a[k]) || isObj(b[k])) {
      const x = isObj(a[k]) ? a[k] : {}, y = isObj(b[k]) ? b[k] : {};
      o[k] = {}; for (const id of chaves(x, y)) o[k][id] = vence(x[id], y[id]);
    } else o[k] = vence(a[k], b[k]);
  }
  return o;
}
export const iguais = (a, b) => canon(a) === canon(b);
export const novoId = (letra = 'x') => letra + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');

// itens que não foram apagados, já com o id dentro
export const vivos = col => Object.entries(col || {}).filter(([, v]) => isObj(v) && !v.del).map(([id, v]) => ({ id, ...v }));
export const porOrdem = (a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || (a.id < b.id ? -1 : 1);

/* ---------- dias e semanas (sempre no horário do aparelho) ---------- */
export const diaDe = ts => { const d = new Date(ts); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const dataDe = dia => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d, 12); }; // meio-dia: foge do horário de verão
export const somaDias = (dia, n) => { const d = dataDe(dia); d.setDate(d.getDate() + n); return diaDe(d.getTime()); };
export const segundaDe = dia => somaDias(dia, -((dataDe(dia).getDay() + 6) % 7));
export const mesDe = dia => dia.slice(0, 7);
export const semanaDe = dia => { const s = segundaDe(dia); return Array.from({ length: 7 }, (_, i) => somaDias(s, i)); };

/* ---------- treinos feitos ---------- */
// só alongar em casa fica guardado, mas não conta como treino feito
export const valeTreino = s => !!s && !s.del && (s.itens || []).some(i => !i.along && (i.series || []).length > 0);
export const maisNova = (a, b) => b.ini - a.ini;

/* o que vale em cada dia: treino e exercício podem ter data para entrar (de) e para sair (ate).
   ajustes.fases: [{ de, meta, series (no máximo), zera (recomeça do primeiro treino), sobra (repetições que ainda dariam no fim da série) }].
   Vale a última que já começou; meta e sobra continuam valendo até outra fase dizer diferente. */
export const valeNoDia = (x, dia) => !dia || (!(x.de && dia < x.de) && !(x.ate && dia > x.ate));
export const fasesDe = plano => { const v = ((plano.ajustes || {}).fases || {}).val; return Array.isArray(v) ? v.filter(f => isObj(f) && f.de).sort((a, b) => (a.de < b.de ? -1 : 1)) : []; };
export const faseEm = (plano, dia) => fasesDe(plano).filter(f => f.de <= dia).at(-1) || null;
export function metaEm(plano, dia) {
  const f = fasesDe(plano).filter(f => f.de <= dia && f.meta > 0).at(-1);
  return Math.max(1, (f && f.meta) || ((plano.ajustes || {}).meta || {}).val || 3);
}
export const sobraEm = (plano, dia) => (fasesDe(plano).filter(f => f.de <= dia && f.sobra >= 0).at(-1) || {}).sobra ?? null;
// trocar a meta (ou o quanto sobra) vale desta semana em diante: as semanas que já passaram continuam como eram
export function fasesCom(plano, segunda, novo) {
  const F = fasesDe(plano), { zera: _z, ...atual } = faseEm(plano, segunda) || {}, mesma = F.find(f => f.de === segunda);
  return [...F.filter(f => f.de !== segunda), mesma ? { ...mesma, ...novo } : { ...atual, de: segunda, ...novo }].sort((a, b) => (a.de < b.de ? -1 : 1));
}
export const treinosEm = (plano, dia) => vivos(plano.treinos).filter(t => valeNoDia(t, dia)).sort(porOrdem);
// os exercícios de um treino naquele dia. k é a posição na ficha inteira, sem contar exercício apagado
export function itensEm(plano, t, dia) {
  const max = dia && (faseEm(plano, dia) || {}).series, E = plano.exercicios || {};
  return (t.itens || []).filter(i => E[i.ex] && !E[i.ex].del).map((i, k) => ({ ...i, k })).filter(i => valeNoDia(i, dia)).map(i => max && i.series > max ? { ...i, series: max } : i);
}
export function proximoTreino(plano, sessoes, dia) {
  const T = treinosEm(plano, dia); if (!T.length) return null;
  const zera = dia ? (fasesDe(plano).filter(f => f.zera && f.de <= dia).at(-1) || {}).de : null;
  const ult = sessoes.filter(s => valeTreino(s) && T.some(t => t.id === s.treino) && !(zera && s.dia < zera)).sort(maisNova)[0];
  return ult ? T[(T.findIndex(t => t.id === ult.treino) + 1) % T.length] : T[0];
}
// que treino cai em cada um dos próximos dias, se nenhum for pulado
export function sequencia(plano, sessoes, dias) {
  const S = [...sessoes]; return dias.map((dia, i) => { const t = proximoTreino(plano, S, dia); if (t) S.push({ dia, ini: 9e15 + i, treino: t.id, itens: [{ series: [0] }] }); return t; });
}
// última vez que fez um exercício. maq null = qualquer máquina.
// vez: quando ele aparece duas vezes no treino (esteira no começo e no fim), 0 é a primeira
export function ultimaVez(sessoes, ex, maq = null, vez = 0) {
  for (const s of sessoes.filter(valeTreino).sort(maisNova)) {
    const I = s.itens.filter(i => i.ex === ex && (i.series || []).length && (maq === null || (i.maq || '') === maq));
    if (I.length) { const i = I[Math.min(vez, I.length - 1)]; return { dia: s.dia, ini: s.ini, maq: i.maq || '', series: i.series, nota: i.nota || '', esf: i.esf || 0 }; }
  }
  return null;
}
export const repsMin = item => Array.isArray(item.reps) ? item.reps[0] : item.reps ?? null;
export const repsMax = item => Array.isArray(item.reps) ? item.reps[item.reps.length - 1] : item.reps ?? null;
// percurso de distância fixa: só o tempo muda
export const porDist = ex => ex.tipo === 'cardio' && (ex.campos || [])[0] === 'dist';
/* alongamento: um exercício por tempo com posicoes [{ nome, seg, lados (1 ou 2), dica }], feitas uma atrás da outra.
   etapas abre cada lado na sua vez, com o segundo em que começa e acaba. O relógio faz a mesma conta. */
export function etapas(ex) {
  const L = []; let t = 0;
  for (const p of (ex && ex.posicoes) || []) if (p.seg > 0) for (const lado of p.lados === 2 ? ['lado direito', 'lado esquerdo'] : ['']) L.push({ nome: p.nome, lado, ini: t, fim: t += p.seg });
  return L;
}
export const segAlong = ex => (etapas(ex).at(-1) || { fim: 0 }).fim;
export const ehAlong = ex => segAlong(ex) > 0;
// o ritmo em que ficou mais tempo na esteira (ou o nível, na bicicleta)
export function ritmo(serie) {
  const T = (serie && serie.trechos) || []; let best = null, dur = -1;
  T.forEach((t, i) => { const d = (i + 1 < T.length ? T[i + 1][0] : serie.seg || 0) - t[0]; if (d > dur) { dur = d; best = t; } });
  return best ? best.slice(1) : null;
}
// o que já vem escrito na tela quando a série i vai começar
export function sugestao(item, ex, ult, i = 0) {
  const S = ult ? ult.series : [], u = S[Math.min(i, S.length - 1)];
  if (ex.tipo === 'carga') return { kg: u ? u.kg : item.kg ?? null, reps: u ? u.reps : repsMin(item) };
  if (ex.tipo === 'corpo') return { reps: u ? u.reps : repsMin(item) };
  if (ex.tipo === 'tempo') return { seg: segAlong(ex) || (item.seg ?? 30) };
  if (porDist(ex)) return { km: ex.km ?? 1 };
  const r = ritmo(S[S.length - 1]), nivel = (ex.campos || [])[0] === 'nivel';
  return nivel ? { min: item.min ?? 10, nivel: r ? r[0] : item.nivel ?? 5 } : { min: item.min ?? 10, vel: r ? r[0] : item.vel ?? 6, inc: r ? r[1] : item.inc ?? 0 };
}
// fechou o topo das repetições em todas as séries: dá a carga seguinte
export function podeSubir(item, ex, ult) {
  if (ex.tipo !== 'carga' || !ult || ult.series.length < (item.series || 1) || !repsMax(item)) return null;
  const kg = Math.min(...ult.series.map(s => s.kg ?? 0));
  return kg > 0 && ult.series.every(s => s.reps >= repsMax(item)) ? arred(kg + (ex.passo || 2.5)) : null;
}
export function resumo(s) {
  const r = { min: Math.max(0, Math.round(((s.fim || s.ini) - s.ini) / 60000 - (s.pausa || 0) / 60)), series: 0, volume: 0, cardio: 0, km: 0, along: 0 };
  for (const i of s.itens || []) for (const x of i.series || []) {
    if (i.tipo === 'cardio') { r.cardio += x.seg || 0; r.km += x.km || 0; continue; }
    if (i.along) { r.along += x.seg || 0; continue; }
    r.series++; if (i.tipo === 'carga' && i.unid !== 'placa') r.volume += (x.kg || 0) * (x.reps || 0);
  }
  r.cardio = Math.round(r.cardio / 60); r.along = Math.round(r.along / 60); r.km = arred(r.km); r.volume = Math.round(r.volume); return r;
}
// melhor marca: mais peso (empate: mais repetições), mais repetições, mais tempo ou mais quilômetros. No percurso fixo, menos tempo
const marca = (tipo, s) => tipo === 'percurso' ? [-(s.seg || 1e9), 0] : tipo === 'carga' ? [s.kg || 0, s.reps || 0] : tipo === 'corpo' ? [s.reps || 0, 0] : tipo === 'tempo' ? [s.seg || 0, 0] : [s.km || 0, 0];
const ganha = (a, b) => a[0] !== b[0] ? a[0] > b[0] : a[1] > b[1];
export const melhorSerie = (tipo, series) => (series || []).reduce((m, s) => !m || ganha(marca(tipo, s), marca(tipo, m)) ? s : m, null);
// marcas desta sessão que passaram tudo que veio antes (a primeira vez de um exercício não conta, nem cardio com menos de 1 km: é aquecimento)
export function recordes(sessoes, sessao) {
  const antes = sessoes.filter(s => valeTreino(s) && s.ini < sessao.ini), out = [], visto = new Set();
  for (const i of sessao.itens || []) {
    const k = i.ex + '|' + (i.maq || ''); if (visto.has(k) || i.along || !(i.series || []).length) continue; visto.add(k);
    const tipo = i.dist ? 'percurso' : i.tipo, mesmos = s => s.itens.filter(x => x.ex === i.ex && (x.maq || '') === (i.maq || '') && (x.dist || 0) === (i.dist || 0)).flatMap(x => x.series || []);
    const velho = melhorSerie(tipo, antes.flatMap(mesmos)), novo = melhorSerie(tipo, mesmos(sessao));
    if (velho && (tipo !== 'cardio' || novo.km >= 1) && ganha(marca(tipo, novo), marca(tipo, velho))) out.push({ ex: i.ex, nome: i.nome, tipo: i.tipo, unid: i.unid, maq: i.maq || '', serie: novo, antes: velho });
  }
  return out;
}

/* ---------- descanso entre séries ---------- */
// O que aconteceu nas duas últimas vezes: quanto descansou de verdade e se as repetições caíram muito com a mesma carga.
// da: 'mais' = dê mais tempo (para = quantos segundos); 'inteira' = o tempo está bom, mas foi cortado no meio
export function descansoReal(item, ex, sessoes) {
  if (ex.tipo === 'cardio') return null;
  const L = sessoes.filter(valeTreino).sort(maisNova).flatMap(s => s.itens.filter(i => i.ex === item.ex && (i.series || []).length > 1).slice(0, 1)).slice(0, 2); if (!L.length) return null;
  const D = L.flatMap(i => i.series.slice(1).map(s => s.desc)).filter(d => d > 0), media = D.length ? Math.round(D.reduce((a, b) => a + b, 0) / D.length) : null, pede = item.desc ?? 60;
  const caiu = i => { const S = i.series.filter(s => s.reps > 0 && s.kg === i.series[0].kg); return ex.tipo !== 'tempo' && S.length > 1 && S[0].reps - S.at(-1).reps >= Math.max(3, S[0].reps * .3); };
  const da = !L.every(caiu) ? null : media !== null && media < pede - 15 ? 'inteira' : pede < 180 ? 'mais' : null;
  return { media, vezes: L.length, da, para: da === 'mais' ? Math.min(180, pede + 30) : null };
}

/* ---------- corpo ---------- */
export const pesosDe = corpo => Object.values(corpo || {}).filter(c => isObj(c) && !c.del && c.kg > 0).sort((a, b) => (a.d < b.d ? -1 : 1));
export const imc = (kg, cm) => kg > 0 && cm > 0 ? arred(kg / (cm / 100) ** 2, 1) : null;
export const faixaImc = v => v < 18.5 ? 'abaixo do peso' : v < 25 ? 'na faixa comum' : v < 30 ? 'acima do peso' : 'bem acima do peso';
// quanto mudou em umas 4 semanas: compara o último com o mais velho dentro desse tempo
export function mudancaPeso(P, dias = 28) {
  const u = P.at(-1), a = u && P.find(p => p.d >= somaDias(u.d, -dias)); if (!u || a === u) return null;
  return { kg: arred(u.kg - a.kg, 1), dias: Math.round((dataDe(u.d) - dataDe(a.d)) / 864e5) };
}

/* ---------- comida ---------- */
export const refeicoesDe = plano => vivos(plano.refeicoes).sort(porOrdem);
export const chaveComida = (dia, r) => `${dia}_${r}`;
export const comeu = (comida, dia, r) => { const c = (comida || {})[chaveComida(dia, r)]; return !!(c && !c.del && c.ok); };
export const marcadas = (plano, comida, dia) => refeicoesDe(plano).filter(r => comeu(comida, dia, r.id)).length;

/* ---------- nível da Saúde (o mesmo cálculo está na Ficha do Vini: saudeCalc) ---------- */
export function saude(plano, sessoes, comida, hoje) {
  const S = sessoes.filter(valeTreino), R = refeicoesDe(plano);
  const temComida = Object.values(comida || {}).some(c => c && !c.del && c.ok);
  const seg = segundaDe(hoje), semanas = [];
  for (let i = 0; i < 9; i++) {
    const a = somaDias(seg, -7 * i), b = somaDias(a, 6), n = new Set(S.filter(s => s.dia >= a && s.dia <= b).map(s => s.dia)).size, meta = metaEm(plano, a);
    semanas.push({ ini: a, n, meta, cheia: Math.min(1, n / meta) });
  }
  const meta = semanas[0].meta, soma = (i, j) => semanas.slice(i, j).reduce((t, w) => t + w.cheia, 0);
  const treino = Math.max(soma(0, 8), soma(1, 9)); // a semana que está correndo só soma
  const parte = n => R.length ? Math.min(1, marcadas(plano, comida, somaDias(hoje, -n)) / R.length) : 0;
  let ate28 = 0; for (let n = 1; n < 28; n++) ate28 += parte(n);
  const refeicao = 2 * (ate28 + Math.max(parte(0), parte(28))) / 28; // hoje só entra se ajudar
  if (!S.length && !temComida) return { nivel: null, treino: 0, comida: 0, meta, semanas };
  return { nivel: arred(Math.min(10, treino + refeicao), 1), treino: arred(treino), comida: arred(refeicao), meta, semanas };
}

/* ---------- batimentos ---------- */
export function fcMaxima(plano, ano = new Date().getFullYear()) {
  const a = plano.ajustes || {}, fixa = (a.fcmax || {}).val, nasc = (a.nascimento || {}).val;
  return fixa || (nasc ? 220 - (ano - nasc) : null);
}
export const ZONAS = ['repouso', 'leve', 'queima', 'ritmo', 'forte', 'máxima'];
export const zonaDe = (bpm, max) => !max || !bpm ? 0 : [.5, .6, .7, .8, .9].filter(l => bpm >= l * max).length;
export function tempoNasZonas(fc, max) {
  const t = [0, 0, 0, 0, 0, 0]; for (const b of (fc && fc.serie) || []) if (b) t[zonaDe(b, max)] += fc.passo || 15;
  return t;
}

/* ---------- escrever números do jeito daqui ---------- */
export const num = (v, casas = 2) => arred(v, casas).toLocaleString('pt-BR', { maximumFractionDigits: casas });
export const relogio = seg => { seg = Math.max(0, Math.round(seg)); const h = Math.floor(seg / 3600), m = Math.floor(seg / 60) % 60; return h ? `${h}:${p2(m)}:${p2(seg % 60)}` : `${m}:${p2(seg % 60)}`; };
export const pesoTxt = (kg, unid) => kg == null ? '?' : unid === 'placa' ? `${num(kg)} pl` : `${num(kg)} kg`;
export function serieTxt(tipo, s, unid) {
  if (tipo === 'carga') return `${pesoTxt(s.kg, unid)} × ${s.reps ?? '?'}`;
  if (tipo === 'corpo') return `${s.reps ?? '?'} rep`;
  if (tipo === 'tempo') return s.seg >= 60 ? relogio(s.seg) : `${s.seg} s`;
  return `${relogio(s.seg || 0)}${s.km ? ` · ${num(s.km)} km` : ''}`;
}
export const kmTxt = km => km < 1 ? `${Math.round(km * 1000)} m` : `${num(km)} km`;
export const ritmoTxt = s => s.km && s.seg ? `${relogio(s.seg / s.km)} por km` : '';
export function metaTxt(item, ex) {
  if (porDist(ex)) return kmTxt(ex.km ?? 1);
  if (ex.tipo === 'cardio') return `${item.min ?? 10} min`;
  if (ehAlong(ex)) return `${Math.round(segAlong(ex) / 60)} min`;
  if (ex.tipo === 'tempo') return `${item.series ?? 1} × ${item.seg ?? 30} s`;
  const a = repsMin(item), b = repsMax(item);
  return `${item.series ?? 1} × ${a === b ? a : `${a} a ${b}`}`;
}
