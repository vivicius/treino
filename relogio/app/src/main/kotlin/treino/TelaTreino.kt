package io.github.vivicius.treino

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.pager.HorizontalPager
import androidx.wear.compose.foundation.pager.rememberPagerState
import androidx.wear.compose.material3.*
import treino.*
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.math.roundToInt

/** Um número que dá para mudar na tela. passo: botões. fino: borda do relógio. */
class Campo(val unid: String, val passo: Double, val fino: Double = passo, val min: Double = 0.0, val max: Double = 999.0)

fun camposDe(ex: Exercicio): List<Campo> = if (ex.porDist) emptyList() else when (ex.tipo) {
    "carga" -> listOf(Campo(if (ex.unid == "placa") "placas" else ex.unid, ex.passo), Campo("rep", 1.0, min = 1.0, max = 100.0))
    "corpo" -> listOf(Campo("rep", 1.0, min = 1.0, max = 200.0))
    "tempo" -> listOf(Campo("segundos", 5.0, min = 5.0, max = 900.0))
    else -> listOf(Campo("min", 1.0, min = 1.0, max = 180.0)) + if (ex.porNivel) listOf(Campo("nível", 1.0, min = 1.0, max = 30.0)) else listOf(Campo("km/h", .5, .1, .5, 25.0), Campo("incl.", .5, .5, 0.0, 20.0))
}

/** O que está escrito para a próxima série, antes de tocar em Feito. Continua aqui quando a tela apaga. */
class Rascunho(val campos: List<Campo>, iniciais: List<Double?>, foco: Int) {
    val v = mutableStateListOf(*iniciais.toTypedArray()); var foco by mutableIntStateOf(foco)
    fun mudar(n: Int, fino: Boolean) { val c = campos.getOrNull(foco) ?: return; v[foco] = arred(((v[foco] ?: 0.0) + n * if (fino) c.fino else c.passo).coerceIn(c.min, c.max)) }
}
fun rascunhoDe(i: ItemVivo, sessoes: List<Sessao>, refazer: Serie?): Rascunho {
    val s = i.proxima(sessoes)
    return Rascunho(camposDe(i.ex), when (i.ex.tipo) {
        "carga" -> listOf(refazer?.kg ?: s.kg, refazer?.reps ?: s.reps); "corpo" -> listOf(refazer?.reps ?: s.reps); "tempo" -> listOf((s.seg ?: 30).toDouble())
        else -> if (i.ex.porDist) emptyList() else listOf(s.min) + (ritmo(refazer) ?: s.ritmo.orEmpty())
    }, if (i.ex.tipo == "carga" || i.ex.cardio) 1 else 0)
}
private fun Rascunho.valer(tipo: String, a: Andamento, t: Long) = when (tipo) {
    "carga" -> a.fazerSerie(v[0], v[1] ?: 1.0, t); "corpo" -> a.fazerSerie(null, v[0] ?: 1.0, t); "tempo" -> a.comecar((v[0] ?: 30.0).toInt(), null, t, preparo = 5)
    else -> if (campos.isEmpty()) a.comecar(0, null, t) else a.comecar(((v[0] ?: 10.0) * 60).toInt(), v.drop(1).map { it ?: 0.0 }, t)
}

/** Tudo que a tela do treino pode pedir. */
class Maos(
    val mexer: ((Andamento, Long) -> Andamento) -> Unit = {}, val pausar: () -> Unit = {}, val retomar: () -> Unit = {}, val terminar: () -> Unit = {},
    val abrir: (Tela) -> Unit = {}, val comentar: () -> Unit = {}, val medirDeNovo: () -> Unit = {},
)

