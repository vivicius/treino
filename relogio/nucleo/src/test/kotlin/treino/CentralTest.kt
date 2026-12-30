package treino

import kotlinx.serialization.json.*
import java.io.File
import java.nio.file.Files
import java.time.ZoneId
import kotlin.test.*

class CentralTest {
    private val pasta: File = Files.createTempDirectory("treino").toFile()
    private var hora = java.time.LocalDateTime.of(2026, 12, 30, 18, 0).atZone(ZoneId.of("-04:00")).toInstant().toEpochMilli()
    private var avisos = 0
    private fun abrir() = Central(pasta, { File(System.getProperty("semente")).readText() }, { hora }, { ZoneId.of("-04:00") }, { avisos++ })
    @AfterTest fun limpar() { pasta.deleteRecursively() }

    @Test fun `treino inteiro sobrevive a fechar o app no meio`() {
        var c = abrir(); assertEquals(3, c.plano.value.treinos.size); assertTrue(!c.envio.value.falta, "o plano de fábrica não conta como mudança")
        c.comecar("A", true); c.mexer { a, t -> a.ir(2).fazerSerie(20.0, 10.0, t) }; hora += 61_000
        c.batimento(hora, 120); c.calorias(30); hora += 61_000; c.batimento(hora, 140)

        c = abrir() // o relógio reiniciou
        val a = assertNotNull(c.andamento.value); assertEquals(1, a.feitas); assertEquals(2, a.atual)
        assertEquals(30, c.medidas().kcalTotal); assertEquals(140, c.medidas().pulso.max)
        c.medirDeNovo(); c.calorias(12); c.mexer { x, t -> x.conferir(t).fazerSerie(20.0, 9.0, t) }; hora += 60_000
        val id = assertNotNull(c.terminar()); val s = assertNotNull(c.sessao(id))
        assertEquals(listOf(10.0, 9.0), s.itens.single().series.map { it.reps }); assertEquals(42, s.kcal); assertEquals("2026-12-30", s.dia); assertEquals(130, s.fc!!.med)
        assertNull(c.andamento.value); assertEquals(setOf("2026-12"), c.sujos()); assertTrue(c.envio.value.falta)
        c.comoFoi(id, esf = 2); c.comoFoi(id, nota = " ombro ok "); assertEquals(2 to "ombro ok", c.sessao(id)!!.let { it.esf to it.nota })
        assertNull(abrir().andamento.value); assertEquals(1, abrir().sessoes.value.size)
    }

    @Test fun `treino sem nada anotado some`() { val c = abrir(); c.comecar("A", false); assertNull(c.terminar()); assertTrue(c.sujos().isEmpty()); assertNull(c.andamento.value) }

    @Test fun `treino esquecido aberto fecha na ultima serie`() {
        val c = abrir(); val ini = hora; c.comecar("A", true); hora += 60_000; c.batimento(hora, 120); c.mexer { a, t -> a.ir(2).fazerSerie(20.0, 10.0, t) }
        hora += 90 * 60_000; c.batimento(hora, 70); assertFalse(c.andamento.value!!.esquecido(hora)); hora += 31 * 60_000; assertTrue(c.andamento.value!!.esquecido(hora))
        val s = c.sessao(c.terminar()!!)!!; assertEquals(ini + 60_000, s.fim); assertEquals(120, s.fc!!.med); assertEquals(5, s.fc!!.serie.size); assertEquals(hora, s.m)
        // na esteira, vale até o tempo combinado
        c.comecar("A", false); c.mexer { a, t -> a.ir(1).comecar(300, listOf(6.0, 0.0), t) }; hora += 60 * 60_000; assertFalse(c.andamento.value!!.esquecido(hora)); hora += 66 * 60_000
        assertEquals(300, c.sessao(c.terminar()!!)!!.itens.single().series.single().seg)
    }

    @Test fun `treino livre e so cardio`() {
        val c = abrir(); c.comecar(null, false); assertTrue(c.andamento.value!!.itens.isEmpty())
        c.mexer { a, _ -> a.incluir("supino-reto", c.plano.value, c.sessoes.value) }; c.mexer { a, _ -> a.incluir("prancha", c.plano.value, c.sessoes.value) }
        assertEquals(listOf("supino-reto", "prancha"), c.andamento.value!!.itens.map { it.plano.ex }); assertEquals(1, c.andamento.value!!.atual)
        c.comecarCardio(false); assertEquals("Só esteira", c.andamento.value!!.nome); assertEquals(20.0, c.andamento.value!!.item!!.proxima(emptyList()).min)
    }

