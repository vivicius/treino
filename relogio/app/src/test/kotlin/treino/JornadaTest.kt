package io.github.vivicius.treino

import android.Manifest
import android.content.Context
import android.content.Intent
import android.os.Looper
import android.os.SystemClock
import android.os.VibratorManager
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.work.Configuration
import androidx.work.WorkManager
import com.github.takahirom.roborazzi.captureRoboImage
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import treino.*
import java.time.Duration
import kotlin.math.cos
import kotlin.math.sin

/** Sensor de mentira: responde como o relógio responderia e anota o que pediram. */
class MedidorFalso : Medidor {
    var outro = false; var falha: String? = null; var nosso = false; val pedidos = mutableListOf<String>(); var ouvir: Ouvinte? = null
    override suspend fun outroApp() = outro
    override suspend fun ligar(soCardio: Boolean, ouvir: Ouvinte): Boolean { pedidos += if (soCardio) "ligar esteira" else "ligar"; falha?.let { error(it) }; this.ouvir = ouvir; val novo = !nosso; nosso = true; return novo }
    override suspend fun pausar() { pedidos += "pausar" }
    override suspend fun retomar() { pedidos += "retomar" }
    override suspend fun descarregar() { pedidos += "descarregar" }
    override suspend fun desligar() { pedidos += "desligar"; nosso = false; ouvir = null }
}

class AppDeTeste : App() {
    val sensor = MedidorFalso()
    override fun hora() = 1_798_650_000_000 + SystemClock.elapsedRealtime() // 30/12/2026 de tarde
    override fun medidor() = sensor
    // no relógio quem prepara o WorkManager é o sistema, antes de o app abrir; no simulador, não
    override fun onCreate() { runCatching { WorkManager.initialize(this, Configuration.Builder().build()) }; super.onCreate(); shadowOf(this).grantPermissions(PERMISSAO_CORACAO, Manifest.permission.ACTIVITY_RECOGNITION, Manifest.permission.POST_NOTIFICATIONS) }
}

/** O app de verdade, do começo ao fim, com toques na tela, o tempo passando e o sensor de mentira. */
@RunWith(RobolectricTestRunner::class) @GraphicsMode(GraphicsMode.Mode.NATIVE) @Config(sdk = [36], application = AppDeTeste::class, qualifiers = PEQUENO)
class JornadaTest {
    @get:Rule val tela = createAndroidComposeRule<MainActivity>()
    private val app get() = tela.activity.application as AppDeTeste
    private val a get() = app.central.andamento.value!!

