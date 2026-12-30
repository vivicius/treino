// Roteiro no navegador, contra a nuvem de mentira: await import('/_testes/roteiro-site.js'); await partes.ficha()
// Cada parte devolve a lista do que aconteceu, para ler e conferir.
window.T = { d: ms => new Promise(r => setTimeout(r, ms)),
  e: (s, i = 0) => { const e = document.querySelectorAll(s)[i]; if (!e) throw new Error('não achei ' + s + ' em ' + location.hash); return e; },
  c: async (s, i = 0) => { T.e(s, i).click(); await T.d(120); },
  m: async (s, v, i = 0) => { const e = T.e(s, i); e.focus(); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); e.blur(); await T.d(150); },
  est: async () => (await fetch('/_estado')).json(),
  ir: async h => { location.hash = h; await T.d(800); } };
window.R = [];
const nomes = () => [...document.querySelectorAll('.ordem b')].map(b => b.textContent).join(', ');
const S = async () => { const e = await T.est(); return Object.fromEntries(Object.entries(e.arqs).filter(([k]) => /\d\.json$/.test(k)).map(([k, v]) => [k, v.dados.sessoes || {}])); };
window.partes = {
  async ficha() {
    const r = []; await T.ir('#/hoje/B'); await T.c('[data-a=editar]'); r.push('editando: ' + nomes());
    await T.c('.ordem [data-v="1"]'); r.push('desceu a 1ª: ' + nomes()); await T.c('.ordem .tirar', 2); r.push('tirou a 3ª: ' + nomes() + ' | ' + T.e('#aviso').textContent); await T.c('#aviso button'); r.push('desfez: ' + nomes());
    await T.m('[data-m=treinoCampo][data-c=nome]', 'Treino Verde'); await T.c('.cor-verde.cor'); r.push('nome e cor: ' + T.e('.ficha').className + ' | ' + T.e('[data-c=nome]').value);
    await T.c('a[href$="~escolher"]'); await T.d(200); const b = T.e('#busca'); b.focus(); b.value = 'Rosca 21'; b.dispatchEvent(new Event('input', { bubbles: true })); await T.d(100); r.push('foco na busca: ' + (document.activeElement.id === 'busca') + ', opções de criar: ' + document.querySelectorAll('.criar .bt').length);
    await T.c('[data-a=criarEx][data-tipo=carga]'); await T.d(400); r.push('folha fechou: ' + !T.e('#folha').open + ' | ' + nomes() + ' | ' + location.hash);
    await T.c('.ordem a', document.querySelectorAll('.ordem a').length - 1); await T.d(300); r.push('folha: ' + T.e('#titulo-folha').textContent);
    await T.c('[data-a=item][data-c=series][data-v="1"]'); await T.c('[data-a=item][data-c=reps1][data-v="1"]'); await T.c('[data-a=item][data-c=desc][data-v="1"]'); r.push('combinado: ' + [...document.querySelectorAll('.combinado output')].map(o => o.textContent).join(' / '));
    await T.m('[data-m=itemObs]', 'sem balançar'); await T.m('[data-m=itemKg]', '17,5'); await T.c('[data-a=fecharFolha]'); await T.d(400); r.push('fechou: ' + location.hash + ', aberta ' + T.e('#folha').open);
    await T.c('[data-a=editar]'); await T.d(3300); const t = (await T.est()).arqs['treino/plano.json'].dados.treinos.B; r.push('na nuvem: ' + t.nome + ' ' + t.cor + ' ' + JSON.stringify(t.itens.at(-1))); return r;
  },
  async sessao() {
    const r = []; await T.ir('#/historico'); await T.c('a[href="#/historico~anotar"]'); await T.d(300); r.push('opções: ' + document.querySelectorAll('.opcao').length);
    await T.c('.opcao', 0); await T.d(400); r.push('abriu: ' + T.e('#titulo-folha').textContent + ', séries para corrigir: ' + document.querySelectorAll('.serie').length);
    await T.m('[data-m=serie][data-c=kg]', '32,5'); await T.m('[data-m=serie][data-c=reps]', '11'); await T.c('[data-a=maisSerie]', 1); r.push('com mais uma: ' + document.querySelectorAll('.serie').length + ', 1ª carga: ' + T.e('[data-m=serie][data-c=kg]').value);
    await T.m('[data-m=notaTreino]', 'fui sem o relógio'); await T.m('[data-m=duracao]', '45'); await T.m('[data-m=diaTreino]', '2026-11-30'); await T.d(300); r.push('cabeçalho: ' + T.e('#folha header p').textContent + ' | ' + T.e('.numeros').textContent);
    await T.c('[data-a=corrigir]'); await T.d(3300); r.push(Object.entries(await S()).map(([k, v]) => k + ': ' + Object.values(v).map(x => x.del ? 'apagado' : [x.dia, x.nome, x.nota, JSON.stringify(x.itens[1].series[0])].join(' ')).join('; ')).join(' | '));
    const antes = document.querySelectorAll('.lista li').length; await T.c('[data-a=apagarSessao]'); await T.d(500); r.push('apagou: folha aberta ' + T.e('#folha').open + ', lista ' + antes + ' → ' + document.querySelectorAll('.lista li').length); await T.c('#aviso button'); r.push('desfez: lista ' + document.querySelectorAll('.lista li').length); return r;
  },
  async ticktick() {
    const r = []; await T.ir('#/ajustes'); const ligar = async k => { const f = T.e('form[data-f=ticktick]'); f.querySelector('input').value = k; f.requestSubmit(); await T.d(1800); return [...document.querySelectorAll('.situacao')].at(-1).textContent; };
    if (document.querySelector('[data-a=desligarTT]')) await T.c('[data-a=desligarTT]');
    r.push('chave errada: ' + await ligar('errada')); await T.c('[data-a=desligarTT]'); r.push('certa: ' + await ligar('tt-de-teste'));
    let e = await T.est(); const L = () => e.tarefas.filter(t => /^Treino/.test(t.title)).map(t => t.startDate.slice(8, 10) + t.title[7] + (t.status ? '✓' : '')).join(' '); r.push(e.listas.map(l => l.name).join(',') + ': ' + L()); r.push(e.tarefas.find(t => !t.status).content);
    await T.ir('#/historico~anotar'); await T.c('.opcao', 0); await T.d(4500); e = await T.est(); r.push('anotei um treino hoje: ' + L()); const g = e.gravadas; await T.d(4000); r.push('parado 4 s, gravou mais ' + ((await T.est()).gravadas - g)); return r;
  },
  async corrida() { // percurso fixo na ficha A, feito duas vezes; peso; descansos; lembrete; meta
    const r = [], P = (await T.est()).arqs['treino/plano.json'].dados, m = Date.now(); P.treinos.A = { ...P.treinos.A, itens: [{ ex: 'corrida' }, ...P.treinos.A.itens.filter(i => i.ex !== 'corrida')], m }; P.exercicios.corrida = { nome: 'Corrida na rua', grupo: 'cardio', tipo: 'cardio', campos: ['dist'], km: 1.2, m };
    await fetch('/_por', { method: 'POST', body: JSON.stringify({ caminho: 'treino/plano.json', dados: P }) }); await T.ir('#/ajustes'); await T.c('.ajustes [data-a=nuvem]'); await T.d(1500);
    const faz = async (dia, tempo) => { await T.ir('#/historico~anotar'); await T.c('.opcao', 0); await T.d(400); await T.m('[data-m=diaTreino]', dia); await T.m('[data-m=serie][data-c=min]', tempo); r.push(dia + ': ' + T.e('[data-m=serie][data-c=min]').value + ' | ' + (document.querySelector('#folha .corpo').innerText.match(/Corrida na rua[^]{0,80}/) || [''])[0].replace(/\n+/g, ' / ')); await T.c('[data-a=corrigir]'); await T.d(200); r.push('  lido: ' + (T.e('#folha .corpo').innerText.match(/Corrida na rua[^]{0,60}/) || [''])[0].replace(/\s*\n+\s*/g, ' / ')); };
    await faz('2026-11-25', '9:30'); await faz('2026-11-26', '8,5'); await T.d(3300); r.push(Object.values((await S())['treino/2026-11.json']).filter(x => ['2026-11-25', '2026-11-26'].includes(x.dia)).map(x => JSON.stringify(x.itens.find(i => i.ex === 'corrida'))).join('\n'));
    await T.ir('#/hoje/A'); await T.c('.ficha a[href*="/corrida/"]'); await T.d(400); r.push('gráfico: ' + [...document.querySelectorAll('#folha svg[data-pontos]')].map(x => x.dataset.pontos).join().slice(0, 200)); r.push('combinado: ' + T.e('#folha .ajuda').textContent); return r;
  },
};
