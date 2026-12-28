// Relatório dinâmico: capítulo "Letramento em IA para estudantes" (rascunho). Texto geral, sem nome de país e sem números do plano.
import type { ConteudoDesafio } from '../../tipos';
import { ID } from '../../regras';

export const A12: ConteudoDesafio = {
  id: 'A12', versao: '2026-12', estado: 'rascunho',
  nome: 'Letramento em IA para estudantes',
  ideiaCentral: 'O estudante já usa IA; a escola precisa ensiná-lo a entender, duvidar e decidir.',
  perguntasAbertura: ['O que ensinar em cada idade?', 'Com que materiais?', 'Como saber se aprenderam?'],
  porQue: 'Muitos estudantes já usam IA generativa, e poucos receberam orientação da escola.',
  onde: 'Ensino fundamental e médio, em todas as redes.',
  quem: [{ valor: 'Especialistas em currículo, editoras públicas, redes e professores.' }],
  como: [
    { se: { todas: [ID.kits] }, valor: 'Criar, testar com estudantes, adaptar e distribuir junto com a formação.' },
    { valor: 'Criar, testar com estudantes, adaptar e distribuir.' },
  ],
  oQueE: ['Letramento em IA para estudantes é aprender sobre a IA, e não apenas usá-la. O estudante descobre que a máquina reconhece padrões, que depende de dados, que pode errar e que há pessoas por trás das escolhas dela. A UNESCO propõe quatro áreas de competência e três níveis: entender, aplicar e criar.'],
  fontesOQueE: ['unescoEstudantes'],
  porQueImporta: ['Quem não entende a ferramenta tende a confiar demais nela. O risco não é só copiar uma tarefa: é perder a chance de praticar leitura, escrita e raciocínio. Há também uma questão de equidade. Famílias com mais recursos já ensinam seus filhos a usar IA; para as demais, a escola pode ser o único lugar.'],
  aLevantar: ['Quantos estudantes usam IA generativa, por etapa.', 'Quantos receberam alguma orientação da escola.', 'Que regras nacionais limitam o uso de IA por idade.'],
  passos: [
    { se: { alguma: [ID.marco] }, valor: { acao: 'Esperar as primeiras definições do currículo.', detalhe: 'O material precisa seguir o que será ensinado.', responsavel: 'equipe de currículo', produto: 'objetivos iniciais' } },
    { se: { alguma: [ID.materiais, ID.kits] }, valor: { acao: 'Criar com professores e testar com estudantes.', detalhe: 'Observar o que eles entendem, e não só se gostam.', responsavel: 'especialistas e redes', produto: 'material testado' } },
    { se: { todas: [ID.acessiveis] }, valor: { acao: 'Adaptar.', detalhe: 'Braille, língua de sinais, leitura fácil e outras línguas, conforme cada rede.', responsavel: 'especialistas em acessibilidade', produto: 'versões acessíveis' } },
    { se: { alguma: [ID.materiais, ID.kits] }, valor: { acao: 'Distribuir junto com a formação.', detalhe: 'O material chega à escola quando o professor já sabe usá-lo.', responsavel: 'redes', produto: 'entregas por escola' } },
    { se: { todas: [ID.avalEst] }, valor: { acao: 'Avaliar em amostra.', detalhe: 'Medir o que os estudantes aprenderam, por região e etapa.', responsavel: 'equipe de avaliação', produto: 'relatório anual' } },
  ],
  riscos: [
    { se: { todas: [ID.kits] }, valor: { se: 'O kit chegar e ficar guardado', fazer: 'Entregar primeiro às escolas com professor formado' } },
    { se: { alguma: [ID.materiais, ID.kits] }, valor: { se: 'O conteúdo ser difícil para a idade', fazer: 'Testar em turmas reais antes de imprimir' } },
    { valor: { se: 'Estudantes com deficiência ficarem de fora', fazer: 'Definir a acessibilidade no início, e não como adaptação' } },
    { se: { todas: [ID.kits] }, valor: { se: 'O kit se perder ou estragar', fazer: 'Prever reposição e versão para imprimir na escola' } },
    { se: { alguma: [ID.plataforma, ID.licencas] }, valor: { se: 'A plataforma exigir conexão que a escola não tem', fazer: 'Prever versão sem conexão e testar nas escolas de menor estrutura' } },
  ],
  indicadores: [
    { valor: { nome: 'Pensamento crítico', como: 'Estudantes que reconhecem erro ou viés em uma resposta de IA, em amostra', partida: null, meta: null, propostaDaFerramenta: true } },
    { valor: { nome: 'Orientação', como: 'Estudantes que receberam orientação da escola sobre IA', partida: null, meta: 'Mais da metade ao fim do plano', propostaDaFerramenta: true } },
    { se: { todas: [ID.kits] }, valor: { nome: 'Uso do kit', como: 'Turmas que usaram o kit ao menos duas vezes no ano', partida: '0', meta: '70% das turmas com kit', propostaDaFerramenta: true } },
  ],
  experiencias: [
    { valor: { pais: 'EST', nome: 'Estônia', fontes: ['estonia'],
      fato: 'No programa AI Leap, a satisfação dos estudantes com o aplicativo foi de 3,09 em uma escala de 1 a 5, abaixo da meta de 4,2, e só uma parte das contas ativadas teve uso semanal.',
      licao: 'Oferecer a ferramenta não garante interesse nem aprendizagem. Ensinar sobre IA com propósito na aula pode valer mais que dar acesso a uma plataforma.' } },
  ],
  chamadas: { situacao: 'O uso chegou antes da orientação', propoe: 'Materiais, kits e avaliação', ensinarEtapa: 'Ensinar sobre IA não exige computador', quantoCusta: 'Onde está o custo', comoFazer: 'Cuidar para que o material chegue e seja usado' },
  blocoProprio: ['ensinarEtapa'],
};
