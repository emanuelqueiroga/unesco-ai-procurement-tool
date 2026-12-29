// v022.2.2 (relatório dinâmico, rodada 2, R6): cronograma das opções da governança, usado pelo motor e pelo relatório.
// Cada opção começa quando o que ela precisa (DEPENDENCIAS) já terminou a elaboração; o que o país já tem não espera.
// A operação contínua (nuvem, curadoria, catálogo, máquinas) começa depois da elaboração da própria opção, ou no
// início dela quando não há elaboração, e vai até o fim do plano. Os meses ficam dentro da duração do plano.
import { DEPENDENCIAS } from './relatorio9/regras';

export interface ItemCronograma {
  /** `categoria.chave` */
  id: string;
  /** meses de elaboração (equipe com prazo); nulo quando a opção só opera */
  elaborar: number | null;
}
export interface PassoCronograma {
  /** mês em que a opção começa */
  de: number;
  /** último mês da elaboração (nulo sem elaboração) */
  elabAte: number | null;
  /** mês em que começa a operação contínua (o que é pago por mês até o fim do plano) */
  opera: number;
  /** a elaboração ou o início passariam do fim do plano */
  excede: boolean;
}

/** Início de cada opção, na ordem de "o que vem antes de quê". `meses` é a duração do plano. */
export function cronogramaGov(itens: ItemCronograma[], jaExiste: string[], meses: number): Record<string, PassoCronograma> {
  const tem = new Map(itens.map(i => [i.id, i])), ja = new Set(jaExiste), ini = new Map<string, number>(), fim = new Map<string, number>();
  const visitar = (i: ItemCronograma, pilha: Set<string>): number => {
    if (fim.has(i.id)) return fim.get(i.id)!;
    pilha.add(i.id); let de = 1;
    for (const d of DEPENDENCIAS) if (d.depois.includes(i.id) && tem.has(d.antes) && !ja.has(d.antes) && !pilha.has(d.antes)) de = Math.max(de, visitar(tem.get(d.antes)!, pilha) + 1);
    pilha.delete(i.id); ini.set(i.id, de);
    const fe = i.elaborar ? de + Math.ceil(i.elaborar) - 1 : de - 1; fim.set(i.id, fe); return fe;
  };
  itens.forEach(i => visitar(i, new Set()));
  const out: Record<string, PassoCronograma> = {};
  for (const i of itens) {
    const de = ini.get(i.id)!, fe = i.elaborar ? fim.get(i.id)! : null;
    out[i.id] = { de, elabAte: fe, opera: fe !== null ? fe + 1 : de, excede: de > meses || (fe || 0) > meses };
  }
  return out;
}
