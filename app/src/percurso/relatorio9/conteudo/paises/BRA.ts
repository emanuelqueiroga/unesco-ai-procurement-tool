// Relatório dinâmico: conteúdo do Brasil (rascunho). Só aparece quando o país do caso é o Brasil.
// Os números ficam em `dados`, com fonte e ano; o texto usa marcadores {d.<id>}.
import type { ConteudoPais } from '../../tipos';

export const BRA: ConteudoPais = {
  iso: 'BRA', conferidoEm: '2026-12', estado: 'rascunho',
  dados: [
    { id: 'talisUsoPais', valor: 56, texto: 'Usam IA no Brasil', ano: 2024, fonte: 'talis' },
    { id: 'talisUsoOcde', valor: 36, texto: 'Usam IA na média da OCDE', ano: 2024, fonte: 'talis' },
    { id: 'talisNecPais', valor: 38, texto: 'Alta necessidade de formação, Brasil', ano: 2024, fonte: 'bidCima' },
    { id: 'talisNecOcde', valor: 29, texto: 'Alta necessidade de formação, OCDE', ano: 2024, fonte: 'bidCima' },
    { id: 'ticOrientacao', valor: 32, texto: 'Estudantes do ensino médio com orientação da escola sobre IA', ano: 2024, fonte: 'ticEducacao' },
    { id: 'ticUsoEM', valor: 70, texto: 'Estudantes do ensino médio que usam IA generativa em pesquisas escolares', ano: 2024, fonte: 'ticEducacao' },
    { id: 'matriculas', valor: 46000000, texto: 'Matrículas na educação básica', ano: 2025, fonte: 'censo', formato: 'compacto' },
    { id: 'escolasCenso', valor: 178800, texto: 'Escolas de educação básica', ano: 2025, fonte: 'censo', formato: 'compacto' },
  ],
  resumo: {
    porQue: [
      { txt: 'A inteligência artificial já faz parte da vida escolar brasileira. Em 2024, {d.talisUsoPais}% dos professores dos anos finais do ensino fundamental diziam usar IA no trabalho, contra {d.talisUsoOcde}% na média da OCDE. Entre os estudantes do ensino médio que usam internet, {d.ticUsoEM}% recorriam à IA generativa em pesquisas escolares, mas só {d.ticOrientacao}% tinham recebido orientação da escola.', fontes: ['talis', 'ticEducacao'] },
      { txt: 'O uso cresceu mais rápido que o preparo. No Brasil, {d.talisNecPais}% dos professores declaram alta necessidade de formação em IA, acima dos {d.talisNecOcde}% da média da OCDE.', fontes: ['bidCima'] },
      { txt: 'O país já deu um passo importante: em novembro de 2026, o Ministério da Educação homologou as diretrizes nacionais para o uso de IA na educação. O desafio agora é cumpri-las em redes muito diferentes.', fontes: ['cneResolucao'] },
    ],
    onde: { txt: 'A educação básica tem {d.matriculas} de matrículas em {d.escolasCenso} escolas.', fontes: ['censo'] },
  },
  porQue: {
    A11: { txt: 'Mais da metade dos professores já usa IA, e {d.talisNecPais}% declaram alta necessidade de formação.', fontes: ['talis', 'bidCima'] },
  },
  situacao: {
    A11: {
      chamada: 'Muito uso, pouco preparo',
      grafico: { titulo: 'Professores, em % (Talis 2024)', itens: [{ dado: 'talisUsoPais', forte: true }, { dado: 'talisUsoOcde' }, { dado: 'talisNecPais', forte: true }, { dado: 'talisNecOcde' }] },
      textos: [
        { txt: 'O Brasil está acima da média em uso e também em necessidade declarada de formação. Os dois dados contam a mesma história: os professores não esperaram uma política para começar, e agora pedem ajuda.', fontes: ['talis', 'bidCima'] },
        { txt: 'Na outra ponta, só {d.ticOrientacao}% dos estudantes do ensino médio receberam orientação da escola sobre IA. O professor que usa a ferramenta para se preparar ainda não leva o tema para a turma.', fontes: ['ticEducacao'] },
        { txt: 'Segundo resumo publicado na imprensa especializada, as diretrizes nacionais tornam a formação permanente obrigatória, com tempo dentro da carga horária. Se confirmada na redação oficial, a regra muda a pergunta: deixa de ser “se” formar e passa a ser “como” liberar o tempo.', fontes: ['revistaEducacao'] },
      ],
    },
  },
  jaExiste: [],
};
export const PAISES: Record<string, ConteudoPais> = { BRA };
