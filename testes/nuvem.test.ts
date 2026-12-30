// A sincronia do site e a ligação com o TickTick, contra a internet de mentira.
import * as N from "../site/nucleo.js";
import { ChaveRecusada, criarNuvem, sincronizar } from "../site/nuvem.js";
import { acharLista, ChaveTickTick, criarTickTick, ListaSumiu, sincronizarTickTick } from "../site/ticktick.js";
import { diasDeTreino, Falsa } from "./nuvem-falsa.ts";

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

/* ---------- TickTick: os dias de treino ---------- */
const HOJE = "2027-03-02"; // terça
const DIAS = ["2027-03-02", "2027-03-04", "2027-03-06", "2027-03-09", "2027-03-11", "2027-03-13", "2027-03-15"];
function cena(dias = DIAS) {
  const f = new Falsa(); ligar(f); diasDeTreino(f, dias); const tt = criarTickTick({ api: "http://x", chave: "tt-de-teste" });
  const carga = (ex: string, series = 3) => ({ ex, series, reps: [8, 12] });
  const plano: Q = {
    exercicios: { ida: { nome: "Ida", tipo: "cardio", campos: ["dist"], km: 1.2 }, supino: { nome: "Supino", tipo: "carga" }, remada: { nome: "Remada", tipo: "carga" }, agacha: { nome: "Agachamento", tipo: "carga" }, ombro: { nome: "Ombro", tipo: "carga" }, esteira: { nome: "Esteira", tipo: "cardio", campos: ["vel", "inc"] } },
    treinos: { A: { nome: "Treino A", sub: "Peito", ordem: 1, itens: [{ ex: "ida" }, carga("supino"), { ex: "esteira", min: 12 }] }, B: { nome: "Treino B", sub: "Costas", ordem: 2, itens: [carga("remada")] }, C: { nome: "Treino C", ordem: 3, itens: [carga("agacha")] }, D: { nome: "Treino D", ordem: 4, de: "2027-03-15", itens: [carga("ombro")] } },
    ajustes: { fases: { val: [{ de: "2027-03-01", series: 2, zera: true }, { de: "2027-03-08" }] } },
  };
  const sessoes: Q[] = [], ligadas: Q = {}, escrito: Q = {}; let hora = 0;
  const treinou = (dia: string, treino?: string) => { const s = { id: "s" + ++hora, dia, treino, ini: N.dataDe(dia).getTime() + hora, itens: [{ ex: "x", series: [{ reps: 1 }] }] }; sessoes.push(s); return s; };
  const rodar = async (hoje = HOJE) => sincronizarTickTick({ tt, lista: await acharLista(tt, null), plano, sessoes, ligadas, hoje, escrito, ligar: (s: Q, t: Q) => { ligadas[s.id] = { tarefa: t.id }; } });
  const itens = (dia: string) => tarefa(dia).items.map((i: Q) => i.title).join("\n");
  const tarefa = (dia: string): Q => f.tarefas.get("dia-" + dia), feitas = () => [...f.tarefas.values()].filter((t) => t.status === 2).map((t) => String(t.id).slice(4)), letras = () => [...f.tarefas.values()].map((t) => String(t.title)[7]).join("");
  return { f, tt, plano, sessoes, ligadas, escrito, treinou, rodar, tarefa, itens, feitas, letras };
}

