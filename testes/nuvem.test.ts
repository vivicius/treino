// A sincronia do site e a ligação com o TickTick, contra a internet de mentira.
import * as N from "../site/nucleo.js";
import { ChaveRecusada, criarNuvem, sincronizar } from "../site/nuvem.js";
import { acharLista, ChaveTickTick, criarTickTick, ListaSumiu, sincronizarTickTick, tituloDia } from "../site/ticktick.js";
import { planoInicial } from "../site/semente.js";
import { Falsa } from "./nuvem-falsa.ts";

// deno-lint-ignore no-explicit-any
type Q = any;
const igual = (a: unknown, b: unknown, msg = "") => { if (N.canon(a) !== N.canon(b)) throw new Error(`${msg}\n  veio:     ${N.canon(a)}\n  esperado: ${N.canon(b)}`); };
const falha = async (f: () => Promise<unknown>, tipo: Q) => { try { await f(); } catch (e) { if (e instanceof tipo) return; throw e; } throw new Error("era para ter reclamado"); };

function ligar(f: Falsa) { // troca o fetch pelo servidor de mentira, sem abrir porta
  globalThis.fetch = ((url: string, o: RequestInit) => {
    const r = new Request(url, o), p = new URL(url).pathname;
    return p.startsWith("/repos") ? f.github(r, p.split("/contents/")[1]) : f.ticktick(r, p.replace("/open/v1", ""));
  }) as typeof fetch;
}
class Memoria {
  a = new Map<string, Q>();
  nomes = () => [...this.a.keys()]; ler = (n: string) => this.a.get(n)?.dados; sha = (n: string) => this.a.get(n)?.sha; sujo = (n: string) => !!this.a.get(n)?.sujo;
  receber = (n: string, dados: Q, sha: string) => { const j = N.juntar(this.ler(n), dados); this.a.set(n, { dados: j, sha, sujo: !N.iguais(j, dados) }); };
  enviado = (n: string, dados: Q, sha: string) => { const x = this.a.get(n); this.a.set(n, { ...x, sha, sujo: x.dados !== dados }); };
  por = (n: string, col: string, id: string, item: Q) => { const d = this.ler(n) || { v: 1 }; this.a.set(n, { ...this.a.get(n), dados: { ...d, [col]: { ...d[col], [id]: item } }, sujo: true }); };
}
const nuvem = (chave = "chave-de-teste") => criarNuvem({ api: "http://x", chave });

Deno.test("nuvem: cria a pasta, o outro aparelho recebe tudo e nada regrava à toa", async () => {
  const f = new Falsa(); ligar(f); const a = new Memoria(), b = new Memoria();
  a.por("plano", "ajustes", "meta", { val: 4, m: 5 }); a.por("2026-12", "sessoes", "s1", { nota: "agachei até o chão ✓", m: 5 });
  await sincronizar(a, nuvem()); await sincronizar(b, nuvem()); igual(b.ler("2026-12"), a.ler("2026-12")); igual(b.ler("plano"), a.ler("plano"));
  const n = f.gravadas; await sincronizar(a, nuvem()); await sincronizar(b, nuvem()); igual(f.gravadas, n);
});
Deno.test("nuvem: outro aparelho grava bem no meio e os dois lados ficam", async () => {
  const f = new Falsa(); ligar(f); const a = new Memoria(); a.por("2026-12", "sessoes", "s1", { m: 1 }); await sincronizar(a, nuvem());
  a.por("2026-12", "sessoes", "s2", { m: 2 }); f.antesDeGravar = () => { const d = f.ler("treino/2026-12.json"); d.comida = { x: { m: 3, ok: true } }; f.por("treino/2026-12.json", d); };
  await sincronizar(a, nuvem()); igual(Object.keys(f.ler("treino/2026-12.json")).sort(), ["comida", "sessoes", "v"]); igual(Object.keys(f.ler("treino/2026-12.json").sessoes), ["s1", "s2"]); igual(a.sujo("2026-12"), false);
});
Deno.test("nuvem: não encosta nos outros arquivos do repositório", async () => {
  const f = new Falsa(); ligar(f); f.por("data.json", { people: [] }); f.por("cultura.json", {}); const antes = [f.arqs.get("data.json")!.sha, f.arqs.get("cultura.json")!.sha];
  const a = new Memoria(); a.por("plano", "ajustes", "meta", { val: 4, m: 5 }); await sincronizar(a, nuvem()); igual([f.arqs.get("data.json")!.sha, f.arqs.get("cultura.json")!.sha], antes); igual([...f.arqs.keys()].sort(), ["cultura.json", "data.json", "treino/plano.json"]);
});
Deno.test("nuvem: chave errada avisa e guarda para depois", async () => {
  ligar(new Falsa()); const a = new Memoria(); a.por("plano", "ajustes", "meta", { val: 4, m: 5 }); await falha(() => sincronizar(a, nuvem("ruim")), ChaveRecusada); igual(a.sujo("plano"), true);
});

