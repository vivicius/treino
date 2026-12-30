package io.github.vivicius.treino

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.os.Build
import android.os.SystemClock
import androidx.concurrent.futures.await
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.data.*
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import treino.Central
import java.time.Instant
import kotlin.math.roundToInt

/** Quem mede o corpo. No relógio é o sistema; nos testes, um de mentira. */
interface Medidor {
    /** Outro app (Samsung Health) está gravando um treino? O relógio só deixa um por vez. */
    suspend fun outroApp(): Boolean
    /** Começa a medir, ou volta a ouvir a medição que já era nossa. Devolve true se começou do zero. */
    suspend fun ligar(soCardio: Boolean, ouvir: Ouvinte): Boolean
    suspend fun pausar()
    suspend fun retomar()
    /** Pede as leituras que o sensor juntou com a tela apagada. */
    suspend fun descarregar()
    suspend fun desligar()
}
interface Ouvinte { fun batimento(quando: Long, bpm: Int); fun calorias(total: Int); fun contato(ok: Boolean); fun parou(motivo: String?) }

val PERMISSAO_CORACAO = if (Build.VERSION.SDK_INT >= 36) "android.permission.health.READ_HEART_RATE" else Manifest.permission.BODY_SENSORS
fun Context.pode(p: String) = checkSelfPermission(p) == PERMISSION_GRANTED

class MedidorDoRelogio(private val ctx: Context) : Medidor {
    private val cliente by lazy { HealthServices.getClient(ctx).exerciseClient }
    private var retorno: ExerciseUpdateCallback? = null

    private suspend fun situacao() = cliente.getCurrentExerciseInfoAsync().await().exerciseTrackedStatus
    override suspend fun outroApp() = situacao() == ExerciseTrackedStatus.OTHER_APP_IN_PROGRESS

    override suspend fun ligar(soCardio: Boolean, ouvir: Ouvinte): Boolean {
        val r = Retorno(ouvir); retorno = r; cliente.setUpdateCallback(r)
        if (situacao() == ExerciseTrackedStatus.OWNED_EXERCISE_IN_PROGRESS) return false
        val pode = cliente.getCapabilitiesAsync().await()
        val tipo = listOf(if (soCardio) ExerciseType.RUNNING_TREADMILL else ExerciseType.STRENGTH_TRAINING, ExerciseType.WORKOUT).firstOrNull { it in pode.supportedExerciseTypes } ?: error("este relógio não mede treino")
        val sabe = pode.getExerciseTypeCapabilities(tipo).supportedDataTypes
        val dados = buildSet<DataType<*, *>> {
            if (ctx.pode(PERMISSAO_CORACAO)) add(DataType.HEART_RATE_BPM)
            if (ctx.pode(Manifest.permission.ACTIVITY_RECOGNITION)) add(DataType.CALORIES_TOTAL)
        }.filter { it in sabe }.toSet()
        if (dados.isEmpty()) error("sem autorização")
        cliente.startExerciseAsync(ExerciseConfig(tipo, dados, isAutoPauseAndResumeEnabled = false, isGpsEnabled = false)).await()
        return true
    }
    override suspend fun pausar() { if (retorno != null) cliente.pauseExerciseAsync().await() }
    override suspend fun retomar() { if (retorno != null) cliente.resumeExerciseAsync().await() }
    override suspend fun descarregar() { if (retorno != null) cliente.flushAsync().await() }
    override suspend fun desligar() {
        val r = retorno ?: return; retorno = null
        try { cliente.endExerciseAsync().await() } finally { cliente.clearUpdateCallbackAsync(r).await() }
    }