@Composable
fun TelaTreino(a: Andamento, sessoes: List<Sessao>, corpo: Corpo, medidas: Medidas, fcMax: Int?, agora: Long, ambiente: Boolean, maos: Maos, pagina: Int = 1, sobra: Int? = null) {
    val pag = rememberPagerState(initialPage = pagina) { 3 }
    var refazer by remember(a.id) { mutableStateOf<Serie?>(null) } // o que estava escrito na série que está sendo corrigida
    val i = a.item
    val rascunho = remember(a.id, a.atual, i?.plano?.ex, i?.series?.size, i?.maq, refazer) { i?.let { rascunhoDe(it, sessoes, refazer) } }
    if (ambiente) { Apagada(a, agora); return }
    val corrigir = { a.desfazer()?.let { (volta, s) -> refazer = s; maos.mexer { _, _ -> volta } }; Unit }
    val feito: (Rascunho, ItemVivo) -> Unit = { r, x -> refazer = null; maos.mexer { b, t -> r.valer(x.ex.tipo, b, t) } }
    HorizontalPagerScaffold(pag, pageIndicatorAnimationSpec = PagerScaffoldDefaults.FadeOutAnimationSpec) {
        HorizontalPager(pag) { p -> AnimatedPage(p, pag) { when (p) {
            0 -> Controles(a, corpo, agora, maos, corrigir)
            1 -> when {
                i == null -> Meio(corpo.bpm, false, "Escolher", Cor.cartolina(a.cor), { maos.abrir(Tela.Outro) }) { Letra(a.nome, 22.dp, peso = 600); Letra("escolha o primeiro exercício", 15.dp, cor = Cor.apagada, linhas = 2) }
                a.contagem != null && i.ex.alongar -> Alongando(a, i, a.contagem!!, corpo.bpm, agora, maos)
                a.contagem != null -> Contando(a, i, a.contagem!!, sessoes, corpo.bpm, agora, maos)
                a.descanso != null -> Pausa(a, a.descanso!!, sessoes, corpo.bpm, agora, maos, corrigir)
                a.acabou -> Meio(corpo.bpm, false, "Terminar", Cor.cartolina(a.cor), maos.terminar) { AMao("tudo feito", 34.dp); Letra(plural(a.seriesFeitas, "série", "séries"), 16.dp, cor = Cor.apagada) }
                i.ex.alongar -> Alongar(a, i, corpo.bpm, { maos.mexer { b, _ -> b.pular() } }) { feito(rascunho!!, i) }
                i.ex.porDist -> Percurso(a, i, sessoes, corpo.bpm) { feito(rascunho!!, i) }
                else -> Fazer(a, i, rascunho!!, sessoes, corpo.bpm, sobra, maos, feito)
            }
            else -> DoCorpo(a, corpo, medidas, fcMax, agora, maos)
        } } }
    }
}

/** Página de miolo centralizado com o botão na borda de baixo. anel: tem o contorno de contagem, então a hora some. */
@Composable
fun Meio(bpm: Int, anel: Boolean, botao: String, cor: Color, clique: () -> Unit, m: Modifier = Modifier, conteudo: @Composable ColumnScope.() -> Unit) = ScreenScaffold(timeText = { if (!anel) Topo(bpm) }) {
    Box(m.fillMaxSize()) {
        Column(Modifier.fillMaxSize().padding(start = 2.dp, end = 2.dp, top = 24.dp, bottom = 60.dp), Arrangement.spacedBy(3.dp, Alignment.CenterVertically), Alignment.CenterHorizontally, conteudo)
        Principal(botao, cor, clique)
    }
}

@Composable
private fun Nome(i: ItemVivo) = Letra(i.ex.nome, if (i.ex.nome.length > 18) 15.dp else 16.dp, Modifier.widthIn(max = 150.dp), peso = 600, linhas = 2)

/** Um número com a unidade embaixo. O que está marcado ganha o risco de caneta e responde à borda e aos botões. */
@Composable
fun Numero(valor: String, unid: String, marcado: Boolean, tam: Float, clique: () -> Unit) = Column(
    Modifier.clickable(remember { MutableInteractionSource() }, null, onClick = clique).semantics(true) { selected = marcado; contentDescription = "$valor $unid" }.padding(horizontal = 2.dp).width(IntrinsicSize.Max), horizontalAlignment = Alignment.CenterHorizontally,
) {
    Letra(valor, tam.dp, peso = 600, cor = if (marcado) Color.White else Cor.tinta)
    Box(Modifier.fillMaxWidth().height(2.5.dp).background(if (marcado) Cor.caneta else Color.Transparent, RoundedCornerShape(2.dp)))
    Letra(unid, 13.dp, cor = if (marcado) Cor.caneta else Cor.apagada)
}