/* ---------- TickTick ---------- */
const HOJE = "2026-12-30";
function cena() {
  const f = new Falsa(); ligar(f); const tt = criarTickTick({ api: "http://x", chave: "tt-de-teste" });
  const plano: Q = planoInicial(), comida: Q = {}, base: Q = {}; let m = 0;
  const marca = (dia: string, r: string, ok: boolean) => { comida[N.chaveComida(dia, r)] = { d: dia, r, ok, m: ++m }; };
  let lista = "", guardadas = 0;
  const rodar = async (hoje = HOJE) => { lista ||= await acharLista(tt, null); return sincronizarTickTick({ tt, lista, plano, comida, base, hoje, marcar: (d: string, r: string, ok: boolean) => marca(d, r, ok), guardar: (d: string, b: Q) => { base[d] = { ...b, m: ++m }; guardadas++; } }); };
  const tarefa = (dia: string): Q => [...f.tarefas.values()].find((t: Q) => t.title === tituloDia(dia) && N.diaDe(Date.parse(t.startDate.replace("+0000", "Z"))) === dia);
  const item = (dia: string, i: number) => tarefa(dia).items[i], refs = N.refeicoesDe(plano).map((r) => r.id);
  return { f, tt, plano, comida, base, marca, rodar, tarefa, item, refs, comeu: (d: string, r: string) => N.comeu(comida, d, r), n: () => guardadas };
}

