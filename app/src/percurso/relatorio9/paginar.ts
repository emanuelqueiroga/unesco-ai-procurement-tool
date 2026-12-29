// Relatório dinâmico: paginar(capítulo, medidas) distribui os blocos em folhas A4. Puro: as alturas vêm de uma folha
// invisível já desenhada com as fontes carregadas (Relatorio9.tsx), e a mesma entrada gera sempre as mesmas folhas.
// Regras: cada capítulo começa em folha nova; enche a folha até sobrar a margem do rodapé; título de seção não fica
// sozinho no pé da folha; tabela longa continua na folha seguinte repetindo o cabeçalho, sem cortar linha ao meio;
// o título da folha é a chamada da primeira seção que começa nela, ou o anterior com "(continuação)".
// Lote 7 (P4.2/P4.3): nota não abre folha sozinha (leva junto o bloco anterior); tabela partida deixa ao menos duas
// linhas de cada lado; a última folha do capítulo com menos de 30% recebe a última seção inteira da folha anterior.
import type { CapituloModelo } from './tipos';

export interface Medidas {
  /** altura útil do corpo na folha de abertura do capítulo e nas demais */
  abre: number; normal: number;
  /** altura do título de cada seção e de cada bloco (com margens) */
  titulo: Record<string, number>; blocos: Record<string, number[]>;
  /** tabelas: altura do cabeçalho e de cada linha, para continuar na folha seguinte */
  tabelas: Record<string, { cab: number; linhas: number[]; resto: number }>;
}
export interface Item { secao: string; bloco: number | 'titulo'; linhas?: [number, number]; /** altura ocupada */ h?: number }
export interface Folha { abre: boolean; chamada: string; continua: boolean; itens: Item[]; usado: number; capacidade: number }

