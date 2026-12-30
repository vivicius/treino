package treino

import kotlinx.serialization.json.*
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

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
        assertEquals(listOf("A", "B", "C"), p.treinos.map { it.first }); assertEquals(4, p.refeicoes.size); assertEquals(3, p.metaEm("2027-01-01"))
        assertEquals((p.bruto["exercicios"] as JsonObject).size, p.exercicios.size)
        for ((_, tr) in p.treinos) for (i in tr.itens) assertNotNull(p.exercicios[i.ex])
    }

    /* o que muda sozinho com a data: os mesmos casos do site, em datas.json */
    private val d = ler("datas.json").jsonObject; private val datado = Plano(d["plano"]!!.jsonObject)
    private fun JsonObject.lista(k: String) = this[k]!!.jsonArray.map { it.jsonObject }

    @Test fun `metas, treinos e exercicios de cada dia`() {
        for ((dia, meta) in d["metas"]!!.jsonObject) assertEquals(meta.jsonPrimitive.int, datado.metaEm(dia), dia)
        val s = d["sessoes"]!!.jsonArray.map { J.decodeFromJsonElement(Sessao.serializer(), it) }
        for (c in d.lista("proximo")) assertEquals(c.txt("da"), proximoTreino(datado, s.take(c.n("sessoes")!!.toInt()), c.txt("dia"))?.first, "$c")
        for (c in d.lista("itens")) assertEquals(c["da"]!!.jsonArray.map { it.jsonArray[0].jsonPrimitive.content to it.jsonArray[1].jsonPrimitive.intOrNull }, datado.treinosEm(c.txt("dia")!!).first { it.first == c.txt("treino") }.second.itens.map { it.ex to it.series }, "$c")
    }
    @Test fun `percurso, a marca e o menor tempo`() {
        val p = d["percurso"]!!.jsonObject; val antes = p["antes"]!!.jsonArray.map { J.decodeFromJsonElement(Sessao.serializer(), it) }
        for (c in p.lista("casos")) assertEquals(c.n("antes")?.toInt(), recordes(antes, Sessao(ini = 9, itens = listOf(ItemFeito("ida", "Ida", "cardio", dist = c.n("dist"), series = listOf(Serie(seg = c.n("seg")!!.toInt(), km = c.n("dist"))))))).firstOrNull()?.antes?.seg, c.txt("nome"))
        assertEquals("1,2 km", kmTxt(1.2)); assertEquals("400 m", kmTxt(.4)); assertEquals("7:30 por km", ritmoTxt(Serie(seg = 360, km = .8)))
    }
    @Test fun `imc e pesos`() {
        val c = d["corpo"]!!.jsonObject; for (x in c["imc"]!!.jsonArray.map { it.jsonArray }) assertEquals(x[2].jsonPrimitive.doubleOrNull, imc(x[0].jsonPrimitive.doubleOrNull, x[1].jsonPrimitive.intOrNull), "$x")
        assertEquals(c["ordem"]!!.jsonArray.map { it.jsonPrimitive.double }, pesosDe(listOf(buildJsonObject { put("corpo", c["pesos"]!!) })).map { it.kg })
    }
    @Test fun `hora dos lembretes`() {
        val l = d["lembretes"]!!.jsonObject; val p = Plano(buildJsonObject { put("refeicoes", l["refeicoes"]!!) }); val z = java.time.ZoneId.of("-04:00")
        assertEquals(l["da"]!!.jsonArray.map { it.jsonArray[0].jsonPrimitive.content to it.jsonArray[1].jsonPrimitive.int }, p.lembretes)
        fun em(t: String) = java.time.LocalDateTime.parse(t).atZone(z).toInstant().toEpochMilli()
        assertEquals(em("2027-03-02T08:00") to listOf("cafe"), proximoLembrete(p, em("2027-03-02T07:59"), z)); assertEquals(em("2027-03-02T16:30") to listOf("tarde"), proximoLembrete(p, em("2027-03-02T08:00"), z))
        assertEquals(em("2027-03-03T08:00") to listOf("cafe"), proximoLembrete(p, em("2027-03-02T20:00"), z)); assertNull(proximoLembrete(plano, 0, z)); assertTrue(Plano(J.parseToJsonElement("""{"refeicoes":{"a":{"nome":"A","aviso":"25:00"},"b":{"nome":"B","aviso":""}}}""").jsonObject).lembretes.isEmpty())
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

    /* os mesmos casos do site, em alongar.json */
    @Test fun `alongamento, igual ao site`() {
        val g = ler("alongar.json").jsonObject; val p = Plano(g); val ex = p.exercicios["alongar"]!!; val s = g["sessoes"]!!.jsonArray.map { J.decodeFromJsonElement(Sessao.serializer(), it) to it.jsonObject.txt("id")!! }
        assertEquals(g["etapas"]!!.jsonArray.map { e -> e.jsonArray.map { it.jsonPrimitive.content } }, ex.etapas.map { listOf(it.nome, it.lado, "${it.ini}", "${it.fim}") }); assertEquals(250, sugestao(ItemPlano("alongar", seg = 30), ex, null).seg)
        for ((x, id) in s) { assertEquals(g["vale"]!!.jsonObject[id]!!.jsonPrimitive.boolean, x.vale, id); assertTrue(x.temAlgo); assertEquals(g["resumo"]!!.jsonObject[id]!!.jsonArray[0].jsonPrimitive.int, resumo(x).series, id) }
        assertTrue(recordes(s.map { it.first }, s[1].first).isEmpty())
        for ((dia, n) in d["sobras"]!!.jsonObject) assertEquals((n as JsonPrimitive).intOrNull, datado.sobraEm(dia), dia)
    }
}
