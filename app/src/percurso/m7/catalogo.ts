// Modelo 7: cadastro editorial versionado das opções de governança (2.4), separado das respostas do usuário.
// Nesta entrega, só "Proteção de dados pessoais e privacidade" tem conteúdo específico (2.5). As demais opções usam
// apenas o que a ferramenta já tinha (a explicação da equipe de referência) e ficam com "Entregas a definir": nenhuma
// descrição, equipe ou fórmula da proteção de dados é aplicada a outra opção (1.2).
import { EQUIPES_GOV } from '../equipesGov';

export const CATALOGO_M7_VERSAO = 'catalogo-m7-1.0';
export const OPCAO_REFERENCIA = 'Proteção de dados pessoais e privacidade';

export interface EntregaCat { id: string; titulo: string; descricao: string; criterio: string; evidencia: string; inicio: number; fim: number; deps: string[] }
export interface RiscoCat { id: string; descricao: string; causa: string; consequencia: string; mitigacao: string; area: string; /** sugestão de probabilidade × impacto (1 a 5), a confirmar pela rede */ pi?: [number, number] }
/** elementos específicos de procurement de IA (resumo executivo): o que o cadastro diz da opção em cada dimensão */
export type DimIA = 'maturidade' | 'dados' | 'privacidade' | 'responsavel' | 'pi' | 'soberania' | 'interop' | 'avaliacao' | 'seguranca' | 'social' | 'saida';
export interface IndicadorCat { id: string; nome: string; tipo: 'execucao' | 'resultado'; fonte: string }
export interface DependenciaCat { id: string; texto: string; opcaoRelacionada?: string }
export interface OpcaoCat {
  finalidade: string; limites: string; atividades: string[]; entregas: EntregaCat[]; riscos: RiscoCat[]; indicadores: IndicadorCat[];
  dependencias: DependenciaCat[]; funcoesSugeridas: string; especifico: boolean;
  /** sem tecnologia a desenvolver ou adquirir: TRL e dimensões técnicas não se aplicam */ semTecnologia?: boolean;
  valorPublico?: string; ia?: Partial<Record<DimIA, string>>;
}

