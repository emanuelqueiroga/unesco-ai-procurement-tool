// Relatório dinâmico (Modelo 9): tipos do motor (fatos → regras → montagem → paginação → desenho).
// Os textos do banco de conteúdo estão em português, com marcadores {assim}; t() é chamado na montagem.

export type IdDesafio = 'G21' | 'G22' | 'G23' | 'A11' | 'A12' | 'A16';
export type Frente = 'governanca' | 'letramento';
export type Texto = string;
export type Grau = 'A' | 'B' | 'C' | null;

/* ------------------------------------------------------------------ fatos */
export interface Valor { v: number | null; origem: 'informado' | 'pais' | 'referencia'; grau: Grau; fonte?: string }
export interface ParteCusto { rotulo: string; valor: number; classe: 'capex' | 'opex' | 'uso' | '' }
export interface OpcaoFato {
  id: string; desafio: IdDesafio; categoria: string; frente: Frente; rotulo: string;
  total: number | null; porFase: Record<string, number>;
  equipe: { papel: string; qtd: number; dedicacao: number; meses: number; custo: number }[];
  meses: number | null; capex: number; opex: number; uso: number;
  grau: Grau; conta: { rotulo: string; valor: string; texto: string }[];
  /** categoria l11: muda a escala, não tem valor próprio */
  semCusto?: 'parametro';
  /** formação por componentes: os números da conta, vindos do motor (pessoas, horas, presencial, turmas, dias e partes) */
  formacao?: { pessoas: number; horas: number; presencial: number; horasPresenciais: number; dias: number; turmas: number; partes: ParteCusto[] };
  /** fontes citadas na conta da opção (título e endereço) */
  fontes: { titulo: string; url: string }[];
}
export interface FaseFato { id: string; nome: string; de: number; ate: number; meses: number; alcance: number; valor: number; pessoas: number | null }
export interface Rel9 {
  versao: 1;
  problema?: string; coordenacao?: string; inicio?: string;
  disponivel?: number | null; fonteRecurso?: string;
  /** ids `categoria.chave` que o país já tem */
  jaExiste?: string[];
  /** educação sobre IA: porcentagem do custo de cada linha que já é paga hoje (id → 0..100) */
  jaPago?: Record<string, number>;
}
export interface Fatos {
  pais: { iso: string; nome: string }; moeda: string; cambio: { valor: number | null; data: string };
  desafios: IdDesafio[]; opcoes: OpcaoFato[]; naoEscolhidas: string[];
  total: number | null; faltam: number;
  porDesafio: Partial<Record<IdDesafio, number>>; adicionais: { chave: string; frente: Frente; total: number }[];
  fases: FaseFato[];
  mesesGov: number; mesesLit: number; porAno: { de: number; ate: number; valor: number }[];
  escala: { professores: Valor; estudantes: Valor; escolas: Valor };
  sensibilidade: { id: string; rotulo: string; delta: number; total: number }[];
  /** alternativas de formato da formação de professores, recalculadas pelo motor (F6 e "formar toda a rede online") */
  formato: { diaMalUsado: { resto: number; horasPara: number; total: number; economia: number } | null; online: { total: number; economia: number } | null } | null;
  capex: number; opex: number; uso: number;
  respostas: Rel9;
  /** do Modelo 7, lido como reserva (nunca alterado) */
  rel7: { inicio: string; responsavel: string; disponivel: number | null };
}

/* ------------------------------------------------------------------ regras */
export interface EntradaRegras { desafios: string[]; opcoes: string[]; jaExiste?: string[]; fases: { id: string; meses: number }[] }
export interface Dependencia { id: string; tipo: 'bloqueia' | 'orienta'; meses: number | null; situacao: 'pronto' | 'no_plano' | 'faltando'; depois: string[]; antes: string }
export interface Regras {
  capitulos: string[]; deps: Dependencia[]; preparo: number; linha: { id: string; de: number; ate: number }[];
  calculado: number; recomendado: number; mostraSequencia: boolean; alertas: string[]; faltas: Record<string, string[]>;
}

