package treino

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.*
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.time.ZoneId
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

/** Como está a conversa com a nuvem. falta = tem coisa daqui que ela ainda não recebeu. */
data class Envio(val temChave: Boolean = false, val indo: Boolean = false, val em: Long = 0, val falta: Boolean = false, val erro: String? = null)

/** Batimentos e calorias do treino que está acontecendo. kcalAntes: de quando a medição parou e voltou. */
@Serializable
data class Medidas(val pulso: Pulso = Pulso(), val kcalAntes: Int = 0, val kcal: Int = 0) { val kcalTotal get() = kcalAntes + kcal }

@Serializable
private data class Controle(val sha: Map<String, String> = emptyMap(), val sujos: Set<String> = emptySet(), val em: Long = 0)

/**
 * Guarda tudo no relógio e avisa as telas. Cada toque vai para o disco na hora: fechar o app ou acabar
 * a bateria no meio do treino não perde o que já foi anotado.
 */
class Central(
    private val pasta: File, semente: () -> String, val agora: () -> Long = System::currentTimeMillis,
    private val fuso: () -> ZoneId = ZoneId::systemDefault, private val aoMudar: () -> Unit = {},
) : Guarda {
    private val trava = Any(); private val umaPorVez = ReentrantLock()
    private val cache = HashMap<String, JsonObject?>()
    private var controle = Controle(); private var medidas = Medidas(); private var medidasEm = 0L

    init {
        pasta.mkdirs()
        doDisco("_controle")?.let { t -> runCatching { controle = JE.decodeFromString(Controle.serializer(), t) } }
        doDisco("_medidas")?.let { t -> runCatching { medidas = JE.decodeFromString(Medidas.serializer(), t) } }
        if (ler("plano") == null) guardar("plano", J.parseToJsonElement(semente()).jsonObject)
    }
    private val _plano = MutableStateFlow(Plano(ler("plano")!!)); val plano: StateFlow<Plano> = _plano
    private val _sessoes = MutableStateFlow(emptyList<Sessao>()); val sessoes: StateFlow<List<Sessao>> = _sessoes
    private val _comida = MutableStateFlow(emptyMap<String, Comida>()); val comida: StateFlow<Map<String, Comida>> = _comida
    private val _pesos = MutableStateFlow(emptyList<PesoDoDia>()); val pesos: StateFlow<List<PesoDoDia>> = _pesos
    private val _andamento = MutableStateFlow(doDisco("_andamento")?.let { t -> runCatching { JE.decodeFromString(Andamento.serializer(), t) }.getOrNull() })
    /** O treino que está acontecendo, ou nulo. */
    val andamento: StateFlow<Andamento?> = _andamento
    private val _envio = MutableStateFlow(Envio(em = controle.em, falta = controle.sujos.isNotEmpty())); val envio: StateFlow<Envio> = _envio
    init { atualizar() }

    fun hoje() = diaDe(agora(), fuso())
    /** Meses que ficam no relógio: dá para saber a última carga de qualquer exercício recente. */
    private fun meses() = mesesAte(hoje(), 4)

    /** Relê tudo para as telas. Chamar também ao abrir o app, por causa da virada do dia. */
    fun atualizar() = synchronized(trava) {
        val arqs = meses().mapNotNull { ler(it) }
        _plano.value = Plano(ler("plano")!!); _sessoes.value = sessoesDe(arqs)
        _comida.value = arqs.fold(emptyMap()) { m, a -> m + comidaDe(a) }; _pesos.value = pesosDe(arqs)
        _envio.update { it.copy(em = controle.em, falta = controle.sujos.isNotEmpty()) }
    }

    /* ---------- disco ---------- */
    private fun arquivo(nome: String) = File(pasta, "$nome.json")
    private fun doDisco(nome: String) = arquivo(nome).takeIf { it.exists() }?.let { runCatching { it.readText() }.getOrNull() }
    /** Escreve ao lado e troca de uma vez: nunca fica um arquivo pela metade. */
    private fun noDisco(nome: String, txt: String) {
        val novo = File(pasta, "$nome.novo"); novo.writeText(txt)
        Files.move(novo.toPath(), arquivo(nome).toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE)
    }
    private fun guardar(nome: String, dados: JsonObject) { cache[nome] = dados; noDisco(nome, dados.toString()) }
    private fun controlar(c: Controle) { controle = c; noDisco("_controle", JE.encodeToString(Controle.serializer(), c)) }

    override fun ler(nome: String): JsonObject? = synchronized(trava) { cache.getOrPut(nome) { doDisco(nome)?.let { t -> runCatching { J.parseToJsonElement(t).jsonObject }.getOrNull() } } }
    override fun sha(nome: String) = synchronized(trava) { controle.sha[nome] }
    override fun sujos() = synchronized(trava) { controle.sujos }
    override fun receber(nome: String, dados: JsonObject, sha: String): Unit = synchronized(trava) {
        val junto = juntar(ler(nome), dados); guardar(nome, junto)
        controlar(controle.copy(sha = controle.sha + (nome to sha), sujos = if (canon(junto) == canon(dados)) controle.sujos - nome else controle.sujos + nome))
        atualizar()
    }
    override fun enviado(nome: String, dados: JsonObject, sha: String): Unit = synchronized(trava) {
        controlar(controle.copy(sha = controle.sha + (nome to sha), sujos = if (ler(nome) == dados) controle.sujos - nome else controle.sujos))
        atualizar()
    }

    private fun item(arq: String, colecao: String, id: String) = (ler(arq)?.get(colecao) as? JsonObject)?.get(id) as? JsonObject
    /** Muda só os campos dados: o que o site tiver escrito nos outros continua lá. */
    private fun remendar(arq: String, colecao: String, id: String, campos: Map<String, JsonElement>) {
        val velho = item(arq, colecao, id).orEmpty()
        val m = maxOf(agora(), ((velho["m"] as? JsonPrimitive)?.longOrNull ?: 0) + 1)
        guardar(arq, (ler(arq) ?: JsonObject(emptyMap())).com(colecao, id, JsonObject(velho + campos + ("m" to JsonPrimitive(m)))))
        controlar(controle.copy(sujos = controle.sujos + arq)); atualizar(); aoMudar()
    }

    /* ---------- comida ---------- */
    /** Sem dizer como fica, troca: marcado vira desmarcado. */
    fun marcarComida(r: String, d: String = hoje(), ok: Boolean = !comeu(r, d)) = synchronized(trava) {
        remendar(mesDe(d), "comida", chaveComida(d, r), mapOf("d" to JsonPrimitive(d), "r" to JsonPrimitive(r), "ok" to JsonPrimitive(ok), "del" to JsonPrimitive(false)))
    }
    fun comeu(r: String, d: String = hoje()) = _comida.value[chaveComida(d, r)]?.ok == true

    /* ---------- corpo ---------- */
    fun anotarPeso(kg: Double) = synchronized(trava) { val d = hoje(); remendar(mesDe(d), "corpo", d, mapOf("d" to JsonPrimitive(d), "kg" to JE.encodeToJsonElement(NumeroLimpo, arred(kg, 1)), "del" to JsonPrimitive(false))) }
    fun anotarAltura(cm: Int) = synchronized(trava) { remendar("plano", "ajustes", "altura", mapOf("val" to JsonPrimitive(cm))) }

    /* ---------- treino ---------- */
    /** O cardio de um treino só de esteira: a esteira, ou o primeiro que houver. */
    val soCardio get() = plano.value.exercicios.entries.filter { it.value.cardio }.let { l -> l.firstOrNull { it.key == "esteira" } ?: l.firstOrNull() }

    fun comecar(id: String?, medir: Boolean) = comecar(id, (plano.value.treinosEm(hoje()) + plano.value.treinos).firstOrNull { it.first == id }?.second ?: Treino("Treino livre"), medir)
    fun comecarCardio(medir: Boolean) { val c = soCardio ?: return; comecar(null, Treino("Só " + c.value.nome.lowercase(), itens = listOf(ItemPlano(c.key, min = 20.0))), medir) }
    private fun comecar(id: String?, t: Treino, medir: Boolean) = synchronized(trava) {
        medidas = Medidas(); guardarMedidas(); andar(Andamento.novo(id, t, plano.value, sessoes.value, agora(), medir))
    }
    private fun andar(a: Andamento) { noDisco("_andamento", JE.encodeToString(Andamento.serializer(), a)); _andamento.value = a }
    fun mexer(f: (Andamento, Long) -> Andamento): Unit = synchronized(trava) { val a = _andamento.value ?: return; val n = f(a, agora()); if (n != a) andar(n) }

    fun medidas() = synchronized(trava) { medidas }
    private fun guardarMedidas() { medidasEm = agora(); noDisco("_medidas", JE.encodeToString(Medidas.serializer(), medidas)) }
    fun batimento(quando: Long, bpm: Int): Unit = synchronized(trava) {
        val a = _andamento.value ?: return; if (a.pausado || quando < a.ini) return
        medidas.pulso.anotar(a.ms(quando) / 1000, bpm); if (agora() - medidasEm > 60_000) guardarMedidas()
    }
    fun calorias(total: Int) = synchronized(trava) { if (_andamento.value != null) medidas = medidas.copy(kcal = total) }
    /** A medição parou e vai começar outra do zero: guarda o que já tinha. */
    fun medirDeNovo() = synchronized(trava) { medidas = medidas.copy(kcalAntes = medidas.kcalTotal, kcal = 0); guardarMedidas() }

    /** Fecha e guarda o treino. Devolve a chave dele, ou nulo se não foi um treino: sem nada anotado some, e só alongamento fica guardado. */
    fun terminar(): String? = synchronized(trava) {
        val a = _andamento.value ?: return null
        val t = agora(); val fim = if (a.esquecido(t)) a.ultimaCoisa() else t
        val s = a.terminar(fim, medidas.pulso.fechar(a.ms(fim) / 1000), medidas.kcalTotal, fuso()).copy(m = t)
        if (s.temAlgo) remendar(mesDe(s.dia), "sessoes", a.id, JE.encodeToJsonElement(Sessao.serializer(), s).jsonObject)
        descartar(); if (s.vale) a.id else null
    }
    fun descartar(): Unit = synchronized(trava) { arquivo("_andamento").delete(); arquivo("_medidas").delete(); medidas = Medidas(); _andamento.value = null }

    fun sessao(id: String): Sessao? = synchronized(trava) { meses().firstNotNullOfOrNull { item(it, "sessoes", id) } }?.let { runCatching { J.decodeFromJsonElement(Sessao.serializer(), it) }.getOrNull() }
    /** Como foi (1 leve, 2 certo, 3 pesado) e o comentário do treino já guardado. */
    fun comoFoi(id: String, esf: Int? = null, nota: String? = null) = synchronized(trava) {
        val s = sessao(id) ?: return@synchronized
        remendar(mesDe(s.dia), "sessoes", id, buildMap {
            if (esf != null) put("esf", JsonPrimitive(esf)); if (!nota.isNullOrBlank()) put("nota", JsonPrimitive(listOfNotNull(s.nota, nota.trim()).joinToString(" · ")))
        })
    }

    /* ---------- nuvem ---------- */
    fun chaveMudou(tem: Boolean) = _envio.update { it.copy(temChave = tem, erro = null) }
    /** Demora (usa a internet): chamar fora da tela. Devolve se deu certo. */
    fun sincronizarJa(nuvem: Nuvem): Boolean = umaPorVez.withLock {
        _envio.update { it.copy(indo = true, erro = null) }
        val erro = try { sincronizar(this, nuvem, meses().toSet() + "plano"); null } catch (e: ChaveRecusada) { CHAVE_RECUSADA } catch (e: Exception) { "sem conexão com a nuvem" }
        synchronized(trava) { if (erro == null) controlar(controle.copy(em = agora())) }
        _envio.update { it.copy(indo = false, erro = erro, em = controle.em, falta = controle.sujos.isNotEmpty()) }
        erro == null
    }

    companion object { const val CHAVE_RECUSADA = "a chave foi recusada" }
}
