package io.github.vivicius.treino

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.work.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import treino.Central
import treino.Nuvem
import java.io.File
import java.util.concurrent.TimeUnit

/** open: nos testes, a hora e o sensor são de mentira. */
open class App : Application() {
    open fun hora() = System.currentTimeMillis()
    open fun medidor(): Medidor = MedidorDoRelogio(this)
    val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    lateinit var central: Central; private set
    lateinit var treinador: Treinador; private set

    /** A chave do GitHub fica só na área privada do app, fora de qualquer cópia de segurança. */
    private val cofre by lazy { getSharedPreferences("chave", MODE_PRIVATE) }
    var chave: String?
        get() = cofre.getString("chave", null)
        set(v) { cofre.edit().putString("chave", v).commit(); central.chaveMudou(v != null); if (v != null) sincronizar() }

    override fun onCreate() {
        super.onCreate()
        central = Central(File(filesDir, "treino"), { resources.openRawResource(R.raw.plano_inicial).use { it.readBytes().decodeToString() } }, ::hora, aoMudar = { Enviar.logo(this) })
        central.chaveMudou(chave != null)
        treinador = Treinador(central, medidor(), escopo) { startForegroundService(Intent(this, TreinoService::class.java)) }
        Enviar.sempre(this)
        escopo.launch { central.plano.map { it.lembretes }.distinctUntilChanged().collect { Lembretes.armar(this@App) } }
        escopo.launch { central.comida.collect { Lembretes.recolher(this@App) } }
    }

    fun sincronizar(): Job? { val c = chave ?: return null; return if (central.envio.value.indo) null else escopo.launch(Dispatchers.IO) { central.sincronizarJa(Nuvem(c)) } }
    fun aoAbrir() {
        central.atualizar(); treinador.continuar()
        val e = central.envio.value; if (e.falta || hora() - e.em > 5 * 60_000) sincronizar()
    }
}
val Context.app get() = applicationContext as App

/** Manda e busca as novidades quando houver internet, mesmo com o app fechado. */
class Enviar(ctx: Context, p: WorkerParameters) : CoroutineWorker(ctx, p) {
    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val app = applicationContext.app; val chave = app.chave ?: return@withContext Result.success()
        if (app.central.sincronizarJa(Nuvem(chave)) || app.central.envio.value.erro == Central.CHAVE_RECUSADA) Result.success() else Result.retry()
    }
    companion object {
        private val rede = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        fun logo(ctx: Context) { WorkManager.getInstance(ctx).enqueueUniqueWork("logo", ExistingWorkPolicy.REPLACE, OneTimeWorkRequestBuilder<Enviar>().setConstraints(rede).setInitialDelay(5, TimeUnit.SECONDS).setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES).build()) }
        fun sempre(ctx: Context) { WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("sempre", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<Enviar>(4, TimeUnit.HOURS).setConstraints(rede).build()) }
    }
}

fun chaveValida(s: String?) = s?.trim()?.takeIf { it.matches(Regex("(ghp|github_pat)_[A-Za-z0-9_]{20,}")) }

class ChaveReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        val c = chaveValida(i.getStringExtra("chave")); if (c != null) ctx.app.chave = c
        if (isOrderedBroadcast) setResult(if (c != null) 1 else 2, if (c != null) "guardada" else "invalida", null)
    }
}
