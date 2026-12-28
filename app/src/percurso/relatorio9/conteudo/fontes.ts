// Relatório dinâmico: fontes citadas pelo banco de conteúdo. `conferida: false` = ainda não lida no documento original;
// em rascunho o texto que a cita aparece com aviso, e na versão final sai do relatório.
import type { Fonte } from '../tipos';

export const FONTES: Record<string, Fonte> = {
  talis: { id: 'talis', titulo: 'Agência Brasil, 6/10/2025, sobre a Talis 2024 (OCDE e Inep).', url: 'https://agenciabrasil.ebc.com.br/educacao/noticia/2025-10/professores-no-brasil-usam-mais-ia-que-media-dos-paises-da-ocde/', consultadaEm: '2026-12', conferida: true },
  ticEducacao: { id: 'ticEducacao', titulo: 'CNN Brasil e Agência Brasil, sobre a pesquisa TIC Educação 2024 (Cetic.br).', url: 'https://www.cnnbrasil.com.br/educacao/70-dos-alunos-do-ensino-medio-usam-ia-sem-preparo-nas-escolas-diz-estudo/', consultadaEm: '2026-12', conferida: true },
  bidCima: { id: 'bidCima', titulo: 'BID, Nota CIMA 37: inteligência artificial nas escolas, com dados da Talis 2024.', url: 'https://publications.iadb.org/publications/spanish/document/Nota-CIMA-37-Inteligencia-artificial-en-las-escuelas-evidencia-desde-TALIS-2024.pdf', consultadaEm: '2026-12', conferida: true },
  cneResolucao: { id: 'cneResolucao', titulo: 'Conselho Nacional de Educação, Resolução CNE/CP nº 1, de 11/11/2026. Só o trecho inicial foi lido.', url: 'https://www.gov.br/mec/pt-br/cne/2026/novembro-2026/rcp001_26.pdf', consultadaEm: '2026-12', conferida: false },
  revistaEducacao: { id: 'revistaEducacao', titulo: 'Revista Educação, 11/11/2026, conteúdo de marca com resumo das diretrizes. Interpretação da autora, a conferir no texto oficial.', url: 'https://revistaeducacao.com.br/2026/11/11/mec-diretrizes-uso-ia/', consultadaEm: '2026-12', conferida: false },
  censo: { id: 'censo', titulo: 'Agência Gov, fevereiro de 2026, sobre o Censo Escolar 2025 (Inep).', url: 'https://agenciagov.ebc.com.br/noticias/202602/censo-escolar-brasil-atingiu-maior-percentual-de-estudantes-em-tempo-integral', consultadaEm: '2026-12', conferida: true },
  estonia: { id: 'estonia', titulo: 'TI-Hüpe, Estônia: medição de resultados, consultada em dezembro de 2026.', url: 'https://tihupe.ee/en/tulemuslikkuse-mootmine/', consultadaEm: '2026-12', conferida: true },
  popova: { id: 'popova', titulo: 'Popova e outros, 2021, e resumo do Center for Global Development.', url: 'https://www.cgdev.org/node/3130193', consultadaEm: '2026-12', conferida: true },
  sbcBncc: { id: 'sbcBncc', titulo: 'SBC, artigos sobre a BNCC Computação: obrigatoriedade (WEI 2026) e lacunas em IA (SBIE).', url: 'https://sol.sbc.org.br/index.php/wei/article/view/43131', consultadaEm: '2026-12', conferida: true },
  coreia: { id: 'coreia', titulo: 'Privacy International e The Korea Herald (via Inquirer), sobre os livros com IA na Coreia do Sul.', url: 'https://globalnation.inquirer.net/287225/south-korea-pulls-plug-on-ai-textbooks', consultadaEm: '2026-12', conferida: true },
  unescoEstudantes: { id: 'unescoEstudantes', titulo: 'UNESCO, AI competency framework for students, 2024. A conferir antes da versão final.', url: 'https://www.unesco.org/en/articles/ai-competency-framework-students', consultadaEm: '2026-12', conferida: false },
  unescoProfessores: { id: 'unescoProfessores', titulo: 'UNESCO, AI competency framework for teachers, 2024. A conferir antes da versão final.', url: 'https://www.unesco.org/en/articles/ai-competency-framework-teachers', consultadaEm: '2026-12', conferida: false },
};