    @Test fun `comida marca, desmarca e nao perde o comentario do site`() {
        val c = abrir(); val k = chaveComida("2026-12-30", "almoco")
        c.marcarComida("almoco"); assertTrue(c.comida.value[k]!!.ok); val m = c.comida.value[k]!!.m
        c.receber("2026-12", buildJsonObject { putJsonObject("comida") { putJsonObject(k) { put("d", "2026-12-30"); put("r", "almoco"); put("ok", true); put("nota", "com salada"); put("m", m + 5) } } }, "s1")
        c.marcarComida("almoco"); assertEquals(false to "com salada", c.comida.value[k]!!.let { it.ok to it.nota }); assertEquals(m + 6, c.comida.value[k]!!.m); assertEquals(2, avisos)
    }

    @Test fun `lembrete marca sem desmarcar, no dia certo`() {
        val c = abrir(); c.marcarComida("cafe", "2026-12-30", true); c.marcarComida("cafe", "2026-12-30", true); assertTrue(c.comeu("cafe")); assertFalse(c.comeu("cafe", "2026-12-29"))
        c.marcarComida("tarde", "2026-11-30", true); assertEquals(setOf("2026-12", "2026-11"), c.sujos())
    }

    @Test fun `peso e altura no formato do site`() {
        val c = abrir(); c.anotarPeso(61.04); hora += 1000; c.anotarPeso(61.5); assertEquals(listOf(61.5), c.pesos.value.map { it.kg }); assertEquals("61.5", c.ler("2026-12")!!["corpo"]!!.jsonObject["2026-12-30"]!!.jsonObject["kg"].toString())
        c.receber("2026-11", buildJsonObject { putJsonObject("corpo") { putJsonObject("2026-11-20") { put("d", "2026-11-20"); put("kg", 60); put("m", 5) }; putJsonObject("2026-11-21") { put("del", true); put("m", 9) } } }, "s1")
        assertEquals(listOf(60.0, 61.5), c.pesos.value.map { it.kg })
        c.anotarAltura(180); assertEquals(180, c.plano.value.altura); assertEquals(setOf("2026-12", "plano"), c.sujos()); assertEquals(3, c.plano.value.treinos.size)
    }

    @Test fun `so marca como enviado o que nao mudou no meio`() {
        val c = abrir(); c.marcarComida("cafe"); val ida = c.ler("2026-12")!!; c.marcarComida("janta")
        c.enviado("2026-12", ida, "s1"); assertEquals(setOf("2026-12"), c.sujos()); c.enviado("2026-12", c.ler("2026-12")!!, "s2"); assertTrue(c.sujos().isEmpty()); assertEquals("s2", c.sha("2026-12"))
    }

    @Test fun `a proxima serie ja vem com o peso certo`() {
        val c = abrir(); fun treinar(vararg s: Pair<Double, Double>) { c.comecar("A", false); c.mexer { a, _ -> a.ir(2) }; s.forEach { (kg, r) -> hora += 100_000; c.mexer { a, t -> a.ir(2).fazerSerie(kg, r, t) } }; c.terminar(); hora += 3 * 86_400_000L - 400_000 }
        treinar(10.0 to 12.0, 12.0 to 10.0, 14.0 to 8.0); c.comecar("A", false); c.mexer { a, _ -> a.ir(2) }
        fun prox() = c.andamento.value!!.itens[2].proxima(c.sessoes.value).let { it.kg to it.reps }
        assertEquals(10.0 to 12.0, prox()); c.mexer { a, t -> a.fazerSerie(10.0, 12.0, t) }; assertEquals(12.0 to 10.0, prox(), "seguiu a escadinha da última vez")
        c.mexer { a, t -> a.fazerSerie(20.0, 6.0, t) }; assertEquals(20.0 to 8.0, prox(), "mudou a carga hoje, a próxima acompanha")
    }

    @Test fun `so alongar fica guardado mas nao conta como treino`() {
        val c = abrir(); c.comecar("A", true); c.mexer { a, t -> a.comecar(a.item!!.ex.segAlong, null, t) }; hora += 200_000; c.mexer { a, t -> a.terminarContagem(t) }
        assertNull(c.terminar()); assertTrue(c.sessoes.value.isEmpty()); assertTrue(c.sujos().isNotEmpty(), "vai para a nuvem"); assertEquals("A", proximoTreino(c.plano.value, c.sessoes.value, c.hoje())?.first)
    }
}
