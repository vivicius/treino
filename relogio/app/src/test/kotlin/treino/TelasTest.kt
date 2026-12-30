package io.github.vivicius.treino

import android.app.Application
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.text.TextLayoutResult
import androidx.wear.compose.material3.AppScaffold
import com.github.takahirom.roborazzi.captureRoboImage
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import treino.*
import java.io.File
import java.time.LocalDateTime
import java.time.ZoneId
import kotlin.math.hypot

const val PEQUENO = "w204dp-h204dp-small-notlong-round-watch-xhdpi-keyshidden-nonav"
const val GRANDE = "w227dp-h227dp-small-notlong-round-watch-xhdpi-keyshidden-nonav"

/** Tira uma foto de cada tela com dados de mentira e acusa letra cortada, atrás do botão ou fora do círculo. As fotos saem em app/build/telas. */
@RunWith(RobolectricTestRunner::class) @GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], application = Application::class, qualifiers = PEQUENO)
class TelasTest {
    private var hora = LocalDateTime.of(2026, 12, 21, 18, 0).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    private val c = Central(File.createTempFile("treino", "").also { it.delete() }, { File("src/main/res/raw/plano_inicial.json").readText() }, { hora })
    private var tamanho = "p"
    @get:Rule val regra = createComposeRule()
    private var vez by mutableIntStateOf(0); private var naTela: @Composable () -> Unit = {}
    private val problemas = mutableListOf<String>(); private val medidas = mutableListOf<String>()
    /** rola: a tela é uma lista, então o que passa da borda aparece rolando. */
    private fun foto(nome: String, rola: Boolean = false, conteudo: @Composable () -> Unit) {
        naTela = conteudo
        if (vez++ == 0) regra.setContent { key(vez) { Tema { Box(Modifier.fillMaxSize().clip(CircleShape)) { AppScaffold(timeText = {}) { naTela() } } } } }
        regra.waitForIdle(); if (!nome.startsWith("todos")) regra.onRoot().captureRoboImage("build/telas/$nome-$tamanho.png"); conferir(nome, rola)
    }
    private fun conferir(nome: String, rola: Boolean) {
        val r = regra.onRoot().fetchSemanticsNode().size.width / 2f
        val letras = regra.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), true).fetchSemanticsNodes().map { n -> n to mutableListOf<TextLayoutResult>().also { n.config[SemanticsActions.GetTextLayoutResult].action!!(it) }.first() }
        for (fala in listOf("menos", "mais")) for (n in regra.onAllNodes(hasContentDescription(fala, substring = true) and hasClickAction()).fetchSemanticsNodes()) if (n.size.width < 80) problemas += "$nome-$tamanho: botão $fala espremido (${n.size.width / 2})"
        for ((n, l) in letras) {
            val txt = l.layoutInput.text.text; val o = n.positionInRoot
            medidas += "%-28s letra %5.1f  ocupa %5.1f x %5.1f  em %5.1f, %5.1f  %s".format("$nome-$tamanho", l.layoutInput.style.fontSize.value, l.size.width / 2f, l.size.height / 2f, o.x / 2, o.y / 2, txt)
            if (l.hasVisualOverflow || (0 until l.lineCount).any { l.isLineEllipsized(it) }) problemas += "$nome-$tamanho: \"$txt\" cortado"
            if (!rola) for (k in 0 until l.lineCount) {
                val meio = (l.getLineTop(k) + l.getLineBottom(k)) / 2; val meia = l.layoutInput.style.fontSize.value * 2 * .36f // altura de uma maiúscula, em volta do meio da linha
                val longe = listOf(l.getLineLeft(k), l.getLineRight(k)).flatMap { x -> listOf(meio - meia, meio + meia).map { y -> hypot(o.x + x - r, o.y + y - r) } }.max()
                if (longe > r - 3) problemas += "$nome-$tamanho: \"$txt\" sai do círculo (${(longe - r).toInt()})"
            }
        }
    }
    private fun passar(seg: Int) { hora += seg * 1000L }
    private fun serie(kg: Double?, reps: Double) { c.mexer { a, t -> a.fazerSerie(kg, reps, t) }; passar(100) }

    /** dois treinos A completos e um B, para ter história */
    private fun historia() { for ((dia, kg) in listOf(0 to 20.0, 7 to 22.5)) {
        c.comecar("A", true); c.mexer { a, t -> a.pular().comecar(300, listOf(6.0, 0.0), t) }; passar(300); c.mexer { a, t -> a.terminarContagem(t) }
        for (k in 2..6) { c.mexer { a, _ -> a.ir(k) }; repeat(3) { serie(if (k == 2) kg else kg / 2, if (k == 2) 12.0 else 10.0 - it) } }
        c.batimento(hora - 60_000, 131); c.batimento(hora - 30_000, 152); c.calorias(312); c.terminar(); passar(86400 * 7 - 2300)
    } }

    private fun treino(a: Andamento? = c.andamento.value, pagina: Int = 1, bpm: Int = 128, ambiente: Boolean = false, corpo: Corpo = Corpo(bpm, true)) = foto(nomeDaFoto, pagina == 0) { TelaTreino(a!!, c.sessoes.value, corpo, c.medidas(), 192, hora, ambiente, Maos(), pagina, 2) }
    private var nomeDaFoto = ""

    private fun todas() {
        historia(); passar(-86400 * 5)
        foto("01-inicio", true) { TelaInicio(c.plano.value, c.sessoes.value, c.comida.value, PesoDoDia("2026-12-28", 61.5), null, Envio(true, em = hora), c.hoje(), hora, "Esteira", {}, {}, {}) }
        c.marcarComida("cafe"); c.marcarComida("almoco")
        foto("02-comida", true) { TelaComida(comLembrete, c.comida.value, c.hoje(), true, {}) {} }
        foto("02-comida-sem-aviso", true) { TelaComida(comLembrete, c.comida.value, c.hoje(), false, {}) {} }
        foto("22-corpo-vazio", true) { TelaCorpo(null, null, c.hoje()) {} }; foto("23-corpo", true) { TelaCorpo(PesoDoDia("2026-12-28", 61.5), 178, c.hoje()) {} }
        foto("24-peso") { TelaAcertar("Peso", Campo("kg", .5, .1, 25.0, 300.0), 102.5) {} }; foto("25-altura") { TelaAcertar("Altura", Campo("cm", 1.0, 1.0, 100.0, 230.0), 178.0) {} }
        foto("03-nuvem", true) { TelaNuvem(Envio(false), {}, {}) }
        c.comecar("A", true)
        alongamento()
        nomeDaFoto = "04-esteira-antes"; treino()
        c.mexer { a, t -> a.comecar(300, listOf(6.5, 2.0), t) }; passar(134); nomeDaFoto = "05-esteira"; treino()
        passar(170); c.mexer { a, t -> a.terminarContagem(t) }
        nomeDaFoto = "06-supino-pode-subir"; treino()
        c.mexer { a, t -> a.fazerSerie(25.0, 10.0, t) }; passar(31); nomeDaFoto = "07-pausa"; treino()
        passar(70); c.mexer { a, t -> a.conferir(t) }; nomeDaFoto = "08-supino-2"; treino()
        for (k in 0..3) c.batimento(hora - 40_000 + k * 9000, 118 + k * 9); c.calorias(74)
        nomeDaFoto = "09-corpo"; treino(pagina = 2, bpm = 147); nomeDaFoto = "10-controles"; treino(pagina = 0)
        nomeDaFoto = "11-apagada"; treino(ambiente = true)
        serie(25.0, 9.0); c.mexer { a, t -> a.conferir(t).fazerSerie(25.0, 8.0, t) }; passar(12); nomeDaFoto = "12-pausa-outro"; treino()
        foto("13-exercicios", true) { TelaExercicios(c.andamento.value!!, {}) {} }
        foto("14-outro", true) { TelaOutro(c.plano.value) {} }
        c.mexer { a, _ -> a.incluir("prancha", c.plano.value, c.sessoes.value) }; nomeDaFoto = "15-prancha-antes"; treino()
        c.mexer { a, t -> a.comecar(30, null, t, 5) }; passar(2); nomeDaFoto = "16-prancha-prepare"; treino(); passar(20); nomeDaFoto = "17-prancha"; treino()
        c.mexer { a, t -> a.terminarContagem(t) }
        nomeDaFoto = "18-sem-medir"; treino(pagina = 2, corpo = Corpo(aviso = "outro app assumiu a medição"))
        val id = c.terminar()!!; c.comoFoi(id, 2)
        foto("19-fim", true) { TelaFim(c.sessao(id)!!, c.sessoes.value, {}, {}) {} }
        c.comecar(null, false); nomeDaFoto = "20-livre"; treino(bpm = 0)
        /* todos os exercícios, um por um, com carga de três dígitos: antes, contando e na pausa */
        for ((id, ex) in c.plano.value.exercicios) {
            c.mexer { a, _ -> a.incluir(id, c.plano.value, c.sessoes.value) }; nomeDaFoto = "todos-$id"; treino()
            if (ex.tipo == "carga" || ex.tipo == "corpo") { c.mexer { a, t -> a.fazerSerie(if (ex.tipo == "carga") 102.5 else null, 12.0, t) }; nomeDaFoto = "todos-$id-pausa"; treino(); c.mexer { a, t -> a.pularDescanso(t) }; nomeDaFoto = "todos-$id-2"; treino() }
            else if (ex.alongar) for (k in ex.etapas.indices) { if (k == 0) c.mexer { a, t -> a.comecar(ex.segAlong, null, t) }; passar(1); nomeDaFoto = "todos-$id-$k"; treino(); c.mexer { a, t -> a.proximaPosicao(t) } }
            else { c.mexer { a, t -> a.comecar(5400, if (ex.cardio) if (ex.porDist) null else (if (ex.porNivel) listOf(12.0) else listOf(10.5, 12.5)) else null, t) }; passar(3700); nomeDaFoto = "todos-$id-contando"; treino(); c.mexer { a, t -> a.terminarContagem(t).pularDescanso(t) } }
        }
        c.mexer { a, _ -> a.ir(0).maquina("Smith da parede do fundo") }; nomeDaFoto = "21-carga-alta"; c.mexer { a, _ -> a.ir(a.itens.indexOfFirst { it.plano.ex == "leg-press" }) }; treino()
        percurso()
        File("build/telas/medidas-$tamanho.txt").writeText(medidas.joinToString("\n"))
        assertEquals("", problemas.joinToString("\n"))
    }
    private val comLembrete: Plano by lazy {
        val p = c.plano.value.bruto; val r = p["refeicoes"]!!.jsonObject
        val avisos = mapOf("cafe" to "08:00", "tarde" to "16:00").mapValues { (id, h) -> JsonObject(r[id]!!.jsonObject + ("aviso" to JsonPrimitive(h))) }
        Plano(JsonObject(p + ("refeicoes" to JsonObject(r + avisos))))
    }
    /** O alongamento guiado: antes, preparando, no meio, na última posição e com a explicação na página do lado. */
    private fun alongamento() {
        nomeDaFoto = "30-alongar"; treino(); val l = c.andamento.value!!.item!!.ex.etapas
        c.mexer { a, t -> a.comecar(l.last().fim, null, t, 5) }; passar(2); nomeDaFoto = "31-alongar-prepare"; treino()
        for (k in l.indices) { passar(if (k == 0) 13 else 0); nomeDaFoto = if (k == 4) "32-alongando" else if (k == l.lastIndex) "33-alongando-ultima" else "todos-along-$k"; treino(); if (k == 4) { nomeDaFoto = "34-alongando-controles"; treino(pagina = 0); nomeDaFoto = "35-alongando-apagada"; treino(ambiente = true) }; c.mexer { a, t -> a.proximaPosicao(t) } }
        assertEquals("acabou e foi para a esteira", 1, c.andamento.value!!.atual)
    }
    /** O recado do site no relógio e a corrida de distância fixa: antes, correndo, chegando cedo demais e com a tela em descanso. */
    private fun percurso() {
        val ida = c.plano.value.exercicios["corrida"]!!.copy(nome = "Corrida até o parque", km = .8); val recado = "alterne trote e caminhada"
        fun com(vararg i: ItemVivo) = c.mexer { a, _ -> a.copy(itens = i.toList(), atual = 0, contagem = null, descanso = null) }
        c.terminar(); c.comecar(null, false); com(ItemVivo(ItemPlano("corrida", obs = recado), ida)); nomeDaFoto = "26-corrida-primeira"; treino()
        for (t in listOf(425, 398)) { c.mexer { a, h -> a.comecar(0, null, h) }; passar(t); if (t == 425) { nomeDaFoto = "27-corrida-correndo-1"; treino() }; c.mexer { a, h -> a.terminarContagem(h) }; c.terminar(); passar(9000); c.comecar(null, false); com(ItemVivo(ItemPlano("corrida", obs = recado), ida)) }
        nomeDaFoto = "28-corrida-antes"; treino(); c.mexer { a, h -> a.comecar(0, null, h) }; passar(221); nomeDaFoto = "29-corrida-correndo"; treino(); nomeDaFoto = "30-corrida-apagada"; treino(ambiente = true)
        passar(150); c.mexer { a, h -> a.terminarContagem(h) }; val id = c.terminar()!!; foto("31-corrida-fim", true) { TelaFim(c.sessao(id)!!, c.sessoes.value, {}, {}) {} }
        c.comecar(null, false); val e = c.plano.value.exercicios; com(ItemVivo(ItemPlano("supino-inclinado", 3, desc = 90, kg = 8.0, reps = JsonPrimitive(8), obs = "conta o peso de um halter"), e["supino-inclinado"]!!)); nomeDaFoto = "32-recado"; treino()
        com(ItemVivo(ItemPlano("esteira", min = 20.0, vel = 6.5, inc = 1.0, obs = "alterne 1 min forte e 2 min leve"), e["esteira"]!!)); nomeDaFoto = "33-recado-esteira"; treino(); nomeDaFoto = "34-recado-controles"; treino(pagina = 0)
    }
    @Test fun pequeno() = todas()
    @Test @Config(qualifiers = GRANDE) fun grande() { tamanho = "g"; todas() }
}
