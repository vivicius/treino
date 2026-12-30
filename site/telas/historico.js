// Histórico: o nível da Saúde, as semanas e cada treino feito, que dá para corrigir.
import * as N from '../nucleo.js';
import * as G from '../guarda.js';
import { esc, ic, riscos, graficoPulso, zonasHTML } from '../desenhos.js';
import { dm, feitoTxt, letra, treinos } from './hoje.js';
import { corpoHTML } from './corpo.js';

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const ESF = ['', 'leve', 'certo', 'pesado'];
const selo = s => `<i class="selo cor-${esc(s.cor || 'amarela')}">${esc(letra(s.treino, s.nome))}</i>`;

const feito = r => [r.series ? `${r.series} séries` : '', r.cardio ? `${r.cardio} min de cardio` : '', r.along && !r.series ? `${r.along} min de alongamento` : ''].filter(Boolean).join(', ');

export function saudeHTML(hoje) {
  const s = N.saude(G.plano(), G.sessoes(), G.comida(), hoje), W = [...s.semanas].reverse().slice(1);
  return `<section class="saude"><h2>Saúde</h2><p class="nota-saude">${s.nivel === null ? '<b>–</b><span>aparece depois do primeiro registro</span>' : `<b>${N.num(s.nivel, 1)}</b><span>é o nível que está na Ficha: ${N.num(s.treino, 1)} de 8 pelos treinos e ${N.num(s.comida, 1)} de 2 pela comida</span>`}</p>
    <ol class="semanas" aria-label="Treinos nas últimas 8 semanas, meta de ${s.meta}">${W.map((w, i) => `<li class="${w.n >= w.meta ? 'cheia' : ''}${i === W.length - 1 ? ' agora' : ''}" title="Semana de ${dm(w.ini)}: ${w.n} ${w.n === 1 ? 'treino' : 'treinos'}">${riscos(w.n, w.meta, 24)}<span>${i === W.length - 1 ? 'esta' : dm(w.ini)}</span></li>`).join('')}</ol></section>`;
}

export function telaHistorico({ hoje, E }) {
  const S = G.sessoes().filter(s => !s.del), meses = [...new Set(S.map(s => N.mesDe(s.dia)))];
  return `<div class="historico">${saudeHTML(hoje)}${corpoHTML(E.largMeio())}<section class="lista"><header><h2>Treinos</h2><a class="bt" href="#/historico~anotar">${ic('mais')}Anotar um treino</a></header>${meses.map(m => `<h3>${MES[+m.slice(5) - 1]}${m.slice(0, 4) === hoje.slice(0, 4) ? '' : ' de ' + m.slice(0, 4)}</h3><ul>${S.filter(s => N.mesDe(s.dia) === m).map(s => {
    const r = N.resumo(s), nota = s.nota || s.itens.some(i => i.nota); return `<li><a class="linha" href="#/historico~treino/${s.id}">${selo(s)}<span><b>${CURTO[N.dataDe(s.dia).getDay()]}, ${dm(s.dia)}</b><small>${feito(r)}</small></span><span class="dir">${r.min ? `${r.min} min` : ''}${s.fc ? `<small>${s.fc.med} bpm</small>` : ''}</span>${nota ? ic('nota') : ''}</a></li>`;
  }).join('')}</ul>`).join('') || '<p class="vazio">Nenhum treino ainda. Os do relógio chegam sozinhos quando ele acha internet.</p>'}</section></div>`;
}