/** O maior tamanho de letra em que os números cabem entre o − e o +, para o peso de três dígitos não empurrar os botões. */
@Composable
private fun cabe(numeros: List<String>, max: Float, sinal: Int = 0): Float {
    val livre = LocalConfiguration.current.screenWidthDp - 4 - 2 * 44 - numeros.size * 6 - sinal
    return minOf(max, (livre / numeros.sumOf { n -> n.sumOf { if (it == ',') .22 else .46 } }).toFloat())
}

@Composable
fun LinhaDeNumeros(mudar: (Int) -> Unit, numeros: @Composable RowScope.() -> Unit) = Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
    Redondo("menos", "menos") { mudar(-1) }
    Row(horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically, content = numeros)
    Redondo("mais", "mais") { mudar(1) }
}

/** Antes de sair para o percurso de distância fixa: um toque ao sair, outro ao chegar. */
@Composable
private fun Percurso(a: Andamento, i: ItemVivo, sessoes: List<Sessao>, bpm: Int, sair: () -> Unit) {
    val tato = LocalHapticFeedback.current; val feitas = remember(sessoes, i.ex) { temposDe(i, sessoes) }
    Meio(bpm, false, "Saí", Cor.cartolina(a.cor), { tato.performHapticFeedback(HapticFeedbackType.Confirm); sair() }) {
        Nome(i); Letra(kmTxt(i.ex.percurso), 38.dp, peso = 600)
        if (feitas.isNotEmpty()) AMao("última ${relogio(feitas.first().toLong())}" + if (feitas.size < 2) "" else if (feitas.first() == feitas.min()) ", a melhor!" else ", melhor ${relogio(feitas.min().toLong())}", 19.dp)
        i.plano.obs?.let { Letra(it, 14.dp, Modifier.widthIn(max = 160.dp), Cor.apagada, linhas = 2) }
    }
}
/** Os tempos já feitos nesta mesma distância, do mais novo para o mais antigo. */
private fun temposDe(i: ItemVivo, sessoes: List<Sessao>) = sessoes.flatMap { s -> s.itens.filter { it.ex == i.plano.ex && it.dist == i.ex.percurso } }.flatMap { it.series }.mapNotNull { it.seg }

/** Antes de alongar: quanto dura. Dá para pular num toque, no dia sem tempo. */
@Composable
private fun Alongar(a: Andamento, i: ItemVivo, bpm: Int, pular: () -> Unit, comecar: () -> Unit) {
    val tato = LocalHapticFeedback.current
    Meio(bpm, false, "Começar", Cor.cartolina(a.cor), { tato.performHapticFeedback(HapticFeedbackType.Confirm); comecar() }) {
        Nome(i); Letra("${(i.ex.segAlong / 60.0).roundToInt()} min", 38.dp, peso = 600)
        Letra("pular hoje", 16.dp, Modifier.clickable(onClick = pular).padding(horizontal = 16.dp, vertical = 5.dp), Cor.caneta)
    }
}

