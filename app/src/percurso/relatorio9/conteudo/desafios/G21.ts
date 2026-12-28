// Relatório dinâmico: capítulo "Direitos e inovação responsável" (rascunho). Texto geral, sem nome de país e sem
// números do plano; o que é do país fica em paises/<ISO>.ts.
import type { ConteudoDesafio } from '../../tipos';
import { ID } from '../../regras';

export const G21: ConteudoDesafio = {
  id: 'G21', versao: '2026-12', estado: 'rascunho',
  nome: 'Direitos e inovação responsável',
  ideiaCentral: 'Regras claras dão segurança a quem ensina, protegem quem aprende e evitam contratos ruins.',
  perguntasAbertura: ['O que pode e o que não pode?', 'Quem responde?', 'O que um contrato deve exigir?'],
  porQue: 'A IA já é usada na escola, muitas vezes sem regra sobre dados, idade ou autoria.',
  onde: 'Todo o país, com aplicação em cada rede de ensino.',
  quem: [
    { se: { alguma: [ID.criancas, ID.dadosPessoais] }, valor: 'Área jurídica, especialistas em infância, dados, compras e educação.' },
    { valor: 'Área jurídica, especialistas em compras e em educação.' },
  ],
  como: [
    { se: { alguma: [ID.guia, ID.politica] }, valor: 'Publicar primeiro as orientações, depois consultar e aprovar as normas.' },
    { valor: 'Partir das orientações nacionais, consultar, aprovar e publicar guias simples.' },
  ],
  oQueE: ['Este desafio define o que pode, o que não pode e quem responde quando a IA é usada na educação. Uma norma tem força obrigatória. Uma diretriz orienta e ajuda a cumprir. As duas são necessárias: a norma dá o limite, e a diretriz mostra como agir no dia a dia.'],
  porQueImporta: ['Crianças não têm como avaliar sozinhas o que uma ferramenta faz com seus dados ou com sua aprendizagem. A responsabilidade é dos adultos e das instituições. Sem regra, cada escola decide por conta própria, o professor fica exposto e a rede assina contratos que não protegem o estudante.', 'Regras boas também liberam a inovação. Quando a escola sabe quais são os limites, pode experimentar com segurança.'],
  aLevantar: ['Que leis e orientações nacionais já tratam de IA, de dados ou de crianças no ambiente digital.', 'Quantos contratos de IA as redes já têm e que cláusulas eles trazem.', 'Que redes já publicaram regras de uso de IA em sala.'],
  passos: [
    { valor: { acao: 'Comparar com o que já existe.', detalhe: 'Listar o que as leis e orientações nacionais já resolvem e o que falta detalhar.', responsavel: 'área jurídica', produto: 'quadro de lacunas' } },
    { se: { alguma: [ID.guia, ID.politica] }, valor: { acao: 'Publicar primeiro as orientações.', detalhe: 'Elas não dependem de lei e são necessárias antes de qualquer compra ou atividade nas escolas.', responsavel: 'equipe de governança', produto: 'guias publicados' } },
    { se: { alguma: [ID.criancas, ID.dadosPessoais, ID.equidade, ID.classificacao] }, valor: { acao: 'Escrever as normas com quem conhece a escola.', detalhe: 'Incluir professores, famílias e estudantes.', responsavel: 'área jurídica e educação', produto: 'minutas' } },
    { valor: { acao: 'Abrir consulta pública.', detalhe: 'Usar linguagem acessível e responder às contribuições.', responsavel: 'equipe de governança', produto: 'relatório da consulta' } },
    { valor: { acao: 'Aprovar, publicar e explicar.', detalhe: 'Um guia curto para cada público vale mais que um texto longo.', responsavel: 'dirigente do órgão', produto: 'normas e guias' } },
    { valor: { acao: 'Marcar a revisão.', detalhe: 'A tecnologia e as leis gerais sobre IA ainda vão mudar.', responsavel: 'comitê', produto: 'data de revisão publicada' } },
  ],
  riscos: [
    { se: { nenhuma: [ID.guia] }, valor: { se: 'Compras acontecerem antes de haver regra', fazer: 'Suspender novas contratações de IA até haver requisitos mínimos' } },
    { se: { todas: [ID.guia] }, valor: { se: 'A regra ficar pronta depois das compras', fazer: 'Suspender novas contratações até sair o guia de contratação' } },
    { valor: { se: 'O texto ser correto, mas ninguém usar', fazer: 'Testar as orientações em algumas escolas antes de publicar' } },
    { valor: { se: 'Uma lei geral de IA mudar as exigências', fazer: 'Acompanhar a tramitação e prever revisão' } },
    { valor: { se: 'A regra travar o uso pedagógico válido', fazer: 'Incluir exemplos do que é permitido, por etapa' } },
  ],
  indicadores: [
    { se: { todas: [ID.politica] }, valor: { nome: 'Política de uso', como: 'Redes com política de uso de IA aprovada', partida: null, meta: 'Todas em 12 meses', propostaDaFerramenta: true } },
    { se: { todas: [ID.guia] }, valor: { nome: 'Contratos', como: 'Contratos de IA revistos com as cláusulas mínimas', partida: null, meta: '100% dos vigentes', propostaDaFerramenta: true } },
    { se: { alguma: [ID.criancas, ID.dadosPessoais] }, valor: { nome: 'Normas', como: 'Normas aprovadas e publicadas', partida: '0', meta: 'Dentro do prazo do plano', propostaDaFerramenta: true } },
    { valor: { nome: 'Conhecimento das regras', como: 'Escolas que conhecem as regras, em amostra', partida: null, meta: null, propostaDaFerramenta: true } },
  ],
  experiencias: [
    { valor: { pais: 'KOR', nome: 'Coreia do Sul', fontes: ['coreia'],
      fato: 'O país lançou livros didáticos com IA em março de 2025. Após queixas sobre erros, privacidade e carga de trabalho, o Parlamento retirou deles o status de material oficial em agosto do mesmo ano.',
      licao: 'Testar, ouvir professores e definir regras antes de ampliar.' } },
  ],
  chamadas: { situacao: 'O que já existe e o que falta', propoe: 'Normas e orientações', quantoCusta: 'Custo pequeno, efeito em todo o plano', clausulas: 'Cláusulas mínimas' },
  blocoProprio: ['clausulas'],
  extras: [
    { valor: { id: 'normaDiretriz', apos: 'oQueE', titulo: 'Norma e diretriz', blocos: [
      { k: 'tabela', cab: ['', 'Norma', 'Diretriz'], larg: ['24%', '38%', '38%'], linhas: [
        { valor: ['Força', 'Obrigatória', 'Orienta'] },
        { valor: ['Prazo para sair', 'Longo: consulta e aprovação formal', 'Curto: pode sair em poucos meses'] },
        { valor: ['Para que serve', 'Dar o limite', 'Mostrar como agir no dia a dia'] },
      ] },
    ] } },
  ],
};
