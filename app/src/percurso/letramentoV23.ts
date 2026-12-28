// v022.1 (Educando sobre a IA, etapa 4): cada opção tem uma conta só, sem "Como calcular". A conta é a soma de parcelas;
// cada parcela é um produto de fatores com valor sugerido (que a pessoa pode trocar) e se distribui pelas fases de um
// jeito fixo:
//   inicio   tudo na primeira fase (criação, desenho, implantação)
//   novos    na proporção das pessoas ou escolas novas da fase (alcance da fase − alcance da fase anterior)
//   alcance  valor mensal no alcance total × alcance da fase × meses da fase (licenças, apoio, mentoria)
//   mes      valor mensal × meses da fase (equipes fixas)
//   ano      valor anual × meses da fase ÷ 12 (contratos e eventos por ano)
//   alcanceAno valor anual no alcance total × alcance da fase × meses da fase ÷ 12 (licenças anuais)
// A escala vem da 1.1 (professores, cursos, horas e reciclagem), que não tem custo próprio, e do Contexto (estudantes e
// escolas). Pessoas custam o salário do país (ILOSTAT) com encargos; serviços locais são preços de referência em US$ dos
// EUA × nível de preços do país (Banco Mundial); a formação usa o cálculo por componentes da governança (3.2).
import { SERIES_PAIS, SERIES_MEDIANA } from './seriesDados';
import type { Estado14 } from '../store/tipos';
import { t } from './textos';
import { LOC } from '../domain';
import { lerLit } from './letramento';
import { custoMensalPerfil, quantidadeSugerida, chaveOpcao, type CustoSalvo, type FaseCalc, type LinhaOpcao, type ParteConta, type EntradaD2, type FonteConta } from './custosV017';
import { custoFormacao, nivelPrecos, matriculasMil, FONTES_FORMACAO, FORMACAO_GOV } from './formacaoGov';
import { razaoPais, semEnergiaPais } from './educacaoPais';
import { DADOS_LIT_PAIS } from './letramentoDados';

// ---------------------------------------------------------------- público (Contexto, dados do país ou convenção)
/** Estudantes por escola e por professor quando a rede não informou (estimativas de referência, grau C). */
export const ESTUDANTES_POR_ESCOLA = 400, ESTUDANTES_POR_PROFESSOR = 25, ESTUDANTES_PADRAO = 1000000;
export function estudantesLit(s: Estado): { v: number; origem: string } {
  const informado = quantidadeSugerida(s, 'estudantes');
  if (informado) return { v: informado, origem: 'informado no Contexto' };
  const mil = matriculasMil((s as any).caso?.pais);
  return mil ? { v: Math.round(mil * 1000), origem: 'matrículas do país no ensino primário e secundário (Banco Mundial, grau A)' }
    : { v: ESTUDANTES_PADRAO, origem: 'sem dado do país: 1 milhão de estudantes (convenção, grau C)' };
}
/** v022.1 (19/11): professores do primário e do secundário do país (UIS via Banco Mundial, grau A). Sem o dado dos
 *  dois níveis, estudantes ÷ estudantes por professor do país (UIS; sem dado, mediana do grupo, grau B). */
export function professoresPais(s: Estado): { v: number; origem: string } {
  const d = DADOS_LIT_PAIS[(s as any).caso?.pais as string], informado = quantidadeSugerida(s, 'estudantes');
  // com estudantes informados no Contexto, a rede é a da pessoa: vale a razão estudantes por professor
  if (!informado && d && d[0] && d[2]) return { v: d[0] + d[2], origem: t('professores do primário ({a}) e do secundário ({b}) do país, UIS via Banco Mundial, grau A', { a: String(d[1]), b: String(d[3]) }) };
  const r = razaoLit(s);
  return { v: Math.max(1, Math.round(estudantesLit(s).v / r.v)), origem: t('estudantes ÷ {r} estudantes por professor ({o})', { r: new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 1 }).format(r.v), o: t(r.origem) }) };
}
/** v022.1 (19/11): parte dos estudantes no secundário (aproximação dos que têm 13 anos ou mais), Banco Mundial. */
export function parteSecundario(s: Estado): number {
  const d = DADOS_LIT_PAIS[(s as any).caso?.pais as string];
  return d && d[4] && d[6] ? Math.round(d[6] / (d[4] + d[6]) * 1000) / 10 : 40;
}
/** v022.2.2 (28/12): séries do ensino fundamental e médio do país = anos do primário + anos do secundário (UIS via
 * Banco Mundial, grau A); sem dado, a mediana dos países com dado (grau B). Brasil: 5 + 7 = 12. */
export function seriesPais(s: Estado): { v: number; origem: string } {
  const d = SERIES_PAIS[(s as any).caso?.pais as string];
  return d ? { v: d[0] + d[1], origem: t('anos do primário ({p}) + anos do secundário ({q}) do país (UIS via Banco Mundial, {a}, grau A)', { p: String(d[0]), q: String(d[1]), a: String(d[2]) }) }
    : { v: SERIES_MEDIANA, origem: t('mediana dos países com dado (UIS via Banco Mundial, grau B)') };
}
/** v022.1 (18/11): estudantes por professor do país (UIS, primário e secundário; sem dado, mediana do grupo, grau B). */
export function razaoLit(s: Estado): { v: number; origem: string } {
  const r = razaoPais((s as any).caso?.pais, 'LIT');
  return r && r.v > 0 ? { v: r.v, origem: r.mediana ? 'mediana do grupo do país (UIS, grau B)' : 'UIS, grau A' } : { v: ESTUDANTES_POR_PROFESSOR, origem: 'estimativa de referência, grau C' };
}
export function escolasLit(s: Estado): { v: number; origem: string } {
  // v022.2.2 (28/12): o número digitado na tela das fases vale primeiro; depois o do Contexto; por fim a estimativa
  const digitado = posNum(lerLit(s, CAMPO_ESCOLAS_LIT));
  if (digitado !== null) return { v: Math.round(digitado), origem: 'informado na tela das fases' };
  return escolasSugeridas(s);
}
/** sugestão do número de escolas, sem o que foi digitado na tela das fases */
export function escolasSugeridas(s: Estado): { v: number; origem: string } {
  const informado = quantidadeSugerida(s, 'escolas');
  return informado ? { v: informado, origem: 'informado no Contexto' } : { v: Math.max(1, Math.round(estudantesLit(s).v / ESTUDANTES_POR_ESCOLA)), origem: 'estudantes ÷ 400 por escola (estimativa de referência, grau C)' };
}
/** campo do número de escolas alcançadas (tela das fases de Educando sobre a IA) */
export const CAMPO_ESCOLAS_LIT = 'orcamento.parametros.escolas';

