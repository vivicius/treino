package treino

import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import java.time.ZoneId
import kotlin.math.roundToInt

/** Para escrever: guarda também o que está no valor padrão, porque o site precisa ler. */
@OptIn(ExperimentalSerializationApi::class)
val JE = Json { ignoreUnknownKeys = true; explicitNulls = false; encodeDefaults = true; coerceInputValues = true }

@Serializable
data class ItemVivo(
    val plano: ItemPlano, val ex: Exercicio, val maq: String = "", val vez: Int = 0,
    val series: List<Serie> = emptyList(), val pulado: Boolean = false, val esf: Int? = null, val nota: String? = null,
) {
    val alvo get() = if (ex.cardio) 1 else plano.series ?: 1
    val feito get() = pulado || series.size >= alvo

    /** O que já vem escrito para a próxima série: o da última vez, até você mudar a carga hoje. */
    fun proxima(sessoes: List<Sessao>): Sugestao {
        val ult = ultimaVez(sessoes, plano.ex, maq, vez); val s = sugestao(plano, ex, ult, series.size)
        val hoje = series.lastOrNull() ?: return s
        val seguindo = ult != null && ult.series.size > series.size && ult.series[series.size - 1].kg == hoje.kg
        return if (seguindo) s else s.copy(kg = hoje.kg, reps = if (ult == null) hoje.reps else s.reps)
    }
}

@Serializable
data class Descanso(val ini: Long, val fim: Long)

/** Relógio da esteira, da prancha ou do alongamento. pulou: o que foi adiantado no alongamento. trechos: [segundo em que começou, velocidade, inclinação] ou [segundo, nível]. */
@Serializable
data class Contagem(val desde: Long? = null, val acum: Long = 0, val alvo: Int = 0, val trechos: List<List<Num>> = emptyList(), val pulou: Long = 0) {
    fun ms(agora: Long) = acum + if (desde != null) agora - desde else 0
    fun seg(agora: Long) = maxOf(0L, ms(agora)) / 1000
    /** segundos que faltam para começar (a prancha dá um tempo para se ajeitar) */
    fun preparo(agora: Long) = if (ms(agora) >= 0) 0 else ((-ms(agora) + 999) / 1000).toInt()
}

/**
 * O treino que está acontecendo. Não tem relógio próprio: toda função recebe a hora, então dá para testar
 * e para retomar do mesmo ponto se o app for fechado no meio.
 */