export function paginar(c: CapituloModelo, m: Medidas): Folha[] {
  const folhas: Folha[] = [];
  let f: Folha = { abre: true, chamada: c.titulo, continua: false, itens: [], usado: 0, capacidade: m.abre };
  const nova = () => { folhas.push(f); f = { abre: false, chamada: '', continua: false, itens: [], usado: 0, capacidade: m.normal }; };
  const resta = () => f.capacidade - f.usado;
  for (const s of c.secoes) {
    const hs = s.id === 'abertura' ? 0 : m.titulo[s.id] || 0, bs = m.blocos[s.id] || [];
    // o título só começa se couber junto com o primeiro bloco (ou com o cabeçalho e uma linha da tabela)
    const t0x = m.tabelas[s.id + ':0'], t0 = t0x && t0x.linhas.length >= 4 ? t0x : undefined, primeiro = t0 ? Math.min(bs[0] || 0, t0.cab + (t0.linhas[0] || 0) + t0.resto) : (bs[0] || 0);
    if (hs && f.itens.length && hs + primeiro > resta()) nova();
    // seção curta que não cabe no pouco espaço que sobra começa na folha seguinte, inteira (evita abrir a seção no pé da folha)
    else if (hs && f.itens.length) { const tot = hs + bs.reduce((a, x) => a + x, 0); if (tot > resta() && tot <= m.normal && resta() < f.capacidade * 0.2) nova(); }
    if (hs) { f.itens.push({ secao: s.id, bloco: 'titulo', h: hs }); f.usado += hs; if (!f.chamada) f.chamada = s.chamada; }
    bs.forEach((h, i) => {
      const k = s.blocos[i]?.k;
      // rodada 2 (R10): rótulo ("Exemplo: …", nome do desafio) não fecha a folha: vai junto com o começo do bloco seguinte
      if (k === 'rotulo' && f.itens.length && i + 1 < bs.length) {
        const tn = m.tabelas[s.id + ':' + (i + 1)], prox = tn && tn.linhas.length >= 4 ? Math.min(bs[i + 1], tn.cab + tn.resto + tn.linhas[0] + tn.linhas[1]) : bs[i + 1];
        if (h + prox > resta() && h + prox <= m.normal) nova();
      }
      if (h <= resta()) { f.itens.push({ secao: s.id, bloco: i, h }); f.usado += h; return; }
      const tb = m.tabelas[s.id + ':' + i];
      // R10: tabela com menos de 4 linhas não se divide (vai inteira para a folha seguinte, se couber nela)
      if (tb && tb.linhas.length > 1 && !(tb.linhas.length < 4 && h <= m.normal)) {
        let a = 0;
        const n = tb.linhas.length, soma = (x: number, y: number) => tb.linhas.slice(x, y).reduce((p, q) => p + q, 0);
        while (a < n) {
          let b = a, uso = tb.cab + tb.resto;
          while (b < n && uso + tb.linhas[b] <= resta()) { uso += tb.linhas[b]; b++; }
          // ao menos duas linhas de cada lado do corte
          if (b < n && n - a >= 4 && n - b < 2) { b = n - 2; uso = tb.cab + tb.resto + soma(a, b); }
          if (b < n && b - a < 2 && n - a >= 2 && f.itens.length) { nova(); continue; }
          if (b === a) { if (f.itens.length) { nova(); continue; } b = a + 1; uso += tb.linhas[a]; }
          f.itens.push({ secao: s.id, bloco: i, linhas: [a, b], h: uso }); f.usado += uso; a = b;
          if (a < n) nova();
        }
        return;
      }
      // nota, opções de decisão e frase curta depois de tabela não abrem folha sozinhas: o bloco anterior vai junto
      const ant = f.itens[f.itens.length - 1], antK = ant && typeof ant.bloco === 'number' ? s.blocos[ant.bloco]?.k : null;
      const preso = k === 'nota' || k === 'opcoes' || (k === 'p' && h < 60 && (antK === 'tabela' || antK === 'barras'));
      if (preso && ant && ant.secao === s.id && ant.linhas && typeof ant.bloco === 'number' && h <= m.normal / 2) {
        const tb2 = m.tabelas[s.id + ':' + ant.bloco], [a0, b0] = ant.linhas;
        if (tb2 && b0 - a0 >= 4) { const mov = tb2.linhas[b0 - 2] + tb2.linhas[b0 - 1]; ant.linhas = [a0, b0 - 2]; ant.h = (ant.h || 0) - mov; f.usado -= mov;
          nova(); const hh = tb2.cab + tb2.resto + mov; f.itens.push({ secao: s.id, bloco: ant.bloco, linhas: [b0 - 2, b0], h: hh }); f.usado += hh; f.itens.push({ secao: s.id, bloco: i, h }); f.usado += h; return; }
      }
      if (preso && ant && ant.secao === s.id && typeof ant.bloco === 'number' && !ant.linhas && f.itens.length > 1 && (ant.h || 0) + h <= m.normal) {
        f.itens.pop(); f.usado -= ant.h || 0;
        const tit = f.itens[f.itens.length - 1];
        const levaTitulo = tit && tit.secao === s.id && tit.bloco === 'titulo' && f.itens.length > 1;
        if (levaTitulo) { f.itens.pop(); f.usado -= tit.h || 0; }
        nova(); if (levaTitulo) { f.itens.push(tit); f.usado += tit.h || 0; if (!f.chamada) f.chamada = s.chamada; }
        f.itens.push(ant); f.usado += ant.h || 0; f.itens.push({ secao: s.id, bloco: i, h }); f.usado += h; return;
      }
      if (f.itens.length) nova();
      f.itens.push({ secao: s.id, bloco: i, h }); f.usado += h;
    });
  }
  folhas.push(f);
  // última folha quase vazia: recebe a última seção que começa na folha anterior, inteira, se couber e a anterior não ficar vazia
  const ult = folhas[folhas.length - 1], pen = folhas[folhas.length - 2];
  if (pen && ult.itens.length && ult.usado < ult.capacidade * 0.3) {
    const k = pen.itens.map(x => x.bloco === 'titulo').lastIndexOf(true);
    const mover = k > 0 ? pen.itens.slice(k) : [], hm = mover.reduce((a, x) => a + (x.h || 0), 0);
    if (mover.length && !mover.some(x => x.linhas) && mover.every(x => x.secao === mover[0].secao) && ult.usado + hm <= ult.capacidade && pen.usado - hm >= pen.capacidade * 0.3) {
      pen.itens.splice(k); pen.usado -= hm; ult.itens.unshift(...mover); ult.usado += hm;
      const sc = c.secoes.find(x => x.id === mover[0].secao); if (sc) { ult.chamada = sc.chamada; ult.continua = false; }
      if (sc && pen.chamada === sc.chamada && !pen.itens.some(x => x.bloco === 'titulo')) pen.chamada = '';
    }
  }
  // folha em que nenhuma seção começa: repete o título anterior, como continuação
  const out = folhas.filter(x => x.itens.length);
  // R9: a continuação leva o título da seção que está na folha, e não o da folha anterior
  // e a folha que começa no meio de uma seção leva o título dessa seção, como continuação
  out.forEach(x => { const p0 = x.itens[0]; if (!x.abre && p0 && p0.bloco !== 'titulo' && p0.secao !== 'abertura') x.chamada = ''; });
  out.forEach((x, i) => { if (!x.chamada) { const sc = c.secoes.find(z => z.id === x.itens[0]?.secao); x.chamada = (sc && sc.id !== 'abertura' ? sc.chamada : '') || out[i - 1]?.chamada || c.titulo; x.continua = true; } });
  return out;
}