type Estado = Pick<Estado14, 'ctx'>;
type Classe = 'capex' | 'opex' | 'uso';
type Dist = 'inicio' | 'novos' | 'alcance' | 'alcanceAno' | 'mes' | 'ano';

// ---------------------------------------------------------------- escala (1.1)
/** Campos da 1.1: guardados em ctx.letramento; vazios, valem as sugestões. */
export interface ParametroLit { campo: string; rotulo: string; sug: (s: Estado) => number | null; dica: string; decimais?: boolean }
const posNum = (v: any): number | null => { const x = v && typeof v === 'object' ? v.valor : v; return typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null; };
const naoNegNum = (v: any): number | null => { const x = v && typeof v === 'object' ? v.valor : v; return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null; };
export const PARAM_LIT = {
  professores: { campo: 'publicos.A11.participantes', rotulo: 'Professores a formar', sug: (s: Estado) => professoresPais(s).v, dica: 'Vazio = professores do primário e do secundário do país (UIS via Banco Mundial); com estudantes informados no Contexto, estudantes ÷ estudantes por professor do país.' },
  cursos: { campo: 'publicos.A11.cursos', rotulo: 'Cursos por professor', sug: () => 1, dica: 'Vazio = 1 curso.' },
  horas: { campo: 'publicos.A11.horas', rotulo: 'Horas por curso', sug: () => 30, dica: 'Vazio = 30 horas (estimativa de referência, grau C).', decimais: true },
  reciclagem: { campo: 'orcamento.parametros.reciclagem', rotulo: 'Reciclagens por ano', sug: () => 1, dica: 'Vazio = 1 por ano.', decimais: true },
  horasReciclagem: { campo: 'orcamento.parametros.horasReciclagem', rotulo: 'Horas por reciclagem', sug: () => 8, dica: 'Vazio = 8 horas (estimativa de referência, grau C).', decimais: true },
} satisfies Record<string, ParametroLit>;
/** Opções da 1.1 e os campos que cada uma abre. */
export const OPCOES_ESCALA_LIT: Record<string, ParametroLit[]> = {
  'Número de professores e de cursos': [PARAM_LIT.professores, PARAM_LIT.cursos],
  'Horas, duração e calendário da formação': [PARAM_LIT.horas],
  'Frequência de oferta e de reciclagem': [PARAM_LIT.reciclagem, PARAM_LIT.horasReciclagem],
};
export const ehEscalaLit = (rotulo: string) => Object.hasOwn(OPCOES_ESCALA_LIT, rotulo);
/** Valor de um parâmetro da 1.1 (o informado ou a sugestão). */
export function valorParametroLit(s: Estado, p: ParametroLit): { v: number | null; informado: boolean } {
  const x = p === PARAM_LIT.reciclagem ? naoNegNum(lerLit(s, p.campo)) : posNum(lerLit(s, p.campo));
  return x !== null ? { v: x, informado: true } : { v: p.sug(s), informado: false };
}

// ---------------------------------------------------------------- definições das opções
interface FonteLit { titulo: string; url: string; grau: 'A' | 'B' | 'C' }
interface Fator { id: string; rotulo: string; sug: number; dica?: string; decimais?: boolean; /** preço em US$ dos EUA, levado ao país */ usd?: boolean; /** custo mensal do perfil ILOSTAT */ salario?: 2 | 3;
  /** v022.1 (18/11): fonte do valor sugerido; `global` = preço de mercado internacional, só pelo câmbio (sem o nível de preços) */ fonte?: FonteLit; global?: boolean; nota?: string }