/** Alongando: a posição de agora, o que falta nela e a próxima. O relógio vibra e troca sozinho; a tela fica acesa porque a mão está no chão. */
@Composable
private fun Alongando(a: Andamento, i: ItemVivo, c: Contagem, bpm: Int, agora: Long, maos: Maos) {
    val cor = Cor.cartolina(a.cor); val l = remember(i.ex) { i.ex.etapas }; val preparo = c.preparo(agora); val ms = maxOf(0L, c.ms(agora)); val k = l.em(ms); val e = l[k]; val depois = l.getOrNull(k + 1)
    val vista = LocalView.current; DisposableEffect(vista) { vista.keepScreenOn = true; onDispose { vista.keepScreenOn = false } }
    val falta = maxOf(0L, e.fim * 1000L - ms)
    Anel(if (preparo > 0) 0f else falta / ((e.fim - e.ini) * 1000f), cor)
    Meio(bpm, true, if (preparo > 0) "Cancelar" else if (depois == null) "Pronto" else "Próxima", cor, { maos.mexer { b, t -> if (preparo > 0) b.cancelarContagem() else b.proximaPosicao(b.pausadoEm ?: t) } }) {
        if (e.lado.isNotEmpty()) Letra(e.lado, 16.dp, cor = Cor.lapis, peso = 600)
        Letra(e.nome, if (e.nome.length > 17) 16.dp else 18.dp, Modifier.widthIn(max = 152.dp), peso = 600, linhas = 2)
        Letra(if (preparo > 0) "$preparo" else relogio((falta + 999) / 1000), 50.dp, peso = 600, cor = if (preparo > 0) cor else Cor.tinta)
        Letra(if (preparo > 0) "prepare" else if (depois == null) "é a última" else "depois: " + if (depois.nome == e.nome) depois.lado else depois.nome.lowercase(), 14.dp, Modifier.widthIn(max = 176.dp), Cor.apagada)
    }
}

@Composable
private fun Fazer(a: Andamento, i: ItemVivo, r: Rascunho, sessoes: List<Sessao>, bpm: Int, sobra: Int?, maos: Maos, feito: (Rascunho, ItemVivo) -> Unit) {
    val tato = LocalHapticFeedback.current; fun mudar(n: Int, fino: Boolean) { r.mudar(n, fino); tato.performHapticFeedback(HapticFeedbackType.SegmentTick) }
    val ult = remember(i.plano.ex, i.maq, sessoes) { ultimaVez(sessoes, i.plano.ex, i.maq, i.vez) }; val sobe = if (i.series.isEmpty()) podeSubir(i.plano, i.ex, ult) else null
    Meio(bpm, false, if (i.ex.cardio || i.ex.tipo == "tempo") "Começar" else "Feito", Cor.cartolina(a.cor), { tato.performHapticFeedback(HapticFeedbackType.Confirm); feito(r, i) }, Modifier.coroa { mudar(it, true) }) {
        Nome(i)
        val recado = if (i.series.isNotEmpty()) null else i.plano.obs ?: sobra?.takeIf { (i.ex.tipo == "carga" || i.ex.tipo == "corpo") && i.ex.maqs.size <= 1 }?.let(::sobraTxt)
        if (recado != null) Letra(recado, 13.dp, Modifier.widthIn(max = 156.dp), Cor.lapis, linhas = if (i.ex.cardio) 2 else 1)
        else if (i.maq.isNotEmpty() && i.ex.maqs.size > 1) Letra(i.maq, 13.dp, Modifier.widthIn(max = 130.dp).clickable { maos.abrir(Tela.Maquinas) }, Cor.apagada)
        LinhaDeNumeros({ mudar(it, false) }) {
            val carga = i.ex.tipo == "carga"; val n = r.v.map { v -> v?.let { num(it) } ?: "–" }; val tam = cabe(n, 36f, if (carga) 10 else 0)
            r.campos.forEachIndexed { k, c ->
                if (k == 1 && carga) Letra("×", 20.dp, Modifier.padding(bottom = 16.dp), Cor.apagada)
                Numero(n[k], c.unid, r.foco == k, tam) { r.foco = k }
            }
        }
        val antes = ult?.series?.let { l -> if (i.ex.cardio) l.lastOrNull() else l.getOrNull(i.series.size) ?: l.lastOrNull() }
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) {
            if (!i.ex.cardio) Riscos(i.series.size, i.alvo)
            if (sobe != null) AMao("pode subir: ${pesoTxt(sobe, i.ex.unid)}", 19.dp, Modifier.clickable { r.v[0] = sobe }, Cor.lapis)
            else if (antes != null) AMao("última: " + serieTxt(i.ex.tipo, antes, i.ex.unid), 19.dp)
            else i.plano.repsMin?.let { Letra("faça de ${num(it)} a ${num(i.plano.repsMax!!)}", 15.dp, cor = Cor.apagada) }
        }
    }
}

