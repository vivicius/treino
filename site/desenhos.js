// Tudo que é desenhado: ícones a traço, risquinhos, caixinha de marcar e gráficos.
import { ZONAS, num, relogio, tempoNasZonas } from './nucleo.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const D = {
  haltere: 'M3 9.6v4.8M6.2 7v10M6.2 12.1c4 .2 8-.2 11.600 0M17.800 7v10M21 9.600v4.800',
  maca: 'M12 8.200c-2.600-1.900-6.700-1-6.700 4 0 4.400 3 8.300 5 8.300.7 0 1.100-.4 1.700-.4s1 .4 1.700.4c2 0 5-3.900 5-8.300 0-5-4.100-5.900-6.700-4zM12 8.200c-.1-2.100.8-3.700 2.700-4.600',
  caderno: 'M6.500 3.600h11.300c.5 0 .9.4.9.9v15c0 .5-.4.9-.9.9H6.500zM10 8.200h5.300M10 12h5.300M10 15.800h3.300M4.500 7.500h3.800M4.500 12h3.800M4.500 16.500h3.800',
  ajustes: 'M4 7.200h8.500M17.500 7.200H20M4 12.100h2.500M11.500 12.100H20M4 17h7.500M16.500 17H20M15 4.900v4.600M9 9.800v4.600M14 14.700v4.600',
  ficha: 'M4.500 5.200c2.600-1 5.200-.8 7.500.8 2.300-1.600 4.900-1.800 7.500-.8v13.300c-2.600-1-5.200-.8-7.500.8-2.300-1.600-4.900-1.800-7.500-.8zM12 6v13.300',
  lapis: 'M4.300 19.700l1.100-4.200L16.200 4.700c.6-.6 1.500-.6 2.100 0l1 1c.6.6.6 1.500 0 2.100L8.500 18.600zM14.300 6.600l3.100 3.100',
  x: 'M6.200 6.400c3.700 3.500 7.700 7.500 11.500 11.300M17.800 6.200C14 9.800 9.900 14 6.200 17.800', mais: 'M12 5c.1 4.600-.1 9.300 0 14M5 12c4.700.1 9.300-.1 14 0', menos: 'M5 12c4.700.1 9.300-.1 14 0',
  cima: 'M12 19V5.300M6.300 11 12 5.200l5.700 5.800', baixo: 'M12 5v13.700M6.300 13l5.700 5.800 5.700-5.800', esq: 'M14.800 5.200 8.200 12l6.600 6.800', dir: 'M9.200 5.200l6.600 6.800-6.600 6.800',
  relogio: 'M12 7.500c3.700 0 6.300 2.700 6.300 6.200S15.700 20 12 20s-6.300-2.800-6.300-6.300S8.300 7.500 12 7.500zM12 10.600v3.300l2.200 1.300M9.800 4.300h4.400M12 4.400v3',
  sino: 'M6.200 16.600c1.200-1.300 1.300-2.800 1.400-5 .1-3 1.900-4.900 4.400-4.900s4.300 1.900 4.400 4.900c.1 2.200.2 3.700 1.400 5-3.900.5-7.700.5-11.600 0zM10.300 19c.9 1 2.500 1 3.400 0M12 4.600v2',
  coracao: 'M12 19.700C5.500 15 3.700 11.800 3.700 8.900c0-2.600 2-4.300 4.100-4.300 1.900 0 3.400 1.200 4.200 3 .8-1.800 2.300-3 4.200-3 2.100 0 4.100 1.700 4.100 4.300 0 2.900-1.800 6.100-8.300 10.800z',
  nota: 'M5 6.200h14M5 11h14M5 15.800h8', lixo: 'M5 7h14M9.500 7V4.600h5V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.800M13.700 10.500v5.800', copiar: 'M8.500 8.500h10.800v11H8.500zM15.500 8.200V4.500H4.700v11h3.500',
};
export const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${D[n]}"/></svg>`;

// caixinha feita à mão; "novo" anima o visto sendo riscado
export const caixinha = (ok, novo) => `<svg class="cx${ok ? ' ok' : ''}${novo ? ' novo' : ''}" viewBox="0 0 26 26" aria-hidden="true"><path class="q" d="M4.200 7.300c4.800-.7 9.800-.6 14.700-.2.400 4.900.300 9.800-.2 14.800-4.900.500-9.600.400-14.400-.100-.400-4.800-.500-9.700-.100-14.500z"/>${ok ? '<path class="v" pathLength="1" d="M7 14.600c1.700 1.100 3 2.600 4 4.500C13.300 13 17 7.600 23.200 3.200"/>' : ''}</svg>`;