/** Fontes dos valores sugeridos (doc "Educando sobre a IA: fontes para os custos", 18/11/2026). */
const FONTES_LIT: Record<string, FonteLit> = {
  khan: { titulo: 'Khan Academy Districts (Khanmigo): US$ 5 por estudante por ano, ano letivo 2026–27 (antes, US$ 35)', url: 'https://blog.khanacademy.org/oklahoma-districts-invited-to-join-ai-powered-learning-initiative-backed-by-local-philanthropy/', grau: 'B' },
  openai: { titulo: 'ChatGPT Business, assento Standard: US$ 20 por usuário por mês no plano anual (há opções sem custo de licença, como o Gemini for Education)', url: 'https://openai.com/api/pricing/', grau: 'B' },
  tokens: { titulo: 'GPT-5.4 mini: US$ 0,75 por milhão de tokens de entrada e US$ 4,50 por milhão de saída', url: 'https://developers.openai.com/api/docs/models/gpt-5.4-mini', grau: 'B' },
  sparkfun: { titulo: 'SparkFun Educator Lab Pack, 10 micro:bit: US$ 320,95', url: 'https://www.sparkfun.com/sparkfun-educator-lab-pack-for-micro-bit-v2.html', grau: 'B' },
  microbit: { titulo: 'micro:bit V2, pacote de 300: £ 11,54 por placa sem imposto, mais pilhas e cabo (cerca de US$ 20 por conjunto)', url: 'https://cpc.farnell.com/bbc-micro-bit/mefv22b/bbc-micro-bit-v2-21-bulk-300x/dp/ED00551', grau: 'B' },
  moodle: { titulo: 'MoodleCloud: plano de 500 usuários por cerca de US$ 1.150 por ano (cerca de US$ 0,20 por usuário por mês)', url: 'https://www.moodlecloud.com/pricing/', grau: 'B' },
  irc: { titulo: 'IRC (2016): mentoria individual de professores, US$ 423 por ano de participação', url: 'https://www.rescue.org/report/cost-efficiency-teacher-professional-development', grau: 'B' },
  credly: { titulo: 'Credly: US$ 2 a US$ 6 por credencial (faixas relatadas por usuários)', url: 'https://certifier.io/blog/credly-pricing-is-credly-worth-it', grau: 'B' },
  livro: { titulo: 'Camarões: US$ 2,90 por livro didático em 2020 (Banco Mundial, 2024), levado a preços dos EUA pelo nível de preços de Camarões (0,342)', url: 'https://www.worldbank.org/en/results/2024/02/01/turning-pages-transforming-lives-cameroon-textbook-revolution', grau: 'B' },
  atd: { titulo: 'ATD (2017): 38 horas de desenvolvimento por hora de formação presencial', url: 'https://www.td.org/content/atd-blog/how-long-does-it-take-to-develop-one-hour-of-training-2017', grau: 'B' },
};
const comFonte = (f: Fator, fonte: FonteLit, extra: Partial<Fator> = {}): Fator => ({ ...f, fonte, global: true, dica: undefined, ...extra });
interface Escala { id: 'professores' | 'estudantes' | 'escolas' | 'escolasEnergia' | 'turmasProf' | 'turmasEst' | 'formadores' | 'mentores' | 'anos' | 'cursosHoras' | 'reciclagemHoras'; rotulo: string }
interface Parcela { rotulo: string; classe: Classe; dist: Dist; escala?: Escala['id']; fatores: Fator[]; pessoas?: boolean; texto?: string }
interface DefLit { parcelas?: Parcela[]; formacao?: { pessoas: Escala['id']; horas: Escala['id'] | number; presencial: number } }

const F = {
  esp: (meses: number, pessoas: number, ded = 1): Fator[] => [
    { id: 'pessoas', rotulo: 'Pessoas', sug: pessoas, decimais: true }, { id: 'dedicacao', rotulo: 'Dedicação (%)', sug: ded * 100, decimais: true },
    { id: 'meses', rotulo: 'Meses de trabalho', sug: meses, decimais: true }, { id: 'custoMensal', rotulo: 'Custo mensal por pessoa', sug: 0, salario: 2 }],
  evento: (n: number, usd: number): Fator[] => [{ id: 'eventos', rotulo: 'Eventos', sug: n }, { id: 'custoEvento', rotulo: 'Custo por evento', sug: usd, usd: true, dica: 'preço de referência em US$ dos EUA × nível de preços do país (grau C)' }],
};
const equipe = (rotulo: string, meses: number, pessoas: number, ded = 1): Parcela => ({ rotulo, classe: 'opex', dist: 'inicio', fatores: F.esp(meses, pessoas, ded), pessoas: true });
const preco = (id: string, rotulo: string, usd: number): Fator => ({ id, rotulo, sug: usd, usd: true, decimais: true, dica: 'preço de referência em US$ dos EUA × nível de preços do país (grau C)' });

