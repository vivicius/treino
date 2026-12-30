package io.github.vivicius.treino

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.*
import androidx.wear.compose.foundation.requestFocusOnHierarchyActive
import androidx.wear.compose.material3.*
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import kotlinx.coroutines.delay
import kotlin.math.abs

/* Fundo preto, impresso claro (Archivo Narrow), caneta azul (Caveat) para o que foi feito, lápis vermelho para
   recado do app. O botão principal é a cartolina do treino, a mesma cor da ficha no site. */
object Cor {
    val tinta = Color(0xFFECE5D8); val apagada = Color(0xFFB4AA99); val linha = Color(0xFF3A352E); val papel = Color(0xFF24211D)
    val caneta = Color(0xFFA9C4FF); val lapis = Color(0xFFFF9A85); val ok = Color(0xFF7FD09C); val escura = Color(0xFF2B2722)
    fun cartolina(n: String?) = Color(when (n) { "azul" -> 0xFFB9D3E6; "rosa" -> 0xFFF0C2C4; "verde" -> 0xFFC4DDB6; "laranja" -> 0xFFF4C9A3; "lilas" -> 0xFFD6C9E8; else -> 0xFFF3DD8B })
}

@OptIn(ExperimentalTextApi::class)
private fun familia(id: Int) = FontFamily(listOf(400, 600, 700).map { Font(id, FontWeight(it), variationSettings = FontVariation.Settings(FontVariation.weight(it))) })
val Impresso = familia(R.font.archivo_narrow)
val Mao = familia(R.font.caveat)

@Composable
fun Tema(conteudo: @Composable () -> Unit) = MaterialTheme(
    colorScheme = ColorScheme(
        primary = Cor.cartolina(null), onPrimary = Cor.escura, primaryContainer = Cor.papel, onPrimaryContainer = Cor.tinta, background = Color.Black, onBackground = Cor.tinta,
        surfaceContainerLow = Cor.papel, surfaceContainer = Cor.papel, surfaceContainerHigh = Cor.linha, onSurface = Cor.tinta, onSurfaceVariant = Cor.apagada, outline = Cor.apagada, outlineVariant = Cor.linha,
        error = Cor.lapis, onError = Cor.escura,
    ),
    typography = Typography(defaultFontFamily = Impresso), content = conteudo,
)

/* ---------- letras ---------- */
/** Tamanho em dp: número grande não estoura a tela quando a letra do relógio está aumentada. */
@Composable fun Dp.fixo() = with(LocalDensity.current) { toSp() }

@Composable
fun Letra(t: String, tam: Dp, m: Modifier = Modifier, cor: Color = Cor.tinta, peso: Int = 400, linhas: Int = 1, fonte: FontFamily = Impresso) =
    Text(t, m, color = cor, textAlign = TextAlign.Center, maxLines = linhas, overflow = TextOverflow.Ellipsis,
        style = TextStyle(fontFamily = fonte, fontWeight = FontWeight(peso), fontSize = tam.fixo(), lineHeight = (tam * 1.1f).fixo(), lineHeightStyle = JUSTA, fontFeatureSettings = "tnum"))
/** Sem a folga que a fonte traz embutida (35% da altura na Archivo Narrow): na tela redonda cada linha conta. */
private val JUSTA = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.Both, LineHeightStyle.Mode.Tight)
/* estas crescem com o tamanho de letra escolhido no relógio */
private val DE_LISTA = TextStyle(fontFamily = Impresso, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, lineHeight = 20.sp)
private val MIUDA = TextStyle(fontFamily = Impresso, fontSize = 15.sp, lineHeight = 17.sp)

@Composable
fun AMao(t: String, tam: Dp, m: Modifier = Modifier, cor: Color = Cor.caneta) = Letra(t, tam, m, cor, 700, fonte = Mao)