export function folhaTreino({ args: [id], E }) {
  const s = G.sessao(id); if (!s) return { titulo: 'Treino', html: '<p class="vazio">Este treino foi apagado.</p>' };
  const r = N.resumo(s), max = N.fcMaxima(G.plano()), R = N.recordes(G.sessoes(), s), edita = E.corrigindo === id, d = new Date(s.ini), h = x => `${x.getHours()}h${String(x.getMinutes()).padStart(2, '0')}`;
  const numeros = [r.min ? [`${r.min} min`, 'de treino'] : null, r.series ? [r.series, r.series === 1 ? 'série' : 'séries'] : null, r.volume ? [`${N.num(r.volume, 0)} kg`, 'levantados'] : null, r.cardio ? [`${r.cardio} min`, r.km ? `de cardio, ${N.num(r.km)} km` : 'de cardio'] : null, r.along ? [`${r.along} min`, 'alongando'] : null, s.kcal ? [s.kcal, 'kcal'] : null].filter(Boolean);
  const item = (i, k) => {
    const [a, b] = feitoTxt(i), melhor = R.some(x => x.ex === i.ex && x.maq === (i.maq || ''));
    if (!edita) return `<tr><th scope="row">${esc(i.nome)}${i.maq ? `<small>${esc(i.maq)}</small>` : ''}</th><td><b>${a || '–'}</b> <span>${b}</span>${melhor ? '<em class="sobe">melhor marca</em>' : ''}${i.esf ? `<small>${ESF[i.esf]}</small>` : ''}${i.nota ? `<small class="fala">${esc(i.nota)}</small>` : ''}</td></tr>`;
    const D = (j, c) => `data-s="${esc(id)}" data-k="${k}" data-j="${j}" data-c="${c}"`, cx = (j, c, v, rot) => `<label>${rot ? `<span>${rot}</span>` : ''}<input inputmode="decimal" aria-label="${esc(i.nome)}, série ${j + 1}, ${c}" data-m="serie" ${D(j, c)} value="${v ?? ''}"></label>`;
    return `<tr class="ed"><th scope="row">${esc(i.nome)}</th><td>${i.series.map((x, j) => `<div class="serie">${i.tipo === 'carga' ? cx(j, 'kg', N.num(x.kg ?? 0), i.unid === 'placa' ? 'placas' : 'kg') + cx(j, 'reps', x.reps, 'reps') : i.tipo === 'corpo' ? cx(j, 'reps', x.reps, 'reps') : i.tipo === 'tempo' && !i.along ? cx(j, 'seg', x.seg, 'seg') : i.dist || i.along ? cx(j, 'min', N.relogio(x.seg || 0), 'min') : cx(j, 'min', N.num((x.seg || 0) / 60, 1), 'min') + cx(j, 'km', N.num(x.km || 0), 'km')}<button class="tirar" data-a="tirarSerie" ${D(j, '')} aria-label="Tirar a série ${j + 1}">${ic('x')}</button></div>`).join('')}<button class="bt" data-a="maisSerie" data-s="${esc(id)}" data-k="${k}">${ic('mais')}Série</button></td></tr>`;
  };
  return { titulo: s.nome || 'Treino', sub: `${CURTO[N.dataDe(s.dia).getDay()]}, ${dm(s.dia)}${s.fonte === 'site' ? '' : `, das ${h(d)} às ${h(new Date(s.fim))}`}${s.esf ? `, ${ESF[s.esf]}` : ''}`, cor: s.cor, html: `<ul class="numeros">${numeros.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>
    ${s.fc ? `<section><h3>Batimentos <small>média ${s.fc.med}, máximo ${s.fc.max}</small></h3>${graficoPulso(s.fc, max, { larg: E.largFolha })}${zonasHTML(s.fc, max)}${max ? '' : '<p class="vazio"><a href="#/ajustes">Diga o ano em que você nasceu</a> para ver as zonas.</p>'}</section>` : ''}
    <section><h3>Exercícios</h3><table class="feitos"><tbody>${s.itens.map(item).join('')}</tbody></table></section>
    ${edita ? `<label class="campo"><span>Dia</span><input type="date" data-m="diaTreino" data-s="${esc(id)}" value="${s.dia}" max="${N.diaDe(Date.now())}"></label><label class="campo"><span>Duração em minutos</span><input inputmode="numeric" data-m="duracao" data-s="${esc(id)}" value="${r.min || ''}"></label>` : ''}
    <label class="campo largo"><span>Comentário</span><textarea class="caneta" data-m="notaTreino" data-s="${esc(id)}" rows="2" maxlength="500" placeholder="como foi?">${esc(s.nota || '')}</textarea></label>
    <div class="botoes"><button class="bt${edita ? ' forte' : ''}" data-a="corrigir" data-s="${edita ? '' : esc(id)}">${edita ? 'Pronto' : ic('lapis') + 'Corrigir'}</button><button class="bt perigo" data-a="apagarSessao" data-s="${esc(id)}">${ic('lixo')}Apagar</button></div>` };
}

export function folhaAnotar() {
  return { titulo: 'Anotar um treino', sub: 'Para quando o relógio ficou em casa', html: `<p>Qual foi? As cargas já vêm preenchidas com as da última vez, e você corrige o que mudou.</p><div class="opcoes">${treinos().map(t => `<button class="opcao cor-${esc(t.cor || 'amarela')}" data-a="anotarTreino" data-t="${esc(t.id)}"><b>${esc(t.nome)}</b><small>${esc(t.sub || '')}</small></button>`).join('')}</div>` };
}