export const OPCOES_LIT: Record<string, DefLit> = {
  // 1.2 entrega e implementação
  'Formação presencial, online ou híbrida': { formacao: { pessoas: 'professores', horas: 'cursosHoras', presencial: 50 } },
  'Formação de formadores': { formacao: { pessoas: 'formadores', horas: 40, presencial: 50 } },
  'Aprendizagem profissional na escola': { parcelas: [{ rotulo: 'Coordenação na escola', classe: 'opex', dist: 'alcance', escala: 'escolas', pessoas: true,
    fatores: [{ id: 'horasMes', rotulo: 'Horas de coordenação por escola por mês', sug: 4, decimais: true }, { id: 'custoHora', rotulo: 'Custo por hora do coordenador', sug: 0, salario: 2 }] }] },
  // 1.3 recursos e plataformas
  'Plataformas digitais de formação': { parcelas: [
    { rotulo: 'Implantação da plataforma', classe: 'capex', dist: 'inicio', fatores: [preco('custoImplantacao', 'Custo de implantação', 50000)] },
    { rotulo: 'Hospedagem e licenças', classe: 'uso', dist: 'alcance', escala: 'professores', fatores: [comFonte(preco('custoLicenca', 'Preço por professor por mês', 0.2), FONTES_LIT.moodle)] }] },
  'Ferramentas e licenças de IA para a formação': { parcelas: [
    // v022.1 (19/11): o assento já inclui o uso; o uso medido (tokens) fica na plataforma própria, para não somar os dois
    { rotulo: 'Licenças de IA', classe: 'opex', dist: 'novos', escala: 'professores', fatores: [comFonte(preco('custoLicenca', 'Preço por professor por mês', 20), FONTES_LIT.openai), { id: 'meses', rotulo: 'Meses de acesso por professor', sug: 3, decimais: true }] }] },
  // v022.1 (19/11): um kit por formador (o kit circula entre as turmas)
  'Materiais e ambientes práticos de IA': { parcelas: [{ rotulo: 'Kits por formador', classe: 'capex', dist: 'novos', escala: 'formadores', fatores: [comFonte(preco('custoKit', 'Custo do kit por formador', 320.95), FONTES_LIT.sparkfun)] }] },
  // 1.4 avaliação e certificação
  'Avaliações de competências em IA': { parcelas: [equipe('Desenho do instrumento', 3, 2),
    { rotulo: 'Aplicação', classe: 'opex', dist: 'novos', escala: 'professores', fatores: [preco('custoAplicacao', 'Custo por professor avaliado', 5)] }] },
  'Certificação profissional': { parcelas: [{ rotulo: 'Certificação', classe: 'opex', dist: 'novos', escala: 'professores', fatores: [preco('custoCertificado', 'Custo por professor certificado', 20)] }] },
  'Credenciais digitais': { parcelas: [{ rotulo: 'Credenciais', classe: 'opex', dist: 'novos', escala: 'professores', fatores: [comFonte(preco('custoCredencial', 'Custo por credencial', 2), FONTES_LIT.credly)] }] },
  // 1.5 desenvolvimento contínuo
  'Cursos de reciclagem e comunidades de aprendizagem': { formacao: { pessoas: 'professores', horas: 'reciclagemHoras', presencial: 0 } },
  // v022.1 (19/11): cada professor novo tem 6 meses de mentoria (não o plano inteiro); conferido com o IRC (2016)
  'Mentoria e coaching': { parcelas: [{ rotulo: 'Mentores', classe: 'opex', dist: 'novos', escala: 'mentores', pessoas: true,
    fatores: [{ id: 'dedicacao', rotulo: 'Dedicação do mentor (%)', sug: 25, decimais: true }, { id: 'mesesMentoria', rotulo: 'Meses de mentoria por professor', sug: 6, decimais: true, fonte: FONTES_LIT.irc }, { id: 'custoMensal', rotulo: 'Custo mensal por pessoa', sug: 0, salario: 2 }] }] },
  'Apoio técnico e pedagógico': { parcelas: [{ rotulo: 'Equipe de apoio', classe: 'opex', dist: 'alcance', escala: 'escolas', pessoas: true,
    fatores: [{ id: 'fte', rotulo: 'Pessoas de apoio por 100 escolas', sug: 1, decimais: true, dica: 'estimativa de referência (grau C)' }, { id: 'custoMensal', rotulo: 'Custo mensal por pessoa', sug: 0, salario: 3 }], texto: 'escolas ÷ 100' }] },
  // 2.1 recursos de aprendizagem
  'Materiais adequados à idade': { parcelas: [{ rotulo: 'Desenvolvimento', classe: 'opex', dist: 'inicio', pessoas: true, fatores: [
    { id: 'series', rotulo: 'Séries atendidas', sug: -1 }, { id: 'horasSerie', rotulo: 'Horas de atividade por série', sug: 10, decimais: true },
    { id: 'horasDev', rotulo: 'Horas de desenvolvimento por hora de atividade', sug: 38, decimais: true, fonte: FONTES_LIT.atd }, { id: 'custoHora', rotulo: 'Custo por hora do especialista', sug: 0, salario: 2 }] }] },
  'Atividades interativas de aprendizagem de IA': { parcelas: [{ rotulo: 'Desenvolvimento', classe: 'opex', dist: 'inicio', pessoas: true, fatores: [
    { id: 'atividades', rotulo: 'Atividades', sug: 20 }, { id: 'horasAtividade', rotulo: 'Horas de desenvolvimento por atividade', sug: 40, decimais: true }, { id: 'custoHora', rotulo: 'Custo por hora do especialista', sug: 0, salario: 2 }] }] },
  'Recursos educacionais abertos': { parcelas: [{ rotulo: 'Seleção e adaptação', classe: 'opex', dist: 'inicio', pessoas: true, fatores: [
    { id: 'recursos', rotulo: 'Recursos adaptados', sug: 20 }, { id: 'horasRecurso', rotulo: 'Horas por recurso', sug: 8, decimais: true }, { id: 'custoHora', rotulo: 'Custo por hora do especialista', sug: 0, salario: 2 }] }] },
  'Materiais multilíngues e acessíveis': { parcelas: [{ rotulo: 'Tradução e versão acessível', classe: 'opex', dist: 'inicio', pessoas: true, fatores: [
    { id: 'linguas', rotulo: 'Línguas ou versões adicionais', sug: 1 }, { id: 'series', rotulo: 'Séries atendidas', sug: -1 }, { id: 'horasSerie', rotulo: 'Horas por série e língua', sug: 40, decimais: true },
    { id: 'custoHora', rotulo: 'Custo por hora do especialista', sug: 0, salario: 2 }] }] },
  // 2.2 ferramentas e ambientes
  'Plataformas de aprendizagem de IA': { parcelas: [
    { rotulo: 'Implantação da plataforma', classe: 'capex', dist: 'inicio', fatores: [preco('custoImplantacao', 'Custo de implantação', 50000)] },
    { rotulo: 'Hospedagem', classe: 'uso', dist: 'alcance', escala: 'estudantes', fatores: [comFonte(preco('custoLicenca', 'Preço por estudante por mês', 0.2), FONTES_LIT.moodle)] },
    { rotulo: 'Uso medido de IA', classe: 'uso', dist: 'alcance', escala: 'estudantes', fatores: [{ id: 'pct13', rotulo: 'Estudantes com 13 anos ou mais (%)', sug: -1, decimais: true }, comFonte(preco('custoUso', 'Uso de IA por estudante por mês', 0.12), FONTES_LIT.tokens, { nota: 'uso: 20 interações de 3 mil tokens por mês (estimativa, grau C)' })] }] },
  'Softwares e licenças educacionais de IA': { parcelas: [
    { rotulo: 'Licenças de IA', classe: 'opex', dist: 'alcanceAno', escala: 'estudantes', fatores: [{ id: 'pct13', rotulo: 'Estudantes com 13 anos ou mais (%)', sug: -1, decimais: true }, comFonte(preco('custoLicenca', 'Preço por estudante por ano', 5), FONTES_LIT.khan)] }] },
  'Ferramentas de experimentação prática': { parcelas: [{ rotulo: 'Kits por escola', classe: 'capex', dist: 'novos', escala: 'escolasEnergia', fatores: [comFonte(preco('custoKit', 'Custo do kit por escola (30 placas)', 600), FONTES_LIT.microbit)] }] },
  'Recursos offline e desplugados': { parcelas: [{ rotulo: 'Kits desplugados por turma', classe: 'capex', dist: 'novos', escala: 'turmasEst', fatores: [preco('custoKit', 'Custo do kit por turma', 20)] }] },
  // 2.3 engajamento e avaliação
  'Campanhas de conscientização sobre IA': { parcelas: [{ rotulo: 'Contrato da campanha', classe: 'opex', dist: 'ano', fatores: [preco('custoAno', 'Custo da campanha por ano', 100000)] }] },
  'Clubes de IA e atividades extracurriculares': { parcelas: [{ rotulo: 'Facilitadores dos clubes', classe: 'opex', dist: 'alcance', escala: 'escolas', pessoas: true, fatores: [
    { id: 'pctEscolas', rotulo: 'Escolas com clube (%)', sug: 20, decimais: true }, { id: 'horasMes', rotulo: 'Horas do facilitador por mês', sug: 8, decimais: true }, { id: 'custoHora', rotulo: 'Custo por hora do facilitador', sug: 0, salario: 2 }] }] },
  'Oficinas e competições': { parcelas: [{ rotulo: 'Eventos', classe: 'opex', dist: 'ano', fatores: [{ id: 'eventosAno', rotulo: 'Eventos por ano', sug: 4, decimais: true }, preco('custoEvento', 'Custo por evento', 10000)] }] },
  'Avaliações de letramento em IA': { parcelas: [equipe('Desenho da avaliação', 3, 2),
    // v022.1 (19/11): avaliação por amostra, uma vez por ano (não censitária)
    { rotulo: 'Aplicação em amostra', classe: 'opex', dist: 'ano', fatores: [{ id: 'amostra', rotulo: 'Estudantes na amostra', sug: 3000 }, preco('custoAplicacao', 'Custo por estudante avaliado', 5)] }] },
  // 3.1 desenho curricular (equipes, como as normas da governança)
  'Marcos nacionais de currículo de IA': { parcelas: [equipe('Equipe de redação', 6, 3)] },
  'Objetivos de aprendizagem por série': { parcelas: [equipe('Equipe de redação', 4, 2)] },
  'Modelos de progressão de competências': { parcelas: [equipe('Equipe de redação', 3, 2)] },
  'Integração entre disciplinas': { parcelas: [equipe('Equipe de redação', 3, 2)] },
  'Consultas às partes interessadas': { parcelas: [equipe('Coordenação das consultas', 3, 1), { rotulo: 'Encontros regionais', classe: 'opex', dist: 'inicio', fatores: F.evento(5, 5000) }] },
  // 3.2 conteúdo e materiais
  'Livros didáticos e guias do professor': { parcelas: [
    { rotulo: 'Produção dos títulos', classe: 'opex', dist: 'inicio', fatores: [{ id: 'titulos', rotulo: 'Títulos (um por série)', sug: 9 }, preco('custoTitulo', 'Custo de produção por título', 20000)] },
    { rotulo: 'Impressão', classe: 'capex', dist: 'novos', escala: 'estudantes', fatores: [{ ...preco('custoExemplar', 'Custo por exemplar impresso', 8.48), fonte: FONTES_LIT.livro, dica: undefined }] }] },
  'Recursos curriculares digitais': { parcelas: [{ rotulo: 'Desenvolvimento', classe: 'opex', dist: 'inicio', pessoas: true, fatores: [
    { id: 'titulos', rotulo: 'Títulos (um por série)', sug: 9 }, { id: 'horasTitulo', rotulo: 'Horas de desenvolvimento por título', sug: 200, decimais: true }, { id: 'custoHora', rotulo: 'Custo por hora do especialista', sug: 0, salario: 2 }] }] },
  'Contextualização e localização': { parcelas: [{ rotulo: 'Adaptação local', classe: 'opex', dist: 'inicio', pessoas: true, fatores: [
    { id: 'versoes', rotulo: 'Versões regionais ou línguas', sug: 2 }, { id: 'titulos', rotulo: 'Títulos (um por série)', sug: 9 }, { id: 'horasTitulo', rotulo: 'Horas por título e versão', sug: 40, decimais: true },
    { id: 'custoHora', rotulo: 'Custo por hora do especialista', sug: 0, salario: 2 }] }] },
  // 3.3 implementação, expansão e manutenção
  'Pilotos do currículo': { parcelas: [
    { rotulo: 'Escolas piloto', classe: 'opex', dist: 'inicio', fatores: [{ id: 'escolasPiloto', rotulo: 'Escolas piloto', sug: 20 }, preco('custoEscola', 'Custo por escola piloto', 2000)] },
    equipe('Avaliação do piloto', 6, 1)] },
  'Implementação nacional em etapas': { parcelas: [{ rotulo: 'Equipe central', classe: 'opex', dist: 'mes', pessoas: true, fatores: [
    { id: 'pessoas', rotulo: 'Pessoas', sug: 3, decimais: true }, { id: 'custoMensal', rotulo: 'Custo mensal por pessoa', sug: 0, salario: 2 }] }] },
  'Apoio à implementação nas escolas': { parcelas: [{ rotulo: 'Apoio nas escolas', classe: 'opex', dist: 'alcance', escala: 'escolas', pessoas: true, fatores: [
    { id: 'horasMes', rotulo: 'Horas de apoio por escola por mês', sug: 2, decimais: true }, { id: 'custoHora', rotulo: 'Custo por hora do técnico', sug: 0, salario: 3 }] }] },
  'Disseminação do currículo': { parcelas: [{ rotulo: 'Eventos de disseminação', classe: 'opex', dist: 'novos', fatores: F.evento(10, 5000) }] },
  'Frequência de atualização do currículo': { parcelas: [{ rotulo: 'Revisões', classe: 'opex', dist: 'mes', pessoas: true, fatores: [
    { id: 'cicloAnos', rotulo: 'Uma revisão a cada (anos)', sug: 3, decimais: true }, { id: 'pessoas', rotulo: 'Pessoas por revisão', sug: 2, decimais: true },
    { id: 'meses', rotulo: 'Meses por revisão', sug: 2, decimais: true }, { id: 'custoMensal', rotulo: 'Custo mensal por pessoa', sug: 0, salario: 2 }] }] },
};
/** A mesma opção existe em 2.1 e 3.2 ("Recursos educacionais abertos"): a conta é a mesma. */
export const temContaLit = (rotulo: string) => Object.hasOwn(OPCOES_LIT, rotulo);