Deno.test("ticktick: cada dia diz o treino certo, com os exercícios daquele dia", async () => {
  const c = cena(); await c.rodar(); igual(c.letras(), "ABCABCD"); igual(c.f.tarefas.size, DIAS.length, "não cria tarefa");
  igual([c.tarefa(HOJE).title, c.itens(HOJE)], ["Treino A · Peito", "Ida: 1,2 km\nSupino: 2 × 8 a 12\nEsteira: 12 min"]); igual(c.itens("2027-03-09").includes("3 × 8 a 12"), true, "na outra fase, 3 séries");
  igual([c.tarefa(HOJE).kind, c.tarefa(HOJE).content, c.tarefa(HOJE).items.map((i: Q) => i.status)], ["CHECKLIST", "", [0, 0, 0]], "um item por exercício, para marcar");
  igual([c.tarefa(HOJE).isAllDay, c.tarefa(HOJE).startDate === c.tarefa(HOJE).dueDate], [true, true]);
});
Deno.test("ticktick: rodar de novo sem novidade não muda nada, nem se ele guardar o texto de outro jeito", async () => {
  const c = cena(); await c.rodar(); const antes = JSON.stringify([...c.f.tarefas]); igual(await c.rodar(), 0); igual(JSON.stringify([...c.f.tarefas]), antes);
  for (const t of c.f.tarefas.values()) for (const i of t.items as Q[]) i.title = i.title.replaceAll("×", "x"); igual(await c.rodar(), 0);
});
Deno.test("ticktick: treinou, a do dia é concluída uma vez só", async () => {
  const c = cena(); await c.rodar(); c.treinou(HOJE, "A"); await c.rodar(); igual(c.feitas(), [HOJE]); c.treinou(HOJE); await c.rodar(); await c.rodar("2027-03-03"); igual(c.feitas(), [HOJE]); igual(c.letras(), "ABCABCD");
});
Deno.test("ticktick: reabriu lá de propósito, não conclui de novo", async () => {
  const c = cena(); c.treinou(HOJE, "A"); await c.rodar(); c.tarefa(HOJE).status = 0; await c.rodar("2027-03-03"); igual(c.feitas(), []);
});
Deno.test("ticktick: faltou na terça, na quinta ainda é o A e o resto acompanha", async () => {
  const c = cena(); await c.rodar(); await c.rodar("2027-03-04"); igual(c.letras(), "AABCABC");
});
Deno.test("ticktick: fez um dia depois vale a de ontem; adiantou vale a próxima da semana", async () => {
  const c = cena(); c.treinou("2027-03-03", "A"); await c.rodar("2027-03-03"); igual(c.feitas(), [HOJE]);
  const d = cena(); d.treinou(HOJE, "A"); d.treinou("2027-03-03", "B"); await d.rodar("2027-03-03"); igual(d.feitas(), [HOJE, "2027-03-04"]); igual(d.letras().slice(2), "CABCD");
});
Deno.test("ticktick: corrida solta num dia sem tarefa não conclui a de outro dia", async () => {
  const c = cena(); c.treinou("2027-03-03"); await c.rodar("2027-03-03"); igual(c.feitas(), []);
});
Deno.test("ticktick: concluiu lá na mão antes de o treino chegar, não gasta outra tarefa", async () => {
  const c = cena(); c.tarefa(HOJE).status = 2; c.treinou("2027-03-03", "A"); await c.rodar("2027-03-03"); igual(c.feitas(), [HOJE]); igual(c.ligadas.s1.tarefa, "dia-" + HOJE);
});
Deno.test("ticktick: mudou o dia de uma tarefa lá, a ordem dos treinos segue a data nova", async () => {
  const c = cena(); await c.rodar(); const t = c.tarefa("2027-03-04"); t.startDate = t.dueDate = c.tarefa("2027-03-13").startDate.replace("03-13", "03-07"); await c.rodar();
  igual(c.tarefa("2027-03-06").title[7], "B"); const d = c.tarefa("2027-03-04"); igual(d.title[7], "C"); igual(N.diaDe(Date.parse(d.startDate.replace("+0000", "Z"))), "2027-03-07", "o dia que você escolheu fica");
});
Deno.test("ticktick: a tarefa antiga, com os exercícios em texto, vira checklist uma vez só", async () => {
  const c = cena(), t = c.tarefa(HOJE); t.title = "Treino A · Peito"; t.content = "Ida: 1,2 km\nSupino: 2 × 8 a 12\nEsteira: 12 min\n\nlevar toalha"; c.escrito[t.id] = t.title + "\n" + t.content; await c.rodar();
  igual([c.itens(HOJE), c.tarefa(HOJE).content, c.tarefa(HOJE).desc], ["Ida: 1,2 km\nSupino: 2 × 8 a 12\nEsteira: 12 min", "", "levar toalha"]); igual(await c.rodar(), 0);
});
Deno.test("ticktick: o que você marcou continua marcado, mesmo se mudarem as séries, e o seu item fica no fim", async () => {
  const c = cena(); await c.rodar(); const t = c.tarefa(HOJE), id = t.items[1].id; t.items[1].status = 1; t.items.unshift({ id: "meu", title: "Pesar", status: 1, sortOrder: -1 }); igual(await c.rodar(), 1);
  c.plano.treinos.A.itens[1].reps = [6, 10]; await c.rodar(); igual(c.tarefa(HOJE).items.map((i: Q) => [i.title, i.status]), [["Ida: 1,2 km", 0], ["Supino: 2 × 6 a 10", 1], ["Esteira: 12 min", 0], ["Pesar", 1]]);
  igual(c.tarefa(HOJE).items[1].id, id, "é o mesmo item, não um novo"); igual(await c.rodar(), 0);
});
Deno.test("ticktick: o que você escreveu na tarefa fica, e tarefa sua na lista não é tocada", async () => {
  const c = cena(); c.f.tarefas.set("minha", { ...c.tarefa(HOJE), id: "minha", title: "Comprar luva", content: "preta" }); c.tarefa("2027-03-04").content = "levar toalha\nSupino: 3 × 8 a 12"; await c.rodar();
  igual(c.f.tarefas.get("minha")!.title, "Comprar luva"); igual([c.itens("2027-03-04"), c.tarefa("2027-03-04").desc], ["Remada: 2 × 8 a 12", "levar toalha"]); igual(await c.rodar(), 0);
});
Deno.test("ticktick: chave errada e lista apagada avisam, e a lista Comida antiga não serve", async () => {
  const c = cena(); await falha(() => criarTickTick({ api: "http://x", chave: "x" }).listas(), ChaveTickTick); c.f.listas = [{ id: "l", name: "Comida", closed: false }]; await falha(() => acharLista(c.tt, null), ListaSumiu);
});
