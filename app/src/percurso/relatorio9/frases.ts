// Relatório dinâmico: frases que mudam conforme o caso (seção 4 da especificação). Cada código tem variantes com
// condição; vale a primeira que servir. Os textos têm marcadores e passam por t() na montagem. Nenhuma faz conta:
// os valores (recalculados pelo motor quando é o caso) chegam prontos em `x`.
import type { Fatos } from './tipos';

export interface Extra {
  /** maior desafio e sua parte (0..1); número de desafios com custo */ maiorPct: number; nDesafios: number;
  /** primeiro e segundo ano (só com plano de mais de 12 meses) */ ano1: number; ano2: number | null;
  /** parte do custo cuja conta usa premissa de grau C (0..1) */ pctC: number;
  /** recurso disponível frente ao total, à governança mais o piloto */ cobrePiloto: boolean;
  /** escolas por estimativa de referência e o apoio às escolas escolhido; dado oficial do país e diferença (0..1) */ escolasEstimadas: boolean; apoioEscolas: boolean; escolasOficial: number | null; difEscolas: number;
}
export interface Variante { se: (f: Fatos, x: Extra) => boolean; txt: string | null; titulo?: string }
export const FRASES: Record<string, Variante[]> = {
  /** F1: título do sumário */
  F1: [
    { se: f => f.total === null || f.total === 0, txt: '{objetivo}: custo ainda não calculado' },
    { se: f => f.faltam > 0, txt: '{objetivo} custa pelo menos {total}; faltam {n} valores' },
    { se: () => true, txt: '{objetivo} custa {total} em {meses} meses' },
  ],
  /** F2: concentração do custo */
  F2: [
    { se: (f, x) => x.nDesafios <= 1, txt: null },
    { se: (f, x) => x.maiorPct >= 0.5, txt: '{desafio} concentra {pct} do valor.' },
    { se: (f, x) => x.maiorPct >= 0.25, txt: '{desafio} é o maior custo, com {pct}.' },
    { se: () => true, txt: 'O custo está distribuído entre {n} desafios.' },
  ],
  /** F3: segundo ano */
  F3: [
    { se: (f, x) => x.ano2 === null, txt: null },
    { se: (f, x) => x.ano2 !== null && x.ano1 > 0 && x.ano2 >= 1.5 * x.ano1, txt: 'O segundo ano exige {x} vezes o primeiro. Quem aprova o início precisa saber que a ampliação, se confirmada, pede um orçamento muito maior logo depois.' },
    { se: () => true, txt: null },
  ],
  /** F4: dinheiro novo */
  F4: [
    { se: f => f.novo !== null, titulo: 'Dinheiro novo.', txt: '{novo} precisam entrar no orçamento; {coberto} já são pagos hoje.' },
    { se: () => true, titulo: 'O dinheiro novo ainda não foi apurado.', txt: 'Falta informar servidores, contratos e espaços que já existem. Até lá, trate {total} como o limite máximo.' },
  ],
  /** F5: orçamento disponível */
  F5: [
    { se: f => f.disponivel === null, txt: null },
    { se: f => (f.disponivel as number) >= (f.total || 0), txt: 'O recurso informado cobre o plano.' },
    { se: (f, x) => x.cobrePiloto, txt: 'O recurso cobre governança e piloto; faltam {falta} para o restante.' },
    { se: f => !f.cortes.length, txt: 'Faltam {falta}. Não há corte recomendado: o que resta no plano protege direitos e dados ou destrava o resto. Vale rever o prazo, quem executa ou o recurso.' },
    { se: () => true, txt: 'Faltam {falta}. As maiores reduções possíveis são: {reducoes}.{perdas}' },
  ],
  /** F6: formação presencial com o último dia usado por 0 a 2 horas e pelo menos um dia inteiro (recalculado pelo motor) */
  F6: [
    { se: f => !!f.formato?.diaMalUsado, titulo: 'A alternativa mais simples.', txt: 'A sala é paga por dia inteiro de {horasDia} horas. Com {horasPres} horas presenciais, o último dia presencial é usado por apenas {resto} h. Reduzir essas horas elimina um dia de sala para todos os professores e economiza {economia}, valor recalculado pela ferramenta.' },
    { se: () => true, txt: null },
  ],
  /** F7: número de escolas */
  F7: [
    { se: (f, x) => x.escolasEstimadas && x.apoioEscolas && x.escolasOficial !== null && x.difEscolas > 0.2, txt: 'O número de escolas é uma estimativa ({escolas}). O dado oficial do país registra {oficial} escolas, numa abrangência que pode ser maior que a do plano. Informe o número real na tela das fases, em “Escolas alcançadas pelo plano”.' },
    { se: (f, x) => x.escolasEstimadas && x.apoioEscolas, txt: 'O número de escolas é uma estimativa ({escolas}). Informe o número real na tela das fases, em “Escolas alcançadas pelo plano”.' },
    { se: () => true, txt: null },
  ],
  /** F8: confiança */
  F8: [
    { se: (f, x) => x.pctC > 0.5, txt: 'Mais da metade do custo depende de ao menos uma premissa de grau C. O valor é uma ordem de grandeza, bom para comparar caminhos e insuficiente para assinar um contrato.' },
    { se: () => true, txt: null },
  ],
};
export function frase(cod: string, f: Fatos, x?: Extra): Variante | null {
  const v = (FRASES[cod] || []).find(y => y.se(f, x as Extra));
  return v && v.txt ? v : null;
}