// ---------------------------------------------------------------- cálculo
const cent = (v: number) => Math.round(v * 100) / 100;
/** Primeira letra minúscula, sem mexer em siglas (IA, CapEx, UIS). */
const minuscula = (x: string) => x.length > 1 && x[1] === x[1].toLowerCase() ? x[0].toLocaleLowerCase(String(LOC())) + x.slice(1) : x;
const pos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const ROT_ESCALA: Record<Escala['id'], string> = {
  professores: 'professores a formar (1.1)', estudantes: 'estudantes', escolas: 'escolas', escolasEnergia: 'escolas com eletricidade (UIS)', turmasProf: 'turmas de professores (professores ÷ 25)',
  turmasEst: 'turmas de estudantes (estudantes ÷ 30)', formadores: 'formadores (professores ÷ 250)', mentores: 'mentores (professores ÷ 30)', anos: 'anos do plano',
  cursosHoras: 'horas por professor (cursos × horas por curso, 1.1)', reciclagemHoras: 'horas de reciclagem por professor (por ano × horas × tempo médio já formado no plano, 1.1)',
};
export function escalaLit(s: Estado, id: Escala['id'], fases: FaseCalc[]): number | null {
  const v = (k: keyof typeof PARAM_LIT) => valorParametroLit(s, PARAM_LIT[k]).v;
  const prof = v('professores'), est = estudantesLit(s).v, esc = escolasLit(s).v, anos = fases.reduce((n, f) => n + f.meses, 0) / 12;
  switch (id) {
    case 'professores': return prof;
    case 'estudantes': return est;
    case 'escolas': return esc;
    case 'escolasEnergia': { const e = semEnergiaPais((s as any).caso?.pais, 'LIT'); return Math.round(esc * (1 - (e ? e.v : 0) / 100)); }
    case 'turmasProf': return prof === null ? null : Math.ceil(prof / 25);
    case 'turmasEst': return Math.ceil(est / 30);
    case 'formadores': return prof === null ? null : Math.max(1, Math.ceil(prof / 250));
    case 'mentores': return prof === null ? null : Math.max(1, Math.ceil(prof / 30));
    case 'anos': return anos;
    case 'cursosHoras': { const c = v('cursos'), h = v('horas'); return c === null || h === null ? null : c * h; }
    // v022.1 (19/11): reciclagem anual só depois de formado: anos médios de professor já alcançado (alcance × meses de cada fase)
    case 'reciclagemHoras': { const r = v('reciclagem'), h = v('horasReciclagem'), anosAlc = fases.reduce((n, f) => n + f.alcance / 100 * f.meses, 0) / 12; return r === null || h === null ? null : Math.round(r * h * anosAlc * 100) / 100; }
  }
}

