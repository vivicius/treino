// Copia a semente do site para dentro do app do relógio, para os dois começarem iguais.
// deno run -A testes/semente.ts
import { planoInicial } from "../site/semente.js";
const alvo = new URL("../relogio/app/src/main/res/raw/plano_inicial.json", import.meta.url);
await Deno.mkdir(new URL(".", alvo), { recursive: true });
await Deno.writeTextFile(alvo, JSON.stringify(planoInicial()) + "\n");
console.log("semente copiada para o relógio");
