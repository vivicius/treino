package io.github.vivicius.treino

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import treino.diaDe
import treino.proximoLembrete

/** Lembretes de refeição. Fica armado um alarme por vez, o do próximo; ao tocar, arma o seguinte. */
object Lembretes {
    private const val CANAL = "lembretes"
    const val TOCAR = "treino.LEMBRETE"; const val COMI = "treino.COMI"; const val ABRIR = "tela"
    private const val VALE_POR = 3 * 3600_000L

    private fun avisos(ctx: Context) = ctx.getSystemService(NotificationManager::class.java)
    private fun intento(ctx: Context, acao: String) = Intent(ctx, LembreteReceiver::class.java).setAction(acao)
    private const val TROCA = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

    fun armar(app: App) {
        val alarmes = app.getSystemService(AlarmManager::class.java); val prox = proximoLembrete(app.central.plano.value, app.hora())
        val i = intento(app, TOCAR); if (prox != null) i.putExtra("quando", prox.first).putExtra("refeicoes", prox.second.toTypedArray())
        val p = PendingIntent.getBroadcast(app, 0, i, TROCA)
        if (prox == null) alarmes.cancel(p) else if (alarmes.canScheduleExactAlarms()) alarmes.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, prox.first, p) else alarmes.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, prox.first, p)
    }

    /** Antes de avisar, vê na nuvem se a refeição já foi marcada pelo site. Sem internet, avisa com o que sabe. */
    suspend fun tocar(app: App, quando: Long, refeicoes: List<String>) {
        if (app.hora() - quando !in -60_000..VALE_POR) return // o relógio estava desligado, ou a hora mudou: já não serve
        app.sincronizar()?.let { withTimeoutOrNull(7000) { it.join() } }
        val dia = diaDe(quando); val plano = app.central.plano.value
        avisos(app).createNotificationChannel(NotificationChannel(CANAL, "Lembretes de refeição", NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(true) })
        for ((id, r) in plano.refeicoes) if (id in refeicoes && r.aviso != null && !app.central.comeu(id, dia)) {
            val comi = PendingIntent.getBroadcast(app, id.hashCode(), intento(app, COMI).putExtra("dia", dia).putExtra("refeicao", id), TROCA)
            val abrir = PendingIntent.getActivity(app, 1, Intent(app, MainActivity::class.java).putExtra(ABRIR, "comida").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK), TROCA)
            avisos(app).notify(id, 2, NotificationCompat.Builder(app, CANAL).setSmallIcon(R.drawable.ic_treino).setContentTitle(r.nome).setContentText(r.combinado.ifEmpty { "já comeu?" })
                .addAction(NotificationCompat.Action.Builder(R.drawable.ic_treino, "Comi", comi).build()).setContentIntent(abrir).setAutoCancel(true).setLocalOnly(true)
                .setTimeoutAfter(VALE_POR).setCategory(NotificationCompat.CATEGORY_REMINDER).setPriority(NotificationCompat.PRIORITY_HIGH).build())
        }
    }
    /** Marcou em qualquer lugar (aqui, no aviso ou no site): o aviso some. */
    fun recolher(app: App) { for ((id, _) in app.central.plano.value.refeicoes) if (app.central.comeu(id)) avisos(app).cancel(id, 2) }
}

/** Recebe o alarme, o botão Comi e as horas em que é preciso armar de novo: relógio ligou, app atualizado, hora mudou. */
class LembreteReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        val app = ctx.app
        when (i.action) {
            Lembretes.TOCAR -> {
                val quando = i.getLongExtra("quando", 0); val refeicoes = i.getStringArrayExtra("refeicoes").orEmpty().toList() // antes de armar: armar troca os dados do alarme
                Lembretes.armar(app); val espera: PendingResult? = goAsync()
                app.escopo.launch { try { Lembretes.tocar(app, quando, refeicoes) } finally { espera?.finish() } }
            }
            Lembretes.COMI -> { val r = i.getStringExtra("refeicao") ?: return; app.central.marcarComida(r, i.getStringExtra("dia") ?: app.central.hoje(), true); ctx.getSystemService(NotificationManager::class.java).cancel(r, 2) }
            else -> Lembretes.armar(app)
        }
    }
}
