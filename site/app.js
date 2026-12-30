// Liga tudo: caminhos, desenho das telas, toques e avisos.
import { diaDe, dataDe } from './nucleo.js';
import * as G from './guarda.js';
import { esc, ic, ligarGraficos } from './desenhos.js';
import { telaHoje, acoesHoje, mudancasHoje } from './telas/hoje.js';
import { folhaEx, folhaEscolher, acoesEx, mudancasEx, digitandoEx } from './telas/exercicio.js';
import { telaComida, folhaDia, folhaRefeicoes, acoesComida, mudancasComida } from './telas/comida.js';
import { telaHistorico, folhaTreino, folhaAnotar, acoesHistorico, mudancasHistorico } from './telas/historico.js';
import { folhaDescansos, acoesDescansos } from './telas/descansos.js';
import { folhaCorpo, acoesCorpo, mudancasCorpo } from './telas/corpo.js';
import { folhaDicas, acoesDicas } from './telas/dicas.js';
import { telaAjustes, acoesAjustes, mudancasAjustes, formulariosAjustes, NUVEM } from './telas/ajustes.js';

const TELAS = { hoje: ['Hoje', 'haltere', telaHoje], comida: ['Comida', 'maca', telaComida], historico: ['Histórico', 'caderno', telaHistorico], ajustes: ['Ajustes', 'ajustes', telaAjustes] };
const FOLHAS = { ex: folhaEx, escolher: folhaEscolher, dia: folhaDia, refeicoes: folhaRefeicoes, treino: folhaTreino, anotar: folhaAnotar, descansos: folhaDescansos, corpo: folhaCorpo, dicas: folhaDicas };
const ACOES = { ...acoesHoje, ...acoesEx, ...acoesComida, ...acoesHistorico, ...acoesDescansos, ...acoesCorpo, ...acoesDicas, ...acoesAjustes };
const MUDANCAS = { ...mudancasHoje, ...mudancasEx, ...mudancasComida, ...mudancasHistorico, ...mudancasCorpo, ...mudancasAjustes };

const $ = s => document.querySelector(s), folha = $('#folha'), aviso = $('#aviso');
const E = { // o que é só desta tela, e não vai para a nuvem
  editando: null, corrigindo: null, recem: null, busca: '', maq: null, diaPeso: null, abertos: {}, largFolha: 320, largMeio: () => { const w = $('#tela').clientWidth; return Math.min(560, w >= 900 ? Math.floor((w - 60) / 2.15) : w); },
  pintar: f => pintar(f), avisar, ir: h => { if (location.hash === h) pintar(true); else location.hash = h; }, trocar: h => { history.replaceState(null, '', h); caminho(); }, fechar: () => fechar(),
};

/* ---------- caminhos: #/tela/parte~folha/parte/parte ---------- */
let rota = null, dentro = 0; // dentro: quantas folhas foram abertas a partir daqui (o voltar do celular fecha uma)
function lerRota() {
  const [a, b] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('~'), [nome, ...resto] = a.split('/'), [f, ...args] = (b || '').split('/');
  return { nome: TELAS[nome] ? nome : 'hoje', arg: resto.join('/') || null, folha: FOLHAS[f] ? f : null, args };
}
const ordem = Object.keys(TELAS), calmo = matchMedia('(prefers-reduced-motion: reduce)');
function caminho() {
  const nova = lerRota(), velha = rota; rota = nova; if (velha && nova.nome !== velha.nome) { E.editando = null; E.busca = ''; }
  if (velha && (nova.folha !== velha.folha || nova.args[0] !== velha.args[0])) { E.maq = null; if (nova.folha !== 'treino') E.corrigindo = null; }
  const muda = velha && velha.nome !== nova.nome;
  const troca = () => { pintar(true); if (muda) scrollTo(0, 0); };
  if (muda && !nova.folha && !velha.folha && document.startViewTransition && !calmo.matches && !document.hidden) {
    document.documentElement.dataset.vt = ordem.indexOf(nova.nome) > ordem.indexOf(velha.nome) ? 'next' : 'prev';
    document.startViewTransition(troca).finished.finally(() => delete document.documentElement.dataset.vt);
  } else troca();
}
addEventListener('hashchange', caminho);

