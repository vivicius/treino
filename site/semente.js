// O que vem pronto na primeira vez: um ABC bem genérico, a lista de exercícios e as refeições.
// O relógio usa esta mesma lista (relogio/app monta o plano-inicial.json a partir daqui: testes/semente.ts).
// m: 0 em tudo, para qualquer mudança do Vini valer mais que a semente.

const carga = (nome, grupo, passo = 2.5, mais = {}) => ({ nome, grupo, tipo: 'carga', unid: 'kg', passo, m: 0, ...mais });
const corpo = (nome, grupo) => ({ nome, grupo, tipo: 'corpo', m: 0 });
const tempo = (nome, grupo) => ({ nome, grupo, tipo: 'tempo', m: 0 });
const cardio = (nome, campos) => ({ nome, grupo: 'cardio', tipo: 'cardio', campos, m: 0 });

/* Alongamento guiado: cada posição com os segundos (de cada lado, se forem dois). O começo do tempo é para se ajeitar.
   Fundo e longo no que não trabalha no dia; curto (até 30 s) no que vai trabalhar, para não tirar força. */
const um = (nome, seg, dica) => ({ nome, seg, dica }), dois = (nome, seg, dica) => ({ nome, seg, lados: 2, dica });
const alongar = (nome, posicoes) => ({ nome, grupo: 'alongamento', tipo: 'tempo', posicoes, m: 0 });
const soltar = um('Soltar o corpo', 90, 'Balance cada perna para a frente e para o lado, gire os braços e o tronco. Ainda sem esticar forte.');
const giro = seg => dois('Avanço com giro', seg, 'Uma perna bem à frente e as mãos no chão. Abra o braço de dentro para o teto e volte, devagar.');
const parede = seg => dois('Quadríceps na parede', seg, 'Joelho de trás no chão, com almofada, e a canela subindo pela parede. Aperte o glúteo e levante o tronco.');
const pombo = seg => dois('Pombo', seg, 'Canela da frente atravessada e quadril virado para a frente. Deite o tronco por cima da perna.');
const espacate = (seg, curto) => dois('Meio espacate', seg, `${curto ? 'Curto de propósito: a perna trabalha hoje. ' : ''}Um joelho no chão e a outra perna esticada à frente. Leve o peito na direção do pé, com as costas retas.`);
const bastao = um('Toalha por cima', 40, 'Segure uma toalha esticada e leve da frente até atrás da cabeça, com os braços retos. Sem parar.');
const peitoChao = seg => dois('Peito no chão', seg, 'De bruços, um braço aberto para o lado. Empurre o chão com a outra mão e role o corpo por cima do ombro.');
const dorsal = (seg, curto) => dois('Costas no batente', seg, `${curto ? 'Curto de propósito: as costas trabalham hoje. ' : ''}Segure o batente da porta com uma mão e jogue o quadril para trás, até esticar do braço à cintura.`);
const atras = dois('Braço atrás da cabeça', 40, 'Cotovelo para cima e mão nas costas. Puxe o cotovelo com a outra mão.');
const torcao = seg => dois('Torção deitada', seg, 'Deitado, leve um joelho para o lado contrário e deixe os dois ombros no chão.');