    private fun assentar() { shadowOf(Looper.getMainLooper()).idle(); tela.waitForIdle() }
    private fun passar(seg: Int) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(seg.toLong())); tela.mainClock.advanceTimeBy(1500); assentar() }
    private fun ve(t: String) = tela.onAllNodes(hasText(t, substring = true)).fetchSemanticsNodes().isNotEmpty()
    private fun rolarAte(t: String) { repeat(12) { if (tela.onAllNodes(hasText(t) and hasClickAction()).fetchSemanticsNodes().any { it.boundsInRoot.let { b -> b.height > 40 && b.center.y in 90f..330f } }) return; raiz().performTouchInput { swipeUp(startY = height * .7f, endY = height * .45f, durationMillis = 400) }; assentar() } }
    private fun tocar(t: String, rola: Boolean = false) { if (rola) rolarAte(t); assertTrue("não achei \"$t\" para tocar", ve(t)); tela.onAllNodes(hasText(t) and hasClickAction()).onFirst().performClick(); assentar() }
    private fun botao(fala: String, vezes: Int = 1) { repeat(vezes) { tela.onNode(hasContentDescription(fala) and hasClickAction()).performClick() }; assentar() }
    private fun sair() { raiz().performTouchInput { swipeRight(startX = width * .02f, endX = width * .95f) }; assentar(); passar(1) } // arrastar da beirada, como em qualquer app do relógio
    private fun raiz() = tela.onAllNodes(isRoot()).onLast()
    private fun lado(direita: Boolean) { raiz().performTouchInput { if (direita) swipeLeft(startX = width * .85f, endX = width * .15f) else swipeRight(startX = width * .3f, endX = width * .95f) }; assentar() }
    private fun numero(unid: String) { tela.onNode(hasContentDescription(unid, substring = true) and hasClickAction()).performClick(); assentar() }
    private fun coracao(bpm: Int) { app.sensor.ouvir!!.batimento(app.hora(), bpm); assentar() }
    /** A cor do anel numa fração da volta: clara no que já passou, escura no que falta. */
    private fun anelClaro(f: Double): Boolean { val b = raiz().captureToImage().asAndroidBitmap(); val g = Math.toRadians(130 + f * 280); val r = b.width / 2 - 12; return android.graphics.Color.luminance(b.getPixel((b.width / 2 + r * cos(g)).toInt(), (b.height / 2 + r * sin(g)).toInt())) > .4 }
    private fun foto(n: String) { raiz().captureRoboImage("build/telas/jornada/$n.png") }

    @Test fun `treino inteiro com toques`() {
        assertTrue(ve("Treino A")); foto("1-inicio"); treinoA()
        assertTrue(ve("Esteira")); assertEquals(listOf("ligar"), app.sensor.pedidos)
        assertEquals(TreinoService::class.java.name, shadowOf(app).nextStartedService.component!!.className)
        botao("mais", 2); tocar("Começar") // 5,5 → 6,5 km/h, de meio em meio
        assertEquals(listOf(0.0, 6.5, 0.0), a.contagem!!.trechos.last()); passar(120); coracao(131); assertTrue(ve("131")); assertTrue(ve("2:0"))
        botao("mais"); assertEquals(7.0, a.contagem!!.trechos.last()[1], 0.0); foto("2-esteira"); assertTrue("o anel anda", anelClaro(.2) && !anelClaro(.6)); passar(200); tocar("Parar")
        val i = a.itens[1].series.single(); assertTrue("esteira ${i.seg}", i.seg!! in 318..330); assertTrue("km ${i.km}", i.km!! in .56..0.64)

        assertTrue(ve("Supino reto")); assertNull(a.descanso) // da esteira vai direto, sem pausa
        numero("kg"); botao("mais", 4) // sem carga ainda: 0 → 10 kg
        tocar("Feito"); assertEquals(10.0, a.itens[2].series.single().kg!!, 0.0); assertNotNull(a.descanso); assertTrue(ve("fiz 10 kg")); foto("3-pausa")
        assertTrue(anelClaro(.8)); passar(60); assertTrue("o anel da pausa esvazia", anelClaro(.1) && !anelClaro(.6)); foto("3-pausa-fim")
        val fim = a.descanso!!.fim; botao("mais 15 segundos"); assertEquals(fim + 15_000, a.descanso!!.fim); tocar("Pular"); assertNull(a.descanso)
        tocar("Feito"); tela.onNode(hasText("fiz 10 kg", substring = true)).performClick(); assentar() // errei: corrige
        assertEquals(1, a.itens[2].series.size); numero("kg"); botao("mais"); tocar("Feito"); assertEquals(12.5, a.itens[2].series.last().kg!!, 0.0)

        lado(false); assertTrue("controles", ve("Pausar")); tocar("Pausar"); assertTrue(a.pausado); assertTrue("pausar" in app.sensor.pedidos)
        val antes = a.ms(app.hora()); passar(300); assertEquals(antes, a.ms(app.hora())); tocar("Continuar"); assertFalse(a.pausado); assertTrue("retomar" in app.sensor.pedidos)
        lado(true); lado(true); coracao(150); assertTrue("página do coração", ve("150") && ve("média")); app.sensor.ouvir!!.calorias(88); passar(2); assertTrue(ve("88")); foto("4-corpo")

        tela.activityRule.scenario.recreate(); assentar(); assertTrue("volta na mesma página do treino", ve("de treino")) // a tela foi recriada no meio
        lado(false); assertTrue(ve("fiz 12,5 kg")); lado(false); tocar("Terminar treino", rola = true); assertTrue(ve("Terminar?")); tocar("Terminar e guardar", rola = true); passar(3)
        assertNull(app.central.andamento.value); assertTrue("resumo", ve("séries")); foto("5-fim")
        val s = app.central.sessoes.value.single(); assertEquals(88, s.kcal); assertEquals(150, s.fc!!.max); assertEquals("A", s.treino); assertEquals(300, s.pausa); assertEquals("relogio", s.fonte)
        tocar("certo", rola = true); assertEquals(2, app.central.sessoes.value.single().esf); assertTrue("desligar" in app.sensor.pedidos)
        tocar("Pronto", rola = true); assertTrue("de volta ao início, agora é o B", ve("Treino B")); foto("6-inicio")
        System.getenv("NUVEM_FALSA")?.let { base -> // com a nuvem de mentira ligada, manda e confere
            app.central.marcarComida("almoco"); assertTrue(app.central.sincronizarJa(Nuvem("chave-de-teste", base))); assertFalse(app.central.envio.value.falta)
        }
    }

    /** Abre o Treino A pulando o alongamento. */
    private fun treinoA() { tocar("Treino A"); assertTrue(ve("Alongar")); tocar("pular hoje"); assertTrue(a.itens[0].pulado) }

    @Test fun `alongamento guiado troca e termina sozinho`() {
        tocar("Treino A"); foto("8-alongar"); val l = a.item!!.ex.etapas; val s = Robolectric.buildService(TreinoService::class.java, Intent(app, TreinoService::class.java)).create().startCommand(0, 1); assentar()
        val vibra = shadowOf(s.get().getSystemService(VibratorManager::class.java).defaultVibrator)
        tocar("Começar"); assertTrue("prepare", ve("prepare")); assertTrue(l[0].nome, ve(l[0].nome)); passar(6); assertTrue("diz a próxima", ve("depois: ${l[1].nome.lowercase()}")); tocar("Próxima"); assertTrue("adiantou", ve(l[1].nome) && ve("lado direito")); assertTrue("o outro lado", ve("depois: lado esquerdo")); foto("9-alongando")
        val zero = a.contagem!!.desde!! - a.contagem!!.acum; fun ate(seg: Double) { while (app.hora() < zero + seg * 1000) shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(250)); tela.mainClock.advanceTimeBy(1500); assentar() }
        ate(l[1].fim - 2.0); assertFalse(vibra.isVibrating); ate(l[1].fim + .1); assertTrue("vibra na troca", vibra.isVibrating); assertTrue(ve("lado esquerdo")); lado(false); assertTrue("explica a posição", ve(l[2].dica.drop(1).take(20))); foto("10-alongando-controles"); lado(true)
        ate(l.last().fim + 1.0); assertNull("termina sem tocar em nada", a.contagem); val feito = a.itens[0].series.single().seg!!; assertTrue("sem o que foi adiantado: $feito", feito in l.last().fim - l[0].fim..l.last().fim - l[0].fim + 12)
        assertTrue(ve("Esteira")); assertNull(a.descanso); lado(false); tocar("Terminar treino", rola = true); tocar("Terminar e guardar", rola = true); passar(3)
        assertTrue("só alongou: o A continua sendo o próximo", ve("Treino A")); assertTrue(app.central.sessoes.value.isEmpty()); assertTrue("mas fica guardado", app.central.sujos().isNotEmpty()); s.destroy()
    }

    /** O plano que viria do site, com o que o de fábrica não tem. */
    private fun doSite(m: Long, mexe: JsonObject.() -> JsonObject) { val p = app.central.plano.value.bruto; app.central.receber("plano", p.mexe(), "s$m"); assentar() }
    private fun J2(s: String) = J.parseToJsonElement(s).jsonObject

    @Test fun `corrida de distancia fixa com dois toques`() {
        doSite(1) { com("exercicios", "corrida", J2("""{"nome":"Corrida até o parque","grupo":"cardio","tipo":"cardio","campos":["dist"],"km":1.2,"m":5}""")).com("treinos", "A", J2("""{"nome":"Treino A","sub":"Peito","ordem":1,"itens":[{"ex":"corrida","obs":"vá leve"},{"ex":"supino-reto","series":3,"reps":[8,12],"desc":90}],"m":5}""")) }
        tocar("Treino A"); assertTrue(ve("1,2 km") && ve("vá leve")); tocar("Saí"); assertEquals(0, a.contagem!!.alvo); passar(60); assertTrue(ve("1:0"))
        tocar("Cheguei"); assertTrue("cedo demais: confirma", ve("Já chegou?")); tocar("Voltar", rola = true); assertNotNull(a.contagem); passar(360); tocar("Cheguei")
        val s = a.itens[0].series.single(); assertEquals(1.2, s.km!!, 0.0); assertTrue("${s.seg}", s.seg!! in 415..435); assertTrue(ve("Supino reto")); assertNull(a.descanso)
    }

    @Test fun `peso e altura sem digitar nada`() {
        tocar("Peso", rola = true); tocar("Anotar o peso", rola = true); botao("mais", 3); tocar("Guardar"); assertEquals(61.5, app.central.pesos.value.single().kg, 0.0)
        tocar("Anotar a altura", rola = true); botao("mais", 10); tocar("Guardar"); assertEquals(180, app.central.plano.value.altura); rolarAte("1,80 m"); assertTrue(ve("1,80 m")); assertTrue(ve("IMC 19, na faixa comum")); foto("7-corpo")
    }

    @Test fun `lembrete avisa, marca pelo botao e nao insiste`() {
        val nm = app.getSystemService(android.app.NotificationManager::class.java); val alarmes = shadowOf(app.getSystemService(android.app.AlarmManager::class.java))
        assertNull("sem lembrete no plano, sem alarme", alarmes.peekNextScheduledAlarm())
        val h = java.time.Instant.ofEpochMilli(app.hora()).atZone(java.time.ZoneId.systemDefault()).plusMinutes(10); val hh = "%02d:%02d".format(h.hour, h.minute)
        doSite(1) { com("refeicoes", "tarde", J2("""{"nome":"Lanche da tarde","combinado":"uma fruta","ordem":3,"aviso":"$hh","m":5}""")).com("refeicoes", "cafe", J2("""{"nome":"Café da manhã","ordem":1,"aviso":"$hh","m":5}""")) }
        val alarme = alarmes.peekNextScheduledAlarm()!!; assertTrue("daqui a 9 ou 10 min", alarme.triggerAtMs - app.hora() in 8 * 60_000L..10 * 60_000L)
        val toque = android.content.Intent(shadowOf(alarme.operation).savedIntent) // cópia: ao tocar, o alarme é trocado pelo de amanhã
        app.central.marcarComida("cafe"); val dia = app.central.hoje(); passar(600)
        LembreteReceiver().onReceive(app, toque); assentar()
        val n = nm.activeNotifications.single(); assertEquals("Lanche da tarde", n.notification.extras.getString("android.title")); assertEquals("só a que falta", "tarde", n.tag)
        assertTrue("armou o de amanhã", alarmes.peekNextScheduledAlarm()!!.triggerAtMs - app.hora() > 23 * 3600_000L)
        LembreteReceiver().onReceive(app, shadowOf(n.notification.actions.single().actionIntent).savedIntent); assentar(); assertTrue(app.central.comeu("tarde", dia)); assertTrue("o aviso some", nm.activeNotifications.isEmpty())
        LembreteReceiver().onReceive(app, toque); assentar(); assertTrue("já marcada: não insiste", nm.activeNotifications.isEmpty())
        doSite(2) { com("refeicoes", "tarde", J2("""{"nome":"Lanche da tarde","ordem":3,"m":9}""")).com("refeicoes", "cafe", J2("""{"nome":"Café da manhã","ordem":1,"m":9}""")) }; assertNull("desligou no site", alarmes.peekNextScheduledAlarm())
    }

    @Test fun `toques rapidos no mais contam todos`() {
        treinoA(); val b = tela.onNode(hasContentDescription("mais") and hasClickAction())
        repeat(4) { b.performClick() }; assentar()
        tocar("Começar"); assertEquals(7.5, a.contagem!!.trechos.last()[1], 0.0) // a ficha manda 5,5
    }

    @Test fun `outro app medindo`() {
        app.sensor.outro = true; tocar("Treino A"); assertTrue(ve("Outro app está medindo")); tocar("Só anotar", rola = true); tocar("pular hoje")
        assertFalse(a.medir); assertTrue(app.sensor.pedidos.isEmpty()); assertTrue(ve("Esteira"))
        lado(true); assertTrue("dá para medir depois", ve("Medir")); app.sensor.outro = false; tocar("Medir"); assertEquals(listOf("ligar"), app.sensor.pedidos)
        coracao(99); assertTrue(ve("99")); app.sensor.ouvir!!.parou("outro app assumiu a medição"); assentar(); assertTrue(ve("outro app assumiu"))
    }

    @Test fun `sensor sem autorizacao nao impede o treino`() {
        app.sensor.falha = "sem autorização"; treinoA(); assertTrue(ve("Esteira")); lado(true); assertTrue(ve("sem autorização"))
    }

    @Test fun `voltar com o dedo nao perde o treino`() {
        treinoA(); lado(false); assertTrue(ve("Pausar")); sair(); assertTrue("início com o treino aberto", ve("Voltar ao treino")); assertNotNull(app.central.andamento.value)
        tocar("Voltar ao treino"); assertTrue(ve("Esteira"))
        lado(false); tocar("Exercícios"); tocar("Supino reto", rola = true); assertTrue(ve("Feito") || ve("Pausar")); assertEquals(2, a.atual)
    }

    @Test fun `comida, nuvem e chave`() {
        tocar("Comida"); tocar("Almoço", rola = true); assertTrue(app.central.comida.value.values.single().ok); tela.activity.onBackPressedDispatcher.onBackPressed(); assentar(); assertTrue(ve("1 de 4"))
        fun mandar(c: String) { val r = ChaveReceiver(); r.onReceive(app, Intent().putExtra("chave", c)) }
        mandar("qualquer coisa"); assertNull(app.chave); assertFalse(app.central.envio.value.temChave)
    }

    @Test fun `servico vibra na hora e fecha treino esquecido`() {
        treinoA(); val s = Robolectric.buildService(TreinoService::class.java, Intent(app, TreinoService::class.java)).create().startCommand(0, 1); assentar()
        val n = shadowOf(s.get()).lastForegroundNotification; assertNotNull(n); assertEquals("Treino A", n.extras.getString("android.title"))
        val vibra = shadowOf(s.get().getSystemService(VibratorManager::class.java).defaultVibrator)
        app.central.mexer { x, t -> x.ir(2).fazerSerie(20.0, 10.0, t) }; assertFalse(vibra.isVibrating)
        val fim = a.descanso!!.fim; fun ate(ms: Long) { while (fim - app.hora() > ms) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(250)) }; assentar() }
        ate(11_000); assertNull("cedo demais", vibra.pattern); ate(9_900); assertTrue("faltam 10 s", vibra.isVibrating || vibra.milliseconds == 70L || vibra.pattern != null)
        ate(-100); assertTrue("acabou a pausa", vibra.isVibrating); assertNull(a.descanso)
        passar(2 * 3600 + 60); assertNull("esquecido fecha sozinho", app.central.andamento.value); assertEquals(1, app.central.sessoes.value.size); assertTrue("fora das telas do treino", ve("Treino B"))
        assertTrue(shadowOf(s.get()).isStoppedBySelf); s.destroy()
    }
}
