package treino

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.floor
import kotlin.math.roundToInt

fun arred(v: Double, casas: Int = 2): Double { var f = 1.0; repeat(casas) { f *= 10 }; return floor((v + 2.220446049250313e-16) * f + .5) / f }

fun diaDe(ms: Long, fuso: ZoneId = ZoneId.systemDefault()): String = Instant.ofEpochMilli(ms).atZone(fuso).toLocalDate().toString()
fun mesDe(dia: String) = dia.take(7)
fun mesesAte(dia: String, quantos: Int): List<String> { val d = LocalDate.parse(dia).withDayOfMonth(1); return (0 until quantos).map { d.minusMonths(it.toLong()).toString().take(7) } }

fun proximoTreino(plano: Plano, sessoes: List<Sessao>): Pair<String, Treino>? {
    val t = plano.treinos; if (t.isEmpty()) return null
    val ult = sessoes.filter { s -> s.vale && t.any { it.first == s.treino } }.maxByOrNull { it.ini } ?: return t[0]
    return t[(t.indexOfFirst { it.first == ult.treino } + 1) % t.size]
}

class Ultima(val dia: String, val maq: String, val series: List<Serie>)

/** maq nula = qualquer máquina. vez: 0 é a primeira aparição do exercício no treino (esteira no começo e no fim). */
fun ultimaVez(sessoes: List<Sessao>, ex: String, maq: String? = null, vez: Int = 0): Ultima? {
    for (s in sessoes.filter { it.vale }.sortedByDescending { it.ini }) {
        val its = s.itens.filter { it.ex == ex && it.series.isNotEmpty() && (maq == null || (it.maq ?: "") == maq) }
        if (its.isNotEmpty()) return its[minOf(vez, its.size - 1)].let { Ultima(s.dia, it.maq ?: "", it.series) }
    }
    return null
}

/** O ritmo em que ficou mais tempo na esteira, ou o nível na bicicleta. */
fun ritmo(s: Serie?): List<Double>? {
    val t = s?.trechos ?: return null
    return t.indices.maxByOrNull { i -> (if (i + 1 < t.size) t[i + 1][0] else (s.seg ?: 0).toDouble()) - t[i][0] }?.let { t[it].drop(1) }
}

/** O que já vem escrito na tela quando a série começa. */
data class Sugestao(val kg: Double? = null, val reps: Double? = null, val seg: Int? = null, val min: Double? = null, val ritmo: List<Double>? = null)

fun sugestao(item: ItemPlano, ex: Exercicio, ult: Ultima?, i: Int = 0): Sugestao {
    val u = ult?.series?.let { it.getOrNull(i) ?: it.lastOrNull() }
    return when (ex.tipo) {
        "carga" -> Sugestao(kg = if (u != null) u.kg else item.kg, reps = if (u != null) u.reps else item.repsMin)
        "corpo" -> Sugestao(reps = if (u != null) u.reps else item.repsMin)
        "tempo" -> Sugestao(seg = item.seg ?: 30)
        else -> Sugestao(min = item.min ?: 10.0, ritmo = ritmo(ult?.series?.lastOrNull()) ?: if (ex.porNivel) listOf(item.nivel ?: 5.0) else listOf(item.vel ?: 6.0, item.inc ?: 0.0))
    }
}

/** Fechou o topo das repetições em todas as séries: dá a carga seguinte. */
fun podeSubir(item: ItemPlano, ex: Exercicio, ult: Ultima?): Double? {
    val topo = item.repsMax ?: return null
    if (ex.tipo != "carga" || ult == null || ult.series.size < (item.series ?: 1)) return null
    val kg = ult.series.minOf { it.kg ?: 0.0 }
    return if (kg > 0 && ult.series.all { (it.reps ?: 0.0) >= topo }) arred(kg + ex.passo) else null
}

class Resumo(val min: Int, val series: Int, val volume: Int, val cardio: Int, val km: Double)

