package treino

import kotlinx.serialization.json.*
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class AndamentoTest {
    private val fuso = ZoneId.of("-04:00")
    private val t0 = 1_798_650_000_000L // 30/12/2026, de manhã
    private val seg = 1000L
    private val plano = Plano(J.parseToJsonElement("""{
        "exercicios": {
          "esteira": {"nome":"Esteira","tipo":"cardio","campos":["vel","inc"]}, "supino": {"nome":"Supino","tipo":"carga","passo":2.5,"maqs":["MB","MR"]},
          "barra": {"nome":"Barra fixa","tipo":"corpo"}, "prancha": {"nome":"Prancha","tipo":"tempo"} },
        "treinos": { "A": {"nome":"Treino A","cor":"azul","itens":[
          {"ex":"esteira","min":5,"vel":5.5,"inc":0}, {"ex":"supino","series":2,"reps":[8,12],"desc":90}, {"ex":"barra","series":1,"reps":5,"desc":60},
          {"ex":"prancha","series":1,"seg":30,"desc":45}, {"ex":"esteira","min":15,"vel":6,"inc":2} ]} } }""").jsonObject)
    private fun novo() = Andamento.novo("A", plano.treinos[0].second, plano, emptyList(), t0)

    @Test fun `treino inteiro, do comeco ao fim`() {
        var a = novo(); assertEquals(listOf(0, 0, 0, 0, 1), a.itens.map { it.vez }); assertEquals("MB", a.itens[1].maq)
        // esteira: 5 min, mexendo no ritmo
        a = a.comecar(300, listOf(5.5, 0.0), t0)
        a = a.mudarRitmo(listOf(5.6, 0.0), t0 + 3 * seg) // girando a coroa: ainda é o mesmo trecho
        a = a.mudarRitmo(listOf(6.0, 0.0), t0 + 4 * seg)
        a = a.mudarRitmo(listOf(9.0, 1.0), t0 + 100 * seg)
        a = a.terminarContagem(t0 + 300 * seg)
        val e = a.itens[0].series.single()
        assertEquals(300, e.seg); assertEquals(listOf(listOf(0.0, 6.0, 0.0), listOf(100.0, 9.0, 1.0)), e.trechos); assertEquals(arred((6.0 * 100 + 9.0 * 200) / 3600), e.km)
        assertEquals(1, a.atual); assertNull(a.descanso, "depois da esteira não tem pausa")

        // supino: duas séries com 90 s de pausa
        a = a.fazerSerie(40.0, 10.0, t0 + 340 * seg)
        assertEquals(1, a.atual); assertEquals(t0 + 430 * seg, a.descanso!!.fim)
        a = a.mexerDescanso(15, t0 + 350 * seg); assertEquals(t0 + 445 * seg, a.descanso!!.fim)
        assertNotNull(a.conferir(t0 + 444 * seg).descanso); a = a.conferir(t0 + 445 * seg); assertNull(a.descanso)
        a = a.fazerSerie(42.5, 8.0, t0 + 480 * seg)
        assertEquals(105, a.itens[1].series[1].desc, "guarda a pausa que aconteceu"); assertNull(a.itens[1].series[0].desc)
        assertEquals(2, a.atual, "acabou o supino, vai para a barra")

        // barra: pulou a pausa no meio
        a = a.pularDescanso(t0 + 500 * seg).fazerSerie(null, 5.0, t0 + 520 * seg)
        assertEquals(20, a.itens[2].series[0].desc); assertNull(a.itens[2].series[0].kg); assertEquals(3, a.atual)

        // prancha: 5 s para se ajeitar e o alvo é 30 s; tocou 3 s depois do alvo
        a = a.comecar(30, null, t0 + 600 * seg, preparo = 5)
        assertEquals(5, a.contagem!!.preparo(t0 + 600 * seg)); assertEquals(1, a.contagem!!.preparo(t0 + 604 * seg + 500)); assertEquals(0, a.contagem!!.preparo(t0 + 605 * seg))
        a = a.terminarContagem(t0 + 638 * seg); assertEquals(30, a.itens[3].series[0].seg); assertNull(a.descanso, "antes da esteira não tem pausa")

        // esteira do fim: encerrou o treino com ela rodando
        assertTrue(!a.acabou); a = a.comecar(900, listOf(6.0, 2.0), t0 + 700 * seg)
        val s = a.terminar(t0 + 1300 * seg, Batimentos(120, 150, 90, 15, listOf(100, 120)), 210, fuso)
        assertEquals("2026-12-30", s.dia); assertEquals(5, s.itens.size); assertEquals(600, s.itens[4].series[0].seg); assertEquals(210, s.kcal); assertTrue(s.vale)
        // o que vai para a nuvem tem tudo que o site precisa, e volta igual
        val j = JE.encodeToJsonElement(Sessao.serializer(), s).jsonObject
        assertEquals("carga", j["itens"]!!.jsonArray[1].jsonObject["tipo"]!!.jsonPrimitive.content); assertEquals("40", j["itens"]!!.jsonArray[1].jsonObject["series"]!!.jsonArray[0].jsonObject["kg"].toString())
        assertTrue("nota" !in j); assertEquals(s, J.decodeFromJsonElement(Sessao.serializer(), j))
    }

    @Test fun `corrida de distancia fixa, da saida a chegada`() {
        val p = Plano(J.parseToJsonElement("""{"exercicios":{"ida":{"nome":"Ida","tipo":"cardio","campos":["dist"],"km":1.2},"supino":{"nome":"Supino","tipo":"carga"}},"treinos":{"A":{"nome":"A","itens":[{"ex":"ida"},{"ex":"supino","series":2,"desc":90}]}}}""").jsonObject)
        var a = Andamento.novo("A", p.treinos[0].second, p, emptyList(), t0).comecar(0, null, t0 + 10 * seg)
        assertNull(a.proximoToque(t0 + 11 * seg), "correndo não vibra"); assertTrue(!a.esquecido(t0 + 3600 * seg)); assertTrue(a.esquecido(t0 + 7300 * seg))
        assertTrue(!a.terminar(a.ultimaCoisa(), null, null, fuso).vale, "corrida esquecida aberta não vira tempo de duas horas")
        a = a.pausar(t0 + 100 * seg).retomar(t0 + 130 * seg).terminarContagem(t0 + 550 * seg) // parou 30 s no sinal
        assertEquals(Serie(seg = 510, km = 1.2, t = t0 + 550 * seg), a.itens[0].series.single()); assertEquals(1, a.atual); assertNull(a.descanso)
        assertEquals(listOf(1.2, null), a.fazerSerie(20.0, 10.0, t0 + 600 * seg).terminar(t0 + 700 * seg, null, null, fuso).itens.map { it.dist })
    }

    @Test fun `mudou a pausa, as proximas series do exercicio acompanham`() {
        var a = novo().ir(1).fazerSerie(40.0, 10.0, t0).mexerDescanso(15, t0 + 5 * seg).mexerDescanso(15, t0 + 6 * seg)
        assertEquals(t0 + 120 * seg, a.descanso!!.fim); assertEquals(120, a.itens[1].plano.desc); assertEquals(60, a.itens[2].plano.desc, "os outros exercícios não mudam")
        a = a.ir(2).mexerDescanso(-15, t0 + 7 * seg); assertEquals(105, a.itens[1].plano.desc, "a pausa é do exercício que acabou de fazer")
        a = a.mexerDescanso(-600, t0 + 8 * seg); assertNull(a.descanso); assertEquals(105, a.itens[1].plano.desc, "zerar é pular só esta")
    }

    @Test fun `corrigir a ultima serie`() {
        val a = novo().ir(1).fazerSerie(40.0, 10.0, t0).pularDescanso(t0 + 50 * seg).fazerSerie(40.0, 9.0, t0 + 60 * seg)
        assertEquals(2, a.atual)
        val (b, s) = a.desfazer()!!
        assertEquals(1, b.atual); assertEquals(9.0, s.reps); assertEquals(1, b.itens[1].series.size); assertNull(b.descanso)
        val c = b.fazerSerie(40.0, 8.0, t0 + 65 * seg); assertEquals(listOf(10.0, 8.0), c.itens[1].series.map { it.reps }); assertEquals(50, c.itens[1].series[1].desc)
        assertNull(novo().desfazer())
    }

    @Test fun `parar no meio congela tudo`() {
        var a = novo().ir(1).fazerSerie(40.0, 10.0, t0 + 10 * seg).pausar(t0 + 20 * seg)
        assertEquals(20 * seg, a.ms(t0 + 500 * seg)); assertNotNull(a.conferir(t0 + 5000 * seg).descanso, "a pausa entre séries não corre parada")
        a = a.retomar(t0 + 120 * seg); assertEquals(t0 + 200 * seg, a.descanso!!.fim); assertEquals(30 * seg, a.ms(t0 + 130 * seg))
        // esteira parada também não anda
        var e = novo().comecar(300, listOf(6.0, 0.0), t0).pausar(t0 + 60 * seg)
        assertEquals(60, e.contagem!!.seg(t0 + 900 * seg)); e = e.retomar(t0 + 900 * seg); assertEquals(70, e.contagem!!.seg(t0 + 910 * seg))
        // encerrar parado: o fim é a hora em que parou
        val s = novo().ir(1).fazerSerie(40.0, 10.0, t0 + 10 * seg).pausar(t0 + 60 * seg).terminar(t0 + 999 * seg, null, null, fuso); assertEquals(t0 + 60 * seg, s.fim)
    }

    @Test fun `pular, voltar e fazer serie a mais`() {
        var a = novo().pular(); assertEquals(1, a.atual); assertTrue(a.itens[0].pulado)
        a = a.pular().pular().pular().pular(); assertTrue(a.acabou)
        a = a.ir(1); assertTrue(!a.acabou); assertEquals(1, a.atual)
        a = a.fazerSerie(20.0, 8.0, t0).fazerSerie(20.0, 8.0, t0 + 1).ir(1).fazerSerie(20.0, 6.0, t0 + 2); assertEquals(3, a.itens[1].series.size)
        assertEquals(listOf("supino"), a.terminar(t0 + 10, null, null, fuso).itens.map { it.ex }, "o que foi pulado não entra")
        assertTrue(!novo().terminar(t0 + 10, null, null, fuso).vale)
    }

    @Test fun `comentario, esforco e maquina`() {
        val a = novo().ir(1).maquina("MR").anotar(" pesado hoje ").anotar("ombro ok").esforco(1, 3)
        assertEquals("MR", a.itens[1].maq); assertEquals("pesado hoje · ombro ok", a.itens[1].nota); assertEquals(3, a.itens[1].esf); assertNull(a.esforco(1, 3).itens[1].esf)
        val s = a.fazerSerie(30.0, 10.0, t0 + 5).terminar(t0 + 10, null, null, fuso)
        assertEquals("MR", Andamento.novo("A", plano.treinos[0].second, plano, listOf(s), t0 + 99).itens[1].maq, "da próxima vez já abre na mesma máquina")
    }

    @Test fun `app fechado no meio volta do mesmo ponto`() {
        val a = novo().comecar(300, listOf(6.0, 0.0), t0).mudarRitmo(listOf(8.0, 1.0), t0 + 60 * seg)
        assertEquals(a, J.decodeFromString(Andamento.serializer(), JE.encodeToString(Andamento.serializer(), a)))
    }

    @Test fun `batimentos em medias de 15 segundos`() {
        val p = Pulso(); listOf(1L to 100, 5L to 110, 16L to 120, 50L to 150, 51L to 0, 52L to 999).forEach { (s, b) -> p.anotar(s, b) }
        assertEquals(Batimentos(120, 150, 100, 15, listOf(105, 120, 0, 150)), p.fechar()); assertNull(Pulso().fechar())
    }

    @Test fun `tocar cedo demais na esteira nao anota nada`() = assertNull(novo().comecar(300, listOf(6.0, 0.0), t0).terminarContagem(t0 + 400).let { it.contagem ?: it.itens[0].series.firstOrNull() })

    @Test fun `vibra na hora certa`() {
        fun seguir(a: Andamento, de: Long, ate: Long): List<Pair<Long, Toque>> { val l = ArrayList<Pair<Long, Toque>>(); var t = de; while (true) { val p = a.proximoToque(t) ?: break; if (p.first > ate) break; l += (p.first - t0) / 1000 to p.second; t = p.first }; return l }
        val a = novo().ir(1).fazerSerie(40.0, 10.0, t0)
        assertEquals(listOf(80L to Toque.FALTA_POUCO, 90L to Toque.ACABOU_PAUSA), seguir(a, t0, t0 + 999 * seg))
        assertEquals(listOf(95L to Toque.FALTA_POUCO, 105L to Toque.ACABOU_PAUSA), seguir(a.mexerDescanso(15, t0 + 85 * seg), t0 + 85 * seg, t0 + 999 * seg))
        assertNull(a.pausar(t0 + 5 * seg).proximoToque(t0 + 6 * seg), "parado não vibra")
        val p = novo().ir(3).comecar(30, null, t0, preparo = 5)
        assertEquals(listOf(2L to Toque.PREPARAR, 3L to Toque.PREPARAR, 4L to Toque.PREPARAR, 5L to Toque.COMECOU, 35L to Toque.CHEGOU_NO_ALVO), seguir(p, t0, t0 + 999 * seg))
        val e = novo().comecar(300, listOf(6.0, 0.0), t0); assertEquals(listOf(300L to Toque.CHEGOU_NO_ALVO), seguir(e, t0, t0 + 999 * seg))
        val r = e.pausar(t0 + 100 * seg).retomar(t0 + 160 * seg); assertEquals(listOf(360L to Toque.CHEGOU_NO_ALVO), seguir(r, t0 + 160 * seg, t0 + 999 * seg), "parou 1 minuto, avisa 1 minuto depois")
        assertNull(novo().proximoToque(t0))
    }

    private val along = Plano(J.parseToJsonElement("""{"exercicios":{"alongar":{"nome":"Alongar","tipo":"tempo","posicoes":[{"nome":"Soltar","seg":60},{"nome":"Pombo","seg":40,"lados":2,"dica":"quadril reto"}]},"supino":{"nome":"Supino"}},
        "treinos":{"A":{"nome":"A","itens":[{"ex":"alongar","series":1},{"ex":"supino","series":1,"desc":90}]}}}""").jsonObject)
    @Test fun `alongamento vibra a cada troca e termina sozinho`() {
        var a = Andamento.novo("A", along.treinos[0].second, along, emptyList(), t0); assertEquals(140, a.item!!.proxima(emptyList()).seg)
        a = a.comecar(140, null, t0, preparo = 5); val z = t0 + 5 * seg; val l = ArrayList<Pair<Long, Toque>>(); var t = t0; while (true) { val p = a.proximoToque(t) ?: break; l += (p.first - z) / 1000 to p.second; t = p.first }
        assertEquals(listOf(-3L to Toque.PREPARAR, -2L to Toque.PREPARAR, -1L to Toque.PREPARAR, 0L to Toque.COMECOU, 60L to Toque.TROCAR, 100L to Toque.TROCAR, 140L to Toque.CHEGOU_NO_ALVO), l)
        assertEquals(a, a.conferir(z + 139 * seg)); val fim = a.conferir(z + 141 * seg); assertNull(fim.contagem); assertEquals(140, fim.itens[0].series.single().seg); assertEquals(1, fim.atual); assertNull(fim.descanso, "não pede pausa")
        val s = fim.fazerSerie(20.0, 8.0, z + 200 * seg).terminar(z + 210 * seg, null, null, fuso); assertEquals(listOf(true, null), s.itens.map { it.along }); assertEquals(1, resumo(s).series); assertTrue(s.vale)
    }
    @Test fun `alongamento adiantado, em pausa e parado antes`() {
        var a = Andamento.novo("A", along.treinos[0].second, along, emptyList(), t0).comecar(140, null, t0)
        a = a.proximaPosicao(t0 + 20 * seg); assertEquals(60_000, a.contagem!!.ms(t0 + 20 * seg)) // pulou 40 s do primeiro
        assertEquals(t0 + 60 * seg to Toque.TROCAR, a.proximoToque(t0 + 20 * seg))
        a = a.pausar(t0 + 30 * seg); assertEquals(a, a.conferir(t0 + 900 * seg)); a = a.proximaPosicao(a.pausadoEm!!); a = a.retomar(t0 + 100 * seg); assertEquals(100_000, a.contagem!!.ms(t0 + 100 * seg)) // e 30 s do segundo
        val fim = a.proximaPosicao(t0 + 110 * seg); assertNull(fim.contagem); assertEquals(20 + 10 + 10, fim.itens[0].series.single().seg)
        assertNull(novoAlong().proximaPosicao(t0).contagem?.takeIf { it.pulou != 60_000L }); assertEquals(0, novoAlong().terminarContagem(t0).feitas)
    }
    private fun novoAlong() = Andamento.novo("A", along.treinos[0].second, along, emptyList(), t0).comecar(140, null, t0)
}