@Composable
private fun Pausa(a: Andamento, d: Descanso, sessoes: List<Sessao>, bpm: Int, agora: Long, maos: Maos, corrigir: () -> Unit) {
    val i = a.item!!; val falta = maxOf(0, d.fim - agora); val ultima = a.itens.flatMap { x -> x.series.map { x to it } }.maxByOrNull { it.second.t }
    Anel(falta / maxOf(1f, (d.fim - d.ini).toFloat()), Cor.cartolina(a.cor))
    Meio(bpm, true, "Pular", Cor.cartolina(a.cor), { maos.mexer { b, t -> b.pularDescanso(t) } }, Modifier.coroa { n -> maos.mexer { b, t -> b.mexerDescanso(n * 5, t) } }) {
        if (ultima != null) Row(Modifier.clickable(onClickLabel = "corrigir", onClick = corrigir).padding(horizontal = 10.dp, vertical = 2.dp), Arrangement.spacedBy(5.dp), Alignment.CenterVertically) { AMao("fiz " + serieTxt(ultima.first.ex.tipo, ultima.second, ultima.first.ex.unid), 18.dp); Desenho("lapis", 15.dp, Cor.apagada, "corrigir") }
        Row(Modifier.fillMaxWidth().padding(horizontal = 9.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Redondo("menos", "menos 15 segundos") { maos.mexer { b, t -> b.mexerDescanso(-15, t) } }
            Letra(relogio((falta + 999) / 1000), 46.dp, peso = 600)
            Redondo("mais", "mais 15 segundos") { maos.mexer { b, t -> b.mexerDescanso(15, t) } }
        }
        val s = i.proxima(sessoes)
        if (i.series.isEmpty()) Letra("depois: ${i.ex.nome}", 16.dp, Modifier.widthIn(max = 168.dp), linhas = 2)
        else Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) { Riscos(i.series.size, i.alvo); Letra(if (i.ex.tipo == "carga") "próxima: ${pesoTxt(s.kg, i.ex.unid)} × ${s.reps?.let { num(it) } ?: "?"}" else "${i.series.size} de ${i.alvo} feitas", 16.dp) }
    }
}

