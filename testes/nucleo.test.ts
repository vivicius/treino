// deno test -A testes/
import * as N from "../site/nucleo.js";
import { planoInicial } from "../site/semente.js";

const ler = (f: string) => JSON.parse(Deno.readTextFileSync(new URL("./casos/" + f, import.meta.url)));
function igual(a: unknown, b: unknown, msg = "") {
  if (N.canon(a) !== N.canon(b)) throw new Error(`${msg}\n  veio:     ${N.canon(a)}\n  esperado: ${N.canon(b)}`);
}

for (const c of ler("juntar.json")) {
  Deno.test("juntar: " + c.nome, () => {
    igual(N.juntar(c.a, c.b), c.fica, "a+b");
    igual(N.juntar(c.b, c.a), c.fica, "b+a"); // a ordem não importa
    igual(N.juntar(c.fica, c.a), c.fica, "juntar de novo não muda nada");
  });
}

const T = ler("treino.json");
Deno.test("próximo treino segue a ordem e ignora o que não valeu", () => igual(N.proximoTreino(T.plano, T.sessoes)!.id, T.proximo));
Deno.test("próximo treino sem histórico é o primeiro", () => igual(N.proximoTreino(T.plano, [])!.id, "A"));
Deno.test("última vez", () => {
  for (const u of T.ultima) {
    const r = N.ultimaVez(T.sessoes, u.ex, u.maq, u.vez);
    igual(r ? r.dia : null, u.dia, JSON.stringify(u));
    if (u.maqFica) igual(r!.maq, u.maqFica);
    if (u.seg) igual(r!.series[0].seg, u.seg);
  }
});
for (const s of T.sugestao) {
  Deno.test("sugestão: " + s.nome, () => {
    const ex = T.plano.exercicios[s.item.ex];
    igual(N.sugestao(s.item, ex, N.ultimaVez(T.sessoes, s.item.ex, s.maq, s.vez || 0), s.i), s.da);
  });
}
Deno.test("hora de subir a carga", () => {
  for (const s of T.sobe) igual(N.podeSubir(s.item, T.plano.exercicios[s.item.ex], N.ultimaVez(T.sessoes, s.item.ex, s.maq)), s.da, JSON.stringify(s));
});
Deno.test("resumo do treino", () => igual(N.resumo(T.sessoes.find((s: { id: string }) => s.id === T.resumo.id)), T.resumo.da));
Deno.test("recordes: só contra a mesma máquina, e a primeira vez não conta", () =>
  igual(N.recordes(T.sessoes, T.recordes.sessao).map((r: { ex: string; maq: string }) => r.ex + "|" + r.maq), T.recordes.da));