/* ---------- desenhar ---------- */
let adiado = false;
const escrevendo = () => { const a = document.activeElement; return a && a.matches('input:not([type=checkbox]),textarea,select') && !a.matches('[data-i]') && (folha.open || !folha.contains(a)); };
const ALVOS = '[data-a],a[href],[data-i],[data-m]', assinatura = el => el && el.closest ? (el = el.closest(ALVOS)) && (el.dataset.a || el.dataset.m ? JSON.stringify(el.dataset) : el.dataset.i || el.getAttribute('href')) : null;
function pintar(forcar) {
  if (!rota) return; // chamaram antes de abrir: quem abre desenha
  if (!forcar && escrevendo()) { adiado = true; return; } adiado = false;
  const hoje = diaDe(Date.now()), foco = assinatura(document.activeElement), sel = document.activeElement && document.activeElement.matches('[data-i]') ? document.activeElement.selectionStart : null, [titulo, , ver] = TELAS[rota.nome];
  document.title = titulo === 'Hoje' ? 'Treino' : `${titulo} · Treino`; $('#titulo').textContent = titulo;
  $('#data').textContent = dataDe(hoje).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#tela').innerHTML = ver({ arg: rota.arg, hoje, E }); document.body.dataset.tela = rota.nome; menus(); situacao();
  if (rota.folha) {
    E.largFolha = Math.min(innerWidth - 40, 560); const f = FOLHAS[rota.folha]({ args: rota.args, tela: rota, hoje, E }), topo = folha.open ? folha.querySelector('.corpo').scrollTop : 0, chave = rota.folha + rota.args.join('/');
    folha.innerHTML = `<header${f.cor ? ` class="cor-${esc(f.cor)}"` : ''}><div><h2 id="titulo-folha">${esc(f.titulo)}</h2>${f.sub ? `<p>${esc(f.sub)}</p>` : ''}</div><button class="bt so-ic" data-a="fecharFolha" aria-label="Fechar">${ic('x')}</button></header><div class="corpo">${f.html}</div>`;
    if (!folha.open) folha.showModal(); folha.querySelector('.corpo').scrollTop = folha.dataset.chave === chave ? topo : 0; folha.dataset.chave = chave;
  } else if (folha.open) folha.close();
  lugarDoAviso(); E.recem = null;
  if (foco) { const dono = folha.open ? folha : document, el = [...dono.querySelectorAll(ALVOS)].find(x => assinatura(x) === foco); if (el) { el.focus({ preventScroll: true }); if (sel !== null && el.setSelectionRange) el.setSelectionRange(sel, sel); } }
}
function menus() {
  const html = Object.entries(TELAS).map(([k, [n, i]]) => `<a href="#/${k}"${k === rota.nome ? ' aria-current="page"' : ''}>${ic(i)}<span>${n}</span></a>`).join('');
  if ($('#abas').dataset.t !== rota.nome) { $('#abas').innerHTML = html + `<a class="fora" href="/rede-afinidades/">${ic('ficha')}<span>Ficha</span></a>`; $('#abas').dataset.t = rota.nome; pilula(); }
}
function pilula() { const a = $('#abas [aria-current]'), p = $('#pilula'); if (a && p) { p.style.width = a.offsetWidth + 'px'; p.style.transform = `translateX(${a.offsetLeft}px)`; } }
function situacao() {
  const [t, c] = NUVEM[G.estado.nuvem], b = $('#nuvem'); b.className = c + (G.estado.nuvem === 'indo' ? ' indo' : ''); b.title = b.ariaLabel = `Nuvem: ${t}`;
}
G.aoMudar(q => { if (!rota) return; if (q === 'estado') { situacao(); if (rota.nome === 'ajustes') pintar(); } else pintar(); });

