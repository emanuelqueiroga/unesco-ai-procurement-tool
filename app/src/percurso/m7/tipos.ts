// Modelo 7 (especificação "Relatório de governança de IA", v1.0): contrato semântico mínimo (seção 4.2).
// Os nomes seguem a especificação para facilitar a conferência; o mapa para os módulos do projeto está em
// design/relatorio-governanca-v1/mapeamento.md. Valores monetários em unidades menores (centavos) inteiras;
// dedicação, percentuais e coberturas em pontos-base (10000 = 100%), para que toda conta seja exata (CAL-02).

export const SCHEMA_M7 = '1.0';
export const MOTOR_M7 = 'motor-m7-1.0';
export const CONTEUDO_M7 = 'conteudo-m7-1.0';

export type OriginType = 'user' | 'official_statistic' | 'market_reference' | 'study_or_case' | 'model_assumption' | 'fallback';
export type ConfirmationStatus = 'confirmed' | 'pending' | 'not_applicable';
export type CostClass = 'investment' | 'operation' | 'measured_consumption';
export type Recurrence = 'one_off' | 'fixed_term' | 'continuous';
export type Situation = 'rascunho' | 'parcial' | 'calculado_pendencias' | 'completo_revisao';
/** TEC-05: um número pode faltar (null), ser "não se aplica" ('na') ou ser inválido (qualquer outra coisa). */
export type Num = number | null | 'na';

export interface Proveniencia { originType: OriginType; sourceIds: string[]; confirmationStatus: ConfirmationStatus; referenceYear?: number | null; retrievedAt?: string | null; confidenceGrade?: 'A' | 'B' | 'C' | null }

/** FON-03: decomposição do custo mensal de um papel (valores na moeda do plano, centavos). */
export interface SalaryParameters { baseMinor: number | null; baseCurrency?: string; baseUsd?: number | null; ano?: number | null; inflacaoFator?: number | null; premioPct?: number; encargosFator?: number | null; fonte?: string; metodo?: 'pais' | 'mediana_regiao' | 'mediana_mundial' | 'informado' }

export interface RoleAllocation extends Proveniencia {
  id: string; optionId: string; roleId: string; rotulo: string; perfil?: number;
  quantity: Num; /** 0..10000 */ dedicationBp: Num; startMonth: Num; durationMonths: Num;
  durationRule: 'option' | 'plan' | 'own' | 'informed';
  monthlyMinor: Num; salaryParameters?: SalaryParameters;
  /** parcela já coberta por recurso existente (0..10000) */ coveredBp: Num;
  continuityEligible: boolean; personId?: string; faz?: string;
}
export interface PurchasedComponent extends Proveniencia {
  id: string; optionId: string; rotulo: string; category: string;
  quantity: Num; unit: string; unitPriceMinor: Num; originalCurrency: string;
  pricePeriod: 'once' | 'month' | 'year'; startMonth: Num; durationMonths: Num;
  costClass: CostClass; coveredBp: Num; continuityEligible: boolean;
  /** CAL-08: componente compartilhado, rateado entre opções (pontos-base que somam 10000) */
  shared?: { optionId: string; shareBp: number }[];
  justificativaZero?: string;
}
/** Valor de uma opção que a ferramenta já calcula sem equipe por papel (outras opções da governança): entra inteiro,
 *  distribuído de modo uniforme no horizonte, como hipótese sinalizada (TMP-02). */
export interface GenericLine extends Proveniencia { id: string; optionId: string; rotulo: string; amountMinor: Num; costClass: CostClass; uniforme: true; /** parte de trabalho de pessoas (base das viagens e dos indiretos) */ trabalho?: boolean }

export type BaseAdicional = 'trabalho' | 'diretos' | string;   // string = id de outro adicional
export interface AdditionalCost extends Proveniencia {
  id: string; type: 'viagens' | 'overhead' | 'taxa' | 'outro'; rotulo: string; enabled: boolean; rateBp: Num;
  /** bases: 'trabalho' (linhas de pessoas), 'diretos' (todas as linhas das opções) e ids de outros adicionais */
  basis: BaseAdicional[]; exclusions: string[]; coveredBp: Num; rateMaxBp?: number; regraExcecional?: boolean;
}

export interface Deliverable {
  id: string; title: string; description: string; optionId: string; executor: string; approver: string;
  startMonth: Num; endMonth: Num; dependencyIds: string[]; acceptanceCriterion: string; evidence: string;
  confirmationStatus: ConfirmationStatus; origem: 'catalogo' | 'usuario'; retirada?: boolean; sugeridoInicio?: number; sugeridoFim?: number;
}
export interface Risco { id: string; optionId: string; descricao: string; causa?: string; sugerido?: string; consequencia: string; mitigacao: string; prazo: string; responsavel: string;
  /** probabilidade e impacto de 1 a 5 (resumo executivo); piSugerido = sugestão do cadastro, a confirmar */ probabilidade: number | null; impacto: number | null; piSugerido?: [number, number]; confirmationStatus: ConfirmationStatus; origem: 'catalogo' | 'usuario' }
