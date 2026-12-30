// Uma internet de mentira neste PC: GitHub, TickTick, o site do treino e (se pedir) uma cópia da Ficha.
// deno run -A testes/nuvem-falsa.ts [--ficha caminho/da/copia.html] [--antiga versao/anterior.html, em /rede-afinidades/antiga.html] [--dados pasta] [--plano plano.json] [--vazia]
// Abre em http://localhost:4180/treino/ . Nada daqui sai para a internet de verdade.
import { exemplo } from "./exemplo.ts";
import { dataDe, diaDe, somaDias } from "../site/nucleo.js";

type Obj = Record<string, unknown>;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", ...cors } });
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type,accept", "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS" };
const b64 = (s: string) => { let r = ""; for (const b of new TextEncoder().encode(s)) r += String.fromCharCode(b); return btoa(r).replace(/(.{60})/g, "$1\n"); };
const deB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

export class Falsa {
  vez = "sha" + Date.now().toString(36) + "x"; // muda a cada vez que liga: versão velha guardada no aparelho não passa por nova
  arqs = new Map<string, { sha: string; txt: string }>(); // caminho no repositório → conteúdo
  listas: Obj[] = [{ id: "inbox1", name: "Entrada", closed: false }];
  tarefas = new Map<string, Obj>();
  gravadas = 0; pedidosTT = 0; private n = 0;
  antesDeGravar: (() => void) | null = null; // simula outro aparelho gravando bem no meio
  chave = "chave-de-teste"; chaveTT = "tt-de-teste";

  por(caminho: string, dados: unknown) { this.arqs.set(caminho, { sha: this.vez + ++this.n, txt: typeof dados === "string" ? dados : JSON.stringify(dados) }); }
  ler(caminho: string) { const a = this.arqs.get(caminho); return a && JSON.parse(a.txt); }

  async github(req: Request, caminho: string): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.headers.get("authorization") !== "Bearer " + this.chave && req.headers.get("authorization") !== "token " + this.chave) return json({ message: "Bad credentials" }, 401);
    if (req.method === "PUT") {
      const c = await req.json(); this.antesDeGravar?.(); this.antesDeGravar = null;
      const a = this.arqs.get(caminho);
      if (a && !c.sha) return json({ message: "sha wasn't supplied" }, 422);
      if (a && c.sha !== a.sha) return json({ message: "does not match" }, 409);
      this.por(caminho, deB64(c.content)); this.gravadas++;
      return json({ content: { sha: this.arqs.get(caminho)!.sha } }, a ? 200 : 201);
    }
    const a = this.arqs.get(caminho);
    if (a) return (req.headers.get("accept") || "").includes("raw") ? new Response(a.txt, { headers: cors }) : json({ name: caminho.split("/").pop(), sha: a.sha, content: b64(a.txt), encoding: "base64" });
    const dentro = [...this.arqs].filter(([k]) => k.startsWith(caminho + "/") && !k.slice(caminho.length + 1).includes("/"));
    return dentro.length ? json(dentro.map(([k, v]) => ({ name: k.split("/").pop(), path: k, sha: v.sha, type: "file" }))) : json({ message: "Not Found" }, 404);
  }

  async ticktick(req: Request, caminho: string): Promise<Response> {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.headers.get("authorization") !== "Bearer " + this.chaveTT) return json({ errorCode: "unauthorized" }, 401);
    this.pedidosTT++;
    const c = req.method === "POST" && req.headers.get("content-type") ? await req.json() : null, id = () => "tt" + ++this.n;
    const arruma = (t: Obj) => { t.items = ((t.items as Obj[]) || []).map((i) => ({ status: 0, ...i, id: i.id || id() })); return t; };
    if (caminho === "/project" && req.method === "GET") return json(this.listas);
    if (caminho === "/project") { const l = { ...c, id: id(), closed: false }; this.listas.push(l); return json(l); }
    if (caminho === "/task/filter") {
      const ms = (s: unknown) => Date.parse(String(s).replace("+0000", "Z"));
      return json([...this.tarefas.values()].filter((t) => c.projectIds.includes(t.projectId) && c.status.includes(t.status) && ms(t.startDate) >= ms(c.startDate) && ms(t.startDate) <= ms(c.endDate)));
    }
    const feita = caminho.match(/^\/project\/([^/]+)\/task\/([^/]+)\/complete$/);
    if (feita && this.tarefas.get(feita[2])?.projectId === feita[1]) { this.tarefas.get(feita[2])!.status = 2; return new Response(null, { headers: cors }); }
    if (caminho === "/task") { const t = arruma({ status: 0, ...c, id: id() }); this.tarefas.set(t.id as string, t); return json(t); }
    const m = caminho.match(/^\/task\/([^/]+)$/);
    if (m && this.tarefas.has(m[1])) { const t = arruma({ ...this.tarefas.get(m[1]), ...c }); this.tarefas.set(m[1], t); return json(t); }
    return json({}, 404);
  }
}