/* ---------- desenhos, os mesmos do site ---------- */
private val D = mapOf(
    "haltere" to "M3 9.6v4.8M6.2 7v10M6.2 12.1c4 .2 8-.2 11.6 0M17.8 7v10M21 9.6v4.8",
    "maca" to "M12 8.2c-2.6-1.9-6.7-1-6.7 4 0 4.4 3 8.3 5 8.3.7 0 1.1-.4 1.7-.4s1 .4 1.7.4c2 0 5-3.900 5-8.300 0-5-4.100-5.900-6.700-4zM12 8.200c-.1-2.100.8-3.700 2.700-4.600",
    "coracao" to "M12 19.700C5.500 15 3.700 11.800 3.700 8.900c0-2.600 2-4.300 4.100-4.300 1.900 0 3.400 1.200 4.200 3 .8-1.800 2.300-3 4.200-3 2.100 0 4.100 1.700 4.100 4.300 0 2.900-1.800 6.100-8.300 10.800z",
    "lapis" to "M4.300 19.700l1.100-4.200L16.200 4.700c.6-.6 1.500-.6 2.100 0l1 1c.6.6.6 1.500 0 2.100L8.500 18.600zM14.300 6.600l3.100 3.100",
    "x" to "M6.200 6.400c3.700 3.500 7.700 7.500 11.500 11.300M17.800 6.200C14 9.800 9.900 14 6.200 17.800",
    "mais" to "M12 5c.1 4.600-.1 9.300 0 14M5 12c4.700.1 9.300-.1 14 0", "menos" to "M5 12c4.700.1 9.300-.1 14 0",
    "lista" to "M5 6.200h14M5 11h14M5 15.800h8", "pausa" to "M9 6c.1 4-.1 8 0 12M15 6c-.1 4 .1 8 0 12", "seguir" to "M8.500 5.600c3.700 2 6.800 4.100 9.500 6.400-2.700 2.300-5.800 4.400-9.500 6.400z",
    "visto" to "M5 13c1.900 1.400 3.300 3 4.300 5C11.500 12.500 15 8 20 5", "voltar" to "M8.500 5.500 4.500 9.500l4.200 4M5 9.600c5-.5 9.600-.3 11.700 1.300 2.700 2 2.600 5.800.2 7.600-1.300 1-3 1.200-5.400 1.100",
    "voz" to "M12 4c1.500 0 2.600 1.100 2.600 2.600v4.800c0 1.500-1.100 2.600-2.600 2.600s-2.600-1.100-2.600-2.600V6.600C9.400 5.100 10.500 4 12 4zM6.500 11.500c.2 3.200 2.500 5.200 5.500 5.200s5.300-2 5.500-5.200M12 16.900V20",
    "pular" to "M6 6c3.300 1.800 6 3.700 8.300 6C12 14.300 9.300 16.200 6 18zM17.500 6c.1 4-.1 8 0 12", "troca" to "M5 8.500h12.500M14.500 5.200l3.300 3.300-3.300 3.200M19 15.500H6.500M9.500 12.300l-3.300 3.200 3.300 3.300",
    "nuvem" to "M7.500 18.200c-2.500 0-4.200-1.600-4.200-3.800 0-2 1.500-3.600 3.600-3.700.4-2.900 2.500-4.900 5.300-4.900 2.700 0 4.700 1.800 5.200 4.400 2 .2 3.400 1.800 3.400 3.900 0 2.400-1.700 4.100-4.100 4.100z",
    "balanca" to "M5.200 5.200c4.500-.3 9.100-.3 13.600 0 .4 4.500.4 9 0 13.600-4.500.3-9.100.3-13.600 0-.4-4.600-.4-9.100 0-13.600zM8.500 10.800c2-1.800 5-1.800 7 0M12 12.400l1.200-2.400",
    "altura" to "M12 4c.1 5.300-.1 10.700 0 16M9 6.800 12 4l3 2.800M9 17.200l3 2.800 3-2.800",
    "sino" to "M6.200 16.600c1.200-1.300 1.300-2.800 1.400-5 .1-3 1.900-4.900 4.400-4.900s4.300 1.900 4.400 4.900c.1 2.200.2 3.700 1.400 5-3.900.5-7.700.5-11.600 0zM10.300 19c.9 1 2.500 1 3.400 0M12 4.600v2",
    "parar" to "M6.500 6.600c3.700-.2 7.300-.2 11 0 .2 3.700.2 7.200 0 10.900-3.700.2-7.300.2-11 0-.2-3.700-.2-7.200 0-10.900z",
    "esteira" to "M3.500 18.500c5.500-.6 11-1.200 16-2.700M8 13.200l3.200-3.600 3.300 1.800 1.300 3.400M11.200 9.600 8.600 8.300M19.500 15.800 18 6.500h2.500M12.600 5.900c0 .1 0 .1.1.1",
)
private val feitos = HashMap<String, ImageVector>()
fun desenho(nome: String) = feitos.getOrPut(nome) {
    ImageVector.Builder(nome, 24.dp, 24.dp, 24f, 24f).addPath(PathParser().parsePathString(D.getValue(nome)).toNodes(), stroke = SolidColor(Color.White), strokeLineWidth = 1.9f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round).build()
}
@Composable fun Desenho(nome: String, tam: Dp = 22.dp, cor: Color = LocalContentColor.current, fala: String? = null) = Icon(desenho(nome), fala, Modifier.size(tam), tint = cor)

