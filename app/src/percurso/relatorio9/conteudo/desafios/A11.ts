// Relatório dinâmico: capítulo "Letramento em IA para professores" (rascunho). Texto geral, sem nome de país e sem
// números do plano; os números entram pelos marcadores e o que é do país fica em paises/<ISO>.ts.
// Condições: ids `categoria.chave` (ver regras.ts) e fatos nomeados (fato: 'piloto' | 'presencial' | 'online' | 'diaMalUsado').
import type { ConteudoDesafio } from '../../tipos';
import { ID } from '../../regras';

export const A11: ConteudoDesafio = {
  id: 'A11', versao: '2026-12', estado: 'rascunho',
  nome: 'Letramento em IA para professores',
  ideiaCentral: 'O professor é quem transforma uma ferramenta em aprendizagem, ou impede que ela atrapalhe.',
  perguntasAbertura: ['O que é e por que importa?', 'Como fazer?', 'Quanto custa e como medir?'],
  porQue: 'O professor já encontra a IA na escola, muitas vezes sem preparo para usá-la ou ensiná-la.',
  onde: 'Todas as redes, com turmas na região dos professores.',
  quem: [
    { se: { todas: [ID.formadores] }, valor: 'Redes de ensino, universidades e institutos; {formadores} formadores.' },
    { valor: 'Redes de ensino, universidades e institutos.' },
  ],
  como: [
    { se: { todas: [ID.formadores], fato: 'piloto' }, valor: 'Formar formadores, testar, avaliar e ampliar em turmas de {turma}.' },
    { se: { fato: 'piloto' }, valor: 'Testar em um piloto, avaliar e ampliar em turmas de {turma}.' },
    { valor: 'Formar em turmas de {turma}, com acompanhamento das redes.' },
  ],
  oQueE: ['Letramento em IA é saber o que a tecnologia faz, onde ela erra e quando usá-la. Para o professor, isso tem três partes: entender como a IA funciona, usar com critério no planejamento e na aula e ensinar o estudante a pensar com ela e apesar dela. A UNESCO organiza essas competências em cinco áreas e três níveis de avanço.'],
  fontesOQueE: ['unescoProfessores'],
  porQueImporta: ['A mesma ferramenta pode poupar tempo ou produzir uma aula errada. Quem percebe a diferença é o professor. Por isso, a formação vem antes da compra de ferramentas para estudantes.'],
  aLevantar: ['Quantos professores já fizeram formação em IA, por rede e região.', 'Se a formação tem tempo reservado na carga horária.', 'Que redes já oferecem cursos sobre IA e em que formato.'],
  passos: [
    { se: { alguma: [ID.curso, ID.formadores, ID.naEscola] }, valor: { acao: 'Definir as competências.', detalhe: 'Adaptar o referencial da UNESCO e as orientações nacionais à realidade das redes.', responsavel: 'coordenação e universidades', produto: 'matriz de competências' } },
    { se: { todas: [ID.curso, ID.avalProf] }, valor: { acao: 'Criar o curso e a avaliação.', detalhe: 'Testar com um grupo pequeno de professores antes do piloto.', responsavel: 'instituições formadoras', produto: 'curso e instrumento' } },
    { se: { todas: [ID.curso], nenhuma: [ID.avalProf] }, valor: { acao: 'Criar o curso.', detalhe: 'Testar com um grupo pequeno de professores antes de abrir as turmas.', responsavel: 'instituições formadoras', produto: 'curso pronto' } },
    { se: { todas: [ID.formadores] }, valor: { acao: 'Formar os formadores.', detalhe: 'Escolher professores experientes, de todas as regiões.', responsavel: 'universidades e institutos', produto: 'formadores certificados' } },
    { se: { alguma: [ID.curso], fato: 'piloto' }, valor: { acao: 'Fazer o piloto.', detalhe: '{profPiloto} professores em redes diferentes entre si, incluindo as de menor estrutura.', responsavel: 'redes', produto: 'relatório do piloto' } },
    { se: { alguma: [ID.curso], fato: 'piloto' }, valor: { acao: 'Decidir com base no piloto.', detalhe: 'Comparar conclusão, competências e custo com os critérios definidos antes.', responsavel: 'comitê', produto: 'decisão registrada' } },
    { se: { alguma: [ID.curso], fato: 'piloto' }, valor: { acao: 'Ampliar em ondas.', detalhe: 'Começar pelas redes que já liberaram o tempo dos professores.', responsavel: 'redes', produto: 'metas por rede' } },
    { se: { todas: [ID.mentoria] }, valor: { acao: 'Acompanhar depois do curso.', detalhe: 'Mentores visitam os professores e registram o que mudou na aula.', responsavel: 'redes', produto: 'registro das visitas' } },
  ],
  riscos: [
    { se: { alguma: [ID.curso, ID.naEscola] }, valor: { se: 'O professor não ser liberado', fazer: 'Pactuar o tempo com cada rede antes de abrir turmas' } },
    { se: { todas: [ID.formadores] }, valor: { se: 'A qualidade cair na formação em cascata', fazer: 'Observar aulas dos formadores e manter material único' } },
    { valor: { se: 'O conteúdo ficar velho', fazer: 'Revisar o curso a cada fase; ensinar princípios, não marcas' } },
    { valor: { se: 'O curso virar propaganda de uma ferramenta', fazer: 'Proibir conteúdo comercial e usar mais de uma opção' } },
    { se: { nenhuma: [ID.curso, ID.formadores, ID.naEscola] }, valor: { se: 'A avaliação medir sem haver formação', fazer: 'Ligar a avaliação a um curso já oferecido pelas redes' } },
  ],
  indicadores: [
    { se: { alguma: [ID.curso, ID.naEscola] }, valor: { nome: 'Conclusão', como: 'Registro das turmas', partida: '0', meta: '80%', propostaDaFerramenta: true } },
    { se: { todas: [ID.avalProf] }, valor: { nome: 'Aprendizagem', como: 'Avaliação antes e depois', partida: null, meta: 'Avanço em 70% dos professores', propostaDaFerramenta: true } },
    { valor: { nome: 'Mudança na prática', como: 'Observação em amostra, 3 meses depois', partida: null, meta: '50% aplicam o que aprenderam', propostaDaFerramenta: true } },
    { valor: { nome: 'Equidade', como: 'Conclusão por região, zona e etapa', partida: null, meta: 'Diferença de até 10 pontos', propostaDaFerramenta: true } },
    { valor: { nome: 'Custo real', como: 'Gasto por professor formado', partida: '{porProfessor}', meta: 'Até 10% acima do previsto', propostaDaFerramenta: true } },
  ],
  experiencias: [
    { valor: { pais: 'EST', nome: 'Estônia', fontes: ['estonia'], dados: { escolas: 154, professores: 4900, estudantes: 20000 },
      fato: 'O programa AI Leap começou em agosto de 2025, em {x.escolas} escolas de ensino médio, com cerca de {x.professores} professores e {x.estudantes} estudantes. Os professores foram formados antes; os estudantes receberam a ferramenta depois.',
      tabela: { cab: ['O que foi medido', 'Meta', 'Resultado em maio de 2026'], linhas: [['Professores em comunidades de aprendizagem', '80%', '69%'], ['Professores que relatam mudar o modo de ensinar', '70%', '70%'], ['Estudantes que ativaram a conta', '80%', '63%'], ['Uso semanal entre as contas ativadas', '60%', '20%']] },
      licao: 'A adesão dos professores foi mais forte que o uso da ferramenta pelos estudantes. O país publicou metas e resultados, inclusive os que ficaram abaixo do esperado. O plano alcança cerca de {x.vezes} vezes esse número de professores: a lógica pode ser adaptada, mas não copiada.' } },
  ],
  chamadas: {
    situacao: 'Onde o país está', propostaCurso: 'O que o professor vai aprender', comoFazer: 'Como formar os {professores} professores',
    quantoCusta: 'De onde vem o custo, e como reduzi-lo sem perder qualidade', comoMedir: 'Como saber se deu certo',
  },
  blocoProprio: ['propostaCurso', 'escalaFase', 'comoContratar', 'decisaoPiloto'],
  extras: [
    { se: { alguma: [ID.curso, ID.formadores, ID.naEscola] }, valor: { id: 'evidencia', apos: 'situacao', titulo: 'O que a evidência diz sobre formar professores', blocos: [
      { k: 'p', txt: 'Uma revisão de programas em países de renda baixa e média associou maiores ganhos de aprendizagem a quatro características. Os programas de governo em larga escala costumam ter menos de cada uma.', fontes: ['popova'] },
      { k: 'tabela', cab: ['O que está ligado a melhores resultados', 'Este plano tem?'], larg: ['56%', '44%'], linhas: [
        { se: { fato: 'presencial' }, valor: ['Prática durante o curso, com aulas simuladas', 'Previsto, na parte presencial'] },
        { se: { fato: 'online' }, valor: ['Prática durante o curso, com aulas simuladas', 'Não: a formação é toda online'] },
        { se: { alguma: [ID.curso] }, valor: ['Foco em uma disciplina, em vez de temas gerais', 'Parcial: depende do desenho do curso'] },
        { se: { alguma: [ID.mentoria, ID.naEscola] }, valor: ['Visitas de acompanhamento depois do curso', 'Sim: acompanhamento selecionado'] },
        { se: { nenhuma: [ID.mentoria, ID.naEscola] }, valor: ['Visitas de acompanhamento depois do curso', 'Não: mentoria não foi selecionada'] },
        { se: { alguma: [ID.certificacao, ID.credenciais] }, valor: ['Incentivo na carreira, como progressão', 'Sim: certificação selecionada'] },
        { se: { nenhuma: [ID.certificacao, ID.credenciais] }, valor: ['Incentivo na carreira, como progressão', 'Não: certificação não foi selecionada'] },
      ] },
      { k: 'dec', se: { nenhuma: [ID.mentoria, ID.naEscola] }, titulo: 'O que isso significa.', txt: 'O plano forma muitos professores, mas ainda não garante mudança na sala de aula. Acrescentar acompanhamento e reconhecimento na carreira é a melhoria mais importante a discutir.' },
    ] } },
    { se: { alguma: [ID.curso] }, valor: { id: 'exemplo', apos: 'propostaCurso', titulo: 'Um exemplo do dia a dia', blocos: [
      { k: 'antesDepois', antes: 'A professora de história pede à IA um texto sobre um fato histórico. O texto cita uma carta que nunca existiu. Ela não percebe e distribui à turma.', depois: 'Ela pede dois textos, confere as fontes e leva o erro para a aula. A turma procura o que está errado e discute como verificar uma informação.' },
      { k: 'nota', txt: 'Situação fictícia, criada para ilustrar o objetivo do curso.' },
    ] } },
    { se: { alguma: [ID.curso, ID.naEscola] }, valor: { id: 'equidade', apos: 'exemplo', titulo: 'Quem não pode ficar para trás', blocos: [
      { k: 'p', txt: 'Professores de escolas rurais e de comunidades tradicionais, de turmas de jovens e adultos e com deficiência precisam de vagas reservadas, material acessível e apoio de deslocamento. O orçamento atual não detalha esses custos.' },
    ] } },
  ],
};
