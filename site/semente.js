// O que vem pronto na primeira vez: um ABC bem genérico, a lista de exercícios e as refeições.
// O relógio usa esta mesma lista (relogio/app monta o plano-inicial.json a partir daqui: testes/semente.ts).
// m: 0 em tudo, para qualquer mudança do Vini valer mais que a semente.

const carga = (nome, grupo, passo = 2.5, mais = {}) => ({ nome, grupo, tipo: 'carga', unid: 'kg', passo, m: 0, ...mais });
const corpo = (nome, grupo) => ({ nome, grupo, tipo: 'corpo', m: 0 });
const tempo = (nome, grupo) => ({ nome, grupo, tipo: 'tempo', m: 0 });
const cardio = (nome, campos) => ({ nome, grupo: 'cardio', tipo: 'cardio', campos, m: 0 });

export const EXERCICIOS = {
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
const aquecer = { ex: 'esteira', min: 5, vel: 5.5, inc: 0 };
const fechar = { ex: 'esteira', min: 15, vel: 6, inc: 2 };

export const TREINOS = {
  A: {
    nome: 'Treino A', sub: 'Peito, ombro e tríceps', cor: 'amarela', ordem: 1, m: 0,
    itens: [aquecer, faz('supino-reto', 3, [8, 12], 90), faz('supino-inclinado', 3, [8, 12], 90), faz('desenvolvimento', 3, [8, 12], 90),
      faz('elevacao-lateral', 3, [10, 15], 60), faz('triceps-corda', 3, [10, 15], 60), fechar],
  },
  B: {
    nome: 'Treino B', sub: 'Costas e bíceps', cor: 'azul', ordem: 2, m: 0,
    itens: [aquecer, faz('puxada-frente', 3, [8, 12], 90), faz('remada-baixa', 3, [8, 12], 90), faz('serrote', 3, [8, 12], 90),
      faz('rosca-direta', 3, [8, 12], 60), faz('rosca-martelo', 3, [10, 12], 60), fechar],
  },
  C: {
    nome: 'Treino C', sub: 'Pernas e abdômen', cor: 'rosa', ordem: 3, m: 0,
    itens: [aquecer, faz('leg-press', 3, [10, 12], 120), faz('agachamento', 3, [8, 12], 120), faz('cadeira-extensora', 3, [10, 15], 60),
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
