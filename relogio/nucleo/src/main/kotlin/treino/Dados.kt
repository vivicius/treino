package treino

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.*
import kotlin.math.abs

// O formato está em docs/FORMATO-DOS-DADOS.md. Aqui e em site/nucleo.js valem as mesmas regras.

val J = Json { ignoreUnknownKeys = true; explicitNulls = false; coerceInputValues = true }

/** Número que sai "12" em vez de "12.0", para o texto ser igual ao que o site escreve. */
object NumeroLimpo : KSerializer<Double> {
    override val descriptor = PrimitiveSerialDescriptor("Num", PrimitiveKind.DOUBLE)
    override fun deserialize(decoder: Decoder) = decoder.decodeDouble()
    override fun serialize(encoder: Encoder, value: Double) =
        if (value % 1.0 == 0.0 && abs(value) < 1e15) encoder.encodeLong(value.toLong()) else encoder.encodeDouble(value)
}
typealias Num = @Serializable(with = NumeroLimpo::class) Double

@Serializable
data class Exercicio(
    val nome: String, val grupo: String = "", val tipo: String = "carga", val unid: String = "kg", val passo: Num = 2.5,
    val maqs: List<String> = emptyList(), val campos: List<String> = emptyList(), val m: Long = 0, val del: Boolean = false,
) {
    val cardio get() = tipo == "cardio"
    val porNivel get() = campos.firstOrNull() == "nivel"
}

@Serializable
data class ItemPlano(
    val ex: String, val series: Int? = null, val reps: JsonElement? = null, val desc: Int? = null, val seg: Int? = null,
    val kg: Num? = null, val min: Num? = null, val vel: Num? = null, val inc: Num? = null, val nivel: Num? = null, val obs: String? = null,
) {
    private val faixa get() = when (val r = reps) {
        is JsonArray -> r.mapNotNull { it.jsonPrimitive.doubleOrNull }
        is JsonPrimitive -> listOfNotNull(r.doubleOrNull)
        else -> emptyList()
    }
    val repsMin get() = faixa.firstOrNull()
    val repsMax get() = faixa.lastOrNull()
}

@Serializable
data class Treino(
    val nome: String, val sub: String = "", val cor: String = "amarela", val ordem: Num = 99.0,
    val itens: List<ItemPlano> = emptyList(), val m: Long = 0, val del: Boolean = false,
)

@Serializable
data class Refeicao(val nome: String, val combinado: String = "", val ordem: Num = 99.0, val m: Long = 0, val del: Boolean = false)

@Serializable
data class Comida(val d: String, val r: String, val ok: Boolean, val nota: String? = null, val m: Long, val del: Boolean = false)

@Serializable
data class Serie(
    val kg: Num? = null, val reps: Num? = null, val seg: Int? = null, val km: Num? = null,
    val trechos: List<List<Num>>? = null, val t: Long = 0, val desc: Int? = null,
)

@Serializable
data class ItemFeito(
    val ex: String, val nome: String = "", val tipo: String = "carga", val unid: String? = null, val maq: String? = null,
    val series: List<Serie> = emptyList(), val esf: Int? = null, val nota: String? = null,
)

@Serializable
data class Batimentos(val med: Int, val max: Int, val min: Int, val passo: Int, val serie: List<Int>)

@Serializable
data class Sessao(
    val dia: String = "", val treino: String? = null, val nome: String = "", val cor: String? = null, val ini: Long = 0, val fim: Long = 0,
    val pausa: Int? = null, val fonte: String? = null, val itens: List<ItemFeito> = emptyList(), val fc: Batimentos? = null,
    val kcal: Int? = null, val esf: Int? = null, val nota: String? = null, val m: Long = 0, val del: Boolean = false,
) {
    val vale get() = !del && itens.any { it.series.isNotEmpty() }
}

