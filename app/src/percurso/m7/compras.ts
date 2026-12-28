// Compras e serviços de uma opção da governança (Modelo 7, FL-04), com a mesma conta no motor da ferramenta
// (custosV017.calcularTime) e no demonstrativo do Modelo 7 (motor.ts): quantidade × preço (convertido para a moeda
// do plano) × ocorrências, só dentro do horizonte. Ficam gravadas em govOrcamento.itens[cat].custos[opção].compras.
import { taxaMoeda } from '../estimativasOrcamento';
import type { Estado14 } from '../../store/tipos';

export interface CompraSalva { id: string; rotulo: string; categoria?: string; qtd?: number | null; unidade?: string; preco?: number | null; moeda?: string; periodo?: 'once' | 'month' | 'year'; inicio?: number | null; meses?: number | null; classe?: 'investment' | 'operation' | 'measured_consumption'; coberto?: number | null; continua?: boolean; justificativa?: string; status?: 'confirmed' | 'pending' }

const ok = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min;
const MOEDAS = ['USD', 'EUR', 'GBP', 'BRL', 'MXN', 'ARS', 'CLP', 'COP', 'PEN', 'KES', 'NGN', 'ZAR', 'INR', 'CNY', 'XOF', 'XAF', 'EGP', 'MAD'];

/** câmbio entre a moeda de cada compra e a do plano (unidades da moeda do plano por 1 unidade da outra) */
export function fxRatesDe(moeda: string, s: Pick<Estado14, 'moeda'>): Record<string, number> {
  const pUSD = moeda === 'USD' ? 1 : taxaMoeda(moeda, s as any)?.taxa;
  if (!pUSD) return {};
  const out: Record<string, number> = {};
  for (const c of MOEDAS) { if (c === moeda) continue; const r = c === 'USD' ? 1 : taxaMoeda(c, s as any)?.taxa; if (r) out[c] = pUSD / r; }
  return out;
}
export const mesesDaCompra = (periodo: CompraSalva['periodo'], inicio: number, dur: number): number[] =>
  periodo === 'month' ? Array.from({ length: dur }, (_, k) => inicio + k) : periodo === 'year' ? Array.from({ length: Math.ceil(dur / 12) }, (_, k) => inicio + 12 * k) : [inicio];

/** Custo de uma compra em centavos, dentro do horizonte; null quando falta um dado (pendente). */
export function custoCompraMinor(c: CompraSalva, moeda: string, fx: Record<string, number>, horizonte: number): { dentro: number; fora: number } | null {
  if (!ok(c.qtd) || !Number.isInteger(c.qtd) || !ok(c.preco) || !ok(c.inicio, 1)) return null;
  const per = c.periodo || 'once';
  if (per !== 'once' && !ok(c.meses, 1)) return null;
  let preco = Math.round((c.preco as number) * 100);
  if (c.moeda && c.moeda !== moeda) { const tx = fx[c.moeda]; if (!ok(tx) || tx <= 0) return null; preco = Math.round(preco * tx); }
  const ms = mesesDaCompra(per, c.inicio as number, per === 'once' ? 1 : (c.meses as number));
  const unit = (c.qtd as number) * preco;
  const dentro = ms.filter(m => m <= horizonte).length * unit, fora = ms.length * unit - dentro;
  return { dentro, fora };
}