/* ---------- toques ---------- */
function fechar() {
  E.busca = ''; E.corrigindo = null; if (!rota.folha) return;
  if (dentro > 0) history.back(); else E.trocar(`#/${rota.nome}${rota.arg ? '/' + rota.arg : ''}`);
}
ACOES.fecharFolha = () => fechar();
document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#/"]'); if (link) { if (link.hash.includes('~') && !rota.folha) dentro = 1; else if (!link.hash.includes('~')) dentro = 0; else dentro++; }
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) { const d = { ...b.dataset }; ACOES[d.a] && ACOES[d.a](d, b, E); return; }
  if (e.target === folha) fechar(); // tocou fora
});
addEventListener('popstate', () => { dentro = Math.max(0, dentro - 1); });
folha.addEventListener('cancel', e => { e.preventDefault(); if (escrevendo()) document.activeElement.blur(); fechar(); });
document.addEventListener('change', e => { const d = e.target.dataset; if (!d.m || !MUDANCAS[d.m]) return; MUDANCAS[d.m](e.target.value, { ...d }, e.target, E); if (e.target.matches('select,[type=date]')) pintar(true); else setTimeout(() => { if (adiado) pintar(); }, 0); });
document.addEventListener('input', e => { const d = e.target.dataset; if (d.i && digitandoEx[d.i]) digitandoEx[d.i](e.target.value, d, e.target, E); });
document.addEventListener('focusout', () => setTimeout(() => { if (adiado) pintar(); }, 0));
document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.abre) E.abertos[e.target.dataset.abre] = e.target.open; }, true);
document.addEventListener('submit', e => { const f = e.target.dataset.f; if (!f) return; e.preventDefault(); const c = e.target.querySelector('input'), v = c.value.trim(); c.value = ''; c.blur(); formulariosAjustes[f](v, E); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[data-m]')) e.target.blur(); });
ligarGraficos(document);

let tempoAviso = 0;
// com a folha aberta, só o que está dentro dela recebe toque
function lugarDoAviso() { const dono = folha.open ? folha : document.body; if (aviso.parentElement !== dono) dono.append(aviso); }
function avisar(texto, desfazer) {
  const a = aviso; a.innerHTML = `<span>${esc(texto)}</span>`; clearTimeout(tempoAviso);
  if (desfazer) { const b = document.createElement('button'); b.textContent = 'Desfazer'; b.onclick = () => { desfazer(); a.classList.remove('v'); }; a.append(b); }
  lugarDoAviso(); requestAnimationFrame(() => a.classList.add('v')); tempoAviso = setTimeout(() => a.classList.remove('v'), desfazer ? 7000 : 3500);
}

/* ---------- começar ---------- */
const escuro = matchMedia('(prefers-color-scheme: dark)'); // o mesmo tema escolhido na Ficha
function tema() { const t = localStorage.getItem('rede-tema') || 'auto', d = t === 'dark' || (t !== 'light' && escuro.matches); document.documentElement.classList.toggle('escuro', d); $('meta[name=theme-color]').content = d ? '#1b1916' : '#f6f1e7'; }
escuro.addEventListener('change', tema); addEventListener('storage', e => { if (e.key === 'rede-tema') tema(); if (e.key === 'rede-afinidades-sync') G.sincronizarJa(); });
let diaPintado = '', larg = innerWidth;
const acordar = () => { if (document.hidden || !rota) return; tema(); if (diaPintado !== (diaPintado = diaDe(Date.now()))) pintar(); G.sincronizarJa(); };
addEventListener('resize', () => { if (innerWidth !== larg && rota) { larg = innerWidth; pilula(); pintar(); } });
document.addEventListener('visibilitychange', acordar); addEventListener('online', acordar); addEventListener('offline', () => G.sincronizarJa());
setInterval(acordar, 60000);

tema(); await G.abrir(); diaPintado = diaDe(Date.now()); caminho(); document.fonts && document.fonts.ready.then(pilula); G.sincronizarJa();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && !G.LOCAL) navigator.serviceWorker.register('sw.js').catch(() => {});