Deno.test("ticktick: cria a lista e uma tarefa por dia, com as refeições de checklist", async () => {
  const c = cena(); c.marca(HOJE, "cafe", true); await c.rodar();
  igual(c.f.listas.map((l) => l.name), ["Entrada", "Comida"]); igual(c.f.tarefas.size, 7);
  const t = c.tarefa(HOJE); igual([t.title, t.isAllDay, t.kind, t.items.length], ["Comida de quarta", true, "CHECKLIST", 4]); igual(t.items.map((i: Q) => i.status), [1, 0, 0, 0]);
  igual(t.items[0].title, "Café da manhã: com carboidrato");
});
Deno.test("ticktick: rodar de novo sem novidade não muda nada", async () => {
  const c = cena(); await c.rodar(); const n = c.n(), antes = JSON.stringify([...c.f.tarefas]); igual(await c.rodar(), 0); igual(c.n(), n); igual(JSON.stringify([...c.f.tarefas]), antes);
});
Deno.test("ticktick: marcou lá aparece aqui, marcou aqui aparece lá, os dois ao mesmo tempo ficam", async () => {
  const c = cena(); await c.rodar(); c.item(HOJE, 1).status = 1; c.marca(HOJE, "cafe", true); await c.rodar();
  igual(c.refs.map((r) => c.comeu(HOJE, r)), [true, true, false, false]); igual(c.tarefa(HOJE).items.map((i: Q) => i.status), [1, 1, 0, 0]);
  c.item(HOJE, 1).status = 0; await c.rodar(); igual(c.comeu(HOJE, "almoco"), false, "desmarcou lá");
  c.marca(HOJE, "cafe", false); await c.rodar(); igual(c.item(HOJE, 0).status, 0, "desmarcou aqui");
});
Deno.test("ticktick: tudo marcado conclui a tarefa; desmarcar aqui reabre", async () => {
  const c = cena(); await c.rodar(); for (const r of c.refs) c.marca(HOJE, r, true); await c.rodar(); igual(c.tarefa(HOJE).status, 2);
  c.marca(HOJE, "janta", false); await c.rodar(); igual(c.tarefa(HOJE).status, 0); igual(c.item(HOJE, 3).status, 0);
});
Deno.test("ticktick: concluir a tarefa inteira lá, sem marcar nada, vale por todas", async () => {
  const c = cena(); await c.rodar(); c.tarefa(HOJE).status = 2; await c.rodar(); igual(c.refs.map((r) => c.comeu(HOJE, r)), [true, true, true, true]);
});
Deno.test("ticktick: concluir lá com só 2 marcadas não inventa as outras nem reabre", async () => {
  const c = cena(); await c.rodar(); c.item(HOJE, 0).status = 1; c.item(HOJE, 1).status = 1; c.tarefa(HOJE).status = 2; await c.rodar(); await c.rodar();
  igual(c.refs.map((r) => c.comeu(HOJE, r)), [true, true, false, false]); igual(c.tarefa(HOJE).status, 2);
});
Deno.test("ticktick: dia que passou é fechado e não fica cobrando", async () => {
  const c = cena(); await c.rodar(); c.item(HOJE, 0).status = 1; await c.rodar("2027-01-01");
  igual(c.comeu(HOJE, "cafe"), true, "o que foi marcado lá ontem ainda chega"); igual(c.tarefa(HOJE).status, 2); igual(c.tarefa("2026-12-31").status, -1); igual(c.f.tarefas.size, 9);
  const n = c.n(); await c.rodar("2027-01-01"); igual(c.n(), n);
});
Deno.test("ticktick: tarefa apagada lá não volta, e item que você acrescentou lá fica", async () => {
  const c = cena(); await c.rodar(); c.f.tarefas.delete(c.tarefa("2026-12-31").id); c.tarefa(HOJE).items.push({ id: "meu", title: "2 litros de água", status: 0 });
  c.marca(HOJE, "cafe", true); await c.rodar(); await c.rodar(); igual(c.tarefa("2026-12-31") === undefined, true); igual(c.tarefa(HOJE).items.map((i: Q) => i.title).at(-1), "2 litros de água"); igual(c.item(HOJE, 0).status, 1);
});
Deno.test("ticktick: mudou o combinado de uma refeição, a tarefa acompanha sem perder a marca", async () => {
  const c = cena(); await c.rodar(); c.marca(HOJE, "tarde", true); await c.rodar(); c.plano.refeicoes.tarde = { ...c.plano.refeicoes.tarde, combinado: "fruta ou iogurte", m: 9 }; delete c.plano.refeicoes.janta; await c.rodar();
  igual(c.tarefa(HOJE).items.map((i: Q) => [i.title.split(": ")[1], i.status]), [["com carboidrato", 0], ["com carboidrato", 0], ["fruta ou iogurte", 1]]);
});
Deno.test("ticktick: segundo aparelho sem a base adota as tarefas que já existem", async () => {
  const c = cena(); await c.rodar(); for (const k of Object.keys(c.base)) delete c.base[k]; c.item(HOJE, 0).status = 1; await c.rodar(); igual(c.f.tarefas.size, 7); igual(c.comeu(HOJE, "cafe"), true);
});
Deno.test("ticktick: chave errada e lista apagada avisam", async () => {
  const c = cena(); await c.rodar(); await falha(() => criarTickTick({ api: "http://x", chave: "x" }).listas(), ChaveTickTick); await falha(() => acharLista(c.tt, "naoexiste"), ListaSumiu);
});
