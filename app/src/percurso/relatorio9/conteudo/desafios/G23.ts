// Relatório dinâmico: capítulo "Capacidade do setor público" (rascunho). Texto geral, sem nome de país e sem números do plano.
import type { ConteudoDesafio } from '../../tipos';
import { ID, idOpcao } from '../../regras';

/** a categoria 3.2 não tem opções no catálogo: o motor usa o nome da categoria como opção */
const FORM_SERV = idOpcao('g32', 'Formação e desenvolvimento profissional');

export const G23: ConteudoDesafio = {
  id: 'G23', versao: '2026-12', estado: 'rascunho',
  nome: 'Capacidade do setor público',
  ideiaCentral: 'Norma e tecnologia só funcionam quando há gente para decidir, orientar e fiscalizar.',
  perguntasAbertura: ['Quem conduz?', 'Quem decide?', 'O que a equipe precisa saber?'],
  porQue: 'Temas de IA atravessam educação, tecnologia, jurídico e compras, e muitas vezes ninguém responde pelo conjunto.',
  onde: 'Órgão nacional de educação, com participação das redes.',
  quem: [{ valor: 'Dirigente do órgão, equipe técnica e representantes das redes.' }],
  como: [
    { se: { todas: [ID.comite] }, valor: 'Formalizar, nomear, formar e manter um calendário de decisões.' },
    { valor: 'Nomear a equipe, formar e registrar as decisões.' },
  ],
  oQueE: ['Capacidade do setor público é ter pessoas preparadas, com tempo e autoridade para conduzir a política. O plano pode combinar três peças que se completam: uma equipe que trabalha todos os dias, um comitê que decide e uma formação para que servidores de várias áreas falem a mesma língua.'],
  porQueImporta: ['Comprar IA é diferente de comprar computadores. O produto muda depois da assinatura, erra de formas difíceis de perceber e depende de dados. Quem fiscaliza precisa saber o que perguntar. Sem equipe própria, o governo passa a depender da explicação do vendedor.', 'A capacidade também protege a continuidade. Uma política que existe apenas na cabeça de um consultor termina quando o contrato acaba.'],
  aLevantar: ['Quem coordenaria o plano e com que autoridade.', 'Quantos servidores já trabalham com IA, dados ou contratos de tecnologia.', 'Que instâncias de decisão já existem e poderiam acolher o tema.'],
  passos: [
    { valor: { acao: 'Nomear quem coordena.', detalhe: 'Uma pessoa, com autoridade e tempo.', responsavel: 'dirigente do órgão', produto: 'ato de nomeação' } },
    { valor: { acao: 'Levantar competências que já existem.', detalhe: 'Muitas estão em outras áreas do órgão.', responsavel: 'coordenação', produto: 'mapa de competências' } },
    { se: { todas: [ID.comite] }, valor: { acao: 'Criar o comitê.', detalhe: 'Incluir educação, tecnologia, jurídico, compras, redes, professores e sociedade civil.', responsavel: 'dirigente do órgão', produto: 'ato e regimento' } },
    { se: { todas: [FORM_SERV] }, valor: { acao: 'Formar o primeiro grupo.', detalhe: 'Usar casos reais de contratação.', responsavel: 'instituições formadoras', produto: 'servidores formados' } },
    { se: { todas: [ID.comite] }, valor: { acao: 'Fixar o calendário de decisões.', detalhe: 'Ligar as reuniões aos marcos de decisão do plano.', responsavel: 'comitê', produto: 'calendário publicado' } },
  ],
  riscos: [
    { se: { todas: [ID.comite] }, valor: { se: 'O comitê se reunir e não decidir', fazer: 'Levar poucas decisões por reunião, com proposta escrita' } },
    { valor: { se: 'A equipe sair com a mudança de governo', fazer: 'Usar servidores do quadro e documentar os processos' } },
    { valor: { se: 'As redes não se sentirem representadas', fazer: 'Reservar vagas para as redes locais' } },
    { valor: { se: 'Conflito de interesse com fornecedores', fazer: 'Exigir declaração de interesses de quem decide' } },
  ],
  indicadores: [
    { valor: { nome: 'Equipe', como: 'Coordenação e equipe nomeadas', partida: null, meta: 'Até o mês 2', propostaDaFerramenta: true } },
    { se: { todas: [ID.comite] }, valor: { nome: 'Decisões', como: 'Reuniões do comitê com decisão registrada', partida: '0', meta: 'Uma por marco de decisão, no mínimo', propostaDaFerramenta: true } },
    { se: { todas: [FORM_SERV] }, valor: { nome: 'Formação', como: 'Servidores formados que atuam em contratos de IA', partida: '0', meta: null, propostaDaFerramenta: true } },
  ],
  experiencias: [],
  chamadas: { situacao: 'Quem conduz hoje', propoe: 'Equipe para trabalhar, comitê para decidir', quantoCusta: 'Pessoas, e não equipamentos', quemFaz: 'Papéis claros' },
  blocoProprio: ['quemFaz'],
  extras: [
    { se: { todas: [ID.equipe] }, valor: { id: 'minimo', apos: 'quantoCusta', titulo: 'Um mínimo, não um ideal', blocos: [
      { k: 'p', txt: 'Uma equipe pequena de governança cobre férias e ausências, mas não acompanha sozinha um plano que cresce. Se o plano crescer, o tamanho da equipe precisa ser revisto.' },
    ] } },
  ],
};
