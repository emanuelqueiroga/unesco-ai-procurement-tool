// Relatório dinâmico: capítulo "Currículo de IA" (rascunho). Texto geral, sem nome de país e sem números do plano.
import type { ConteudoDesafio } from '../../tipos';
import { ID } from '../../regras';

export const A16: ConteudoDesafio = {
  id: 'A16', versao: '2026-12', estado: 'rascunho',
  nome: 'Currículo de IA',
  ideiaCentral: 'O currículo garante que todos aprendam, em uma sequência que faça sentido, e não só quem teve sorte com a escola.',
  perguntasAbertura: ['O que aprender em cada etapa?', 'Nova disciplina ou integração?', 'Como chegar à sala de aula?'],
  porQue: 'Sem referência comum, cada escola ensina o que consegue, ou nada.',
  onde: 'Todas as redes, começando pelas que já ensinam computação.',
  quem: [{ valor: 'Órgão nacional, conselhos, redes, universidades e professores.' }],
  como: [
    { se: { todas: [ID.pilotoCur] }, valor: 'Integrar às disciplinas atuais, testar em escolas piloto e apoiar a adoção.' },
    { valor: 'Integrar às disciplinas atuais e apoiar a adoção nas escolas.' },
  ],
  oQueE: ['Um currículo de IA define o que o estudante deve aprender em cada etapa, como isso avança e como se conecta às outras disciplinas. Não é preciso criar uma matéria nova. O tema pode entrar em computação, matemática, ciências, línguas e história.'],
  porQueImporta: ['O material ensina uma aula; o currículo sustenta anos de aprendizagem. Ele também orienta os outros investimentos: diz o que deve estar no material, na formação e na avaliação. Sem ele, o plano pode comprar materiais que não conversam com o que a escola ensina.'],
  aLevantar: ['O que o currículo nacional já diz sobre computação, dados e IA.', 'Que redes já têm currículo próprio sobre o tema.', 'Quantas escolas de ensino fundamental e médio existem, para calcular o apoio.'],
  passos: [
    { valor: { acao: 'Mapear o que já está no currículo.', detalhe: 'Marcar o que falta sobre IA.', responsavel: 'equipe de currículo', produto: 'mapa de lacunas' } },
    { se: { todas: [ID.marco] }, valor: { acao: 'Escrever a proposta.', detalhe: 'Poucos objetivos por etapa, com exemplos.', responsavel: 'equipe de currículo', produto: 'versão para consulta' } },
    { se: { todas: [ID.consultas] }, valor: { acao: 'Ouvir todas as regiões.', detalhe: 'Incluir quem ensina em escolas rurais, indígenas e de comunidades tradicionais.', responsavel: 'coordenação', produto: 'relatório da consulta' } },
    { se: { todas: [ID.pilotoCur] }, valor: { acao: 'Testar em escolas diferentes entre si.', detalhe: 'Dar tempo de aula suficiente para observar resultado.', responsavel: 'redes', produto: 'relatório do piloto' } },
    { se: { todas: [ID.marco] }, valor: { acao: 'Ajustar e aprovar.', detalhe: 'Submeter à instância que aprova o currículo nacional, se houver mudança.', responsavel: 'órgão nacional', produto: 'marco aprovado' } },
    { se: { todas: [ID.apoio] }, valor: { acao: 'Apoiar a adoção.', detalhe: 'Começar pelas redes que já têm currículo de computação.', responsavel: 'redes', produto: 'planos por rede' } },
  ],
  riscos: [
    { valor: { se: 'O currículo ser aprovado e não chegar à aula', fazer: 'Ligar o marco à formação e aos materiais' } },
    { valor: { se: 'O tempo de aula não comportar o tema', fazer: 'Integrar a outras disciplinas e definir poucos objetivos' } },
    { valor: { se: 'As redes já terem currículos próprios', fazer: 'Tratar o marco como referência e aproveitar o que existe' } },
    { valor: { se: 'O conteúdo envelhecer', fazer: 'Ensinar princípios e marcar a data de revisão' } },
  ],
  indicadores: [
    { se: { todas: [ID.marco] }, valor: { nome: 'Marco curricular', como: 'Marco nacional aprovado', partida: 'Não', meta: 'Sim, dentro do prazo do plano', propostaDaFerramenta: true } },
    { valor: { nome: 'Adoção', como: 'Redes com currículo de IA adotado', partida: null, meta: null, propostaDaFerramenta: true } },
    { se: { todas: [ID.pilotoCur] }, valor: { nome: 'Piloto', como: 'Escolas do piloto que completaram a sequência', partida: '0', meta: '80% das escolas do piloto', propostaDaFerramenta: true } },
  ],
  experiencias: [],
  chamadas: { situacao: 'Integrar ao que existe, em vez de começar outra vez', propoe: 'Marco, consulta, piloto e apoio', disciplina: 'Uma escolha de desenho', quantoCusta: 'Onde está o custo' },
  blocoProprio: ['disciplina'],
  extras: [
    { se: { todas: [ID.apoio] }, valor: { id: 'escolasNota', apos: 'quantoCusta', titulo: 'O número de escolas', blocos: [
      { k: 'p', txt: 'O apoio às escolas cresce com o número de escolas. O cálculo usa {escolas} escolas. Se esse número for uma estimativa, ele deve ser trocado pelo número de escolas de ensino fundamental e médio do país, que muda diretamente o custo.' },
    ] } },
  ],
};