@Serializable
data class Andamento(
    val id: String, val treino: String? = null, val nome: String = "", val cor: String = "amarela", val ini: Long = 0,
    val itens: List<ItemVivo> = emptyList(), val atual: Int = 0,
    val descanso: Descanso? = null, val contagem: Contagem? = null,
    val pausadoEm: Long? = null, val pausaMs: Long = 0,
    val pausaAntes: Int? = null, val medir: Boolean = true, val esf: Int? = null, val nota: String? = null,
) {
    val item get() = itens.getOrNull(atual)
    val pausado get() = pausadoEm != null
    val acabou get() = itens.all { it.feito }
    val feitas get() = itens.sumOf { it.series.size }
    val seriesFeitas get() = itens.filter { !it.ex.alongar }.sumOf { it.series.size }
    fun ms(agora: Long) = maxOf(0L, (pausadoEm ?: agora) - ini - pausaMs)

    private fun trocar(i: Int, f: (ItemVivo) -> ItemVivo) = copy(itens = itens.mapIndexed { k, x -> if (k == i) f(x) else x })
    private fun pendente(depoisDe: Int): Int? = (depoisDe + 1 until itens.size).firstOrNull { !itens[it].feito } ?: itens.indices.firstOrNull { !itens[it].feito }
    private fun medida(agora: Long) = descanso?.let { ((minOf(agora, it.fim) - it.ini) / 1000).toInt() } ?: pausaAntes

    private fun registrar(s: Serie, agora: Long): Andamento {
        val i = item ?: return this
        val feito = trocar(atual) { it.copy(series = it.series + s.copy(t = agora, desc = medida(agora)?.takeIf { d -> d > 0 }), pulado = false) }
        val prox = if (!feito.itens[atual].feito) atual else feito.pendente(atual)
        // esteira e alongamento não pedem pausa, nem antes nem depois
        val seg = if (prox == null || i.ex.cardio || i.ex.alongar || itens[prox].ex.cardio) 0 else i.plano.desc ?: 60
        return feito.copy(atual = prox ?: atual, contagem = null, pausaAntes = null, descanso = if (seg > 0) Descanso(agora, agora + seg * 1000L) else null)
    }

    fun fazerSerie(kg: Double?, reps: Double, agora: Long) = registrar(Serie(kg = if (item?.ex?.tipo == "carga") kg else null, reps = reps), agora)

    /** Tira a última série anotada e volta para ela. Devolve também o que estava escrito, para corrigir. */
    fun desfazer(): Pair<Andamento, Serie>? {
        val i = itens.indices.filter { itens[it].series.isNotEmpty() }.maxByOrNull { k -> itens[k].series.maxOf { it.t } } ?: return null
        val s = itens[i].series.maxBy { it.t }
        return trocar(i) { it.copy(series = it.series - s, pulado = false) }.copy(atual = i, descanso = null, contagem = null, pausaAntes = s.desc) to s
    }

    /** Mudou a pausa: as próximas séries deste exercício, hoje, já vêm com o tempo novo. Zerar é só pular esta. */
    fun mexerDescanso(seg: Int, agora: Long): Andamento {
        val d = descanso ?: return this; val fim = d.fim + seg * 1000L; if (fim <= agora) return pularDescanso(agora)
        val dono = itens.indices.filter { itens[it].series.isNotEmpty() }.maxByOrNull { k -> itens[k].series.maxOf { it.t } } ?: return copy(descanso = d.copy(fim = fim))
        return trocar(dono) { it.copy(plano = it.plano.copy(desc = maxOf(5, (it.plano.desc ?: 60) + seg))) }.copy(descanso = d.copy(fim = fim))
    }
    fun pularDescanso(agora: Long) = if (descanso == null) this else copy(descanso = null, pausaAntes = medida(agora))
    /** Chamada de tempos em tempos: fecha a pausa, e o alongamento, quando o tempo acaba. */
    fun conferir(agora: Long) = if (pausado) this else if (descanso != null && agora >= descanso.fim) pularDescanso(agora)
        else if (contagem != null && item?.ex?.alongar == true && contagem.ms(agora) >= contagem.alvo * 1000L) terminarContagem(agora) else this

    fun ir(i: Int) = if (i !in itens.indices || contagem != null) this else trocar(i) { it.copy(pulado = false) }.copy(atual = i)
    fun pular(): Andamento { val f = trocar(atual) { it.copy(pulado = true) }; return f.copy(atual = f.pendente(atual) ?: atual, descanso = null, contagem = null, pausaAntes = null) }
    fun maquina(m: String) = trocar(atual) { it.copy(maq = m) }
    fun anotar(texto: String) = trocar(atual) { it.copy(nota = listOfNotNull(it.nota, texto.trim().ifEmpty { null }).joinToString(" · ").ifEmpty { null }) }
    fun esforco(i: Int, e: Int) = trocar(i) { it.copy(esf = if (it.esf == e) null else e) }

    fun comecar(alvo: Int, ritmo: List<Double>?, agora: Long, preparo: Int = 0) =
        copy(contagem = Contagem(agora + preparo * 1000L, 0, alvo, if (ritmo == null) emptyList() else listOf(listOf(0.0) + ritmo)), descanso = null, pausaAntes = medida(agora))
    fun mudarAlvo(seg: Int) = copy(contagem = contagem?.copy(alvo = maxOf(10, seg)))
    fun mudarRitmo(novo: List<Double>, agora: Long): Andamento {
        val c = contagem ?: return this; val t = c.trechos; if (t.isEmpty()) return this
        val s = c.seg(agora).toDouble(); val ult = t.last()
        // girando a coroa o número passa por vários valores: menos de 10 s no mesmo ritmo não vira trecho
        val l = if (s - ult[0] < 10) t.dropLast(1) + listOf(listOf(ult[0]) + novo) else t + listOf(listOf(s) + novo)
        val junto = if (l.size > 1 && l[l.size - 2].drop(1) == novo) l.dropLast(1) else l
        return copy(contagem = c.copy(trechos = junto))
    }
    /** Adianta para a próxima posição do alongamento. Na última, termina. */
    fun proximaPosicao(agora: Long): Andamento {
        val c = contagem ?: return this; val l = item?.ex?.etapas.orEmpty(); val ms = c.ms(agora); val k = l.em(ms)
        if (k >= l.lastIndex) return terminarContagem(agora)
        val falta = l[k].fim * 1000L - ms; return copy(contagem = c.copy(acum = c.acum + falta, pulou = c.pulou + falta))
    }
    fun cancelarContagem() = copy(contagem = null)
    fun terminarContagem(agora: Long): Andamento {
        val c = contagem ?: return this; val i = item ?: return this
        var seg = c.seg(agora).toInt(); if (seg < 1) return cancelarContagem()
        if (i.ex.alongar) { seg = minOf(seg, c.alvo) - (c.pulou / 1000).toInt(); return if (seg < 1) cancelarContagem() else registrar(Serie(seg = seg), agora) }
        if (i.ex.tipo == "tempo" && seg in c.alvo..c.alvo + 5) seg = c.alvo // uns segundos até conseguir tocar na tela
        if (!i.ex.cardio) return registrar(Serie(seg = seg), agora)
        if (i.ex.porDist) return registrar(Serie(seg = seg, km = i.ex.percurso), agora)
        val t = c.trechos.filter { it[0] < seg }
        val km = if (i.ex.porNivel) null else arred(t.indices.sumOf { k -> t[k][1] * ((if (k + 1 < t.size) t[k + 1][0] else seg.toDouble()) - t[k][0]) / 3600 })
        return registrar(Serie(seg = seg, km = km, trechos = t.ifEmpty { null }), agora)
    }

    fun pausar(agora: Long) = if (pausado) this else conferir(agora).let { it.copy(pausadoEm = agora, contagem = it.contagem?.let { c -> c.copy(desde = null, acum = c.ms(agora)) }) }
    fun retomar(agora: Long): Andamento {
        val p = pausadoEm ?: return this; val d = agora - p
        return copy(pausadoEm = null, pausaMs = pausaMs + d, descanso = descanso?.let { Descanso(it.ini + d, it.fim + d) }, contagem = contagem?.copy(desde = agora))
    }

    /** Quando a última coisa aconteceu: a última série, o alvo da esteira, a volta de uma pausa. */
    fun ultimaCoisa(): Long = contagem?.desde?.let { it - contagem.acum + contagem.alvo * 1000L } ?: pausadoEm ?: maxOf(ini + pausaMs, itens.flatMap { it.series }.maxOfOrNull { it.t } ?: 0)
    /** Duas horas sem nada: ficou aberto sem querer. */
    fun esquecido(agora: Long) = agora - ultimaCoisa() > ESQUECIDO

    /** Fecha o treino. Exercício sem nenhuma série e sem comentário não entra. */
    fun terminar(agora: Long, fc: Batimentos?, kcal: Int?, fuso: ZoneId = ZoneId.systemDefault()): Sessao {
        val x = if (contagem != null) terminarContagem(pausadoEm ?: agora) else this
        return Sessao(
            dia = diaDe(ini, fuso), treino = treino, nome = nome, cor = cor, ini = ini, fim = x.pausadoEm ?: agora,
            pausa = (pausaMs / 1000).toInt().takeIf { it > 0 }, fonte = "relogio", fc = fc, kcal = kcal?.takeIf { it > 0 }, esf = esf, nota = nota?.trim()?.ifEmpty { null }, m = agora,
            itens = x.itens.filter { it.series.isNotEmpty() || it.nota != null }.map {
                ItemFeito(it.plano.ex, it.ex.nome, it.ex.tipo, it.ex.unid.takeIf { _ -> it.ex.tipo == "carga" }, it.maq.ifEmpty { null }, it.series, it.esf, it.nota, it.ex.percurso.takeIf { _ -> it.ex.porDist }, true.takeIf { _ -> it.ex.alongar })
            },
        )
    }

    companion object {
        const val ESQUECIDO = 2 * 3600_000L
        fun novo(id: String?, t: Treino, plano: Plano, sessoes: List<Sessao>, agora: Long, medir: Boolean = true): Andamento {
            val vezes = HashMap<String, Int>()
            return Andamento("s" + agora.toString(36), id, t.nome, t.cor, agora, t.itens.mapNotNull { i ->
                val ex = plano.exercicios[i.ex] ?: return@mapNotNull null
                val v = vezes.merge(i.ex, 1, Int::plus)!! - 1
                // já entra na máquina da última vez
                ItemVivo(i, ex, maquinaDe(ex, i.ex, sessoes, v), v)
            }, medir = medir)
        }
        private fun maquinaDe(ex: Exercicio, id: String, sessoes: List<Sessao>, vez: Int) =
            if (ex.maqs.isEmpty()) "" else ultimaVez(sessoes, id, null, vez)?.maq?.takeIf { it in ex.maqs } ?: ex.maqs.first()
    }

    /** Põe um exercício que não estava na ficha logo depois do atual e vai para ele. */
    fun incluir(id: String, plano: Plano, sessoes: List<Sessao>): Andamento {
        val ex = plano.exercicios[id] ?: return this; if (contagem != null) return this
        val vez = itens.count { it.plano.ex == id }; val em = if (itens.isEmpty()) 0 else atual + 1
        val p = when (ex.tipo) {
            "cardio" -> ItemPlano(id, min = 10.0)
            "tempo" -> if (ex.alongar) ItemPlano(id, series = 1, desc = 0) else ItemPlano(id, series = 3, seg = 30, desc = 45)
            else -> ItemPlano(id, series = 3, reps = JsonArray(listOf(JsonPrimitive(8), JsonPrimitive(12))), desc = 60)
        }
        return copy(itens = itens.take(em) + ItemVivo(p, ex, maquinaDe(ex, id, sessoes, vez), vez) + itens.drop(em), atual = em)
    }
}

