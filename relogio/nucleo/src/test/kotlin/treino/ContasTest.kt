package treino

import kotlinx.serialization.json.*
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/** Os mesmos casos do site (testes/casos). Se um lado mudar de regra, o outro reclama. */
class ContasTest {
    private fun ler(f: String) = J.parseToJsonElement(File(System.getProperty("casos"), f).readText())
    private val t = ler("treino.json").jsonObject
    private val plano = Plano(t["plano"]!!.jsonObject)
    private val sessoes = t["sessoes"]!!.jsonArray.map { J.decodeFromJsonElement(Sessao.serializer(), it) }
    private fun JsonObject.txt(k: String) = (this[k] as? JsonPrimitive)?.contentOrNull
    private fun JsonObject.n(k: String) = (this[k] as? JsonPrimitive)?.doubleOrNull

    @Test fun `juntar versoes`() {
        for (c in ler("juntar.json").jsonArray.map { it.jsonObject }) {
            val nome = c.txt("nome"); val a = c["a"]!!.jsonObject; val b = c["b"]!!.jsonObject; val fica = c["fica"]
            assertEquals(canon(fica), canon(juntar(a, b)), "$nome (a+b)")
            assertEquals(canon(fica), canon(juntar(b, a)), "$nome (b+a)")
            assertEquals(canon(fica), canon(juntar(fica!!.jsonObject, a)), "$nome (de novo)")
        }
    }

    @Test fun `proximo treino`() {
        assertEquals(t.txt("proximo"), proximoTreino(plano, sessoes)?.first)
        assertEquals("A", proximoTreino(plano, emptyList())?.first)
    }

    @Test fun `ultima vez`() {
        for (u in t["ultima"]!!.jsonArray.map { it.jsonObject }) {
            val r = ultimaVez(sessoes, u.txt("ex")!!, u.txt("maq"), u.n("vez")!!.toInt())
            assertEquals(u.txt("dia"), r?.dia, "$u")
            u.txt("maqFica")?.let { assertEquals(it, r!!.maq) }
            u.n("seg")?.let { assertEquals(it.toInt(), r!!.series[0].seg) }
        }
    }

    @Test fun `sugestoes`() {
        for (s in t["sugestao"]!!.jsonArray.map { it.jsonObject }) {
            val item = J.decodeFromJsonElement(ItemPlano.serializer(), s["item"]!!); val ex = plano.exercicios[item.ex]!!
            val r = sugestao(item, ex, ultimaVez(sessoes, item.ex, s.txt("maq"), s.n("vez")?.toInt() ?: 0), s.n("i")!!.toInt()); val da = s["da"]!!.jsonObject; val nome = s.txt("nome")
            assertEquals(da.n("kg"), r.kg, nome); assertEquals(da.n("reps"), r.reps, nome); assertEquals(da.n("seg")?.toInt(), r.seg, nome); assertEquals(da.n("min"), r.min, nome)
            assertEquals(if (ex.tipo != "cardio") null else if (ex.porNivel) listOf(da.n("nivel")) else listOf(da.n("vel"), da.n("inc")), r.ritmo, nome)
        }
    }

    @Test fun `hora de subir a carga`() {
        for (s in t["sobe"]!!.jsonArray.map { it.jsonObject }) {
            val item = J.decodeFromJsonElement(ItemPlano.serializer(), s["item"]!!)
            assertEquals(s.n("da"), podeSubir(item, plano.exercicios[item.ex]!!, ultimaVez(sessoes, item.ex, s.txt("maq"))), "$s")
        }
    }

    @Test fun `resumo e recordes`() {
        val r = resumo(sessoes.first { it.ini == 1000L }); val da = t["resumo"]!!.jsonObject["da"]!!.jsonObject
        assertEquals(listOf("min", "series", "volume", "cardio", "km").map { da.n(it) }, listOf(r.min, r.series, r.volume, r.cardio, r.km).map { it.toDouble() })
        val rec = t["recordes"]!!.jsonObject
        assertEquals(rec["da"]!!.jsonArray.map { it.jsonPrimitive.content }, recordes(sessoes, J.decodeFromJsonElement(Sessao.serializer(), rec["sessao"]!!)).map { it.item.ex + "|" + (it.item.maq ?: "") })
    }

    @Test fun `semente do relogio e igual a do site e abre inteira`() {
        val p = Plano(J.parseToJsonElement(File(System.getProperty("semente")).readText()).jsonObject)
        assertEquals(listOf("A", "B", "C"), p.treinos.map { it.first }); assertEquals(4, p.refeicoes.size); assertEquals(3, p.meta)
        assertEquals((p.bruto["exercicios"] as JsonObject).size, p.exercicios.size)
        for ((_, tr) in p.treinos) for (i in tr.itens) assertNotNull(p.exercicios[i.ex])
    }

    @Test fun `batimento maximo e zonas`() {
        fun p(s: String) = Plano(J.parseToJsonElement(s).jsonObject)
        assertNull(plano.fcMaxima(2026)); assertEquals(194, p("""{"ajustes":{"nascimento":{"val":2000}}}""").fcMaxima(2026))
        assertEquals(200, p("""{"ajustes":{"nascimento":{"val":2000},"fcmax":{"val":200}}}""").fcMaxima(2026))
        assertEquals(listOf(0, 0, 1, 2, 3, 4, 5), listOf(0, 90, 100, 130, 150, 170, 190).map { zonaDe(it, 200) })
    }

    @Test fun `item estragado nao derruba o resto`() {
        val p = Plano(J.parseToJsonElement("""{"exercicios":{"a":{"nome":"A"},"b":"lixo","c":{"semNome":1}},"treinos":{"T":{"nome":"T","itens":[{"ex":"a","reps":[8,12]},{"ex":"sumiu"}]}}}""").jsonObject)
        assertEquals(setOf("a"), p.exercicios.keys); assertEquals(listOf("a"), p.treinos[0].second.itens.map { it.ex })
    }

    @Test fun `textos`() {
        assertEquals("52,5 kg × 7", serieTxt("carga", Serie(kg = 52.5, reps = 7.0), "kg")); assertEquals("3 pl × 8", serieTxt("carga", Serie(kg = 3.0, reps = 8.0), "placa"))
        assertEquals("15:05 · 1,9 km", serieTxt("cardio", Serie(seg = 905, km = 1.9), null)); assertEquals("1:02:05", relogio(3725))
    }
}