/** Linha de uma opção do letramento. */
export function calcularLit(s: Estado, rotulo: string, salvo: CustoSalvo, fases: FaseCalc[], taxa: number | null,
  fmt: (v: number) => string, num: (v: number) => string, moeda?: string): LinhaOpcao {
  const def = OPCOES_LIT[rotulo], q: Record<string, any> = (salvo as any).q || {}, iso = (s as any).caso?.pais as string | undefined;
  const n2 = (v: number) => new Intl.NumberFormat(String(LOC()), { maximumFractionDigits: 2 }).format(v);
  const base = { chave: chaveOpcao(rotulo), rotulo, tipo: 'comp' as const, tipoPadrao: 'comp' as const, fonte: null, qtd: null, qtdSugerida: false, horas: null, unit: null, unitRef: null, unitDaReferencia: false, valoresFase: {} };
  const zero: Record<string, number> = {}; for (const x of fases) zero[x.id] = 0;
  // formação por componentes (governança 3.2): criação no início; a aplicação na proporção dos professores novos
  if (def.formacao) {
    const fo = def.formacao, nSug = escalaLit(s, fo.pessoas, fases), hSug = typeof fo.horas === 'number' ? fo.horas : escalaLit(s, fo.horas, fases);
    const n = pos(q.pessoas) ? q.pessoas : nSug, h = pos(q.horas) ? q.horas : hSug, pres = typeof q.presencial === 'number' && q.presencial >= 0 && q.presencial <= 100 ? q.presencial : fo.presencial;
    const entradas: EntradaD2[] = [
      { id: 'pessoas', rotulo: t('Pessoas a formar'), tipo: 'numero', valor: pos(q.pessoas) ? q.pessoas : '', sugestao: nSug === null ? undefined : n2(nSug), dica: t('Vazio = {x}.', { x: t(ROT_ESCALA[fo.pessoas]) }) },
      { id: 'horas', rotulo: t('Horas por pessoa'), tipo: 'numero', valor: pos(q.horas) ? q.horas : '', sugestao: hSug === null ? undefined : n2(hSug), decimais: true,
        dica: typeof fo.horas === 'number' ? t('Vazio = {n} horas (estimativa de referência, grau C).', { n: fo.horas }) : t('Vazio = {x}.', { x: t(ROT_ESCALA[fo.horas]) }) },
      { id: 'presencial', rotulo: t('Parte presencial (%)'), tipo: 'numero', valor: typeof q.presencial === 'number' ? q.presencial : '', sugestao: String(fo.presencial), decimais: true,
        dica: t('Vazio = {p}%. As aulas presenciais acontecem na região dos participantes; o restante é online ao vivo.', { p: fo.presencial }) },
    ];
    if (h === null || h <= 0) return { ...base, porFase: zero, total: 0, status: 'referencia', falta: [], capex: 0, opex: 0, uso: 0, pessoas: 0, pessoasCapex: 0, entradas, memoria: t('sem horas de formação') } as LinhaOpcao;
    const r = custoFormacao(s, n, h, pres / 100, fases, taxa, moeda, fmt, num);
    if (r.total === null) return { ...base, porFase: zero, total: null, status: 'falta', falta: r.falta, entradas, memoria: '' } as LinhaOpcao;
    const porFase: Record<string, number> = {}; let ant = 0, resto = r.opex as number;
    fases.forEach((x, i) => { const parte = i === fases.length - 1 ? cent(resto) : cent((r.opex as number) * Math.max(0, x.alcance - ant) / 100); resto -= parte; porFase[x.id] = parte + (i === 0 ? r.capex as number : 0); ant = Math.max(ant, x.alcance); });
    const informado = pos(q.pessoas) || pos(q.horas) || typeof q.presencial === 'number';
    // v022.1 (19/11): a formação já tem o deslocamento dos instrutores: fica fora da base das viagens e do overhead
    return { ...base, porFase, total: r.total, status: informado ? 'informado' : 'referencia', falta: [], capex: r.capex, opex: r.opex, uso: 0, pessoas: 0, pessoasCapex: 0,
      entradas, conta: { formula: r.formula, partes: [...r.partes, { rotulo: t('Por fase'), valor: '', fontes: [], texto: t('a criação do curso entra na primeira fase; a aplicação, na proporção das pessoas novas de cada fase') }] },
      nota: r.textoTempo || undefined, memoria: r.memoria } as LinhaOpcao;
  }
  // soma de parcelas
  const pl = nivelPrecos(iso), entradas: EntradaD2[] = [], vistos = new Set<string>(), partes: ParteConta[] = [], falta: string[] = [];
  const porFase: Record<string, number> = { ...zero }; let capex = 0, opex = 0, uso = 0, pessoasV = 0, informado = false;
  const fontesSal: FonteConta[] = [], parcelas: number[] = [];
  for (const p of def.parcelas || []) {
    const vals: number[] = [], textos: string[] = [];
    for (const f of p.fatores) {
      // referência do fator: salário do país (por mês ou por hora), preço em US$ × nível de preços, ou o número sugerido
      let sug: number | null = f.id === 'pct13' && f.sug < 0 ? parteSecundario(s) : f.id === 'series' && f.sug < 0 ? seriesPais(s).v : f.sug, origem = '';
      if (f.salario) {
        const c = custoMensalPerfil(s, f.salario, false, taxa, moeda, num);
        if (!c) { sug = null; } else { sug = /Hora/.test(f.id) ? cent(c.valor * 12 / FORMACAO_GOV.horasAno) : c.valor; origem = c.texto + (/Hora/.test(f.id) ? ' · ' + t('custo mensal × 12 ÷ 2.080 horas') : ''); for (const x of c.fontes) if (!fontesSal.some(y => y.titulo === x.titulo)) fontesSal.push(x); }
      } else if (f.usd && f.global) {
        sug = taxa === null ? null : cent(f.sug * taxa);
        origem = t('US$ {u} × câmbio', { u: n2(f.sug) }) + ' · ' + t(f.fonte!.titulo) + ', ' + t('grau') + ' ' + f.fonte!.grau + (f.nota ? ' · ' + t(f.nota) : '');
        if (!fontesSal.some(y => y.titulo === f.fonte!.titulo)) fontesSal.push({ titulo: f.fonte!.titulo, url: f.fonte!.url });
      } else if (f.usd) {
        sug = taxa === null ? null : cent(f.sug * pl.v * taxa);
        origem = t('US$ {u} × nível de preços do país {v} ({o}) × câmbio (estimativa de referência, grau C)', { u: n2(f.sug), v: n2(pl.v), o: pl.mediana ? t('mediana do grupo') : t('Banco Mundial, {a}', { a: String(pl.ano) }) });
      } else if (f.usd && f.fonte) {
        // preço com fonte num país, levado a preços dos EUA e ao nível de preços do país
        sug = taxa === null ? null : cent(f.sug * pl.v * taxa);
        origem = t('US$ {u} a preços dos EUA × nível de preços do país {v} × câmbio', { u: n2(f.sug), v: n2(pl.v) }) + ' · ' + t(f.fonte.titulo) + ', ' + t('grau') + ' ' + f.fonte.grau;
        if (!fontesSal.some(y => y.titulo === f.fonte!.titulo)) fontesSal.push({ titulo: f.fonte.titulo, url: f.fonte.url });
      } else if (f.fonte) {
        origem = t(f.fonte.titulo) + ', ' + t('grau') + ' ' + f.fonte.grau;
        if (!fontesSal.some(y => y.titulo === f.fonte!.titulo)) fontesSal.push({ titulo: f.fonte.titulo, url: f.fonte.url });
      } else if (f.id === 'series' && f.sug < 0) origem = seriesPais(s).origem;
      else if (f.id === 'pct13') origem = t('parte dos estudantes no secundário (Banco Mundial); abaixo de 13 anos, sem licença (termos de uso da OpenAI)');
      else origem = f.dica ? t(f.dica) : t('estimativa de referência (grau C)');
      const salvoV = q[f.id], tem = typeof salvoV === 'number' && Number.isFinite(salvoV) && salvoV >= 0;
      const v = tem ? salvoV : sug;
      if (tem) informado = true;
      if (!vistos.has(f.id)) {
        vistos.add(f.id);
        entradas.push({ id: f.id, rotulo: t(f.rotulo), tipo: 'numero', valor: tem ? salvoV : '', sugestao: sug === null ? undefined : n2(sug), decimais: f.decimais || f.usd || !!f.salario,
          dica: sug === null ? undefined : t('Vazio = {v}', { v: f.usd || f.salario ? fmt(sug) : n2(sug) }) + (origem ? ' · ' + origem : '') });
      }
      if (v === null) { falta.push(minuscula(t(f.rotulo))); continue; }
      vals.push(/\(%\)/.test(f.rotulo) ? v / 100 : v);
      textos.push((f.usd || f.salario ? fmt(v) : /\(%\)/.test(f.rotulo) ? n2(v) + '%' : n2(v)) + ' ' + minuscula(t(f.rotulo)).replace(/ \(%\)$/, ''));
    }
    let esc: number | null = 1;
    if (p.escala) { esc = escalaLit(s, p.escala, fases); if (esc === null) falta.push(t(ROT_ESCALA[p.escala])); else textos.unshift(n2(p.escala === 'escolas' && p.texto ? esc / 100 : esc) + ' ' + (p.texto ? t(p.texto) : t(ROT_ESCALA[p.escala]))); if (esc !== null && p.texto) esc = esc / 100; }
    if (vals.length < p.fatores.length || esc === null) continue;
    // revisões do currículo: (meses do plano ÷ 12 ÷ ciclo) revisões, em valor mensal
    let unit = vals.reduce((a, b) => a * b, 1) * esc;
    if (p.fatores.some(f => f.id === 'cicloAnos')) { const ciclo = vals[0]; unit = ciclo > 0 ? vals.slice(1).reduce((a, b) => a * b, 1) / (ciclo * 12) : 0; }
    let tot = 0, ant = 0;
    for (const x of fases) {
      const v = p.dist === 'inicio' ? (x === fases[0] ? unit : 0) : p.dist === 'novos' ? unit * Math.max(0, x.alcance - ant) / 100
        : p.dist === 'alcance' ? unit * x.alcance / 100 * x.meses : p.dist === 'alcanceAno' ? unit * x.alcance / 100 * x.meses / 12 : p.dist === 'ano' ? unit * x.meses / 12 : unit * x.meses;
      ant = Math.max(ant, x.alcance);
      porFase[x.id] = cent(porFase[x.id] + v); tot += v;
    }
    tot = cent(tot);
    if (p.classe === 'capex') capex += tot; else if (p.classe === 'uso') uso += tot; else opex += tot;
    // v022.1 (19/11): o trabalho nas escolas (coordenação, mentoria, apoio, clubes) é local: fora da base das viagens
    if (p.pessoas && !['escolas', 'escolasEnergia', 'mentores'].includes(p.escala || '')) pessoasV += tot;
    const distTxt = p.dist === 'inicio' ? t('na primeira fase') : p.dist === 'novos' ? t('na proporção dos novos de cada fase') : p.dist === 'alcance' ? t('por mês, no alcance de cada fase × meses da fase') : p.dist === 'alcanceAno' ? t('por ano, no alcance de cada fase × meses da fase ÷ 12') : p.dist === 'ano' ? t('por ano × meses do plano ÷ 12') : t('por mês × meses do plano');
    parcelas.push(partes.length);
    partes.push({ rotulo: t(p.rotulo) + ' (' + (p.classe === 'capex' ? 'CapEx' : p.classe === 'uso' ? t('Custo de utilidades') : 'OpEx') + ')', valor: fmt(tot), fontes: [], texto: textos.join(' × ') + ' · ' + distTxt });
  }
  if (fontesSal.length && partes.length) partes[partes.length - 1].fontes.push(...fontesSal);
  const escalas = new Set((def.parcelas || []).map(p => p.escala).filter(Boolean));
  if (escalas.has('professores') || escalas.has('formadores') || escalas.has('mentores')) partes.push({ rotulo: t('Professores'), valor: n2(professoresPais(s).v), texto: t('sugestão da 1.1') + ': ' + professoresPais(s).origem, fontes: [] });
  if (escalas.has('estudantes') || escalas.has('turmasEst')) partes.push({ rotulo: t('Estudantes'), valor: n2(estudantesLit(s).v), texto: t(estudantesLit(s).origem), fontes: [] });
  if (escalas.has('escolas') || escalas.has('escolasEnergia')) partes.push({ rotulo: t('Escolas'), valor: n2(escolasLit(s).v), texto: t(escolasLit(s).origem), fontes: [] });
  if (partes.some(p => /× nível de preços/.test(p.texto)) || entradas.some(e => /nível de preços/.test(e.dica || ''))) partes.push({ rotulo: t('Preços de referência'), valor: '', texto: t('preços de serviços em US$ dos EUA levados ao país pelo nível de preços (grau C)'), fontes: [FONTES_FORMACAO.ppc] });
  if (falta.length) return { ...base, porFase: zero, total: null, status: 'falta', falta: [...new Set(falta)], entradas, memoria: '' } as LinhaOpcao;
  const total = cent(capex + opex + uso);
  return { ...base, porFase, total, status: informado ? 'informado' : 'referencia', falta: [], capex: cent(capex), opex: cent(opex), uso: cent(uso), pessoas: cent(pessoasV), pessoasCapex: 0,
    entradas, conta: { formula: parcelas.length > 1 ? parcelas.map(i => partes[i].valor).join(' + ') + ' = ' + fmt(total) : '', partes }, memoria: parcelas.map(i => partes[i].rotulo + ' ' + partes[i].valor).join(' · ') } as LinhaOpcao;
}
