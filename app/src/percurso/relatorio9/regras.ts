// Relatório dinâmico: regras de montagem (porta fiel do protótipo testado). Puro: recebe a seleção e devolve decisões
// (capítulos, dependências, prazo recomendado, alertas e ausências), sem texto de tela nem custo.
import type { EntradaRegras, Regras, IdDesafio } from './tipos';

export const chave = (r: string) => r.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const idOpcao = (cat: string, rotulo: string) => cat + '.' + chave(rotulo);
export const ORDEM: IdDesafio[] = ['G21', 'G22', 'G23', 'A11', 'A12', 'A16'];

const O: Record<string, [string, string]> = {
  classificacao: ['g11', 'Classificação de segurança e risco de IA'], equidade: ['g11', 'Equidade algorítmica, não discriminação, transparência, explicabilidade e prestação de contas'],
  guia: ['g13', 'Diretrizes de contratação de IA e avaliação de fornecedores'], politica: ['g13', 'Políticas de uso de IA por professores e estudantes'], dadosPessoais: ['g11', 'Proteção de dados pessoais e privacidade'],
  inventario: ['g21', 'Inventário e curadoria de dados'], nuvem: ['g22', 'Hospedagem segura e armazenamento de dados'], soberana: ['g22', 'Nuvem soberana'], backup: ['g22', 'Backup e continuidade do serviço'], saida: ['g23', 'Migração e saída'],
  equipe: ['g31', 'Pessoal de governança de IA'], juridico: ['g31', 'Profissionais jurídicos'], comite: ['g33', 'Comitês de governança'], coordInter: ['g33', 'Coordenação interministerial'],
  curso: ['l12', 'Formação presencial, online ou híbrida'], formadores: ['l12', 'Formação de formadores'], naEscola: ['l12', 'Aprendizagem profissional na escola'], avalProf: ['l14', 'Avaliações de competências em IA'],
  mentoria: ['l15', 'Mentoria e coaching'], reciclagem: ['l15', 'Cursos de reciclagem e comunidades de aprendizagem'],
  materiais: ['l21', 'Materiais adequados à idade'], acessiveis: ['l21', 'Materiais multilíngues e acessíveis'], plataforma: ['l22', 'Plataformas de aprendizagem de IA'], licencas: ['l22', 'Softwares e licenças educacionais de IA'], kits: ['l22', 'Recursos offline e desplugados'],
  campanhas: ['l23', 'Campanhas de conscientização sobre IA'], avalEst: ['l23', 'Avaliações de letramento em IA'],
  marco: ['l31', 'Marcos nacionais de currículo de IA'], guias: ['l32', 'Livros didáticos e guias do professor'], pilotoCur: ['l33', 'Pilotos do currículo'], apoio: ['l33', 'Apoio à implementação nas escolas'],
  // v022.2.2: opções do capítulo de professores usadas pelas condições do conteúdo (não entram em DEPENDENCIAS nem FALTAS)
  criancas: ['g11', 'Direitos e proteção de crianças'], idade: ['g13', 'Diretrizes de uso de IA adequado à idade'], acesso: ['g21', 'Controles de acesso e regras de retenção'],
  ti: ['g31', 'Especialistas em TI (IA, dados, segurança, infraestrutura)'], iaEdu: ['g31', 'Especialistas em IA e educação'], estrutura: ['g33', 'Estruturas institucionais de governança'],
  consultas: ['l31', 'Consultas às partes interessadas'], integracao: ['l31', 'Integração entre disciplinas'], etapas: ['l33', 'Implementação nacional em etapas'], atualizacao: ['l33', 'Frequência de atualização do currículo'],
  certificacao: ['l14', 'Certificação profissional'], credenciais: ['l14', 'Credenciais digitais'], plataformaForm: ['l13', 'Plataformas digitais de formação'], apoioTec: ['l15', 'Apoio técnico e pedagógico'],
};
export const ID: Record<string, string> = Object.fromEntries(Object.entries(O).map(([k, v]) => [k, idOpcao(...v)]));