const naSessao = (id, f) => { const s = G.sessao(id); if (s) G.mudarSessao(s, x => f(x)); };
const naSerie = (d, f) => naSessao(d.s, x => ({ ...x, itens: x.itens.map((i, k) => k === +d.k ? { ...i, series: f([...i.series], i) } : i) }));
export const acoesHistorico = {
  corrigir: (d, el, E) => { E.corrigindo = d.s || null; E.pintar(); },
  tirarSerie: d => naSerie(d, S => (S.splice(+d.j, 1), S)),
  maisSerie: d => naSerie(d, (S, i) => { const u = S.at(-1) || { ...(i.tipo === 'carga' ? { kg: 0, reps: 10 } : i.tipo === 'corpo' ? { reps: 10 } : { seg: i.tipo === 'cardio' ? 600 : 30 }) }; const { desc: _d, ...n } = u; return [...S, { ...n, t: Date.now() }]; }),
  apagarSessao: (d, el, E) => { const s = G.sessao(d.s); G.apagar(N.mesDe(s.dia), 'sessoes', s.id); E.avisar('Treino apagado', () => G.mudarSessao(s, s)); E.fechar(); },
  // cria a sessão já preenchida com o que foi feito da última vez
  anotarTreino: (d, el, E) => {
    const P = G.plano(), t = P.treinos[d.t], S = G.sessoes(), vez = {}, agora = Date.now(), id = 's' + agora.toString(36);
    const itens = N.itensEm(P, t, N.diaDe(agora)).map(i => {
      const ex = P.exercicios[i.ex], v = (vez[i.ex] = (vez[i.ex] ?? -1) + 1), u = N.ultimaVez(S, i.ex, null, v), b = { ex: i.ex, nome: ex.nome, tipo: ex.tipo, ...(N.porDist(ex) ? { dist: ex.km ?? 1 } : {}), ...(N.ehAlong(ex) ? { along: true } : {}), ...(ex.tipo === 'carga' ? { unid: ex.unid || 'kg' } : {}), ...(u && u.maq ? { maq: u.maq } : (ex.maqs || [])[0] ? { maq: ex.maqs[0] } : {}) };
      const n = ex.tipo === 'cardio' ? 1 : i.series || 1; b.series = Array.from({ length: n }, (_, k) => { const g = N.sugestao(i, ex, u, k); return N.porDist(ex) ? { seg: u ? u.series[0].seg : Math.round((ex.km ?? 1) * 420), km: ex.km ?? 1, t: agora } : ex.tipo === 'carga' ? { kg: g.kg ?? 0, reps: g.reps, t: agora } : ex.tipo === 'corpo' ? { reps: g.reps, t: agora } : ex.tipo === 'tempo' ? { seg: g.seg, t: agora } : { seg: g.min * 60, ...(g.vel ? { km: Math.round(g.vel * g.min / 60 * 100) / 100, trechos: [[0, g.vel, g.inc]] } : { trechos: [[0, g.nivel]] }), t: agora }; });
      return b;
    });
    G.mudar(N.mesDe(N.diaDe(agora)), 'sessoes', id, { dia: N.diaDe(agora), treino: d.t, nome: t.nome, cor: t.cor, ini: agora, fim: agora + 3600000, fonte: 'site', itens }); E.corrigindo = id; E.trocar('#/historico~treino/' + id);
  },
};
const numero = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
export const mudancasHistorico = {
  serie: (v, d) => { const mm = d.c === 'min' && /^(\d+):([0-5]?\d)$/.exec(v.trim()), n = mm ? +mm[1] + mm[2] / 60 : numero(v); if (n === null) return; naSerie(d, S => { S[+d.j] = { ...S[+d.j], ...(d.c === 'min' ? { seg: Math.round(n * 60) } : { [d.c]: n }) }; return S; }); },
  notaTreino: (v, d) => naSessao(d.s, x => ({ ...x, nota: v.trim() || undefined })),
  duracao: (v, d) => { const n = numero(v); if (n) naSessao(d.s, x => ({ ...x, fim: x.ini + (n * 60 + (x.pausa || 0)) * 1000 })); },
  // mudar o dia pode mudar o arquivo do mês: sai de um, entra no outro, com a mesma identidade
  diaTreino: (v, d) => { const s = G.sessao(d.s); if (!/^\d{4}-\d\d-\d\d$/.test(v) || v === s.dia) return; const dif = N.dataDe(v) - N.dataDe(s.dia), novo = { ...s, dia: v, ini: s.ini + dif, fim: s.fim + dif }; if (N.mesDe(v) !== N.mesDe(s.dia)) G.apagar(N.mesDe(s.dia), 'sessoes', s.id); G.mudar(N.mesDe(v), 'sessoes', s.id, novo); },
};