// a lista Treino como ela fica no TickTick: uma tarefa por dia, sem horário
export function diasDeTreino(f: Falsa, dias: string[], lista = "lista-treino") {
  if (!f.listas.some((l) => l.id === lista)) f.listas.push({ id: lista, name: "🏋️Treino", closed: false });
  for (const d of dias) { const id = "dia-" + d, dia = new Date(d + "T00:00").toISOString().slice(0, 19) + "+0000"; f.tarefas.set(id, { id, projectId: lista, title: "Treino A", content: "", kind: "TEXT", status: 0, isAllDay: true, startDate: dia, dueDate: dia, items: [] }); }
}

const TIPOS: Record<string, string> = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", webmanifest: "application/manifest+json", woff2: "font/woff2", png: "image/png", svg: "image/svg+xml" };

if (import.meta.main) {
  const arg = (n: string) => { const i = Deno.args.indexOf(n); return i < 0 ? null : Deno.args[i + 1]; };
  const f = new Falsa(), ficha = arg("--ficha"), antiga = arg("--antiga"), dados = arg("--dados"), site = new URL("../site/", import.meta.url);
  if (!Deno.args.includes("--vazia")) for (const [k, v] of Object.entries(exemplo())) f.por("treino/" + k, v);
  const plano = arg("--plano"); if (plano) f.por("treino/plano.json", Deno.readTextFileSync(plano));
  { const h = diaDe(Date.now()); diasDeTreino(f, Array.from({ length: 21 }, (_, i) => somaDias(h, i)).filter((d) => [1, 2, 4, 6].includes(dataDe(d).getDay()) || d === h)); }
  if (dados) for (const e of Deno.readDirSync(dados)) if (e.isFile && e.name.endsWith(".json")) f.por(e.name, Deno.readTextFileSync(`${dados}/${e.name}`));
  Deno.serve({ port: Number(arg("--porta") || 4180), hostname: "127.0.0.1", onListen: (a) => console.log(`pronto em http://localhost:${a.port}/treino/`) }, async (req) => {
    const u = new URL(req.url), p = decodeURIComponent(u.pathname);
    const gh = p.match(/^\/github\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/); if (gh) return f.github(req, gh[1]);
    const tt = p.match(/^\/ticktick\/open\/v1(\/.+)$/); if (tt) return f.ticktick(req, tt[1]);
    if (p === "/_estado") return json({ arqs: Object.fromEntries([...f.arqs].map(([k, v]) => [k, { sha: v.sha, dados: JSON.parse(v.txt) }])), listas: f.listas, tarefas: [...f.tarefas.values()], gravadas: f.gravadas, pedidosTT: f.pedidosTT });
    if (p === "/_tt" && req.method === "POST") { const c = await req.json(); f.tarefas.set(c.id, { ...f.tarefas.get(c.id), ...c }); return json({ ok: 1 }); }
    if (p === "/_por" && req.method === "POST") { const c = await req.json(); f.por(c.caminho, c.dados); return json({ ok: 1 }); }
    if (p.startsWith("/rede-afinidades") && ficha) {
      // a cópia da Ficha conversa com esta nuvem, nunca com a de verdade
      if (p === "/rede-afinidades/" || p.endsWith(".html")) return new Response((await Deno.readTextFile(antiga && p.endsWith("/antiga.html") ? antiga : ficha)).replaceAll("https://api.github.com", `${u.origin}/github`).replaceAll("https://vivicius.github.io", u.origin), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      return new Response("", { status: 404 });
    }
    if (/^\/_testes\/[\w-]+\.js$/.test(p)) return new Response(await Deno.readTextFile(new URL("." + p.slice(8), import.meta.url)), { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" } });
    if (p === "/" || p === "/treino") return Response.redirect(u.origin + "/treino/", 302);
    if (!p.startsWith("/treino/")) return new Response("", { status: 404 });
    try {
      const arq = p.slice(8) || "index.html"; if (arq.includes("..")) return new Response("", { status: 400 });
      return new Response(await Deno.readFile(new URL(arq, site)), { headers: { "content-type": (TIPOS[arq.split(".").pop()!] || "application/octet-stream") + (/(html|js|css|json|webmanifest|svg)$/.test(arq) ? "; charset=utf-8" : ""), "cache-control": "no-store" } });
    } catch { return new Response("não achei", { status: 404 }); }
  });
}