/** O plano com tipos, lido do JSON guardado. O que estiver estragado é ignorado, não derruba o app. */
class Plano(val bruto: JsonObject) {
    val exercicios: Map<String, Exercicio> = colecao(bruto, "exercicios", Exercicio.serializer()).filterValues { !it.del }
    val treinos: List<Pair<String, Treino>> = colecao(bruto, "treinos", Treino.serializer()).filterValues { !it.del }.toList()
        .map { (id, t) -> id to t.copy(itens = t.itens.filter { it.ex in exercicios }) }.sortedWith(compareBy({ it.second.ordem }, { it.first }))
    val refeicoes: List<Pair<String, Refeicao>> = colecao(bruto, "refeicoes", Refeicao.serializer()).filterValues { !it.del }.toList()
        .sortedWith(compareBy({ it.second.ordem }, { it.first }))
    private fun ajuste(k: String) = ((bruto["ajustes"] as? JsonObject)?.get(k) as? JsonObject)?.get("val") as? JsonPrimitive
    val meta get() = ajuste("meta")?.intOrNull ?: 3

    fun fcMaxima(ano: Int): Int? = ajuste("fcmax")?.intOrNull?.takeIf { it > 0 } ?: ajuste("nascimento")?.intOrNull?.let { 220 - (ano - it) }
}

fun <T> colecao(arq: JsonObject?, nome: String, s: KSerializer<T>): Map<String, T> {
    val o = arq?.get(nome) as? JsonObject ?: return emptyMap()
    val saida = LinkedHashMap<String, T>()
    for ((id, v) in o) runCatching { J.decodeFromJsonElement(s, v) }.onSuccess { saida[id] = it }
    return saida
}

fun sessoesDe(arqs: Collection<JsonObject>): List<Sessao> =
    arqs.flatMap { colecao(it, "sessoes", Sessao.serializer()).values }.filter { it.vale }.sortedByDescending { it.ini }

fun comidaDe(arq: JsonObject?): Map<String, Comida> = colecao(arq, "comida", Comida.serializer()).filterValues { !it.del }
fun chaveComida(dia: String, r: String) = "${dia}_$r"

/** Troca um item de uma coleção, deixando o resto do arquivo como está. */
fun JsonObject.com(colecao: String, id: String, item: JsonElement): JsonObject {
    val c = (this[colecao] as? JsonObject).orEmpty()
    return JsonObject(this + ("v" to (this["v"] ?: JsonPrimitive(1))) + (colecao to JsonObject(c + (id to item))))
}

/* ---------- juntar versões: item por item, vence o mais novo ---------- */

fun canon(v: JsonElement?): String = when (v) {
    is JsonArray -> v.joinToString(",", "[", "]") { canon(it) }
    is JsonObject -> v.keys.sorted().joinToString(",", "{", "}") { JsonPrimitive(it).toString() + ":" + canon(v[it]) }
    is JsonPrimitive -> if (v.isString) v.toString() else v.doubleOrNull?.let { if (it % 1.0 == 0.0 && abs(it) < 1e15) it.toLong().toString() else it.toString() } ?: v.content
    null -> "null"
}

private fun quando(v: JsonElement) = ((v as? JsonObject)?.get("m") as? JsonPrimitive)?.doubleOrNull ?: 0.0

private fun vence(x: JsonElement?, y: JsonElement?): JsonElement {
    if (x == null) return y!!
    if (y == null) return x
    val a = quando(x); val b = quando(y)
    return if (a != b) { if (a > b) x else y } else if (canon(x) >= canon(y)) x else y
}

fun juntar(a: JsonObject?, b: JsonObject?): JsonObject {
    val x = a ?: JsonObject(emptyMap()); val y = b ?: JsonObject(emptyMap())
    val o = LinkedHashMap<String, JsonElement>()
    for (k in (x.keys + y.keys).sorted()) {
        if (k == "v") { o[k] = JsonPrimitive(maxOf((x[k] as? JsonPrimitive)?.intOrNull ?: 1, (y[k] as? JsonPrimitive)?.intOrNull ?: 1)); continue }
        val p = x[k] as? JsonObject; val q = y[k] as? JsonObject
        o[k] = if (p != null || q != null) JsonObject((p.orEmpty().keys + q.orEmpty().keys).sorted().associateWith { vence(p?.get(it), q?.get(it)) }) else vence(x[k], y[k])
    }
    return JsonObject(o)
}
