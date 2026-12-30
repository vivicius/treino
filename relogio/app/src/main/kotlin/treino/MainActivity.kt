package io.github.vivicius.treino

import android.Manifest
import android.app.RemoteInput
import android.content.Intent
import android.os.Bundle
import android.view.inputmethod.EditorInfo
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts.RequestMultiplePermissions
import androidx.activity.result.contract.ActivityResultContracts.RequestPermission
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.wear.ambient.AmbientLifecycleObserver
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.SwipeToDismissBox
import androidx.wear.input.RemoteInputIntentHelper
import androidx.wear.input.wearableExtender
import kotlinx.coroutines.launch
import java.time.LocalDate

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        /* tela em descanso: usa a peça que existe em todo relógio. A nova, do Compose (rememberAmbientModeManager), fecha o app nos sistemas que não a têm */
        if (runCatching { Class.forName("com.google.android.wearable.compat.WearableActivityController") }.isSuccess) lifecycle.addObserver(AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
            override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) { apagada = true }
            override fun onExitAmbient() { apagada = false }
            override fun onUpdateAmbient() { minuto++ }
        }))
        if (savedInstanceState == null) verPedido(intent)
        setContent { Tema { Raiz(app, apagada, minuto, pedido) { pedido = null } } }
    }
    /** Tocou no lembrete: abre direto na comida. */
    private var pedido by mutableStateOf<Tela?>(null)
    private fun verPedido(i: Intent?) { if (i?.getStringExtra(Lembretes.ABRIR) == "comida") pedido = Tela.Comer }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); verPedido(intent) }
    private var apagada by mutableStateOf(false)
    private var minuto by mutableIntStateOf(0) // com a tela em descanso o sistema só deixa redesenhar uma vez por minuto
    override fun onResume() { super.onResume(); app.aoAbrir() }
}

/** Abre a escrita do relógio: falar, teclado, ou digitar pelo celular. */
@Composable
fun ditado(titulo: String, aoOuvir: (String) -> Unit): () -> Unit {
    val ouvir by rememberUpdatedState(aoOuvir)
    val abrir = rememberLauncherForActivityResult(StartActivityForResult()) { r -> r.data?.let { RemoteInput.getResultsFromIntent(it)?.getCharSequence("t")?.toString()?.trim()?.takeIf(String::isNotEmpty)?.let(ouvir) } }
    return {
        val campo = RemoteInput.Builder("t").setLabel(titulo).wearableExtender { setEmojisAllowed(false); setInputActionType(EditorInfo.IME_ACTION_DONE) }.build()
        abrir.launch(RemoteInputIntentHelper.createActionRemoteInputIntent().also { RemoteInputIntentHelper.putRemoteInputsExtra(it, listOf(campo)) })
    }
}

