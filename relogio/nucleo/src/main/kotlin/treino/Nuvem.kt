package treino

import kotlinx.serialization.json.*
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.util.Base64

class ChaveRecusada(cod: Int) : IOException("chave recusada ($cod)")

/** Fala com o repositório privado de dados (pasta treino/). O mesmo caminho do site: site/nuvem.js. */
class Nuvem(private val chave: String, private val base: String = "https://api.github.com", private val repo: String = "vivicius/rede-afinidades-dados") {
    class Baixado(val dados: JsonObject, val sha: String)

    private fun pedir(metodo: String, arquivo: String, corpo: String? = null): Pair<Int, String> {
        val c = URI("$base/repos/$repo/contents/treino${if (arquivo.isEmpty()) "" else "/$arquivo"}").toURL().openConnection() as HttpURLConnection
        try {
            c.requestMethod = metodo; c.connectTimeout = 15000; c.readTimeout = 25000; c.useCaches = false
            c.setRequestProperty("Authorization", "Bearer $chave"); c.setRequestProperty("Accept", "application/vnd.github+json"); c.setRequestProperty("User-Agent", "treino-relogio")
            if (corpo != null) { c.doOutput = true; c.setRequestProperty("Content-Type", "application/json"); c.outputStream.use { it.write(corpo.toByteArray()) } }
            val cod = c.responseCode
            if (cod == 401 || cod == 403) throw ChaveRecusada(cod)
            return cod to (if (cod < 400) c.inputStream else c.errorStream)?.use { it.readBytes().decodeToString() }.orEmpty()
        } finally { c.disconnect() }
    }

    /** Nome do arquivo e versão (sha) de tudo que está na pasta. Pasta que ainda não existe = vazia. */
    fun listar(): Map<String, String> {
        val (cod, txt) = pedir("GET", ""); if (cod == 404) return emptyMap(); if (cod != 200) throw IOException("GitHub $cod")
        return (J.parseToJsonElement(txt) as JsonArray).associate { it.jsonObject["name"]!!.jsonPrimitive.content to it.jsonObject["sha"]!!.jsonPrimitive.content }
    }
    fun ler(arquivo: String): Baixado {
        val (cod, txt) = pedir("GET", arquivo); if (cod != 200) throw IOException("GitHub $cod")
        val o = J.parseToJsonElement(txt).jsonObject
        val dados = Base64.getMimeDecoder().decode(o["content"]!!.jsonPrimitive.content).decodeToString()
        return Baixado(J.parseToJsonElement(dados).jsonObject, o["sha"]!!.jsonPrimitive.content)
    }
    /** Devolve a versão nova, ou nulo se alguém gravou no meio (aí é ler de novo e juntar). */
    fun gravar(arquivo: String, dados: JsonObject, sha: String?): String? {
        val corpo = buildJsonObject {
            put("message", "treino: relógio"); put("content", Base64.getEncoder().encodeToString(dados.toString().toByteArray())); if (sha != null) put("sha", sha)
        }
        val (cod, txt) = pedir("PUT", arquivo, corpo.toString())
        if (cod == 409 || cod == 422) return null
        if (cod == 404) throw ChaveRecusada(cod) // é assim que o GitHub esconde o que é privado
        if (cod !in 200..201) throw IOException("envio $cod")
        return J.parseToJsonElement(txt).jsonObject["content"]!!.jsonObject["sha"]!!.jsonPrimitive.content
    }
}

/** Onde os arquivos ficam no aparelho. sujo = tem coisa daqui que a nuvem ainda não recebeu. */
interface Guarda {
    fun ler(nome: String): JsonObject?
    fun sha(nome: String): String?
    fun sujos(): Set<String>
    /** Junta o que veio da nuvem com o que está aqui. */
    fun receber(nome: String, dados: JsonObject, sha: String)
    /** Marca como enviado, se nada mudou desde então. */
    fun enviado(nome: String, dados: JsonObject, sha: String)
}

/** Puxa o que mudou, junta e envia o que falta. nomes: 'plano' e os meses que interessam ('2026-12'). */
fun sincronizar(guarda: Guarda, nuvem: Nuvem, nomes: Set<String>) {
    repeat(4) {
        val la = nuvem.listar(); var disputa = false
        for (nome in nomes + guarda.sujos()) {
            val arq = "$nome.json"; val versao = la[arq]
            if (versao != null && versao != guarda.sha(nome)) nuvem.ler(arq).let { guarda.receber(nome, it.dados, it.sha) }
            val meu = guarda.ler(nome) ?: continue
            if (versao == null || nome in guarda.sujos()) {
                val nova = nuvem.gravar(arq, meu, if (versao == null) null else guarda.sha(nome))
                if (nova == null) disputa = true else guarda.enviado(nome, meu, nova)
            }
        }
        if (!disputa) return
    }
    throw IOException("a nuvem está ocupada, tento de novo depois")
}
