# Treino: desenho combinado em 30/12/2026

**Para quê:** ir para a academia só com o relógio, marcar séries, cargas, esteira e pausas nele, e ver treino e alimentação num lugar só, sem anotar nada duas vezes.

## O que o Vini pediu
- App no relógio (Galaxy Watch 7) que controla tudo: séries, carga, batimento, esteira (tempo e nível), pausa entre séries.
- Site no celular e no PC. A comida é marcada principalmente nele; no relógio é só uma opção.
- Uma habilidade só, em soft skills, ligada à saúde: medida e influenciada pelo app.
- Comida sem contar calorias: um panorama ("tomei café?", "teve carboidrato no almoço?", "comi uma fruta?").
- Avaliar o TickTick, para a comida poder ficar toda lá.
- Por enquanto um ABC bem genérico. O plano de verdade vem depois.

## Caminhos pensados
1. **App no relógio + site próprio, ligado à Ficha (escolhido).** Funciona no celular e no PC, e o relógio envia direto pela internet.
2. Tudo dentro da Ficha: um lugar a menos para abrir, mas leva marcação diária para ela, coisa que ele já não quis.
3. App no relógio + app no celular: traria os dados do Samsung Health, mas dá mais trabalho e não abre no PC.

## Peças
| Peça | O que faz |
|---|---|
| `relogio/` | App do relógio (Kotlin). Mede e anota o treino, funciona sem internet e envia depois |
| `site/` | Site sem dependências nem montagem. Fichas de treino, comida, histórico, ajustes |
| Repositório privado `rede-afinidades-dados`, pasta `treino/` | Onde os dados moram. É o mesmo da Ficha, então ela lê direto. Formato em `FORMATO-DOS-DADOS.md` |
| Ficha do Vini | Habilidade **Saúde**, com nível calculado a partir dos dados |
| TickTick (opcional) | Uma tarefa por dia, "Comida", com as refeições em checklist. Vai e volta pelo site |

## Decisões e porquês
- **O app mede o treino inteiro.** O relógio só aceita um treino sendo medido por vez. Se o Samsung Health estiver gravando, o app avisa e deixa escolher: medir aqui (encerra o de lá) ou só anotar as séries.
- **Mesmo endereço da Ficha** (`vivicius.github.io`): o site usa a chave que já está guardada em cada aparelho, sem outro login.
- **Junção item por item, vence o mais novo.** Relógio e site mexem sem se atropelar, em qualquer ordem. A mesma regra existe em JavaScript e em Kotlin, conferida pelos mesmos casos em `testes/casos/`.
- **O site guarda os dados no IndexedDB**, não no espaço comum do navegador, que já é usado pela Ficha e tem limite pequeno.
- **TickTick direto do site:** testado em 30/12, a API aceita conversa de um site. Não precisa de robô no meio. Uma tarefa por dia com checklist, e não quatro tarefas, para não encher o "Hoje"; a aba de hoje do PC já marca itens de checklist.
- **Nível da Saúde:** cada semana com a meta de treinos cumprida vale 1 (as 8 últimas contam) e a comida dos últimos 28 dias vale até 2. Oito semanas cheias levam ao topo. A semana que está correndo só soma.
- **Nada de vermelho nem cobrança** por dia parado, como já é na Ficha.

## App do relógio
- **Funciona sozinho:** cada toque vai para a memória do relógio na hora. Fechar o app, reiniciar ou acabar a bateria não perde o que já foi anotado, e o treino volta do mesmo ponto.
- **Treino esquecido aberto:** com 2 horas sem nada, ele fecha sozinho e fica com a hora da última série. Não gasta bateria medindo nem vira um treino de 6 horas.
- **O peso já vem escrito:** o da mesma série da última vez, até você mudar a carga no dia. Bateu o máximo de repetições em todas as séries: aparece "pode subir".
- **Recorde de cardio só a partir de 1 km.** Aquecimento de 5 minutos não é recorde.
- **Tela em descanso:** usa o `AmbientLifecycleObserver` (androidx.wear). O do Compose (`rememberAmbientModeManager`) fecha o app nos sistemas de relógio que não têm a biblioteca nova.
- **Anel desenhado aqui:** o da biblioteca guarda só o primeiro valor e ficaria parado.
- **Letras em altura justa:** a Archivo Narrow traz 35% de folga embutida, que empurrava a última linha para trás do botão.
- **Chave da nuvem:** fica na área privada do app. Chega pelo instalador do PC (só o sistema e o cabo de desenvolvedor conseguem chamar o `ChaveReceiver`) ou escrita no próprio relógio.
- **Gesto de juntar os dedos:** ficou de fora. Só existe em sistemas mais novos, e segurar peso pode disparar sem querer.

## Como é testado
- `testes/*.test.ts` (Deno): contas, junção, nuvem e TickTick do site. Os casos de `testes/casos/` valem também para o relógio.
- `relogio/nucleo`: as mesmas contas em Kotlin, o treino em andamento, o que vai para o disco e a conversa com a nuvem.
- `TelasTest`: foto de cada tela em dois tamanhos de relógio, passando por todos os exercícios. Acusa letra cortada, atrás do botão ou fora do círculo.
- `JornadaTest`: o app de verdade, com toques, tempo passando, sensor de mentira, vibração e tela recriada no meio. Com `NUVEM_FALSA` apontando para `testes/nuvem-falsa.ts`, o treino também é enviado.

## Visual
Ficha de academia de cartolina: uma cor por treino. **Impresso é o combinado, à caneta é o que foi feito.** Cada treino feito vira uma coluna nova escrita à mão, e cada série é um risquinho de contagem. Mesmo papel e mesma caneta do Caderno da Ficha, claro e escuro. No relógio: fundo preto, a cor da cartolina e os mesmos risquinhos.

## Fora, por enquanto
- Ler os dados do Samsung Health (pediria um app no celular).
- Trazer o histórico antigo do TickTick (as datas estão sem ano).
- O relógio falar direto com o TickTick: quem faz isso é o site.