// risquinhos de contagem: feitos a caneta, o que falta para a meta impresso claro. De cinco em cinco, o quinto corta.
export function riscos(n, meta = 0, alto = 26) {
  const total = Math.max(n, meta), torto = [0, .8, -.6, .4], P = []; let x = 4;
  for (let i = 0; i < total; i++) {
    const c = i % 5, cls = i < n ? 'f' : 'p';
    if (c === 4) { P.push(`<path class="${cls}" d="M${x - 28} ${alto - 6} L${x - 1} 5"/>`); x += 6; } else { P.push(`<path class="${cls}" d="M${x + torto[c]} 4 C${x + .6} ${alto * .4} ${x - .6} ${alto * .7} ${x - torto[c]} ${alto - 3}"/>`); x += 7; }
  }
  return `<svg class="riscos" width="${x}" height="${alto}" viewBox="0 0 ${x} ${alto}" aria-hidden="true">${P.join('')}</svg>`;
}

/* ---------- gráficos ---------- */
const passoBom = (faixa, n) => { const b = faixa / n, p = 10 ** Math.floor(Math.log10(b || 1)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= b) || 1; };
const dm = dia => dia.slice(8) + '/' + dia.slice(5, 7);

/** Uma linha no tempo. pontos: [{ dia, v, txt }] do mais velho ao mais novo. */
export function graficoLinha(pontos, { larg = 340, alto = 170, unid = '', nome = '' } = {}) {
  if (pontos.length < 2) return '';
  const E = 38, R = 14, T = 14, B = 24, W = larg - E - R, H = alto - T - B, V = pontos.map(p => p.v);
  let lo = Math.min(...V), hi = Math.max(...V); const folga = Math.max((hi - lo) * .15, hi * .04, .5), p = passoBom(hi - lo + 2 * folga, 3);
  lo = Math.max(0, Math.floor((lo - folga) / p) * p); hi = Math.ceil((hi + folga) / p) * p;
  const t = d => Date.parse(d + 'T12:00'), t0 = t(pontos[0].dia), t1 = t(pontos.at(-1).dia) || t0 + 1;
  const X = d => E + (t1 === t0 ? W / 2 : (t(d) - t0) / (t1 - t0) * W), Y = v => T + H - (v - lo) / (hi - lo) * H;
  const G = []; for (let v = lo; v <= hi + 1e-9; v += p) G.push(`<line class="gr" x1="${E}" x2="${larg - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tk" x="${E - 7}" y="${Y(v) + 4}" text-anchor="end">${num(v)}</text>`);
  const xy = pontos.map(q => [X(q.dia), Y(q.v)]), ult = pontos.at(-1);
  const dados = esc(JSON.stringify(pontos.map((q, i) => [Math.round(xy[i][0]), Math.round(xy[i][1]), dm(q.dia), q.txt])));
  return `<figure class="gf"><svg viewBox="0 0 ${larg} ${alto}" width="${larg}" height="${alto}" role="img" aria-label="${esc(`${nome}: de ${num(pontos[0].v)} para ${num(ult.v)} ${unid}`)}" data-pontos="${dados}" tabindex="0">
    ${G.join('')}<text class="tk" x="${E}" y="${alto - 6}">${dm(pontos[0].dia)}</text><text class="tk" x="${larg - R}" y="${alto - 6}" text-anchor="end">${dm(ult.dia)}</text>
    <path class="ln" d="M${xy.map(q => q.map(n => n.toFixed(1)).join(' ')).join('L')}"/>${xy.map((q, i) => `<circle class="pt" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${i === xy.length - 1 ? 5 : 3.500}"/>`).join('')}
    <g class="mira" hidden><line y1="${T}" y2="${T + H}"/><circle r="6"/></g></svg><div class="dica" hidden></div></figure>`;
}

/** Batimentos ao longo do treino, com as zonas de fundo quando dá para saber o máximo. */
export function graficoPulso(fc, max, { larg = 340, alto = 180 } = {}) {
  const S = fc.serie, E = 34, R = max ? 46 : 12, T = 12, B = 24, W = larg - E - R, H = alto - T - B, V = S.filter(Boolean); if (V.length < 2) return '';
  const lo = Math.floor((Math.min(...V) - 5) / 20) * 20, hi = Math.ceil((Math.max(...V) + 5) / 20) * 20, X = i => E + i / (S.length - 1) * W, Y = v => T + H - (v - lo) / (hi - lo) * H;
  const G = []; for (let v = lo; v <= hi; v += (hi - lo > 100 ? 40 : 20)) G.push(`<line class="gr" x1="${E}" x2="${larg - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tk" x="${E - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`);
  const zonas = max ? [.6, .7, .8, .9].map((l, i) => [l * max, ZONAS[i + 2]]).filter(z => z[0] > lo && z[0] < hi).map(z => `<line class="zl" x1="${E}" x2="${larg - R}" y1="${Y(z[0])}" y2="${Y(z[0])}"/><text class="tk" x="${larg - R + 5}" y="${Y(z[0]) + 4}">${z[1]}</text>`).join('') : '';
  let d = '', area = '', ini = null; S.forEach((v, i) => { // buraco na leitura vira buraco na linha
    if (!v) { if (ini !== null) area += `L${X(i - 1).toFixed(1)} ${T + H}L${X(ini).toFixed(1)} ${T + H}Z`; ini = null; return; }
    const p = `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; d += (ini === null ? 'M' : 'L') + p; area += (ini === null ? 'M' : 'L') + p; if (ini === null) ini = i;
  });
  if (ini !== null) area += `L${X(S.length - 1).toFixed(1)} ${T + H}L${X(ini).toFixed(1)} ${T + H}Z`;
  const min = S.length * fc.passo / 60, pm = [5, 10, 15, 20, 30, 60].find(m => min / m <= 6) || 60, tempos = []; for (let m = 0; m <= min - pm * .4; m += pm) tempos.push(`<text class="tk" x="${X(m * 60 / fc.passo)}" y="${alto - 6}" text-anchor="${m ? 'middle' : 'start'}">${m ? m : '0 min'}</text>`);
  const cada = Math.max(1, Math.round(S.length / 120)), dados = esc(JSON.stringify(S.map((v, i) => [Math.round(X(i)), Math.round(Y(v)), relogio(i * fc.passo), v ? v + ' bpm' : '', v]).filter((q, i) => q[4] && i % cada === 0)));
  return `<figure class="gf pulso"><svg viewBox="0 0 ${larg} ${alto}" width="${larg}" height="${alto}" role="img" aria-label="Batimentos: média ${fc.med}, máximo ${fc.max}" data-pontos="${dados}" tabindex="0">${G.join('')}${zonas}<path class="ar" d="${area}"/><path class="ln" d="${d}"/>${tempos.join('')}
    <g class="mira" hidden><line y1="${T}" y2="${T + H}"/><circle r="6"/></g></svg><div class="dica" hidden></div></figure>`;
}
export function zonasHTML(fc, max) {
  if (!max) return ''; const t = tempoNasZonas(fc, max), tot = Math.max(...t, 1);
  return `<table class="zonas"><caption>Tempo em cada zona</caption>${t.map((s, i) => i && s >= 15 ? `<tr><th scope="row">${ZONAS[i]}</th><td><i style="width:${Math.max(3, s / tot * 100)}%" class="z${i}"></i></td><td>${s >= 60 ? Math.round(s / 60) + ' min' : s + ' s'}</td></tr>` : '').reverse().join('')}</table>`;
}

// passar o dedo (ou o mouse, ou as setas) mostra o ponto mais perto
export function ligarGraficos(doc) {
  const mostrar = (svg, i) => {
    const P = JSON.parse(svg.dataset.pontos), p = P[Math.max(0, Math.min(P.length - 1, i))]; svg.dataset.i = P.indexOf(p); if (!p) return;
    const m = svg.querySelector('.mira'), d = svg.parentElement.querySelector('.dica'), k = svg.clientWidth / svg.viewBox.baseVal.width;
    m.hidden = d.hidden = false; m.removeAttribute('hidden'); m.firstElementChild.setAttribute('x1', p[0]); m.firstElementChild.setAttribute('x2', p[0]); m.lastElementChild.setAttribute('cx', p[0]); m.lastElementChild.setAttribute('cy', p[1]);
    d.textContent = `${p[2]}  ${p[3]}`; const w = d.offsetWidth; d.style.left = Math.max(0, Math.min(svg.clientWidth - w, p[0] * k - w / 2)) + 'px';
  };
  const sumir = svg => { svg.querySelector('.mira').setAttribute('hidden', ''); svg.parentElement.querySelector('.dica').hidden = true; };
  const mover = e => { const s = e.target.closest && e.target.closest('svg[data-pontos]'); if (!s) return; const x = (e.clientX - s.getBoundingClientRect().left) * s.viewBox.baseVal.width / s.clientWidth, P = JSON.parse(s.dataset.pontos); mostrar(s, P.reduce((b, p, i) => Math.abs(p[0] - x) < Math.abs(P[b][0] - x) ? i : b, 0)); };
  doc.addEventListener('pointermove', mover); doc.addEventListener('pointerdown', mover);
  doc.addEventListener('pointerout', e => { const s = e.target.closest && e.target.closest('svg[data-pontos]'); if (s && !s.contains(e.relatedTarget)) sumir(s); });
  doc.addEventListener('focusin', e => { if (e.target.matches('svg[data-pontos]') && e.target.matches(':focus-visible')) mostrar(e.target, 1e9); });
  doc.addEventListener('focusout', e => { if (e.target.matches('svg[data-pontos]')) sumir(e.target); });
  doc.addEventListener('keydown', e => { if (!e.target.matches('svg[data-pontos]') || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); mostrar(e.target, Number(e.target.dataset.i || 0) + (e.key === 'ArrowRight' ? 1 : -1)); });
}