/** Risquinhos de contagem: feitos a caneta, o que falta impresso claro. O quinto corta os outros quatro. */
@Composable
fun Riscos(n: Int, meta: Int, alto: Dp = 18.dp, m: Modifier = Modifier) {
    val total = maxOf(n, meta); if (total == 0 || total > 15) { if (total > 0) Letra("$n de $meta", alto * .8f, m, Cor.caneta); return }
    val largo = 4 + (0 until total).sumOf { if (it % 5 == 4) 6 else 7 }.toInt()
    Canvas(m.size(alto * largo / 26f, alto).semantics { contentDescription = "$n de $meta" }) {
        val e = size.height / 26f; val torto = floatArrayOf(0f, .8f, -.6f, .4f); var x = 4f
        for (i in 0 until total) {
            val feito = i < n; val p = Path(); val c = i % 5
            if (c == 4) { p.moveTo((x - 28) * e, 20 * e); p.lineTo((x - 1) * e, 5 * e); x += 6 }
            else { p.moveTo((x + torto[c]) * e, 4 * e); p.cubicTo((x + .6f) * e, 10.4f * e, (x - .6f) * e, 18.2f * e, (x - torto[c]) * e, 23 * e); x += 7 }
            drawPath(p, if (feito) Cor.caneta else Cor.apagada.copy(alpha = .45f), style = Stroke((if (feito) 2.7f else 1.7f) * e, cap = StrokeCap.Round))
        }
    }
}

/** Caixinha de marcar feita à mão. */
@Composable
fun Caixinha(ok: Boolean, tam: Dp = 26.dp) = Canvas(Modifier.size(tam)) {
    val e = size.width / 26f; fun p(d: String) = PathParser().parsePathString(d).toPath().apply { transform(Matrix().apply { scale(e, e) }) }
    drawPath(p("M4.200 7.300c4.800-.7 9.800-.6 14.700-.2.4 4.900.3 9.800-.2 14.800-4.900.5-9.600.4-14.400-.1-.4-4.800-.5-9.700-.1-14.500z"), Cor.apagada, style = Stroke(1.600f * e, cap = StrokeCap.Round, join = StrokeJoin.Round))
    if (ok) drawPath(p("M7 14.600c1.700 1.100 3 2.600 4 4.500C13.300 13 17 7.600 23.200 3.200"), Cor.caneta, style = Stroke(3.200f * e, cap = StrokeCap.Round, join = StrokeJoin.Round))
}

/* ---------- botões ---------- */
@Composable
fun Redondo(nome: String, fala: String, m: Modifier = Modifier, clique: () -> Unit) = Box(
    m.size(44.dp, 52.dp).clip(CircleShape).clickable(remember { MutableInteractionSource() }, ripple(), onClickLabel = fala, onClick = clique).semantics { contentDescription = fala }, Alignment.Center,
) { Desenho(nome, 26.dp, Cor.tinta) }

/** O botão da borda de baixo, na cor da cartolina do treino. */
@Composable
fun BoxScope.Principal(texto: String, cor: Color, clique: () -> Unit) = EdgeButton(clique, Modifier.align(Alignment.BottomCenter), EdgeButtonSize.Small, colors = ButtonDefaults.buttonColors(cor, Cor.escura)) { Letra(texto, 19.dp, cor = Cor.escura, peso = 600) }

/** Anel em volta da tela, aberto embaixo para o botão. Desenhado aqui: o da biblioteca guarda só o primeiro valor quando recebe um número comum. */
@Composable
fun Anel(fracao: Float, cor: Color) = Canvas(Modifier.fillMaxSize().padding(6.dp)) {
    val g = 6.dp.toPx(); val traco = Stroke(g, cap = StrokeCap.Round); val anda = fracao.coerceIn(0f, 1f) * 280f
    val vao = if (anda > 0) Math.toDegrees(2.1 * g / (size.minDimension / 2)).toFloat() else 0f // respiro entre o que já foi e o que falta
    if (280f - anda > vao) drawArc(Cor.linha, 130f + anda + vao, 280f - anda - vao, false, style = traco)
    if (anda > 0) drawArc(cor, 130f, anda, false, style = traco)
}