Deno.test("semana começa na segunda e vira o ano certo", () => {
  igual(N.segundaDe("2026-12-30"), "2026-12-28"); igual(N.segundaDe("2026-12-27"), "2026-12-21");
  igual(N.semanaDe("2027-01-01"), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
});

// nível da Saúde
const plano = planoInicial();
const feito = (dia: string) => ({ dia, ini: N.dataDe(dia).getTime(), itens: [{ ex: "x", series: [{ reps: 1 }] }] });
const dia = (n: number) => N.somaDias("2026-12-30", -n); // 30/12/2026 é quarta
Deno.test("saúde: sem registro fica sem nota", () => igual(N.saude(plano, [], {}, "2026-12-30").nivel, null));
Deno.test("saúde: primeira semana com 3 treinos vale 1", () =>
  igual(N.saude(plano, ["2026-12-28", "2026-12-29", "2026-12-30"].map(feito), {}, "2026-12-30").nivel, 1));
Deno.test("saúde: 6 treinos na mesma semana não valem por duas, e 2 no mesmo dia contam uma vez", () => {
  igual(N.saude(plano, [0, 1, 2, 3, 4, 5].map((n) => feito(N.somaDias("2026-12-21", n))), {}, "2026-12-30").nivel, 1);
  igual(N.saude(plano, [feito("2026-12-29"), feito("2026-12-29")], {}, "2026-12-30").treino, .33);
});
Deno.test("saúde: 8 semanas cheias levam a 8, e segunda de manhã não cai", () => {
  const s = Array.from({ length: 8 }, (_, w) => [0, 2, 4].map((d) => feito(N.somaDias("2026-12-21", d - 7 * w)))).flat();
  igual(N.saude(plano, s, {}, "2026-12-27").nivel, 8, "domingo");
  igual(N.saude(plano, s, {}, "2026-12-28").nivel, 8, "segunda, sem treinar ainda");
  igual(N.saude(plano, s, {}, "2027-01-04").nivel, 7, "uma semana inteira parada");
});
Deno.test("saúde: comida em dia por 28 dias soma 2, e a manhã de hoje não derruba", () => {
  const c: Record<string, unknown> = {};
  for (let n = 1; n <= 28; n++) for (const r of ["cafe", "almoco", "tarde", "janta"]) c[N.chaveComida(dia(n), r)] = { ok: true, m: 1 };
  igual(N.saude(plano, [], c, "2026-12-30").comida, 2);
  c[N.chaveComida(dia(1), "cafe")] = { ok: false, m: 2 };
  if (!(N.saude(plano, [], c, "2026-12-30").comida < 2)) throw new Error("desmarcar tinha que baixar");
});
Deno.test("batimento máximo pela idade ou fixo, e zonas", () => {
  igual(N.fcMaxima(plano), null);
  igual(N.fcMaxima({ ajustes: { nascimento: { val: 2000 } } }, 2026), 194);
  igual(N.fcMaxima({ ajustes: { nascimento: { val: 2000 }, fcmax: { val: 200 } } }, 2026), 200);
  igual([0, 90, 100, 130, 150, 170, 190].map((b) => N.zonaDe(b, 200)), [0, 0, 1, 2, 3, 4, 5]);
  igual(N.tempoNasZonas({ passo: 15, serie: [100, 0, 190, 190] }, 200), [0, 15, 0, 0, 0, 30]);
});
Deno.test("textos", () => {
  igual(N.serieTxt("carga", { kg: 52.5, reps: 7 }, "kg"), "52,5 kg × 7"); igual(N.serieTxt("carga", { kg: 3, reps: 8 }, "placa"), "3 pl × 8");
  igual(N.serieTxt("cardio", { seg: 905, km: 1.9 }), "15:05 · 1,9 km"); igual(N.relogio(3725), "1:02:05");
  igual(N.metaTxt({ series: 3, reps: [8, 12] }, { tipo: "carga" }), "3 × 8 a 12"); igual(N.metaTxt({ min: 15 }, { tipo: "cardio" }), "15 min");
});
Deno.test("semente: todo exercício dos treinos existe, e cada um tem o que precisa", () => {
  for (const t of Object.values(plano.treinos)) for (const i of t.itens as { ex: string; min?: number; series?: number }[]) {
    const e = (plano.exercicios as Record<string, { tipo: string }>)[i.ex]; if (!e) throw new Error("falta " + i.ex);
    if (e.tipo === "cardio" ? !i.min : !i.series) throw new Error("incompleto: " + i.ex);
  }
});

/* o que muda sozinho com a data: metas, treinos e exercícios que entram e saem */
const D = ler("datas.json");
Deno.test("datas: meta de cada semana", () => { for (const [dia, meta] of Object.entries(D.metas)) igual(N.metaEm(D.plano, dia), meta, dia); });
Deno.test("datas: o próximo treino recomeça na fase que zera e conhece o treino novo", () => {
  for (const c of D.proximo) igual(N.proximoTreino(D.plano, D.sessoes.slice(0, c.sessoes), c.dia)!.id, c.da, JSON.stringify(c));
});
Deno.test("datas: exercícios do dia, com as séries da fase e a posição na ficha", () => {
  for (const c of D.itens) igual(N.itensEm(D.plano, D.plano.treinos[c.treino], c.dia).map((i: { ex: string; series?: number; k: number }) => [i.ex, i.series ?? null, i.k]), c.da, c.dia);
});
Deno.test("percurso: a marca é o menor tempo na mesma distância", () => {
  for (const c of D.percurso.casos) igual(N.recordes(D.percurso.antes, { ini: 9, itens: [{ ex: "ida", nome: "Ida", tipo: "cardio", dist: c.dist, series: [{ seg: c.seg, km: c.dist }] }] }).map((r: { antes: { seg: number } }) => r.antes.seg)[0] ?? null, c.antes, c.nome);
  igual(N.metaTxt({}, D.plano.exercicios.ida), "1,2 km"); igual(N.metaTxt({}, { ...D.plano.exercicios.ida, km: .4 }), "400 m"); igual(N.ritmoTxt({ seg: 360, km: .8 }), "7:30 por km");
});
Deno.test("corpo: IMC, ordem dos pesos e quanto mudou", () => {
  for (const [kg, cm, da] of D.corpo.imc) igual(N.imc(kg, cm), da, `${kg} ${cm}`);
  const P = N.pesosDe(D.corpo.pesos); igual(P.map((p: { kg: number }) => p.kg), D.corpo.ordem); igual(N.mudancaPeso(P), { kg: .7, dias: 7 }); igual(N.mudancaPeso(P.slice(0, 1)), null); igual(N.mudancaPeso([]), null);
});
Deno.test("trocar a meta não mexe nas semanas que já passaram, nem nas fases que vêm depois", () => {
  const p = { ajustes: { ...D.plano.ajustes, fases: { val: N.fasesComMeta(D.plano, "2027-03-08", 5) } } };
  igual(["2027-02-22", "2027-03-01", "2027-03-08", "2027-03-15"].map((d) => N.metaEm(p, d)), [2, 3, 5, 4]);
  const q = { ajustes: { meta: { val: 3 }, fases: { val: N.fasesComMeta({ ajustes: { meta: { val: 3 } } }, "2027-03-08", 4) } } }; igual([N.metaEm(q, "2027-03-01"), N.metaEm(q, "2027-04-01")], [3, 4]);
  // no meio de uma fase com poucas séries, a troca da meta não solta as séries nem recomeça os treinos
  const r = N.fasesComMeta({ ajustes: { fases: { val: [{ de: "2027-03-01", meta: 3, series: 2, zera: true }] } } }, "2027-03-08", 4); igual(r.at(-1), { de: "2027-03-08", meta: 4, series: 2 });
});
Deno.test("saúde: subir a meta não baixa a nota das semanas antigas", () => {
  const s = Array.from({ length: 8 }, (_, w) => [0, 2, 4].map((d) => feito(N.somaDias("2026-12-21", d - 7 * w)))).flat(), p = { ...plano, ajustes: { meta: { val: 3 }, fases: { val: [{ de: "2026-12-28", meta: 4 }] } } };
  const r = N.saude(p, s, {}, "2026-12-28"); igual([r.nivel, r.meta, r.semanas[1].meta], [8, 4, 3]);
});
Deno.test("descanso: só sugere quando as repetições caíram muito nas duas últimas vezes", () => {
  const ex = { tipo: "carga" }, item = { ex: "x", series: 3, desc: 60 };
  const vez = (ini: number, reps: number[], desc: number) => ({ ini, itens: [{ ex: "x", series: reps.map((r, k) => ({ kg: 20, reps: r, ...(k ? { desc } : {}) })) }] });
  igual(N.descansoReal(item, ex, []), null);
  igual(N.descansoReal(item, ex, [vez(1, [12, 9, 7], 62), vez(2, [12, 9, 8], 58)]), { media: 60, vezes: 2, da: "mais", para: 90 });
  igual(N.descansoReal(item, ex, [vez(1, [12, 9, 7], 62), vez(2, [12, 12, 11], 58)])!.da, null, "uma vez só não basta");
  igual(N.descansoReal({ ...item, desc: 90 }, ex, [vez(1, [12, 9, 7], 40), vez(2, [12, 9, 8], 45)])!.da, "inteira", "cortou o descanso no meio");
  igual(N.descansoReal({ ...item, desc: 180 }, ex, [vez(1, [12, 9, 7], 180)])!.da, null, "3 minutos já é o máximo");
  igual(N.descansoReal(item, ex, [{ ini: 1, itens: [{ ex: "x", series: [{ kg: 20, reps: 12 }, { kg: 25, reps: 7, desc: 60 }] }] }])!.da, null, "subiu a carga: cair é normal");
});