fun resumo(s: Sessao): Resumo {
    var series = 0; var volume = 0.0; var cardio = 0; var km = 0.0
    for (i in s.itens) for (x in i.series) {
        if (i.tipo == "cardio") { cardio += x.seg ?: 0; km += x.km ?: 0.0; continue }
        series++; if (i.tipo == "carga" && i.unid != "placa") volume += (x.kg ?: 0.0) * (x.reps ?: 0.0)
    }
    return Resumo(maxOf(0, ((s.fim - s.ini) / 60000.0 - (s.pausa ?: 0) / 60.0).roundToInt()), series, volume.roundToInt(), (cardio / 60.0).roundToInt(), arred(km))
}

private fun marca(tipo: String, s: Serie): Pair<Double, Double> = when (tipo) {
    "carga" -> (s.kg ?: 0.0) to (s.reps ?: 0.0)
    "corpo" -> (s.reps ?: 0.0) to 0.0
    "tempo" -> (s.seg ?: 0).toDouble() to 0.0
    else -> (s.km ?: 0.0) to 0.0
}
private val porMarca = compareBy<Pair<Double, Double>>({ it.first }, { it.second })
fun melhorSerie(tipo: String, series: List<Serie>): Serie? = series.maxWithOrNull { a, b -> porMarca.compare(marca(tipo, a), marca(tipo, b)) }

class Recorde(val item: ItemFeito, val serie: Serie, val antes: Serie)

/** Marcas que passaram tudo que veio antes. A primeira vez de um exercício não conta, nem cardio com menos de 1 km: é aquecimento. */
fun recordes(sessoes: List<Sessao>, sessao: Sessao): List<Recorde> {
    val antes = sessoes.filter { it.vale && it.ini < sessao.ini }
    fun doMesmo(s: Sessao, i: ItemFeito) = s.itens.filter { it.ex == i.ex && (it.maq ?: "") == (i.maq ?: "") }.flatMap { it.series }
    return sessao.itens.filter { it.series.isNotEmpty() }.distinctBy { it.ex + "|" + (it.maq ?: "") }.mapNotNull { i ->
        val velho = melhorSerie(i.tipo, antes.flatMap { doMesmo(it, i) }); val novo = melhorSerie(i.tipo, doMesmo(sessao, i))
        if (velho != null && novo != null && (i.tipo != "cardio" || (novo.km ?: 0.0) >= 1) && porMarca.compare(marca(i.tipo, novo), marca(i.tipo, velho)) > 0) Recorde(i, novo, velho) else null
    }
}

/** 0 = abaixo da zona leve (ou sem saber o máximo), 5 = máxima. */
fun zonaDe(bpm: Int, max: Int?): Int = if (max == null || max <= 0 || bpm <= 0) 0 else listOf(.5, .6, .7, .8, .9).count { bpm >= it * max }
val ZONAS = listOf("repouso", "leve", "queima", "ritmo", "forte", "máxima")

/* ---------- escrever números do jeito daqui ---------- */
fun num(v: Double, casas: Int = 2): String { val a = arred(v, casas); return if (a % 1.0 == 0.0) a.toLong().toString() else a.toString().replace('.', ',') }
fun relogio(seg: Long): String { val s = maxOf(0, seg); val h = s / 3600; val m = s / 60 % 60; val r = (s % 60).toString().padStart(2, '0'); return if (h > 0) "$h:${m.toString().padStart(2, '0')}:$r" else "$m:$r" }
fun pesoTxt(kg: Double?, unid: String?) = if (kg == null) "?" else if (unid == "placa") "${num(kg)} pl" else "${num(kg)} kg"
fun serieTxt(tipo: String, s: Serie, unid: String?): String = when (tipo) {
    "carga" -> "${pesoTxt(s.kg, unid)} × ${s.reps?.let { num(it) } ?: "?"}"
    "corpo" -> "${s.reps?.let { num(it) } ?: "?"} rep"
    "tempo" -> (s.seg ?: 0).let { if (it >= 60) relogio(it.toLong()) else "$it s" }
    else -> relogio((s.seg ?: 0).toLong()) + ((s.km ?: 0.0).takeIf { it > 0 }?.let { " · ${num(it)} km" } ?: "")
}