/* ------------------------------------------------------------------ banco de conteúdo */
export interface Condicao { todas?: string[]; alguma?: string[]; nenhuma?: string[]; pais?: string[]; fato?: string }
export interface Condicional<T> { se?: Condicao; valor: T }
export type IdSecao = 'abertura' | 'oQueE' | 'situacao' | 'propoe' | 'bloco' | 'comoFazer' | 'quantoCusta' | 'riscos' | 'comoMedir' | 'experiencia' | 'deFora';
export type IdBloco = 'clausulas' | 'perguntaFornecedor' | 'quemFaz' | 'propostaCurso' | 'escalaFase' | 'decisaoPiloto' | 'ensinarEtapa' | 'disciplina' | 'comoContratar';
export type Estado = 'rascunho' | 'revisado';
/** bloco de conteúdo escrito à mão, com marcadores; usado nas seções extras */
export type BlocoTexto = (
  | { k: 'p'; txt: Texto; fontes?: string[] }
  | { k: 'dec'; txt: Texto; titulo?: Texto; fontes?: string[] }
  | { k: 'antesDepois'; antes: Texto; depois: Texto }
  | { k: 'tabela'; cab: Texto[]; linhas: Condicional<Texto[]>[]; larg?: string[] }
  | { k: 'nota'; txt: Texto }) & { se?: Condicao };
export interface SecaoExtra { id: string; /** seção ou bloco próprio depois do qual a seção entra */ apos: string; titulo: Texto; chamada?: Texto; blocos: BlocoTexto[] }
export interface ConteudoDesafio {
  id: IdDesafio; versao: string; estado: Estado;
  nome: Texto; ideiaCentral: Texto; porQue: Texto; onde: Texto; quem: Condicional<Texto>[]; como: Condicional<Texto>[];
  oQueE: Texto[]; porQueImporta: Texto[]; fontesOQueE?: string[];
  /** o que levantar quando não há conteúdo do país */ aLevantar: Texto[];
  passos: Condicional<{ acao: Texto; detalhe: Texto; produto: Texto; responsavel?: Texto }>[];
  riscos: Condicional<{ se: Texto; fazer: Texto }>[];
  indicadores: Condicional<{ nome: Texto; como: Texto; partida: Texto | null; meta: Texto | null; propostaDaFerramenta: boolean }>[];
  experiencias: Condicional<{ pais: string; nome: Texto; fato: Texto; licao: Texto; fontes: string[]; tabela?: { cab: Texto[]; linhas: Texto[][] }; dados?: Record<string, number> }>[];
  chamadas: Partial<Record<IdSecao | string, Texto>>;
  perguntasAbertura: Texto[];
  blocoProprio?: IdBloco[];
  extras?: Condicional<SecaoExtra>[];
}
export interface ConteudoOpcao {
  id: string; estado: Estado;
  mudaNaPratica: Texto; tamanho?: Texto; resumo?: Texto;
  oQueFazer?: Texto; entregas?: Texto[]; aceite?: Texto[]; dependeDe?: Texto[]; aPreencher?: Texto[];
  semEla: Texto;
}
export interface ConteudoPais {
  iso: string; conferidoEm: string; estado: Estado;
  dados: { id: string; valor: number; texto: Texto; ano: number; fonte: string }[];
  situacao: Partial<Record<IdDesafio, { chamada?: Texto; grafico?: { titulo: Texto; itens: { dado: string; forte?: boolean }[] }; textos: { txt: Texto; fontes: string[] }[] }>>;
  porQue?: Partial<Record<IdDesafio, { txt: Texto; fontes: string[] }>>;
  jaExiste: { tema: Texto; oQueE: Texto; mudaNoPlano: Texto; fontes: string[]; cobre?: string[] }[];
}
export interface Fonte { id: string; titulo: Texto; url: string; consultadaEm: string; conferida: boolean }

/* ------------------------------------------------------------------ modelo montado (o que a tela desenha) */
export type Bloco =
  | { k: 'p'; txt: string; refs?: number[] }
  | { k: 'nota'; txt: string }
  | { k: 'rotulo'; txt: string }
  | { k: 'dec'; titulo?: string; txt: string; refs?: number[]; aviso?: boolean }
  | { k: 'q5'; itens: { p: string; en: string; txt: string; refs?: number[] }[] }
  | { k: 'tabela'; cab: string[]; linhas: string[][]; total?: string[]; num?: boolean; larg?: string[] }
  | { k: 'barras'; itens: { rotulo: string; valor: number; txt: string; forte?: boolean }[]; max?: number }
  | { k: 'passos'; itens: { acao: string; detalhe: string; responsavel?: string; produto: string }[] }
  | { k: 'antesDepois'; antes: string; depois: string }
  | { k: 'cartoes'; itens: { titulo: string; txt: string }[] }
  | { k: 'lista'; itens: string[] }
  | { k: 'rascunho'; txt: string };
export interface SecaoModelo { id: string; n: string; titulo: string; chamada: string; blocos: Bloco[] }
export interface CapituloModelo { id: string; n: number | null; kicker: string; titulo: string; perguntas: string[]; secoes: SecaoModelo[]; estado: Estado }
export interface ModeloRelatorio { titulo: string; pais: string; capitulos: CapituloModelo[]; fontes: { n: number; titulo: string; url: string; conferida: boolean }[]; avisos: string[] }