export const EXERCICIOS = {
  'along-quadril': alongar('Alongar quadril e pernas', [soltar, giro(40), parede(55), pombo(55), espacate(50),
    um('Borboleta', 60, 'Solas dos pés juntas e calcanhares perto. Incline o tronco sem arredondar as costas.'),
    um('Pernas abertas', 75, 'Sentado, com as pernas o mais abertas que der. Caminhe com as mãos para a frente a cada vez que soltar o ar.'),
    bastao, dois('Peito no batente', 25, 'Curto de propósito: o peito trabalha hoje. Antebraço no batente da porta e corpo girando para o outro lado.')]),
  'along-peito': alongar('Alongar peito e quadril', [soltar, peitoChao(55),
    um('Camelo', 40, 'De joelhos, quadril para a frente, leve as mãos aos calcanhares. Se for demais, deixe as mãos na cintura.'),
    parede(50), pombo(55), espacate(50), atras, torcao(30), dorsal(25, true)]),
  'along-tronco': alongar('Alongar peito e costas', [soltar, peitoChao(60), dorsal(50),
    um('Gato esticado', 60, 'De quatro, caminhe com as mãos para a frente e desça o peito até o chão. O quadril fica em cima dos joelhos.'),
    atras, um('Ponte', 30, 'Deitado, mãos ao lado da cabeça, suba o corpo inteiro. Se não subir, faça o camelo.'), torcao(40),
    um('Agachar e ficar', 45, 'Agache fundo, com o calcanhar no chão, e empurre os joelhos para fora com os cotovelos.'), giro(30), espacate(25, true)]),
  'along-pernas': alongar('Alongar pernas e coluna', [soltar,
    dois('Lagarto', 60, 'Pé da frente por fora das mãos e perna de trás esticada. Desça os antebraços para o chão.'), parede(50), espacate(50),
    um('Sapo', 75, 'De quatro, com os joelhos bem abertos e os pés para fora. Empurre o quadril para trás.'),
    dois('Torção sentada', 45, 'Cruze uma perna por cima da outra e gire o tronco para o lado dela, usando o braço de alavanca.'),
    um('Cobra', 30, 'Curto de propósito: o abdômen trabalha hoje. De bruços, empurre o chão e suba o peito.'), bastao,
    dois('Panturrilha na parede', 25, 'Curto de propósito: ela trabalha hoje. Perna de trás reta e calcanhar no chão.')]),

  'supino-reto': carga('Supino reto', 'peito'),
  'supino-inclinado': carga('Supino inclinado', 'peito'),
  'supino-halteres': carga('Supino com halteres', 'peito', 1),
  'crucifixo': carga('Crucifixo', 'peito', 1),
  'voador': carga('Voador', 'peito'),
  'crossover': carga('Crossover', 'peito'),
  'flexao': corpo('Flexão', 'peito'),

  'puxada-frente': carga('Puxada na frente', 'costas'),
  'puxada-triangulo': carga('Puxada com triângulo', 'costas'),
  'pull-down': carga('Pull down', 'costas'),
  'remada-baixa': carga('Remada baixa', 'costas'),
  'remada-maquina': carga('Remada na máquina', 'costas'),
  'remada-banco': carga('Remada no banco', 'costas', 1),
  'serrote': carga('Serrote', 'costas', 1),
  'remada-curvada': carga('Remada curvada', 'costas'),
  'barra-fixa': corpo('Barra fixa', 'costas'),
  'levantamento-terra': carga('Levantamento terra', 'costas', 5),

  'desenvolvimento': carga('Desenvolvimento', 'ombro', 1),
  'elevacao-lateral': carga('Elevação lateral', 'ombro', 1),
  'elevacao-frontal': carga('Elevação frontal', 'ombro', 1),
  'crucifixo-inverso': carga('Crucifixo inverso', 'ombro', 1),
  'encolhimento': carga('Encolhimento', 'ombro', 2),

  'rosca-direta': carga('Rosca direta', 'bíceps', 1),
  'rosca-alternada': carga('Rosca alternada', 'bíceps', 1),
  'rosca-martelo': carga('Rosca martelo', 'bíceps', 1),
  'rosca-45': carga('Rosca 45°', 'bíceps', 1),
  'rosca-corda': carga('Rosca na corda', 'bíceps'),
  'rosca-maquina': carga('Rosca na máquina', 'bíceps'),

  'triceps-corda': carga('Tríceps na corda', 'tríceps'),
  'triceps-barra': carga('Tríceps na barra', 'tríceps'),
  'triceps-testa': carga('Tríceps testa', 'tríceps', 1),
  'triceps-frances': carga('Tríceps francês', 'tríceps', 1),
  'mergulho': corpo('Mergulho', 'tríceps'),

  'agachamento': carga('Agachamento', 'pernas', 5),
  'leg-press': carga('Leg press', 'pernas', 10),
  'cadeira-extensora': carga('Cadeira extensora', 'pernas', 5),
  'mesa-flexora': carga('Mesa flexora', 'pernas', 5),
  'cadeira-abdutora': carga('Cadeira abdutora', 'pernas', 5),
  'cadeira-adutora': carga('Cadeira adutora', 'pernas', 5),
  'stiff': carga('Stiff', 'pernas', 2),
  'afundo': carga('Afundo', 'pernas', 1),
  'panturrilha': carga('Panturrilha', 'pernas', 5),

  'prancha': tempo('Prancha', 'abdômen'),
  'abdominal': corpo('Abdominal', 'abdômen'),
  'abdominal-maquina': carga('Abdominal na máquina', 'abdômen', 5),
  'elevacao-joelhos': corpo('Elevação de joelhos', 'abdômen'),

  'corrida': { ...cardio('Corrida na rua', ['dist']), km: 1 }, // percurso fixo: só o tempo muda
  'esteira': cardio('Esteira', ['vel', 'inc']),
  'bicicleta': cardio('Bicicleta', ['nivel']),
  'eliptico': cardio('Elíptico', ['nivel']),
  'escada': cardio('Escada', ['nivel']),
};

