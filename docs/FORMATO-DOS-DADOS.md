# Formato dos dados

Moram no repositório privado `vivicius/rede-afinidades-dados`, pasta `treino/`. Quem escreve: o relógio e o site. Quem só lê: a Ficha do Vini.

- `treino/plano.json`: exercícios, treinos, refeições e ajustes.
- `treino/AAAA-MM.json`: o que aconteceu naquele mês (treinos feitos, comida, peso, ligação com o TickTick).

## Regra de junção
Cada arquivo é `{ "v": 1, "<coleção>": { "<id>": { ..., "m": <quando mudou, em ms> } } }`.

Para juntar duas versões, compare item por item: **vence o `m` maior**. Empate: vence o maior texto do JSON com as chaves em ordem. Item apagado não some: vira `{ "m": ..., "del": true }`. Campos desconhecidos são preservados.

Isso vale igual em `site/nucleo.js` e em `relogio/nucleo`. Os casos em `testes/casos/` são conferidos pelos dois.

## `plano.json`
```jsonc
{
  "v": 1,
  "exercicios": {
    "supino-reto": {
      "nome": "Supino reto", "grupo": "peito",
      "tipo": "carga",          // carga (peso × repetições) | corpo (só repetições) | tempo (segundos) | cardio
      "unid": "kg",             // kg | placa
      "passo": 2.5,             // quanto a carga anda de cada vez
      "maqs": ["MB", "MR"],     // opcional: cada máquina tem seu próprio histórico
      "campos": ["vel", "inc"], // só cardio: ["vel","inc"], ["nivel"] ou ["dist"] (percurso de distância fixa)
      "km": 1.2,                // só com ["dist"]: o tamanho do percurso
      "m": 0
    },
    "along-quadril": {
      "nome": "Alongar quadril e pernas", "grupo": "alongamento", "tipo": "tempo",
      "posicoes": [{ "nome": "Pombo", "seg": 55, "lados": 2, "dica": "como fazer" }], // alongamento guiado: o tempo é de cada lado
      "m": 0
    }
  },
  "treinos": {
    "A": {
      "nome": "Treino A", "sub": "Peito, ombro e tríceps", "cor": "amarela", "ordem": 1,
      "de": "2027-03-01", "ate": "2027-04-30",   // opcional: dias em que o treino vale (os dois contam)
      "itens": [
        { "ex": "esteira", "min": 5, "vel": 5.5, "inc": 0 },
        { "ex": "supino-reto", "series": 3, "reps": [8, 12], "desc": 90, "obs": "recado", "de": "2027-03-15" }, // de/ate também valem por exercício
        { "ex": "prancha", "series": 3, "seg": 30, "desc": 45 }
      ],
      "m": 0
    }
  },
  "refeicoes": { "cafe": { "nome": "Café da manhã", "combinado": "com carboidrato", "ordem": 1, "aviso": "08:00", "m": 0 } }, // aviso: lembrete no relógio (opcional)
  "ajustes": { "meta": { "val": 3, "m": 0 }, "nascimento": { "val": null, "m": 0 }, "fcmax": { "val": null, "m": 0 },
    "altura": { "val": 178, "m": 0 },
    "fases": { "val": [{ "de": "2027-03-01", "meta": 3, "series": 2, "sobra": 3, "zera": true }, { "de": "2027-03-08", "meta": 3 }], "m": 0 } }
}
```

Ajustes: `meta` (treinos por semana), `nascimento` (ano, para estimar o batimento máximo: 220 menos a idade), `fcmax` (batimento máximo medido, vale mais que a estimativa), `altura` (cm, para o IMC), `listaTreino` (lista do TickTick com os dias de treino), `fases` (abaixo).

**Fases:** vale a última que já começou. `meta` = treinos por semana (sem ela, vale a de uma fase anterior, ou o ajuste `meta`); `series` = no máximo quantas séries de cada exercício; `sobra` = quantas repetições ainda dariam no fim de cada série (sem ela, vale a de uma fase anterior); `zera` = a fila recomeça do primeiro treino. A semana usa a meta da segunda-feira dela.

## `AAAA-MM.json`
O mês é o do dia local em que o treino começou (`dia`).
```jsonc
{
  "v": 1,
  "sessoes": {
    "s<ini em base 36>": {
      "dia": "2026-12-30", "treino": "B", "nome": "Treino B", "cor": "azul",
      "ini": 0, "fim": 0, "pausa": 0,        // ms, ms, segundos parados
      "fonte": "relogio",                    // relogio | site
      "itens": [
        { "ex": "remada-baixa", "nome": "Remada baixa", "tipo": "carga", "unid": "kg", "maq": "MB",
          "series": [ { "kg": 40, "reps": 10, "t": 0, "desc": 88 } ],  // t = quando terminou; desc = segundos de pausa antes dela
          "esf": 2,                          // 1 leve, 2 certo, 3 pesado (opcional)
          "nota": "..." },
        { "ex": "esteira", "nome": "Esteira", "tipo": "cardio",
          "series": [ { "seg": 900, "km": 1.9, "trechos": [[0, 5.5, 0], [300, 8, 1]], "t": 0 } ] }
          // trechos: [segundo em que começou, velocidade, inclinação] ou [segundo, nível]
          // percurso de distância fixa: o item leva "dist": 1.2, o tamanho no dia; só se compara com a mesma distância
          // alongamento: o item leva "along": true e uma série com os segundos feitos
      ],
      "fc": { "med": 128, "max": 165, "min": 88, "passo": 15, "serie": [98, 101, 0] }, // 0 = sem leitura
      "kcal": 312, "esf": 2, "nota": "...", "m": 0
    }
  },
  "comida":   { "2026-12-30_cafe": { "d": "2026-12-30", "r": "cafe", "ok": true, "nota": "", "m": 0 } },
  "corpo":    { "2026-12-30": { "d": "2026-12-30", "kg": 61.5, "m": 0 } },
  "ticktick": { "s<ini em base 36>": { "tarefa": "...", "m": 0 } }
}
```
`ticktick` diz qual tarefa cada treino concluiu, para não concluir outra pelo mesmo treino. (Em dezembro de 2026 há registros antigos, com o dia no lugar do treino, de quando a comida ia para lá.)

## Nível da Saúde (0 a 10)
- **Treino, até 8:** para cada semana (segunda a domingo), `min(1, treinos ÷ meta daquela semana)`. Soma as 8 últimas, contando a atual, ou as 8 já fechadas, o que for maior.
- **Comida, até 2:** média dos últimos 28 dias de `min(1, refeições marcadas ÷ refeições combinadas)`, vezes 2. Hoje só entra se ajudar.
- Sem nenhum registro, fica sem nota.
- Conta como treino: pelo menos uma série feita que não seja de alongamento. Dois treinos no mesmo dia contam uma vez.

A conta existe em `site/nucleo.js` (`saude`) e na Ficha do Vini (`saudeCalc`). Mudou uma, mude a outra: `testes/ficha.test.ts` confere se dão o mesmo número.
