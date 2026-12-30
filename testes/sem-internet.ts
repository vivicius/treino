// O site abre e guarda o que você marca sem internet? Abre num Edge invisível com perfil descartável e desliga o servidor no meio.
// Como rodar: deno run -A testes/sem-internet.ts
const EDGE = Deno.env.get("NAVEGADOR") || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", P = 4187, D = 9337, B = `http://localhost:${P}/treino/`;
const espera = (ms: number) => new Promise(r => setTimeout(r, ms));
const servidor = () => new Deno.Command("deno", { args: ["run", "-A", "testes/nuvem-falsa.ts", "--porta", String(P)], cwd: new URL("..", import.meta.url), stdout: "null", stderr: "null" }).spawn();
async function ate<T>(f: () => Promise<T>, quanto = 15000): Promise<T> { const t = Date.now(); for (;;) { try { const v = await f(); if (v) return v; } catch { /* ainda não */ } if (Date.now() - t > quanto) throw new Error("demorou demais: " + f); await espera(200); } }
const perfil = await Deno.makeTempDir({ prefix: "treino-edge-" }); let srv = servidor();
const nav = new Deno.Command(EDGE, { args: ["--headless=new", `--remote-debugging-port=${D}`, `--user-data-dir=${perfil}`, "--no-first-run", "--disable-gpu", "--window-size=400,850", "about:blank"], stdout: "null", stderr: "null" }).spawn();
let falhas = 0; const confere = (o: string, ok: unknown) => { console.log(ok ? "ok   " : "FALHA", o); if (!ok) falhas++; };
try {
  await ate(() => fetch(B).then(r => r.ok));
  const aba = await ate(async () => (await (await fetch(`http://127.0.0.1:${D}/json`)).json()).find((x: { type: string }) => x.type === "page"));
  const ws = new WebSocket(aba.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const fila = new Map<number, (v: any) => void>();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { fila.get(m.id)!(m.result ?? m.error); fila.delete(m.id); } };
  const cdp = (method: string, params = {}) => new Promise<any>(r => { fila.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (expression: string) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "erro"); return r.result.value; };
  const pratos = () => js("[...document.querySelectorAll('.prato')].map(p=>p.getAttribute('aria-pressed')??p.getAttribute('aria-checked')).join()");
  await cdp("Page.enable"); await cdp("Page.navigate", { url: B }); await ate(() => js("!!document.querySelector('.ficha')"));
  await js("localStorage.setItem('rede-afinidades-sync', JSON.stringify({token:'chave-de-teste'}))"); await cdp("Page.reload"); await ate(() => js("/8,|7,|6,|kg/.test(document.querySelector('.ficha')?.innerText||'')"));
  await js("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>1)"); await espera(1500);
  confere("guardou os arquivos do site", (await js("caches.keys().then(k=>caches.open(k[0])).then(c=>c.keys()).then(k=>k.length)")) >= 19);
  srv.kill("SIGKILL"); await srv.status; await cdp("Page.reload"); await espera(1500);
  confere("abre sem internet, com os treinos", await ate(() => js("/kg/.test(document.querySelector('.ficha')?.innerText||'')")).catch(() => false));
  confere("letra e desenho também", await js("document.fonts.ready.then(()=>document.fonts.check('16px \"Archivo Narrow\"')&&document.fonts.check('16px Caveat'))"));
  const antes = await pratos(); await js("document.querySelectorAll('.prato')[0].click()"); await espera(1200); const depois = await pratos();
  confere(`marca uma refeição sem internet (${antes} → ${depois})`, antes !== depois);
  await cdp("Page.reload"); await espera(1500); confere("continua marcada ao reabrir, ainda sem internet", await pratos() === depois);
  confere("avisa que está sem internet", /sem internet|guardado aqui/i.test(await js("location.hash='#/ajustes';new Promise(r=>setTimeout(()=>r(document.querySelector('#tela').innerText),600))")));
  srv = servidor(); await ate(() => fetch(B).then(r => r.ok)); await js("document.querySelector('.ajustes [data-a=nuvem]').click()");
  confere("com a internet de volta, sobe sozinha", await ate(async () => { const e = await (await fetch(`http://localhost:${P}/_estado`)).json(); return e.gravadas > 0; }).catch(() => false));
} finally { try { srv.kill("SIGKILL"); } catch { /* já caiu */ } try { nav.kill("SIGKILL"); } catch { /* já caiu */ } await espera(800); await Deno.remove(perfil, { recursive: true }).catch(() => {}); }
console.log(falhas ? `${falhas} falha(s)` : "tudo certo"); Deno.exit(falhas ? 1 : 0);
