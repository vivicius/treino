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