    private class Retorno(private val ouvir: Ouvinte) : ExerciseUpdateCallback {
        override fun onExerciseUpdateReceived(update: ExerciseUpdate) {
            // cada leitura vem com a hora contada desde que o relógio ligou
            val ligou = Instant.ofEpochMilli(System.currentTimeMillis() - SystemClock.elapsedRealtime())
            for (p in update.latestMetrics.getData(DataType.HEART_RATE_BPM)) ouvir.batimento(p.getTimeInstant(ligou).toEpochMilli(), p.value.roundToInt())
            update.latestMetrics.getData(DataType.CALORIES_TOTAL)?.let { ouvir.calorias(it.total.roundToInt()) }
            val e = update.exerciseStateInfo
            if (e.state.isEnded) ouvir.parou(when (e.endReason) {
                ExerciseEndReason.USER_END -> null
                ExerciseEndReason.AUTO_END_SUPERSEDED -> "outro app assumiu a medição"
                ExerciseEndReason.AUTO_END_PERMISSION_LOST -> "falta autorização para medir"
                else -> "a medição parou"
            })
        }
        override fun onAvailabilityChanged(dataType: DataType<*, *>, availability: Availability) {
            if (dataType == DataType.HEART_RATE_BPM && availability is DataTypeAvailability) ouvir.contato(availability == DataTypeAvailability.AVAILABLE || availability == DataTypeAvailability.ACQUIRING)
        }
        override fun onLapSummaryReceived(lapSummary: ExerciseLapSummary) {}
        override fun onRegistered() {}
        override fun onRegistrationFailed(throwable: Throwable) = ouvir.parou("não consegui medir")
    }
}

/** O que aparece do corpo na tela. */
data class Corpo(val bpm: Int = 0, val medindo: Boolean = false, val aviso: String? = null)

/** Junta o treino (Central) com quem mede e com o serviço que segura tudo de pé com a tela apagada. */
class Treinador(private val central: Central, private val medidor: Medidor, private val escopo: CoroutineScope, private val acordarServico: () -> Unit) {
    private val _corpo = MutableStateFlow(Corpo()); val corpo: StateFlow<Corpo> = _corpo
    private var ligado = false

    private val ouvinte = object : Ouvinte {
        override fun batimento(quando: Long, bpm: Int) { central.batimento(quando, bpm); fecharEsquecido(); if (bpm > 0) _corpo.update { it.copy(bpm = bpm, aviso = null) } }
        override fun calorias(total: Int) { central.calorias(total) }
        override fun contato(ok: Boolean) = _corpo.update { if (ok) it.copy(aviso = null) else it.copy(bpm = 0, aviso = "ajuste o relógio no pulso") }
        override fun parou(motivo: String?) { if (central.andamento.value != null && motivo != null) _corpo.update { it.copy(bpm = 0, medindo = false, aviso = motivo) } }
    }

    /** Treino que ficou aberto sem querer: guarda até a última série e para de gastar bateria. */
    fun fecharEsquecido(): Boolean { val sim = central.andamento.value?.esquecido(central.agora()) == true; if (sim) { central.terminar(); desligar() }; return sim }

    suspend fun outroApp() = runCatching { medidor.outroApp() }.getOrDefault(false)
    fun comecar(oQue: (Boolean) -> Unit, medir: Boolean) { oQue(medir); ligado = false; continuar() }

    /** Ao abrir o app: se havia um treino andando (relógio reiniciou, app fechou), volta de onde estava. */
    fun continuar() {
        if (fecharEsquecido()) return; val a = central.andamento.value ?: return
        if (ligado) { escopo.launch { runCatching { medidor.descarregar() } }; return }
        ligado = true; runCatching(acordarServico); if (a.medir) medir()
    }
    private fun medir() { escopo.launch {
        val a = central.andamento.value ?: return@launch
        runCatching {
            if (medidor.ligar(a.itens.isNotEmpty() && a.itens.all { it.ex.cardio }, ouvinte) && central.medidas().kcal > 0) central.medirDeNovo()
            if (a.pausado) medidor.pausar()
        }.onSuccess { _corpo.update { it.copy(medindo = true, aviso = null) } }.onFailure { e -> _corpo.update { it.copy(medindo = false, aviso = if (e is IllegalStateException) e.message else "não consegui medir") } }
    } }
    fun medirDeNovo() { central.medirDeNovo(); central.mexer { a, _ -> a.copy(medir = true) }; medir() }

    fun pausar() { central.mexer { a, t -> a.pausar(t) }; if (_corpo.value.medindo) escopo.launch { runCatching { medidor.pausar() } } }
    fun retomar() { central.mexer { a, t -> a.retomar(t) }; if (_corpo.value.medindo) escopo.launch { runCatching { medidor.retomar() } } }
    suspend fun terminar(): String? {
        if (_corpo.value.medindo) withTimeoutOrNull(2500) { runCatching { medidor.descarregar() } }
        val id = central.terminar(); desligar(); return id
    }
    fun descartar() { central.descartar(); desligar() }
    private fun desligar() { ligado = false; _corpo.value = Corpo(); escopo.launch { runCatching { medidor.desligar() } } }
}
