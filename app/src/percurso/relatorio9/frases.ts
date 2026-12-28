// Relatório dinâmico: frases que mudam conforme o caso. Cada código tem variantes com condição; vale a primeira que servir.
// Os textos têm marcadores e passam por t() na montagem. Nesta etapa: F6 (dia de sala mal usado).
import type { Fatos } from './tipos';

export interface Variante { se: (f: Fatos) => boolean; txt: string | null; titulo?: string }
export const FRASES: Record<string, Variante[]> = {
  /** F6: formação presencial com o último dia usado por 0 a 2 horas e pelo menos um dia inteiro (recalculado pelo motor) */
  F6: [
    { se: f => !!f.formato?.diaMalUsado, titulo: 'A alternativa mais simples.', txt: 'A sala é paga por dia inteiro de {horasDia} horas. Com {horasPres} horas presenciais, o último dia presencial é usado por apenas {resto} h. Reduzir essas horas elimina um dia de sala para todos os professores e economiza {economia}, valor recalculado pela ferramenta.' },
    { se: () => true, txt: null },
  ],
};
export function frase(cod: string, f: Fatos): Variante | null {
  const v = (FRASES[cod] || []).find(x => x.se(f));
  return v && v.txt ? v : null;
}
