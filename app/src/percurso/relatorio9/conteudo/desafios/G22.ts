// Relatório dinâmico: capítulo "Soberania" (rascunho). Texto geral, sem nome de país e sem números do plano.
import type { ConteudoDesafio } from '../../tipos';
import { ID } from '../../regras';

export const G22: ConteudoDesafio = {
  id: 'G22', versao: '2026-12', estado: 'rascunho',
  nome: 'Soberania',
  ideiaCentral: 'O país precisa saber que dados educacionais tem, onde estão e quem pode usá-los.',
  perguntasAbertura: ['Que dados temos?', 'Onde ficam e quem acessa?', 'Como sair de um fornecedor?'],
  porQue: 'Sem saber que dados existem e onde estão, não há como protegê-los nem negociar com fornecedores.',
  onde: 'Bases nacionais e sistemas das redes de ensino.',
  quem: [{ valor: 'Área de tecnologia e dados, com apoio jurídico e de compras.' }],
  como: [
    { se: { todas: [ID.inventario], alguma: [ID.nuvem, ID.soberana] }, valor: 'Listar, classificar, definir responsáveis e só então contratar.' },
    { se: { todas: [ID.inventario] }, valor: 'Listar, classificar e definir responsáveis pelos dados.' },
    { valor: 'Contratar com regras de acesso, local dos dados e plano de saída.' },
  ],
  oQueE: ['Soberania, aqui, é a capacidade de decidir sobre os próprios dados e sistemas. Não significa construir tudo dentro do governo. Significa poder responder a quatro perguntas: que dados existem, onde estão, quem acessa e como sair de um fornecedor sem perder nada.'],
  porQueImporta: ['Dados educacionais descrevem a vida de milhões de crianças: notas, frequência, deficiência, renda, endereço. Um vazamento não pode ser desfeito. Além disso, sistemas de IA aprendem com dados; quem não conhece a qualidade dos seus não consegue avaliar se o resultado é justo.', 'Há ainda um motivo econômico. Quando os dados ficam presos ao formato de uma empresa, trocar de fornecedor fica caro, e o preço passa a ser definido por ela.'],
  aLevantar: ['Que sistemas com dados de estudantes estão em uso, de que fornecedores e onde os dados ficam guardados.', 'Se existe um responsável nomeado por cada base de dados.', 'Quais contratos vigentes têm plano de saída e devolução dos dados.'],
  passos: [
    { valor: { acao: 'Nomear um responsável pelos dados.', detalhe: 'Sem dono, o inventário envelhece em meses.', responsavel: 'dirigente do órgão', produto: 'ato de designação' } },
    { se: { todas: [ID.inventario] }, valor: { acao: 'Listar as bases e os sistemas.', detalhe: 'Começar pelos que têm dados de crianças.', responsavel: 'equipe de dados', produto: 'inventário inicial' } },
    { se: { todas: [ID.inventario] }, valor: { acao: 'Classificar o risco.', detalhe: 'Separar o que é público, restrito e sensível.', responsavel: 'equipe de dados e jurídico', produto: 'classificação aprovada' } },
    { valor: { acao: 'Definir regras de acesso e de guarda.', detalhe: 'Quem vê, para quê e por quanto tempo.', responsavel: 'equipe de dados', produto: 'regras publicadas' } },
    { se: { alguma: [ID.nuvem, ID.soberana] }, valor: { acao: 'Contratar a hospedagem.', detalhe: 'Exigir local dos dados, criptografia, cópias e plano de saída.', responsavel: 'tecnologia e compras', produto: 'contrato e controle mensal de gasto' } },
  ],
  riscos: [
    { se: { alguma: [ID.nuvem, ID.soberana] }, valor: { se: 'O gasto com nuvem subir sem controle', fazer: 'Definir teto mensal e alerta de consumo no contrato' } },
    { se: { alguma: [ID.nuvem, ID.soberana] }, valor: { se: 'A moeda do contrato subir', fazer: 'Prever reserva e revisar o orçamento a cada marco de decisão' } },
    { se: { todas: [ID.inventario] }, valor: { se: 'As redes não enviarem as informações', fazer: 'Começar com redes voluntárias e oferecer modelo simples' } },
    { valor: { se: 'Dados sensíveis aparecerem sem proteção', fazer: 'Ter um procedimento de resposta antes de iniciar o levantamento' } },
    { se: { nenhuma: [ID.inventario] }, valor: { se: 'Contratar sem saber que dados serão guardados', fazer: 'Classificar os dados antes de definir o tipo de nuvem' } },
  ],
  indicadores: [
    { se: { todas: [ID.inventario] }, valor: { nome: 'Inventário', como: 'Sistemas com dados de estudantes no inventário', partida: null, meta: 'Todos os nacionais até o mês {mes.inventario}', propostaDaFerramenta: true } },
    { valor: { nome: 'Responsáveis', como: 'Bases com responsável nomeado', partida: null, meta: '100%', propostaDaFerramenta: true } },
    { valor: { nome: 'Plano de saída', como: 'Contratos com plano de saída', partida: null, meta: '100% dos novos', propostaDaFerramenta: true } },
  ],
  experiencias: [],
  chamadas: { situacao: 'Primeiro conhecer os dados', propoe: 'Inventário e hospedagem segura', quantoCusta: 'O gasto cresce com o volume de dados', perguntaFornecedor: 'Antes de assinar' },
  blocoProprio: ['perguntaFornecedor'],
  extras: [
    { se: { todas: [ID.inventario], alguma: [ID.nuvem, ID.soberana] }, valor: { id: 'depende', apos: 'comoFazer', titulo: 'O que depende de quê', blocos: [
      { k: 'p', txt: 'A classificação dos dados define o tipo de nuvem. Contratar antes de classificar leva a dois erros: pagar demais por dados públicos ou proteger pouco os dados de crianças.' },
    ] } },
    { se: { alguma: [ID.nuvem, ID.soberana] }, valor: { id: 'naoCobre', apos: 'quantoCusta', titulo: 'O que o cálculo não cobre', blocos: [
      { k: 'p', txt: 'O armazenamento é pago por volume e por mês, muitas vezes em moeda estrangeira. O cálculo cobre a guarda dos dados. Não cobre cópias de segurança, saída de dados, processamento nem migração de sistemas antigos, que precisam entrar na cotação.' },
    ] } },
  ],
};