/** bloqueia: atrasa o piloto; orienta: só ordena a explicação. `antes` ausente e não coberto pelo país vira alerta. */
export const DEPENDENCIAS = [
  { id: 'D1', antes: ID.politica, depois: [ID.curso, ID.naEscola], tipo: 'bloqueia' as const, meses: 4 },
  { id: 'D2', antes: ID.guia, depois: [ID.curso, ID.nuvem, ID.soberana, ID.plataforma, ID.licencas, ID.kits], tipo: 'bloqueia' as const, meses: 5 },
  { id: 'D3', antes: ID.inventario, depois: [ID.nuvem, ID.soberana], tipo: 'orienta' as const, meses: 6 },
  { id: 'D4', antes: ID.dadosPessoais, depois: [ID.inventario, ID.plataforma, ID.licencas], tipo: 'orienta' as const, meses: 8 },
  { id: 'D5', antes: ID.marco, depois: [ID.materiais, ID.kits, ID.pilotoCur, ID.guias], tipo: 'orienta' as const, meses: 6 },
  { id: 'D6', antes: ID.formadores, depois: [ID.curso], tipo: 'orienta' as const, meses: null },
  { id: 'D7', antes: ID.curso, depois: [ID.kits, ID.plataforma, ID.apoio], tipo: 'orienta' as const, meses: null },
  { id: 'D8', antes: ID.equipe, depois: [ID.guia, ID.politica, ID.dadosPessoais], tipo: 'orienta' as const, meses: null },
];
/** Ausências que merecem destaque. `quando`: basta uma destas estar escolhida (vazio = sempre); `cobre`: some se uma destas foi escolhida. */
export const FALTAS = [
  { d: 'G21', op: ID.equidade, peso: 3, quando: [], cobre: [] }, { d: 'G21', op: ID.guia, peso: 3, quando: [], cobre: [] }, { d: 'G21', op: ID.dadosPessoais, peso: 2, quando: [], cobre: [] },
  { d: 'G22', op: ID.backup, peso: 3, quando: [ID.nuvem, ID.soberana], cobre: [] }, { d: 'G22', op: ID.inventario, peso: 3, quando: [ID.nuvem, ID.soberana], cobre: [] }, { d: 'G22', op: ID.saida, peso: 2, quando: [ID.nuvem], cobre: [] },
  { d: 'G23', op: ID.equipe, peso: 3, quando: [], cobre: [] }, { d: 'G23', op: ID.comite, peso: 2, quando: [], cobre: [ID.coordInter] }, { d: 'G23', op: ID.juridico, peso: 1, quando: [ID.equipe], cobre: [] },
  { d: 'A11', op: ID.mentoria, peso: 3, quando: [ID.curso], cobre: [ID.naEscola, ID.reciclagem] }, { d: 'A11', op: ID.reciclagem, peso: 2, quando: [ID.curso], cobre: [] }, { d: 'A11', op: ID.avalProf, peso: 2, quando: [ID.curso], cobre: [] },
  { d: 'A12', op: ID.acessiveis, peso: 3, quando: [ID.materiais, ID.kits], cobre: [] }, { d: 'A12', op: ID.campanhas, peso: 1, quando: [], cobre: [] }, { d: 'A12', op: ID.avalEst, peso: 2, quando: [], cobre: [] },
  { d: 'A16', op: ID.guias, peso: 3, quando: [ID.marco, ID.apoio], cobre: [] }, { d: 'A16', op: ID.pilotoCur, peso: 2, quando: [ID.apoio], cobre: [] },
] as { d: string; op: string; peso: number; quando: string[]; cobre: string[] }[];
export const PILOTO_MINIMO = 6; // meses; convenção da ferramenta (grau C)

/** e.fases = só as fases ativas da educação sobre IA */
export function regras(e: EntradaRegras): Regras {
  const tem = (x: string) => e.opcoes.includes(x), ja = (x: string) => (e.jaExiste || []).includes(x), alguma = (l: string[]) => l.some(tem);
  const desafios = ORDEM.filter(d => e.desafios.includes(d));
  const deps = DEPENDENCIAS.filter(d => alguma(d.depois)).map(d => ({ id: d.id, tipo: d.tipo, meses: d.meses, situacao: (ja(d.antes) ? 'pronto' : tem(d.antes) ? 'no_plano' : 'faltando') as 'pronto' | 'no_plano' | 'faltando', depois: d.depois.filter(tem), antes: d.antes }));
  const piloto = e.fases.length > 1 ? e.fases[0] : null, espera = deps.filter(d => d.tipo === 'bloqueia' && d.situacao === 'no_plano');
  const preparo = piloto ? Math.max(0, ...espera.map(d => d.meses as number)) : 0;
  const fases = e.fases.map((f, i) => ({ id: f.id, meses: piloto && i === 0 && tem(ID.curso) ? Math.max(f.meses, PILOTO_MINIMO) : f.meses }));
  let m = preparo; const linha = fases.map(f => { const x = { id: f.id, de: m + 1, ate: m + f.meses }; m += f.meses; return x; });
  const calculado = e.fases.reduce((n, f) => n + f.meses, 0);
  const faltas = Object.fromEntries(desafios.map(d => [d, FALTAS.filter(f => f.d === d && !tem(f.op) && !ja(f.op) && (!f.quando.length || alguma(f.quando)) && !alguma(f.cobre)).sort((a, b) => b.peso - a.peso).slice(0, 2).map(f => f.op)]));
  return { capitulos: ['resumo', 'contexto', 'financas', ...desafios, 'implementacao', 'anexos'], deps, preparo, linha, calculado, recomendado: m, mostraSequencia: m !== calculado, alertas: deps.filter(d => d.situacao === 'faltando').map(d => d.id), faltas };
}
