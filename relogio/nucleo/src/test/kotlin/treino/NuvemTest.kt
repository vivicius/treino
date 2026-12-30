package treino

import com.sun.net.httpserver.HttpServer
import kotlinx.serialization.json.*
import java.net.InetSocketAddress
import java.util.Base64
import kotlin.test.AfterTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

/** Uma nuvem de mentira neste PC, com as mesmas recusas do GitHub. */
class NuvemTest {
    private val arqs = LinkedHashMap<String, Pair<String, String>>() // nome → (sha, texto)
    private var n = 0; private var gravadas = 0; private var antesDeGravar: (() -> Unit)? = null
    private fun por(nome: String, txt: String) { arqs[nome] = "v${++n}" to txt }
    private val srv = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
        createContext("/repos/vivicius/rede-afinidades-dados/contents/treino") { x ->
            val nome = x.requestURI.path.substringAfter("/treino").trimStart('/')
            fun resp(cod: Int, s: String) { val b = s.toByteArray(); x.sendResponseHeaders(cod, b.size.toLong()); x.responseBody.use { it.write(b) } }
            if (x.requestHeaders.getFirst("Authorization") != "Bearer boa") return@createContext resp(401, "{}")
            if (x.requestMethod == "PUT") {
                antesDeGravar?.let { antesDeGravar = null; it() }
                val o = J.parseToJsonElement(x.requestBody.readBytes().decodeToString()).jsonObject; val sha = o["sha"]?.jsonPrimitive?.content
                if (sha != arqs[nome]?.first) return@createContext resp(if (sha == null) 422 else 409, "{}")
                por(nome, Base64.getDecoder().decode(o["content"]!!.jsonPrimitive.content).decodeToString()); gravadas++
                return@createContext resp(201, """{"content":{"sha":"${arqs[nome]!!.first}"}}""")
            }
            if (nome.isEmpty()) return@createContext if (arqs.isEmpty()) resp(404, "{}") else resp(200, arqs.entries.joinToString(",", "[", "]") { """{"name":"${it.key}","sha":"${it.value.first}"}""" })
            val a = arqs[nome] ?: return@createContext resp(404, "{}")
            resp(200, """{"sha":"${a.first}","content":"${Base64.getMimeEncoder().encodeToString(a.second.toByteArray()).replace("\r\n", "\\n")}"}""")
        }
        start()
    }
    @AfterTest fun fim() = srv.stop(0)

    private class Memoria : Guarda {
        val arqs = HashMap<String, JsonObject>(); val shas = HashMap<String, String>(); val suj = HashSet<String>()
        fun mudar(nome: String, f: (JsonObject) -> JsonObject) { arqs[nome] = f(arqs[nome] ?: JsonObject(emptyMap())); suj += nome }
        override fun ler(nome: String) = arqs[nome]
        override fun sha(nome: String) = shas[nome]
        override fun sujos() = suj.toSet()
        override fun receber(nome: String, dados: JsonObject, sha: String) { val j = juntar(arqs[nome], dados); arqs[nome] = j; shas[nome] = sha; if (canon(j) == canon(dados)) suj -= nome else suj += nome }
        override fun enviado(nome: String, dados: JsonObject, sha: String) { shas[nome] = sha; if (arqs[nome] == dados) suj -= nome }
    }
    private fun sessao(m: Long, kcal: Int) = buildJsonObject { put("m", m); put("kcal", kcal); put("nota", "agachei até o chão ✓") }
    private fun nuvem(chave: String = "boa") = Nuvem(chave, "http://127.0.0.1:${srv.address.port}")

    @Test fun `primeira vez cria a pasta e o segundo aparelho recebe`() {
        val a = Memoria(); a.mudar("plano") { it.com("treinos", "A", sessao(0, 1)) }; a.mudar("2026-12") { it.com("sessoes", "s1", sessao(5, 300)) }
        sincronizar(a, nuvem(), setOf("plano", "2026-12", "2026-11")); assertEquals(setOf("plano.json", "2026-12.json"), arqs.keys); assertTrue(a.suj.isEmpty())
        val b = Memoria(); sincronizar(b, nuvem(), setOf("plano", "2026-12")); assertEquals(a.arqs.mapValues { canon(it.value) }, b.arqs.mapValues { canon(it.value) })
        val antes = gravadas; sincronizar(a, nuvem(), setOf("plano", "2026-12")); sincronizar(b, nuvem(), setOf("plano")); assertEquals(antes, gravadas, "sem mudança não grava nada")
    }

    @Test fun `os dois mexeram sem internet e nada se perde`() {
        val a = Memoria(); val b = Memoria(); a.mudar("2026-12") { it.com("sessoes", "s1", sessao(5, 300)) }; sincronizar(a, nuvem(), emptySet()); sincronizar(b, nuvem(), setOf("2026-12"))
        a.mudar("2026-12") { it.com("sessoes", "s2", sessao(9, 222)) }; b.mudar("2026-12") { it.com("sessoes", "s1", sessao(10, 111)).com("comida", "d_cafe", sessao(10, 0)) }
        sincronizar(b, nuvem(), emptySet()); sincronizar(a, nuvem(), emptySet()); sincronizar(b, nuvem(), setOf("2026-12"))
        assertEquals(canon(a.arqs["2026-12"]), canon(b.arqs["2026-12"]))
        val s = a.arqs["2026-12"]!!["sessoes"]!!.jsonObject; assertEquals(setOf("s1", "s2"), s.keys); assertEquals("111", s["s1"]!!.jsonObject["kcal"].toString())
    }

    @Test fun `alguem grava bem no meio do envio`() {
        val a = Memoria(); a.mudar("2026-12") { it.com("sessoes", "s1", sessao(5, 300)) }; sincronizar(a, nuvem(), emptySet())
        a.mudar("2026-12") { it.com("sessoes", "s2", sessao(9, 222)) }
        antesDeGravar = { por("2026-12.json", J.parseToJsonElement(arqs["2026-12.json"]!!.second).jsonObject.com("comida", "x", sessao(7, 7)).toString()) }
        sincronizar(a, nuvem(), emptySet())
        val f = J.parseToJsonElement(arqs["2026-12.json"]!!.second).jsonObject; assertEquals(2, f["sessoes"]!!.jsonObject.size); assertEquals(1, f["comida"]!!.jsonObject.size); assertTrue(a.suj.isEmpty())
    }

    @Test fun `chave errada avisa e nao perde nada`() {
        val a = Memoria(); a.mudar("2026-12") { it.com("sessoes", "s1", sessao(5, 300)) }
        assertFailsWith<ChaveRecusada> { sincronizar(a, nuvem("ruim"), emptySet()) }; assertEquals(setOf("2026-12"), a.suj)
    }
}