@Composable
private fun Contando(a: Andamento, i: ItemVivo, c: Contagem, sessoes: List<Sessao>, bpm: Int, agora: Long, maos: Maos) {
    val dist = i.ex.porDist; val antes = remember(sessoes, i.ex) { if (dist) temposDe(i, sessoes).firstOrNull() else null }
    val cor = Cor.cartolina(a.cor); val seg = c.seg(agora); val preparo = c.preparo(agora); val campos = remember(i.ex) { camposDe(i.ex) }
    var foco by remember { mutableIntStateOf(1) }; var confirmar by remember { mutableStateOf(false) }; val tato = LocalHapticFeedback.current
    fun mudar(n: Int, fino: Boolean) {
        if (!i.ex.cardio || dist) return; tato.performHapticFeedback(HapticFeedbackType.SegmentTick); val k = campos[foco]; val p = n * if (fino) k.fino else k.passo
        if (foco == 0) maos.mexer { b, _ -> b.mudarAlvo((b.contagem!!.alvo + n * 60).coerceAtLeast(60)) }
        else maos.mexer { b, t -> val r = b.contagem!!.trechos.last().drop(1).toMutableList(); r[foco - 1] = arred((r[foco - 1] + p).coerceIn(k.min, k.max)); b.mudarRitmo(r, t) }
    }
    val parar = { maos.mexer { b, t -> b.terminarContagem(if (b.pausado) b.pausadoEm!! else t) } }
    Anel(if (c.alvo > 0) c.ms(agora) / (c.alvo * 1000f) else if (antes != null) c.ms(agora) / (antes * 1000f) else 0f, cor) // no percurso, a volta inteira é o tempo da última vez
    val tocar = { if (preparo > 0) maos.mexer { b, _ -> b.cancelarContagem() } else if (if (dist) seg in 5 until (antes ?: 200) * 6 / 10 else i.ex.cardio && seg in 30 until c.alvo) confirmar = true else parar() }
    Meio(bpm, true, if (preparo > 0) "Cancelar" else if (dist) "Cheguei" else "Parar", cor, tocar, Modifier.coroa { mudar(it, true) }) {
        if (preparo > 0) { Letra(i.ex.nome, 16.dp, peso = 600); Letra("$preparo", 66.dp, peso = 700, cor = cor); Letra("prepare", 15.dp, cor = Cor.apagada) }
        else {
            if (bpm > 0) Letra("♥ $bpm", 16.dp, cor = Cor.lapis, peso = 600) else Letra(i.ex.nome, 15.dp, cor = Cor.apagada)
            Letra(relogio(seg), if (i.ex.cardio && !dist) 40.dp else 58.dp, peso = 600)
            if (dist) Letra(if (antes != null) "última vez: ${relogio(antes.toLong())}" else kmTxt(i.ex.percurso), 17.dp, cor = Cor.apagada)
            else if (!i.ex.cardio) Row(horizontalArrangement = Arrangement.spacedBy(9.dp), verticalAlignment = Alignment.CenterVertically) { Riscos(i.series.size, i.alvo); Letra("até ${relogio(c.alvo.toLong())}", 17.dp, cor = Cor.apagada) }
            else LinhaDeNumeros({ mudar(it, false) }) {
                val n = listOf(num(c.alvo / 60.0)) + c.trechos.last().drop(1).map { num(it) }; val tam = cabe(n, 26f)
                n.forEachIndexed { k, v -> Numero(v, campos[k].unid, foco == k, tam) { foco = k } }
            }
        }
    }
    if (dist) Pergunta(confirmar, "Já chegou?", "são só ${relogio(seg)} de corrida", "Cheguei", cor, { confirmar = false; parar() }) { confirmar = false }
    else Pergunta(confirmar, "Parar em ${relogio(seg)}?", "faltam ${relogio(maxOf(0, c.alvo - seg))}", "Parar aqui", cor, { confirmar = false; parar() }) { confirmar = false }
}

@Composable
private fun Controles(a: Andamento, corpo: Corpo, agora: Long, maos: Maos, corrigir: () -> Unit) = Lista(topo = { Topo(corpo.bpm) }) {
    val i = a.item
    item { Titulo(a.nome) }
    i?.plano?.obs?.let { item { Recado(it, Cor.lapis) } }
    if (i != null && i.ex.alongar) i.ex.etapas.let { l -> l[l.em(a.contagem?.ms(agora) ?: 0)] }.let { e -> if (e.dica.isNotEmpty()) item { Recado("${e.nome}: ${e.dica.replaceFirstChar { it.lowercase() }}", Cor.apagada) } }
    item { if (a.pausado) Opcao("Continuar", "treino em pausa", "seguir", Cor.cartolina(a.cor), clique = maos.retomar) else Opcao("Pausar", null, "pausa", clique = maos.pausar) }
    item { Opcao("Exercícios", "${a.itens.count { it.feito }} de ${a.itens.size} prontos", "lista") { maos.abrir(Tela.Exercicios) } }
    if (i != null && i.ex.maqs.size > 1) item { Opcao("Máquina", i.maq, "troca") { maos.abrir(Tela.Maquinas) } }
    if (i != null) item { Opcao("Comentar", i.nota ?: i.ex.nome, "voz", clique = maos.comentar) }
    if (i != null && i.ex.alongar && a.contagem != null) item { Opcao("Parar de alongar", "fica guardado o que já fez", "pular") { maos.mexer { b, t -> b.terminarContagem(b.pausadoEm ?: t) } } }
    if (i != null && a.contagem == null && !a.acabou) item { Opcao("Pular este", i.ex.nome, "pular") { maos.mexer { b, _ -> b.pular() } } }
    if (a.feitas > 0 && a.contagem == null) item { Opcao("Corrigir a última", null, "voltar", clique = corrigir) }
    item { Opcao("Terminar treino", null, "parar", clique = maos.terminar) }
}

