package io.github.vivicius.treino

import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.*
import treino.*
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters

/** Aonde dá para ir. O treino em andamento fica por cima do início; o resto abre por cima dos dois. */
sealed interface Tela {
    data object Inicio : Tela; data object Treinar : Tela; data object Comer : Tela; data object Guardar : Tela
    data object Exercicios : Tela; data object Outro : Tela; data object Maquinas : Tela; data object Corpo : Tela; data object Peso : Tela; data object Altura : Tela; data class Fim(val id: String) : Tela
}

fun quando(dia: String, hoje: String): String = when (val n = ChronoUnit.DAYS.between(LocalDate.parse(dia), LocalDate.parse(hoje))) { 0L -> "hoje"; 1L -> "ontem"; else -> "há $n dias" }

@Composable
fun TelaInicio(plano: Plano, sessoes: List<Sessao>, comida: Map<String, Comida>, peso: PesoDoDia?, andamento: Andamento?, envio: Envio, hoje: String, agora: Long, soCardio: String?, comecar: (String?) -> Unit, cardio: () -> Unit, abrir: (Tela) -> Unit) {
    val treinos = remember(plano, hoje) { plano.treinosEm(hoje) }; val prox = remember(plano, sessoes, hoje) { proximoTreino(plano, sessoes, hoje) }
    fun ultimo(id: String) = sessoes.firstOrNull { it.treino == id }?.let { quando(it.dia, hoje) }
    val semana = remember(sessoes, hoje) { val seg = LocalDate.parse(hoje).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString(); sessoes.filter { it.dia >= seg }.distinctBy { it.dia }.size }
    Lista(topo = { Topo() }) {
        item { Row(Modifier.padding(top = 2.dp, bottom = 3.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) { Riscos(semana, plano.metaEm(hoje)); Letra("esta semana", 15.dp, cor = Cor.apagada) } }
        if (andamento != null) item { Opcao("Voltar ao treino", "${andamento.nome} · ${relogio(andamento.ms(agora) / 1000)}", "seguir", Cor.cartolina(andamento.cor)) { abrir(Tela.Treinar) } }
        else {
            if (prox != null) item { Opcao(prox.second.nome, listOf(prox.second.sub, ultimo(prox.first) ?: "é o próximo").joinToString("\n"), "haltere", Cor.cartolina(prox.second.cor)) { comecar(prox.first) } }
        }
        item {
            val n = plano.refeicoes.count { comida[chaveComida(hoje, it.first)]?.ok == true }
            Opcao("Comida", if (n == 0) "nada marcado hoje" else "$n de ${plano.refeicoes.size} no combinado", "maca") { abrir(Tela.Comer) }
        }
        if (andamento == null) {
            for ((id, t) in treinos) if (id != prox?.first) item(key = id) { Opcao(t.nome, listOfNotNull(t.sub.ifEmpty { null }, ultimo(id)).joinToString(" · "), "haltere") { comecar(id) } }
            if (soCardio != null) item { Opcao("Só ${soCardio.lowercase()}", null, "esteira", clique = cardio) }
            item { Opcao("Treino livre", "você escolhe na hora", "mais") { comecar(null) } }
        }
        item { Opcao("Peso", if (peso == null) "anote uma vez por semana" else "${num(peso.kg, 1)} kg, ${quando(peso.d, hoje)}", "balanca") { abrir(Tela.Corpo) } }
        item { Opcao("Nuvem", estadoDaNuvem(envio), "nuvem") { abrir(Tela.Guardar) } }
    }
}
fun estadoDaNuvem(e: Envio) = when {
    !e.temChave -> "falta a chave; tudo fica guardado no relógio"
    e.indo -> "conversando com a nuvem"
    e.erro == Central.CHAVE_RECUSADA -> "a chave foi recusada, coloque outra"
    e.falta -> "guardado no relógio, vai quando tiver internet"
    e.em > 0 -> "tudo guardado às ${horaDe(e.em)}"
    else -> "ainda não conversou com a nuvem"
}

@Composable
fun TelaComida(plano: Plano, comida: Map<String, Comida>, hoje: String, podeAvisar: Boolean, ligarAvisos: () -> Unit, marcar: (String) -> Unit) = Lista(topo = { Topo() }) {
    item { Titulo("Comi no combinado") }
    for ((id, r) in plano.refeicoes) item(key = id) { val ok = comida[chaveComida(hoje, id)]?.ok == true; Opcao(r.nome, r.combinado.ifEmpty { null }, depois = { Caixinha(ok) }) { marcar(id) } }
    if (plano.lembretes.isNotEmpty()) item {
        if (podeAvisar) Recado("Lembra às " + plano.lembretes.map { it.second }.distinct().sorted().map { "${it / 60}:${(it % 60).toString().padStart(2, '0')}" }.let { h -> if (h.size > 1) h.dropLast(1).joinToString(", ") + " e " + h.last() else h[0] })
        else Opcao("Ligar os lembretes", "o relógio pede a sua autorização", "sino", clique = ligarAvisos)
    }
    item { Recado("Comentário, horários e dias passados ficam no site") }
}

@Composable
fun TelaCorpo(peso: PesoDoDia?, altura: Int?, hoje: String, abrir: (Tela) -> Unit) = Lista(topo = { Topo() }) {
    val i = imc(peso?.kg, altura)
    item { Titulo("Peso e altura") }
    item { if (peso == null) Opcao("Anotar o peso", "de manhã, na mesma balança", "balanca") { abrir(Tela.Peso) } else Opcao("${num(peso.kg, 1)} kg", quando(peso.d, hoje), "balanca") { abrir(Tela.Peso) } }
    item { if (altura == null) Opcao("Anotar a altura", "uma vez só", "altura") { abrir(Tela.Altura) } else Opcao("${altura / 100},${(altura % 100).toString().padStart(2, '0')} m", "altura", "altura") { abrir(Tela.Altura) } }
    item { Recado(if (i != null) "IMC ${num(i, 1)}, ${faixaImc(i)}" else "Com os dois aparece o IMC", if (i != null) Cor.tinta else Cor.apagada) }
    item { Recado("A linha do peso fica no site") }
}

/** Um número só na tela: botões para ir rápido, borda do relógio para acertar. */
@Composable
fun TelaAcertar(titulo: String, campo: Campo, inicial: Double, guardar: (Double) -> Unit) {
    val r = remember { Rascunho(listOf(campo), listOf(inicial), 0) }; val tato = LocalHapticFeedback.current
    fun mudar(n: Int, fino: Boolean) { r.mudar(n, fino); tato.performHapticFeedback(HapticFeedbackType.SegmentTick) }
    Meio(0, false, "Guardar", Cor.cartolina(null), { tato.performHapticFeedback(HapticFeedbackType.Confirm); guardar(r.v[0]!!) }, Modifier.coroa { mudar(it, true) }) {
        Letra(titulo, 16.dp, peso = 600)
        LinhaDeNumeros({ mudar(it, false) }) { Numero(num(r.v[0]!!, 1), campo.unid, true, 40f) {} }
        Letra(if (campo.fino < campo.passo) "gire a borda para acertar" else "toque ou gire a borda", 14.dp, cor = Cor.apagada)
    }
}

@Composable
fun TelaNuvem(e: Envio, agora: () -> Unit, escrever: () -> Unit) = Lista(topo = { Topo() }) {
    item { Titulo("Nuvem") }
    item { Recado(estadoDaNuvem(e), if (e.erro != null || !e.temChave) Cor.lapis else Cor.apagada) }
    if (e.temChave) item { Opcao("Guardar agora", e.erro, "nuvem", clique = agora) }
    item { Opcao(if (e.temChave) "Trocar a chave" else "Escrever a chave", "copie em Ajustes, no site", "lapis", clique = escrever) }
}

@Composable
fun TelaExercicios(a: Andamento, ir: (Int) -> Unit, outro: () -> Unit) = Lista(topo = { Topo() }) {
    item { Titulo("Exercícios") }
    a.itens.forEachIndexed { k, i -> item { Opcao(i.ex.nome, if (i.pulado && i.series.isEmpty()) "pulado" else if (k == a.atual) "agora" else null, cor = if (k == a.atual) Cor.cartolina(a.cor) else null, depois = {
        if (i.feito && !i.pulado) Desenho("visto", 22.dp, if (k == a.atual) Cor.escura else Cor.caneta, "pronto") else if (!i.ex.cardio && k != a.atual) Riscos(i.series.size, i.alvo, 16.dp)
    }) { ir(k) } } }
    item { Opcao("Outro exercício", "fora da ficha de hoje", "mais", clique = outro) }
}

@Composable
fun TelaOutro(plano: Plano, escolher: (String) -> Unit) {
    val grupos = remember(plano) { plano.exercicios.entries.sortedBy { it.value.nome }.groupBy { it.value.grupo }.toSortedMap() }
    Lista(topo = { Topo() }) { for ((g, l) in grupos) { item { Titulo(g.replaceFirstChar { it.uppercase() }) }; for (x in l) item(key = x.key) { Opcao(x.value.nome) { escolher(x.key) } } } }
}

@Composable
fun TelaMaquinas(i: ItemVivo, escolher: (String) -> Unit) = Lista(topo = { Topo() }) {
    item { Titulo(i.ex.nome) }
    for (m in i.ex.maqs) item { Opcao(m, if (m == i.maq) "a de agora" else null, depois = { if (m == i.maq) Desenho("visto", 22.dp, Cor.caneta) }) { escolher(m) } }
    item { Recado("Cada máquina tem a sua última carga") }
}

@Composable
fun TelaFim(s: Sessao, sessoes: List<Sessao>, comoFoi: (Int) -> Unit, comentar: () -> Unit, pronto: () -> Unit) {
    val r = remember(s) { resumo(s) }; val novos = remember(s, sessoes) { recordes(sessoes, s) }; val cor = Cor.cartolina(s.cor)
    Lista({ EdgeButton(pronto, buttonSize = EdgeButtonSize.Small, colors = ButtonDefaults.buttonColors(cor, Cor.escura)) { Letra("Pronto", 19.dp, cor = Cor.escura, peso = 600) } }, topo = { Topo() }) {
        item { Titulo(s.nome) }
        item { Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) { Conta("${r.min}", "min"); if (r.series > 0) Conta("${r.series}", if (r.series == 1) "série" else "séries"); if (r.cardio > 0) Conta("${r.cardio}", "de cardio") } }
        val levou = listOfNotNull(if (r.volume > 0) "%,d kg levantados".format(r.volume).replace(',', '.') else null, s.kcal?.let { "$it kcal" }).joinToString(" · ")
        if (levou.isNotEmpty()) item { Recado(levou, Cor.tinta) }
        s.fc?.let { f -> item { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) { Desenho("coracao", 18.dp, Cor.lapis); Letra("média ${f.med} · máx ${f.max}", 16.dp) } } }
        for (x in novos) item { Column(Modifier.fillMaxWidth().padding(horizontal = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) { AMao("recorde: ${serieTxt(x.item.tipo, x.serie, x.item.unid)}", 20.dp); Letra("${x.item.nome}, antes ${serieTxt(x.item.tipo, x.antes, x.item.unid)}", 14.dp, cor = Cor.apagada, linhas = 2) } }
        item { Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), Arrangement.spacedBy(4.dp)) { listOf("leve", "certo", "pesado").forEachIndexed { k, t -> val sim = s.esf == k + 1
            CompactButton({ comoFoi(k + 1) }, Modifier.weight(1f), colors = ButtonDefaults.buttonColors(if (sim) Cor.caneta else Cor.papel, if (sim) Color.Black else Cor.tinta), contentPadding = PaddingValues(0.dp)) { Letra(t, 16.dp, Modifier.fillMaxWidth(), if (sim) Color.Black else Cor.tinta, if (sim) 600 else 400) }
        } } }
        item { Opcao("Comentar", s.nota ?: "fale ou escreva", "voz", clique = comentar) }
    }
}
@Composable private fun Conta(n: String, o: String) = Column(horizontalAlignment = Alignment.CenterHorizontally) { Letra(n, 32.dp, peso = 600); Letra(o, 14.dp, cor = Cor.apagada) }

/** Pergunta de sim ou não que cobre a tela. */
@Composable
fun Pergunta(aberta: Boolean, titulo: String, sub: String?, sim: String, cor: Color, aoSim: () -> Unit, outra: Pair<String, () -> Unit>? = null, fechar: () -> Unit) = Dialog(aberta, fechar) {
    Lista {
        item { Titulo(titulo) }; if (sub != null) item { Recado(sub) }
        item { Opcao(sim, cor = cor, clique = aoSim) }
        if (outra != null) item { Opcao(outra.first, clique = outra.second) }
        item { Opcao("Voltar", clique = fechar) }
    }
}