export interface Indicador { id: string; optionId: string; nome: string; tipo: 'execucao' | 'resultado'; inicial: string; alvo: string; prazo: string; fonte: string; responsavel: string; /** dispensa explícita, com motivo (AJ-03) */ dispensa?: string; confirmationStatus: ConfirmationStatus; origem: 'catalogo' | 'usuario' }
export interface Dependencia { id: string; optionId: string; texto: string; situacao: 'pendente' | 'resolvida' | 'condicao'; opcaoRelacionada?: string; selecionada?: boolean; /** condição assumida: quem acompanha e quando se resolve (AJ-03) */ responsavel?: string; quando?: string }

export interface OptionPlan {
  optionId: string; active: boolean; rotulo: string; finalidade: string; limites: string; abrangencia: string; exclusoes: string;
  deliverables: Deliverable[]; dependencies: Dependencia[]; risks: Risco[]; indicators: Indicador[];
  execucao: 'a_definir' | 'equipe_propria' | 'contratar_apoio' | 'combinar'; atividades: string[];
}
export interface Selection { optionId: string; option: string; /** rótulo original (português) da opção no catálogo */ optionPt?: string; categoryId: string; categoryN: string; category: string; challengeId: string; challenge: string; priorityId: string; priority: string; active: boolean }

export interface Context {
  nome: string; nomeProvisorio: boolean; rede: string; pais: string; paisNome: string; nivel: '' | 'nacional' | 'estadual' | 'municipal' | 'institucional' | 'outro';
  abrangencia: string; area: string; responsavel: string; startDate: string | null; horizonMonths: Num;
  quantidades: { rotulo: string; valor: number | null; ano?: string; origem: string; nacional: boolean }[];
}
export interface Currency { code: string; minorUnitDigits: number; fx?: { pair: string; rate: number | null; date: string; source: string; status: 'atual' | 'reserva' | 'informada' } | null; fxRates?: Record<string, number> }

export interface PlanInput {
  schemaVersion: string; planId: string; revision: number; locale: string; geradoEm: string; /** fuso de exibição (AJ-11) */ fuso?: string;
  versions: { schema: string; catalogo: string; referencias: string; motor: string; conteudo: string; app: string };
  currency: Currency; context: Context; selections: Selection[]; optionPlans: Record<string, OptionPlan>;
  roles: RoleAllocation[]; purchases: PurchasedComponent[]; lines: GenericLine[]; additions: AdditionalCost[];
  decisionRequest: { texto: string; condicoes: string; informado: boolean };
  approval: { registrada: boolean; data: string; escopo: string; origem: string } | null;
  confirmations: { premissas: boolean; adicionais: boolean; rota: boolean };
  continuity: { months: number; confirmed: boolean };
  reviewEveryMonths: number;
  /** FL-12/CA-07: moeda em que os valores informados foram digitados, quando difere da atual */
  moedaValores?: string | null;
  /** recurso orçamentário já identificado para o plano (resumo executivo): disponibilidade e déficit */
  orcamento?: { disponivelMinor: number | null; fonte: string };
  fontes: Fonte[];
}
export interface Fonte { id: string; titulo: string; url: string | null; natureza: 'preco' | 'salario' | 'caso_comparativo' | 'premissa' | 'cambio' | 'encargos' | 'inflacao'; territorio?: string; ano?: string | number | null; consulta?: string | null; unidade?: string; transformacao?: string; limitacoes?: string }

export interface CostLine {
  id: string; optionId: string | null; componentId: string; formulaId: 'personnel_v1' | 'purchase_v1' | 'generic_uniform_v1' | 'additional_v1';
  kind: 'role' | 'purchase' | 'generic' | 'additional'; rotulo: string;
  amountMinor: number; outsideMinor: number; newMinor: number; coveredMinor: number;
  costClass: CostClass; recurrence: Recurrence; months: number[]; newMonths: number[];
  completeness: 'complete' | 'pending' | 'invalid' | 'inactive'; faltam: string[];
  sourceIds: string[]; originType: OriginType; confirmationStatus: ConfirmationStatus;
  basisLineIds?: string[]; baseMinor?: number; rateBp?: number; allocations?: { optionId: string; amountMinor: number }[];
  inputs: Record<string, number | string | null>;
}
export interface ValidationIssue { id: string; code: string; severity: 'erro' | 'pendencia' | 'aviso'; fieldPath: string; message: string; nextAction: string; affectedReportBlocks: string[]; impactMinor?: number | null; bloqueiaCompleto: boolean }

export interface Totais {
  econ: number; novo: number; coberto: number; direto: number; adicionais: number; trabalho: number;
  porClasse: Record<CostClass, number>; porOpcao: Record<string, number>; porAno: { ano: number; de: number; ate: number; econ: number; novo: number }[];
  mensal: number[]; mensalNovo: number[]; mediaMensal: number; parcial: boolean; pendentes: number; fora: number;
}
export interface Esforco { pessoas: number; fteMax: number; pessoasMes: number }
export interface Continuidade { elegiveis: string[]; confirmada: boolean; meses: number; linhas: CostLine[]; total: number; semBase: boolean }
export interface Cenario { id: 'salarios' | 'taxa_zero' | 'trabalho' | 'maior_opcao'; rotulo: string; variavel: string; pct: number; total: number; diferenca: number; afetados: string[]; parcial: boolean }
export interface Resultado {
  linhas: CostLine[]; totais: Totais; esforco: Esforco; identidades: { nome: string; ok: boolean; a: number; b: number }[];
  continuidade: Continuidade; sensibilidade: Cenario[]; issues: ValidationIssue[]; situacao: Situation; horizonte: number;
}
