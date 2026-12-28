// v022.1 (resumo para quem decide): ajustes temporários de premissas, para recalcular o plano mudando uma premissa por
// vez (análise de sensibilidade). Fora de `comAjustes`, nada muda: os motores leem os valores neutros abaixo.
export interface Ajustes {
  /** multiplica o salário mensal de todos os perfis (ILOSTAT ou mediana mundial) */
  salario: number;
  /** multiplica o custo de uma opção (frente + rótulo da opção) */
  linha: { frente: string; rotulo: string; fator: number } | null;
  /** v022.2.2 (relatório dinâmico): várias opções ao mesmo tempo, como `linha` (vazio = nenhuma) */
  linhas: { frente: string; rotulo: string; fator: number }[];
  /** recalcula como se o próprio órgão executasse o recurso (sem taxa administrativa) */
  semTaxa: boolean;
}
const NEUTRO: Ajustes = { salario: 1, linha: null, linhas: [], semTaxa: false };
export let AJUSTES: Ajustes = NEUTRO;
/** Roda `fn` com os ajustes dados e volta aos neutros, mesmo com erro. */
export function comAjustes<T>(a: Partial<Ajustes>, fn: () => T): T {
  const antes = AJUSTES; AJUSTES = { ...NEUTRO, ...a };
  try { return fn(); } finally { AJUSTES = antes; }
}
