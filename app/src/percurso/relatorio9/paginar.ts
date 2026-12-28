// Relatório dinâmico: paginar(capítulo, medidas) distribui os blocos em folhas A4. Puro: as alturas vêm de uma folha
// invisível já desenhada com as fontes carregadas (Relatorio9.tsx), e a mesma entrada gera sempre as mesmas folhas.
// Regras: cada capítulo começa em folha nova; enche a folha até sobrar a margem do rodapé; título de seção não fica
// sozinho no pé da folha; tabela longa continua na folha seguinte repetindo o cabeçalho, sem cortar linha ao meio;
// o título da folha é a chamada da primeira seção que começa nela, ou o anterior com "(continuação)".
import type { CapituloModelo } from './tipos';

export interface Medidas {
  /** altura útil do corpo na folha de abertura do capítulo e nas demais */
  abre: number; normal: number;
  /** altura do título de cada seção e de cada bloco (com margens) */
  titulo: Record<string, number>; blocos: Record<string, number[]>;
  /** tabelas: altura do cabeçalho e de cada linha, para continuar na folha seguinte */
  tabelas: Record<string, { cab: number; linhas: number[]; resto: number }>;
}
export interface Item { secao: string; bloco: number | 'titulo'; linhas?: [number, number] }
export interface Folha { abre: boolean; chamada: string; continua: boolean; itens: Item[]; usado: number; capacidade: number }

export function paginar(c: CapituloModelo, m: Medidas): Folha[] {
  const folhas: Folha[] = [];
  let f: Folha = { abre: true, chamada: c.titulo, continua: false, itens: [], usado: 0, capacidade: m.abre };
  const nova = () => { folhas.push(f); f = { abre: false, chamada: '', continua: false, itens: [], usado: 0, capacidade: m.normal }; };
  const resta = () => f.capacidade - f.usado;
  for (const s of c.secoes) {
    const hs = s.id === 'abertura' ? 0 : m.titulo[s.id] || 0, bs = m.blocos[s.id] || [];
    // o título só começa se couber junto com o primeiro bloco (ou com o cabeçalho e uma linha da tabela)
    const t0 = m.tabelas[s.id + ':0'], primeiro = t0 ? Math.min(bs[0] || 0, t0.cab + (t0.linhas[0] || 0) + t0.resto) : (bs[0] || 0);
    if (hs && f.itens.length && hs + primeiro > resta()) nova();
    // seção curta que não cabe no pouco espaço que sobra começa na folha seguinte, inteira (evita abrir a seção no pé da folha)
    else if (hs && f.itens.length) { const tot = hs + bs.reduce((a, x) => a + x, 0); if (tot > resta() && tot <= m.normal && resta() < f.capacidade * 0.2) nova(); }
    if (hs) { f.itens.push({ secao: s.id, bloco: 'titulo' }); f.usado += hs; if (!f.chamada) f.chamada = s.chamada; }
    bs.forEach((h, i) => {
      if (h <= resta()) { f.itens.push({ secao: s.id, bloco: i }); f.usado += h; return; }
      const tb = m.tabelas[s.id + ':' + i];
      if (tb && tb.linhas.length > 1) {
        let a = 0;
        while (a < tb.linhas.length) {
          let b = a, uso = tb.cab + tb.resto;
          while (b < tb.linhas.length && uso + tb.linhas[b] <= resta()) { uso += tb.linhas[b]; b++; }
          if (b === a) { if (f.itens.length) { nova(); continue; } b = a + 1; uso += tb.linhas[a]; }
          f.itens.push({ secao: s.id, bloco: i, linhas: [a, b] }); f.usado += uso; a = b;
          if (a < tb.linhas.length) nova();
        }
        return;
      }
      if (f.itens.length) nova();
      f.itens.push({ secao: s.id, bloco: i }); f.usado += h;
    });
  }
  folhas.push(f);
  // folha em que nenhuma seção começa: repete o título anterior, como continuação
  const out = folhas.filter(x => x.itens.length);
  out.forEach((x, i) => { if (!x.chamada) { x.chamada = out[i - 1]?.chamada || c.titulo; x.continua = true; } });
  return out;
}