/** A hora no alto e, medindo, os batimentos. */
@Composable
fun Topo(bpm: Int = 0) = TimeText { hora ->
    curvedText(hora, fontFamily = Impresso, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, color = Cor.apagada)
    if (bpm > 0) curvedText("   ♥ $bpm", fontFamily = Impresso, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, color = Cor.lapis)
}

/* ---------- lista que acompanha a curva da tela ---------- */
private val LocalForma = staticCompositionLocalOf<TransformationSpec> { error("fora de uma Lista") }

@Composable
fun Lista(botao: (@Composable BoxScope.() -> Unit)? = null, topo: (@Composable () -> Unit)? = null, conteudo: TransformingLazyColumnScope.() -> Unit) {
    val estado = rememberTransformingLazyColumnState()
    CompositionLocalProvider(LocalForma provides rememberTransformationSpec()) {
        val dentro: @Composable BoxScope.(PaddingValues) -> Unit = { p -> TransformingLazyColumn(Modifier.fillMaxSize(), estado, p, content = conteudo) }
        if (botao != null) ScreenScaffold(estado, edgeButton = botao, timeText = topo, content = dentro) else ScreenScaffold(estado, timeText = topo, content = dentro)
    }
}
@Composable
fun TransformingLazyColumnItemScope.Opcao(texto: String, sub: String? = null, icone: String? = null, cor: Color? = null, depois: (@Composable RowScope.() -> Unit)? = null, clique: () -> Unit) {
    val f = LocalForma.current; val frente = if (cor != null) Cor.escura else Cor.tinta
    Button(clique, Modifier.fillMaxWidth().transformedHeight(this, f), transformation = SurfaceTransformation(f), colors = ButtonDefaults.buttonColors(cor ?: Cor.papel, frente), contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp)) {
        if (icone != null) { Desenho(icone, 24.dp, frente); Spacer(Modifier.width(10.dp)) }
        Column(Modifier.weight(1f)) {
            Text(texto, color = frente, maxLines = 2, overflow = TextOverflow.Ellipsis, style = DE_LISTA)
            if (sub != null) Text(sub, color = if (cor != null) Cor.escura.copy(alpha = .8f) else Cor.apagada, maxLines = 3, overflow = TextOverflow.Ellipsis, style = MIUDA)
        }
        if (depois != null) { Spacer(Modifier.width(8.dp)); depois() }
    }
}
@Composable fun TransformingLazyColumnItemScope.Titulo(t: String) { val f = LocalForma.current; ListHeader(Modifier.fillMaxWidth().transformedHeight(this, f), transformation = SurfaceTransformation(f)) { Text(t, textAlign = TextAlign.Center, style = DE_LISTA) } }
@Composable fun TransformingLazyColumnItemScope.Recado(t: String, cor: Color = Cor.apagada) { val f = LocalForma.current; Text(t, Modifier.fillMaxWidth().transformedHeight(this, f).padding(horizontal = 14.dp, vertical = 4.dp), color = cor, textAlign = TextAlign.Center, style = MIUDA) }

/* ---------- tempo e coroa ---------- */
/** A hora, mudando junto com o segundo da contagem que está na tela. */
@Composable
fun agoraVivo(relogio: () -> Long, base: Long, parado: Boolean, minuto: Int = 0): Long {
    var t by remember { mutableLongStateOf(relogio()) }
    LaunchedEffect(base, parado, minuto) { t = relogio(); while (!parado) { delay(1001 - Math.floorMod(relogio() - base, 1000L)); t = relogio() } }
    return t
}

/** Passar o dedo na borda (ou girar a coroa) muda o número que está marcado. */
@Composable
fun Modifier.coroa(passo: (Int) -> Unit): Modifier {
    val ctx = LocalContext.current; val dentes = remember { ctx.packageManager.hasSystemFeature("android.hardware.rotaryencoder.lowres") }
    val atual by rememberUpdatedState(passo); val soma = remember { floatArrayOf(0f) }
    return onRotaryScrollEvent { e ->
        val v = e.verticalScrollPixels
        if (dentes) { if (v != 0f) atual(if (v > 0) 1 else -1) } else { soma[0] += v; while (abs(soma[0]) >= 48f) { val s = if (soma[0] > 0) 1 else -1; soma[0] -= s * 48f; atual(s) } }
        true
    }.requestFocusOnHierarchyActive().focusable()
}
