// A Ficha do Vini tem a sua própria cópia da conta da Saúde. Aqui as duas são comparadas em milhares de casos sorteados.
// Como rodar: FICHA="caminho/do/arquivo.html" deno test -A testes/ficha.test.ts
import { saude, somaDias } from "../site/nucleo.js";
const caminho = Deno.env.get("FICHA");

Deno.test({ name: "a Saúde da Ficha dá a mesma nota que a do site", ignore: !caminho, fn() {
  const html = Deno.readTextFileSync(caminho!), ini = html.indexOf("const sdDia ="), fim = html.indexOf("function saudeStats()");
  if (ini < 0 || fim < ini) throw new Error("não achei a conta da Saúde na Ficha");
  const conta = new Function("isObj", html.slice(ini, fim) + "\nreturn saudeCalc;")((v: unknown) => !!v && typeof v === "object" && !Array.isArray(v));
  let s = 20261230; const sorte = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, um = (n: number) => Math.floor(sorte() * n);
  let comNota = 0;
  for (let k = 0; k < 4000; k++) {
    const hoje = somaDias("2026-11-01", um(140)), R = ["cafe", "almoco", "lanche", "janta"].slice(0, um(5));
    const plano = { refeicoes: Object.fromEntries(R.map((r, i) => [r, { nome: r, ordem: i, m: 0, ...(sorte() < .08 ? { del: true } : {}) }])), ajustes: sorte() < .1 ? {} : { meta: { val: um(7) }, ...(sorte() < .6 ? { fases: { val: sorte() < .05 ? "lixo" : Array.from({ length: um(4) }, () => ({ de: somaDias(hoje, 20 - um(90)), ...(sorte() < .85 ? { meta: um(7) } : { series: 2 }) })) } } : {}) } };
    const sessoes = Array.from({ length: um(45) }, (_, i) => { const dia = somaDias(hoje, 3 - um(85)); return { id: "s" + i, dia, ini: i, fim: i, itens: sorte() < .1 ? [] : sorte() < .1 ? [{ ex: "a", tipo: "tempo", along: true, series: [{ seg: 700 }] }] : [{ ex: "x", tipo: "carga", series: sorte() < .1 ? [] : [{ kg: 1, reps: 1 }] }], ...(sorte() < .08 ? { del: true } : {}) }; });
    const comida: Record<string, unknown> = {}; const cheio = sorte();
    for (let d = -2; d < 40; d++) for (const r of ["cafe", "almoco", "lanche", "janta"]) if (sorte() < cheio) comida[somaDias(hoje, -d) + "_" + r] = { d: somaDias(hoje, -d), r, ok: sorte() < .85, ...(sorte() < .05 ? { del: true } : {}) };
    const a = JSON.stringify(saude(plano, sessoes, comida, hoje), (c, v) => c === "cheia" ? undefined : v), b = JSON.stringify(conta(plano, sessoes, comida, hoje));
    if (a !== b) throw new Error(`caso ${k}, ${hoje}\nsite  ${a}\nficha ${b}`);
    if (JSON.parse(a).nivel != null) comNota++;
  }
  if (comNota < 3000) throw new Error("poucos casos com nota: " + comNota);
} });