/** Junta as leituras de batimento em médias de 15 segundos, para o gráfico não pesar. */
@Serializable
class Pulso(val passo: Int = 15, val soma: MutableList<Int> = mutableListOf(), val quantas: MutableList<Int> = mutableListOf(), var max: Int = 0, var min: Int = 0) {
    @Synchronized fun anotar(seg: Long, bpm: Int) {
        if (bpm < 30 || bpm > 240 || seg < 0 || seg > 12 * 3600) return
        val i = (seg / passo).toInt(); while (soma.size <= i) { soma += 0; quantas += 0 }
        soma[i] += bpm; quantas[i]++; if (bpm > max) max = bpm; if (min == 0 || bpm < min) min = bpm
    }
    val media: Int get() = mediaDe(soma.size)
    @Synchronized private fun mediaDe(n: Int) = quantas.take(n).sum().let { if (it == 0) 0 else (soma.take(n).sumOf { s -> s.toLong() }.toDouble() / it).roundToInt() }
    /** ate: segundos de treino que valem, para não entrar o que foi medido com o treino esquecido aberto. */
    @Synchronized fun fechar(ate: Long = Long.MAX_VALUE): Batimentos? {
        val n = minOf(soma.size.toLong(), ate / passo + 1).toInt()
        return if (max == 0 || mediaDe(n) == 0) null else Batimentos(mediaDe(n), max, min, passo, (0 until n).map { if (quantas[it] == 0) 0 else (soma[it].toDouble() / quantas[it]).roundToInt() })
    }
}

