package io.github.vivicius.treino

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH
import android.os.*
import androidx.core.app.NotificationCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.collectLatest
import treino.Andamento
import treino.Toque
import treino.proximoToque

private const val CANAL = "treino"

/** Segura o treino de pé com a tela apagada: avisos por vibração e o atalho no mostrador do relógio. */
class TreinoService : Service() {
    private val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var rodando = false
    private val acordado by lazy { getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "treino:contagem").apply { setReferenceCounted(false) } }

    override fun onBind(i: Intent?) = null
    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CANAL, "Treino em andamento", NotificationManager.IMPORTANCE_LOW))
        try { mostrar(app.central.andamento.value) } catch (e: Exception) { stopSelf(); return START_NOT_STICKY } // o sistema não deixou: volta quando o app for aberto
        if (!rodando) {
            rodando = true
            escopo.launch { app.central.andamento.collectLatest { a ->
                if (a == null) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); return@collectLatest }
                mostrar(a); avisarNaHora(a)
            } }
        }
        return START_STICKY
    }

    private suspend fun avisarNaHora(a: Andamento) {
        app.central.mexer { x, t -> x.conferir(t) } // o tempo pode ter acabado com o app fechado
        var de = app.central.agora()
        while (true) {
            val (quando, toque) = a.proximoToque(de) ?: break
            val falta = quando - app.central.agora()
            acordado.acquire(maxOf(0, falta) + 10_000) // sem isto o relógio dorme e a vibração atrasa
            delay(maxOf(0, falta)); vibrar(toque); de = quando
            if (toque == Toque.ACABOU_PAUSA || toque == Toque.CHEGOU_NO_ALVO) app.central.mexer { x, t -> x.conferir(maxOf(t, quando)) }
        }
        if (acordado.isHeld) acordado.release()
        delay(maxOf(0, a.ultimaCoisa() + Andamento.ESQUECIDO - app.central.agora()) + 1000); app.treinador.fecharEsquecido()
    }

    private fun vibrar(t: Toque) {
        val e = when (t) {
            Toque.FALTA_POUCO, Toque.PREPARAR -> VibrationEffect.createOneShot(70, 160)
            Toque.TROCAR -> VibrationEffect.createWaveform(longArrayOf(0, 220, 120, 220), intArrayOf(0, 255, 0, 255), -1)
            Toque.COMECOU -> VibrationEffect.createOneShot(350, 255)
            Toque.ACABOU_PAUSA, Toque.CHEGOU_NO_ALVO -> VibrationEffect.createWaveform(longArrayOf(0, 260, 130, 260, 130, 420), intArrayOf(0, 255, 0, 255, 0, 255), -1)
        }
        // como alarme: vibra mesmo com o app fora da tela
        getSystemService(VibratorManager::class.java).defaultVibrator.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
    }

    private fun mostrar(a: Andamento?) {
        val abrir = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val b = NotificationCompat.Builder(this, CANAL).setSmallIcon(R.drawable.ic_treino).setContentTitle(a?.nome ?: "Treino").setContentText(a?.item?.ex?.nome)
            .setContentIntent(abrir).setOngoing(true).setSilent(true).setCategory(NotificationCompat.CATEGORY_WORKOUT).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        if (a != null) {
            val agora = app.central.agora(); val ligado = SystemClock.elapsedRealtime(); val d = a.descanso
            val st = if (d != null && !a.pausado) Status.Builder().addTemplate("pausa #t#").addPart("t", Status.TimerPart(ligado + d.fim - agora))
                else Status.Builder().addTemplate(if (a.pausado) "em pausa #t#" else "#t#").addPart("t", if (a.pausado) Status.StopwatchPart(ligado - a.ms(agora), ligado) else Status.StopwatchPart(ligado - a.ms(agora)))
            OngoingActivity.Builder(this as Context, 1, b).setStaticIcon(R.drawable.ic_treino).setTouchIntent(abrir).setTitle(a.nome).setStatus(st.build()).build().apply(this)
        }
        startForeground(1, b.build(), FOREGROUND_SERVICE_TYPE_HEALTH)
    }

    override fun onDestroy() { escopo.cancel(); if (acordado.isHeld) acordado.release(); super.onDestroy() }
}