const PROTECAO: OpcaoCat = {
  especifico: true,
  finalidade: 'Organizar regras, procedimentos e responsabilidades para o tratamento de dados educacionais relacionado ao uso de IA.',
  limites: 'A adequação às normas aplicáveis depende do país e do contexto; o plano não declara conformidade jurídica. Diagnóstico amplo, inventário completo de sistemas e infraestrutura técnica de proteção não estão cobertos: exigiriam escopo, esforço e custo próprios.',
  atividades: [
    'Delimitar os tratamentos de dados e as interfaces institucionais cobertos',
    'Redigir a proposta de regras e orientações',
    'Consultar as partes interessadas e tratar os comentários',
    'Definir procedimentos, responsabilidades e forma de revisão',
    'Registrar a validação institucional e as pendências para adoção',
  ],
  entregas: [
    { id: 'ENT-01', titulo: 'Delimitação do tratamento de dados', descricao: 'Delimitação do tratamento de dados e das interfaces institucionais cobertas pela iniciativa.', criterio: 'Unidades, fluxos prioritários e exclusões identificados.', evidencia: 'Documento de escopo.', inicio: 1, fim: 2, deps: [] },
    { id: 'ENT-02', titulo: 'Proposta de regras e orientações', descricao: 'Proposta de regras e orientações para os tratamentos de dados abrangidos.', criterio: 'Minuta revisada pela área competente, com os comentários tratados.', evidencia: 'Minuta versionada.', inicio: 2, fim: 6, deps: ['ENT-01'] },
    { id: 'ENT-03', titulo: 'Procedimentos e responsabilidades', descricao: 'Procedimentos e responsabilidades para aplicar e acompanhar as regras.', criterio: 'Áreas responsáveis identificadas e forma de revisão definida.', evidencia: 'Procedimentos documentados.', inicio: 5, fim: 8, deps: ['ENT-02'] },
    { id: 'ENT-04', titulo: 'Registro de validação institucional', descricao: 'Registro de validação institucional e pendências para adoção.', criterio: 'Decisão ou encaminhamento registrado, com pendências e responsáveis visíveis.', evidencia: 'Registro da decisão ou do encaminhamento.', inicio: 8, fim: 12, deps: ['ENT-02', 'ENT-03'] },
  ],
  riscos: [
    { id: 'R1', descricao: 'Minuta incompatível com a norma nacional de proteção de dados', causa: 'mudança ou interpretação divergente da norma nacional', consequencia: 'Retrabalho e atraso na validação.', mitigacao: 'Revisão pela área jurídica competente antes da consulta.', area: 'Jurídico', pi: [2, 4] },
    { id: 'R2', descricao: 'Pouca participação na consulta', causa: 'calendário curto ou pouca divulgação', consequencia: 'Regras com pouca aderência às escolas e aos sistemas.', mitigacao: 'Calendário de consulta com redes e escolas e retorno das contribuições.', area: 'Gestão de dados educacionais', pi: [3, 2] },
    { id: 'R3', descricao: 'Fluxos de dados não mapeados', causa: 'sistemas sem documentação', consequencia: 'Regras que deixam de cobrir tratamentos relevantes.', mitigacao: 'Registrar exclusões na delimitação (ENT-01) e tratá-las como pendência.', area: 'Gestão de dados educacionais', pi: [3, 3] },
    { id: 'R4', descricao: 'Procedimentos sem responsável depois do plano', causa: 'continuidade não decidida', consequencia: 'Regras aprovadas sem aplicação.', mitigacao: 'Definir a área responsável e decidir a continuidade do encarregado antes do fim do plano.', area: 'Proteção de dados', pi: [3, 4] },
  ],
  indicadores: [
    { id: 'I1', nome: 'Entregas concluídas no prazo', tipo: 'execucao', fonte: 'Registro de entregas do plano' },
    { id: 'I2', nome: 'Custo executado em relação ao estimado', tipo: 'execucao', fonte: 'Execução orçamentária' },
    { id: 'I3', nome: 'Unidades abrangidas com os procedimentos adotados', tipo: 'resultado', fonte: 'Registro da área de proteção de dados' },
  ],
  dependencias: [
    { id: 'D1', texto: 'Norma nacional de proteção de dados aplicável identificada' },
    { id: 'D2', texto: 'Área ou encarregado de proteção de dados designado na instituição' },
    { id: 'D3', texto: 'Supervisão do cumprimento das regras', opcaoRelacionada: 'Supervisão regulatória' },
  ],
  funcoesSugeridas: 'jurídico, gestão de dados educacionais e proteção de dados',
  semTecnologia: true,
  valorPublico: 'Estudantes, famílias e profissionais passam a ter regras conhecidas sobre como seus dados são usados por sistemas de IA, e a rede passa a ter responsáveis definidos para aplicá-las.',
  ia: {
    dados: 'Os tratamentos e fluxos de dados cobertos são delimitados na entrega ENT-01; propriedade e acesso entram nos procedimentos (ENT-03).',
    privacidade: 'É o objeto da opção. O plano organiza regras e responsabilidades, mas não declara conformidade jurídica.',
    responsavel: 'Transparência e supervisão humana nos tratamentos com IA entram na minuta de regras (ENT-02). Testes de viés e explicabilidade são de outra opção: Equidade algorítmica, não discriminação, transparência, explicabilidade e prestação de contas.',
    seguranca: 'A infraestrutura técnica de proteção não está no escopo (ver limites); as regras indicam quem responde por incidentes com dados.',
    avaliacao: 'Sem sistema de IA a avaliar: a aceitação é feita pelos critérios de cada entrega.',
    saida: 'Os documentos produzidos ficam com a instituição; a continuidade depende de decidir quem mantém os procedimentos depois do plano.',
  },
};

/** Cadastro da opção: o específico, se existir; senão, só a explicação que a ferramenta já tinha. */
export function cadastroDe(opcao: string): OpcaoCat {
  if (opcao === OPCAO_REFERENCIA) return PROTECAO;
  return { especifico: false, finalidade: EQUIPES_GOV[opcao]?.porque || '', limites: '', atividades: [], entregas: [], riscos: [], indicadores: [], dependencias: [], funcoesSugeridas: '' };
}