/** Quando o relógio deve vibrar. */
enum class Toque { FALTA_POUCO, ACABOU_PAUSA, PREPARAR, COMECOU, TROCAR, CHEGOU_NO_ALVO }

/** O próximo aviso depois de "agora", ou nulo se não há nada correndo. */
fun Andamento.proximoToque(agora: Long): Pair<Long, Toque>? {
    if (pausado) return null
    val l = ArrayList<Pair<Long, Toque>>()
    descanso?.let { d ->
        if (d.fim - d.ini >= 30_000) l += d.fim - 10_000 to Toque.FALTA_POUCO
        l += d.fim to Toque.ACABOU_PAUSA
    }
    contagem?.desde?.let { desde ->
        val zero = desde - contagem.acum // hora em que a contagem passa por 0:00
        for (s in 3 downTo 1) l += zero - s * 1000L to Toque.PREPARAR
        l += zero to Toque.COMECOU
        for (e in item?.ex?.etapas.orEmpty().dropLast(1)) l += zero + e.fim * 1000L to Toque.TROCAR
        if (contagem.alvo > 0) l += zero + contagem.alvo * 1000L to Toque.CHEGOU_NO_ALVO
    }
    // sem tempo para se preparar (esteira) não precisa avisar que começou: foi você quem tocou
    return l.filter { it.first > agora }.minByOrNull { it.first }
}