@Composable
fun Raiz(app: App, ambiente: Boolean, minuto: Int = 0, pedido: Tela? = null, atendido: () -> Unit = {}) {
    val c = app.central; val treinador = app.treinador; val escopo = rememberCoroutineScope(); val ctx = LocalContext.current
    val plano by c.plano.collectAsStateWithLifecycle(); val sessoes by c.sessoes.collectAsStateWithLifecycle(); val comida by c.comida.collectAsStateWithLifecycle(); val pesos by c.pesos.collectAsStateWithLifecycle()
    val andamento by c.andamento.collectAsStateWithLifecycle(); val envio by c.envio.collectAsStateWithLifecycle(); val corpo by treinador.corpo.collectAsStateWithLifecycle()
    val pilha = remember { mutableStateListOf<Tela>(Tela.Inicio).also { if (c.andamento.value != null) it += Tela.Treinar } }
    fun abrir(t: Tela) { if (pilha.last() != t) pilha += t }
    fun fechar() { if (pilha.size > 1) pilha.removeAt(pilha.lastIndex) }

    LaunchedEffect(pedido) { if (pedido != null) { abrir(pedido); atendido() } }

    /* os lembretes de refeição precisam de autorização para avisar: pede ao abrir, só se houver algum ligado */
    val temLembrete = plano.lembretes.isNotEmpty(); var podeAvisar by remember { mutableStateOf(ctx.pode(Manifest.permission.POST_NOTIFICATIONS)) }
    val pedirAviso = rememberLauncherForActivityResult(RequestPermission()) { podeAvisar = it }
    LaunchedEffect(temLembrete) { if (temLembrete && !podeAvisar) pedirAviso.launch(Manifest.permission.POST_NOTIFICATIONS) }

    /* começar: pede a autorização dos sensores uma vez e avisa se outro app já está medindo */
    var esperando by remember { mutableStateOf<((Boolean) -> Unit)?>(null) }; var conflito by remember { mutableStateOf<((Boolean) -> Unit)?>(null) }; var acabar by remember { mutableStateOf(false) }
    fun ir(oQue: (Boolean) -> Unit, medir: Boolean) { conflito = null; treinador.comecar(oQue, medir); abrir(Tela.Treinar) }
    fun seguir(oQue: (Boolean) -> Unit) { val pode = ctx.pode(PERMISSAO_CORACAO); escopo.launch { if (pode && treinador.outroApp()) conflito = oQue else ir(oQue, pode) } }
    val pedir = rememberLauncherForActivityResult(RequestMultiplePermissions()) { esperando?.let { esperando = null; seguir(it) } }
    fun querer(oQue: (Boolean) -> Unit) {
        val falta = listOf(PERMISSAO_CORACAO, Manifest.permission.ACTIVITY_RECOGNITION, Manifest.permission.POST_NOTIFICATIONS).filterNot { ctx.pode(it) }
        if (falta.isEmpty()) seguir(oQue) else { esperando = oQue; pedir.launch(falta.toTypedArray()) }
    }
    fun terminar() { acabar = false; escopo.launch { val id = treinador.terminar(); while (pilha.size > 1) fechar(); if (id != null) abrir(Tela.Fim(id)) } }

    // o treino pode acabar sem passar por aqui (ficou esquecido aberto): sai das telas dele
    LaunchedEffect(andamento == null) { if (andamento == null) pilha.removeAll { it == Tela.Treinar || it == Tela.Exercicios || it == Tela.Outro || it == Tela.Maquinas } }

    val a = andamento; val base = a?.descanso?.fim ?: a?.contagem?.let { k -> k.desde?.minus(k.acum) } ?: a?.let { it.ini + it.pausaMs } ?: 0
    val agora = agoraVivo(c.agora, base, ambiente || a == null || a.pausado, minuto)
    val comentar = ditado("Comentário") { t -> val fim = pilha.last() as? Tela.Fim; if (fim != null) c.comoFoi(fim.id, nota = t) else c.mexer { x, _ -> x.anotar(t) } }
    val escreverChave = ditado("Chave da nuvem") { t -> chaveValida(t)?.let { app.chave = it } }
    val maos = Maos(c::mexer, treinador::pausar, treinador::retomar, { acabar = true }, ::abrir, comentar, treinador::medirDeNovo)

    @Composable fun mostrar(t: Tela) { when (t) {
        Tela.Inicio -> TelaInicio(plano, sessoes, comida, pesos.lastOrNull(), a, envio, c.hoje(), agora, c.soCardio?.value?.nome, { id -> querer { m -> c.comecar(id, m) } }, { querer { m -> c.comecarCardio(m) } }, ::abrir)
        Tela.Treinar -> a?.let { TelaTreino(it, sessoes, corpo, c.medidas(), plano.fcMaxima(LocalDate.now().year), agora, ambiente, maos, sobra = plano.sobraEm(c.hoje())) }
        Tela.Comer -> TelaComida(plano, comida, c.hoje(), podeAvisar, { pedirAviso.launch(Manifest.permission.POST_NOTIFICATIONS) }) { c.marcarComida(it) }
        Tela.Corpo -> TelaCorpo(pesos.lastOrNull(), plano.altura, c.hoje(), ::abrir)
        Tela.Peso -> TelaAcertar("Peso", Campo("kg", .5, .1, 25.0, 300.0), pesos.lastOrNull()?.kg ?: 60.0) { c.anotarPeso(it); fechar() }
        Tela.Altura -> TelaAcertar("Altura", Campo("cm", 1.0, 1.0, 100.0, 230.0), (plano.altura ?: 170).toDouble()) { c.anotarAltura(it.toInt()); fechar() }
        Tela.Guardar -> TelaNuvem(envio, { app.sincronizar() }, escreverChave)
        Tela.Exercicios -> a?.let { x -> TelaExercicios(x, { k -> c.mexer { b, _ -> b.ir(k).copy(descanso = b.descanso) }; fechar() }) { abrir(Tela.Outro) } }
        Tela.Outro -> TelaOutro(plano) { id -> c.mexer { b, _ -> b.incluir(id, plano, sessoes) }; while (pilha.last() == Tela.Outro || pilha.last() == Tela.Exercicios) fechar() }
        Tela.Maquinas -> a?.item?.let { i -> TelaMaquinas(i) { m -> c.mexer { b, _ -> b.maquina(m) }; fechar() } }
        is Tela.Fim -> remember(t.id, sessoes) { c.sessao(t.id) }?.let { s -> TelaFim(s, sessoes, { c.comoFoi(t.id, esf = it) }, comentar, ::fechar) }
    } }

    AppScaffold(timeText = {}) {
        BackHandler(pilha.size > 1) { fechar() }
        SwipeToDismissBox(::fechar, backgroundKey = pilha.getOrNull(pilha.size - 2) ?: "nada", contentKey = pilha.last(), userSwipeEnabled = pilha.size > 1) { fundo -> if (!fundo) mostrar(pilha.last()) else pilha.getOrNull(pilha.size - 2)?.let { mostrar(it) } }
        val falta = a?.itens?.count { !it.feito } ?: 0
        Pergunta(acabar, if (a?.feitas == 0 && a.contagem == null) "Nada anotado" else "Terminar?", if (a?.feitas == 0 && a.contagem == null) "o treino some sem deixar registro" else if (falta > 0) "${plural(falta, "exercício", "exercícios")} sem terminar" else null,
            if (a?.feitas == 0 && a.contagem == null) "Sair do treino" else "Terminar e guardar", Cor.cartolina(a?.cor), ::terminar) { acabar = false }
        Pergunta(conflito != null, "Outro app está medindo", "o relógio só mede um treino por vez", "Medir aqui", Cor.cartolina(null), { conflito?.let { ir(it, true) } }, "Só anotar" to { conflito?.let { ir(it, false) } }) { conflito = null }
    }
}
