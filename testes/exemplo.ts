// Nove semanas inventadas de treino e comida, para ver as telas cheias. Nunca vai para a nuvem de verdade.
import { planoInicial } from "../site/semente.js";
import * as N from "../site/nucleo.js";

// deno-lint-ignore no-explicit-any
type Q = any;
export function exemplo(hoje = N.diaDe(Date.now())): Record<string, Q> {
  let s = 7; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647; // sempre a mesma "sorte"
  const plano: Q = planoInicial(); plano.ajustes.nascimento = { val: 2003, m: 1 };
  const arqs: Record<string, Q> = { "plano.json": plano }, mes = (dia: string) => (arqs[N.mesDe(dia) + ".json"] ??= { v: 1, sessoes: {}, comida: {} });
  const carga: Record<string, number> = {}, T: Q[] = N.vivos(plano.treinos).sort(N.porOrdem); let vez = 0;

  for (let n = 62; n >= 0; n--) {
    const dia = N.somaDias(hoje, -n), dow = N.dataDe(dia).getDay();
    for (const r of N.refeicoesDe(plano)) if (sorte() < (r.id === "tarde" ? .55 : .85) && (n || r.id !== "janta")) mes(dia).comida[N.chaveComida(dia, r.id)] = { d: dia, r: r.id, ok: true, m: 1, ...(sorte() < .04 ? { nota: "comi fora" } : {}) };
    if (![1, 3, 5].includes(dow) || sorte() < .14 || n === 0) continue;

    const t = T[vez++ % T.length], d = N.dataDe(dia); d.setHours(18, 10 + Math.floor(sorte() * 40), 0, 0);
    const ini = d.getTime(); let agora = ini; const serieFc: number[] = [];
    const bate = (seg: number, alvo: number) => { for (let i = 0; i < seg / 15; i++) { const v = serieFc.at(-1) || 88; serieFc.push(Math.round(v + (alvo - v) * .18 + (sorte() - .5) * 7)); } agora += seg * 1000; };
    const itens = t.itens.map((i: Q, k: number) => {
      const e = plano.exercicios[i.ex], b: Q = { ex: i.ex, nome: e.nome, tipo: e.tipo, series: [] };
      if (e.tipo === "cardio") {
        const seg = i.min * 60, v = 5.5 + (k ? 2 : 0) + Math.round(sorte() * 4) / 2; bate(seg, k ? 158 : 118);
        const tr = k ? [[0, 6, 1], [120, v, 1], [seg - 90, 5, 0]] : [[0, 5.5, 0]];
        b.series.push({ seg, km: Math.round(tr.reduce((a, x, j) => a + x[1] * ((tr[j + 1]?.[0] ?? seg) - x[0]) / 3600, 0) * 100) / 100, trechos: tr, t: agora }); return b;
      }
      if (e.maqs?.length) b.maq = e.maqs[sorte() < .8 ? 0 : e.maqs.length - 1];
      if (e.tipo === "carga") b.unid = e.unid;
      for (let j = 0; j < i.series; j++) {
        bate(40, 142);
        if (e.tipo === "carga") {
          carga[i.ex] ??= Math.round((12 + sorte() * 30) / e.passo) * e.passo; const max = N.repsMax(i), reps = Math.max(5, Math.round(max - j * sorte() * 1.3 - sorte() * 1.2));
          b.series.push({ kg: carga[i.ex], reps, t: agora, ...(j ? { desc: i.desc + Math.round((sorte() - .3) * 20) } : {}) });
        } else b.series.push(e.tipo === "tempo" ? { seg: i.seg, t: agora } : { reps: Math.round(N.repsMax(i) - j - sorte() * 3), t: agora });
        bate(i.desc || 60, 112);
      }
      if (e.tipo === "carga" && b.series.every((x: Q) => x.reps >= N.repsMax(i) - 4) && sorte() < .62) carga[i.ex] += e.passo;
      if (sorte() < .06) b.nota = ["ombro reclamou no fim", "dava para mais", "máquina ocupada, troquei a ordem"][Math.floor(sorte() * 3)];
      if (sorte() < .5) b.esf = 1 + Math.floor(sorte() * 3);
      return b;
    });
    const v = serieFc.filter(Boolean), id = "s" + ini.toString(36);
    mes(dia).sessoes[id] = {
      dia, treino: t.id, nome: t.nome, cor: t.cor, ini, fim: agora, fonte: "relogio", itens, m: agora, esf: 1 + Math.floor(sorte() * 3), kcal: Math.round((agora - ini) / 60000 * 6.4),
      fc: { med: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.max(...v), min: Math.min(...v), passo: 15, serie: serieFc },
    };
  }
  return arqs;
}
