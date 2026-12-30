// deno test -A testes/
// Um link preparado não pode pôr código na página: tudo o que vem depois do # passa pelas telas com ele aqui.
const guardado = new Map<string, string>();
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
Object.defineProperty(g, "localStorage", { configurable: true, value: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, String(v)), removeItem: (k: string) => guardado.delete(k) } });
g.location = new URL("http://localhost/treino/");

delete g.BroadcastChannel; delete g.indexedDB;
await (await import("../site/guarda.js")).abrir(); // sem banco no Deno: começa com o plano de exemplo
const { folhaDia, telaComida, folhaRefeicoes } = await import("../site/telas/comida.js");
const { folhaTreino, telaHistorico, folhaAnotar } = await import("../site/telas/historico.js");
const { folhaEx, folhaEscolher } = await import("../site/telas/exercicio.js");
const { folhaDescansos } = await import("../site/telas/descansos.js");
const { folhaCorpo } = await import("../site/telas/corpo.js");
const { folhaDicas } = await import("../site/telas/dicas.js");
const { telaHoje } = await import("../site/telas/hoje.js");
const { telaAjustes } = await import("../site/telas/ajustes.js");
const { esc } = await import("../site/desenhos.js");

const hoje = "2026-12-30", E = { abertos: {}, busca: "", largFolha: 320, largMeio: () => 320 };
const ATAQUES = ['"><img src=x onerror=alert(1)>', '2026-12-30"><img src=x onerror=alert(1)>', '2026-12-30\n"><img src=x onerror=alert(1)>', "constructor", "__proto__", ""];
const limpo = (nome: string, r: unknown) => {
  const s = typeof r === "string" ? r : ((o: { titulo: string; sub?: string; cor?: string; html: string }) => esc(o.titulo) + esc(o.sub) + esc(o.cor) + o.html)(r as never);
  if (s.includes("<img")) throw new Error(nome + " pôs o código do link na página");
};

const FOLHAS = { folhaDia, folhaTreino, folhaEx, folhaEscolher, folhaDescansos, folhaRefeicoes, folhaAnotar, folhaCorpo, folhaDicas };
for (const [nome, f] of Object.entries(FOLHAS)) {
  Deno.test("link preparado: " + nome, () => {
    for (const a of ATAQUES) limpo(nome, (f as (x: unknown) => unknown)({ args: [a, a], tela: { nome: "hoje", arg: a, args: [a, a] }, hoje, E }));
  });
}
for (const [nome, f] of Object.entries({ telaComida, telaHoje, telaHistorico, telaAjustes })) {
  Deno.test("link preparado: " + nome, () => { for (const a of ATAQUES) limpo(nome, (f as (x: unknown) => unknown)({ arg: a, hoje, E })); });
}
Deno.test("o dia certo continua abrindo", () => {
  const r = folhaDia({ args: ["2026-12-30"] });
  if (!r.titulo.startsWith("Quarta, 30/12") || !r.html.includes("dia-comida")) throw new Error(r.titulo);
});