/** Tempo de treino e calorias, no pé da página dos batimentos. */
@Composable
private fun Andar(a: Andamento, md: Medidas, agora: Long) = Row(Modifier.padding(top = 3.dp), Arrangement.spacedBy(16.dp)) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) { Letra(relogio(a.ms(agora) / 1000), 23.dp, peso = 600); Letra(if (a.pausado) "em pausa" else "de treino", 13.dp, cor = Cor.apagada) }
    if (md.kcalTotal > 0) Column(horizontalAlignment = Alignment.CenterHorizontally) { Letra("${md.kcalTotal}", 23.dp, peso = 600); Letra("kcal", 13.dp, cor = Cor.apagada) }
}

@Composable
private fun DoCorpo(a: Andamento, corpo: Corpo, md: Medidas, fcMax: Int?, agora: Long, maos: Maos) {
    val p = md.pulso; val media = if (p.max > 0) "média ${p.media}   máx ${p.max}" else null
    if (!corpo.medindo) return Meio(0, false, "Medir", Cor.cartolina(a.cor), maos.medirDeNovo) {
        Desenho("coracao", 26.dp, Cor.lapis); Letra(corpo.aviso ?: "sem medir os batimentos", 16.dp, Modifier.widthIn(max = 150.dp), linhas = 2); Andar(a, md, agora)
    }
    ScreenScaffold(timeText = { Topo() }) {
        Column(Modifier.fillMaxSize().padding(horizontal = 14.dp).padding(top = 22.dp, bottom = 18.dp), Arrangement.spacedBy(3.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
            val z = zonaDe(corpo.bpm, fcMax)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) { Desenho("coracao", 24.dp, Cor.lapis); Letra(if (corpo.bpm > 0) "${corpo.bpm}" else "--", 54.dp, peso = 700) }
            if (fcMax != null) {
                Row(Modifier.width(128.dp).padding(vertical = 2.dp), Arrangement.spacedBy(3.dp)) { for (k in 1..5) Box(Modifier.weight(1f).height(7.dp).background(if (k <= z) Cor.lapis else Cor.linha, RoundedCornerShape(3.dp))) }
                if (corpo.bpm > 0) Letra(ZONAS[z], 16.dp, cor = Cor.lapis, peso = 600)
            }
            if (corpo.aviso != null) Letra(corpo.aviso, 15.dp, cor = Cor.lapis) else if (media != null) Letra(media, 16.dp, cor = Cor.apagada)
            Andar(a, md, agora)
        }
    }
}

private val HORA = DateTimeFormatter.ofPattern("HH:mm")
fun horaDe(ms: Long): String = Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault()).format(HORA)

/** Com a tela em descanso: só traço fino e nada que precise mudar a cada segundo. */
@Composable
private fun Apagada(a: Andamento, agora: Long) = Column(Modifier.fillMaxSize().background(Color.Black).padding(horizontal = 24.dp), Arrangement.spacedBy(4.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
    val i = a.item; val d = a.descanso; val c = a.contagem
    Letra(horaDe(agora), 34.dp, cor = Cor.apagada)
    Letra(i?.ex?.nome ?: a.nome, 17.dp, cor = Cor.apagada, linhas = 2)
    if (a.pausado) Letra("em pausa", 16.dp, cor = Cor.apagada)
    else if (d != null) Letra("pausa até " + Instant.ofEpochMilli(d.fim).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("HH:mm:ss")), 16.dp, cor = Cor.apagada)
    else if (c != null) { if (c.alvo > 0) Letra("até " + horaDe(agora + c.alvo * 1000L - c.ms(agora)), 16.dp, cor = Cor.apagada) else if (c.desde != null) Letra("saiu às " + horaDe(c.desde!! - c.acum), 16.dp, cor = Cor.apagada) }
    else if (i != null && !i.ex.cardio) Letra("série ${minOf(i.series.size + 1, i.alvo)} de ${i.alvo}", 16.dp, cor = Cor.apagada)
}

fun plural(n: Int, um: String, varios: String) = "$n ${if (n == 1) um else varios}"