const faz = (ex, series, reps, desc) => ({ ex, series, reps, desc });
const solta = ex => ({ ex, series: 1, desc: 0 });
const aquecer = { ex: 'esteira', min: 5, vel: 5.5, inc: 0 };
const fechar = { ex: 'esteira', min: 15, vel: 6, inc: 2 };

export const TREINOS = {
  A: {
    nome: 'Treino A', sub: 'Peito, ombro e tríceps', cor: 'amarela', ordem: 1, m: 0,
    itens: [solta('along-quadril'), aquecer, faz('supino-reto', 3, [8, 12], 90), faz('supino-inclinado', 3, [8, 12], 90), faz('desenvolvimento', 3, [8, 12], 90),
      faz('elevacao-lateral', 3, [10, 15], 60), faz('triceps-corda', 3, [10, 15], 60), fechar],
  },
  B: {
    nome: 'Treino B', sub: 'Costas e bíceps', cor: 'azul', ordem: 2, m: 0,
    itens: [solta('along-peito'), aquecer, faz('puxada-frente', 3, [8, 12], 90), faz('remada-baixa', 3, [8, 12], 90), faz('serrote', 3, [8, 12], 90),
      faz('rosca-direta', 3, [8, 12], 60), faz('rosca-martelo', 3, [10, 12], 60), fechar],
  },
  C: {
    nome: 'Treino C', sub: 'Pernas e abdômen', cor: 'rosa', ordem: 3, m: 0,
    itens: [solta('along-tronco'), aquecer, faz('leg-press', 3, [10, 12], 120), faz('agachamento', 3, [8, 12], 120), faz('cadeira-extensora', 3, [10, 15], 60),
      faz('mesa-flexora', 3, [10, 15], 60), faz('panturrilha', 3, [12, 15], 45), { ex: 'prancha', series: 3, seg: 30, desc: 45 }],
  },
};

export const REFEICOES = {
  cafe: { nome: 'Café da manhã', combinado: 'com carboidrato', ordem: 1, m: 0 },
  almoco: { nome: 'Almoço', combinado: 'com carboidrato', ordem: 2, m: 0 },
  tarde: { nome: 'Lanche da tarde', combinado: 'uma fruta', ordem: 3, m: 0 },
  janta: { nome: 'Janta', combinado: '', ordem: 4, m: 0 },
};

export const AJUSTES = { meta: { val: 3, m: 0 }, nascimento: { val: null, m: 0 }, fcmax: { val: null, m: 0 } };

export const planoInicial = () => structuredClone({ v: 1, exercicios: EXERCICIOS, treinos: TREINOS, refeicoes: REFEICOES, ajustes: AJUSTES });
