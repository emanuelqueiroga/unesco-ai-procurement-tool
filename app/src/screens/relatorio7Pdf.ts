// v022.1 · Modelo 7: PDF com texto pesquisável (jsPDF + autotable), gerado do mesmo documento da tela (ReportModel),
// com a identidade do Modelo 1 (capa azul com logos e data, sumário em página própria, faixas azuis com título em
// serifa). Sumário com as páginas reais e links internos, marcadores, links para as fontes, cabeçalhos de tabela
// repetidos e paginação por blocos (AJ-07, AJ-08, AJ-12). Árabe, chinês e bambara usam as fontes da ferramenta.
import { carregarJsPDF, carregarFontesPDF, fontePDF, pdfTxt, limparFontePDF, IDIOMAS_FONTE } from '../plano/pdf.js';
import { t } from '../percurso/textos';
import { dataExibicao } from '../percurso/m7/deEstado';
import type { ReportModel, Bloco, Grafico, Camada } from '../percurso/m7/modelo';
import { LOGOS_INICIO } from './logos';

export type QualPdf = 'completo' | 'sintese' | 'execucao' | 'memoria';
type RGB = [number, number, number];
const AZUL: RGB = [0, 105, 180], INK: RGB = [23, 34, 48], TXT: RGB = [52, 64, 78], CINZA: RGB = [95, 111, 128];
const LINHA: RGB = [217, 222, 229], CLARO: RGB = [233, 241, 249], FUNDO_SUM: RGB = [237, 242, 248], TRILHO: RGB = [232, 236, 241], BARRA: RGB = [143, 163, 184];
const PEND: RGB = [143, 90, 0], PENDCL: RGB = [253, 243, 215], BRANCO: RGB = [255, 255, 255];
// AJ-08: tamanhos mínimos legíveis em A4 a 100%
const CORPO = 10.5, TAB = 9, NOTA = 8.5;

export async function baixarPdfM7(m: ReportModel, qual: QualPdf, lang: string): Promise<void> {
  const doc = await gerarPdfM7(m, qual, lang);
  doc.save(m.arquivo + '-' + qual + '.pdf');
}
export async function urlPdfM7(m: ReportModel, qual: QualPdf, lang: string): Promise<string> {
  const doc = await gerarPdfM7(m, qual, lang);
  return URL.createObjectURL(doc.output('blob'));
}

async function dataUri(src: string): Promise<string | null> {
  try { const r = await fetch(src); const b = await r.blob(); return await new Promise(res => { const f = new FileReader(); f.onload = () => res(String(f.result)); f.onerror = () => res(null as any); f.readAsDataURL(b); }); } catch { return null; }
}

export async function gerarPdfM7(m: ReportModel, qual: QualPdf, lang: string, opts: { comprimir?: boolean } = {}): Promise<any> {
  const jsPDF = await carregarJsPDF();
  const fontes = IDIOMAS_FONTE.includes(lang) ? await carregarFontesPDF() : null;
  const logos = qual === 'completo' ? await Promise.all(LOGOS_INICIO.map(async l => ({ uri: await dataUri(l.src), w: l.largura, h: l.altura }))) : [];
  const doc: any = new jsPDF({ unit: 'pt', format: 'a4', compress: opts.comprimir !== false });
  try {
    fontePDF(doc, fontes, lang);
    desenhar(doc, m, qual, logos.filter(l => l.uri) as any, jsPDF, !!fontes);
    return doc;
  } finally { limparFontePDF(); }
}

function desenhar(doc: any, m: ReportModel, qual: QualPdf, logos: { uri: string; w: number; h: number }[], jsPDF: any, fonteEmbutida: boolean) {
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 48, TOP = 54, BASE = H - 58, LW = W - 2 * M;
  const camadas = qual === 'completo' ? m.camadas : m.camadas.filter(c => c.id === qual);
  const nomeExp = qual === 'completo' ? t('Relatório completo') : camadas[0].titulo;
  const dataG = dataExibicao(m.input.geradoEm, m.input.fuso);
  const serifa = fonteEmbutida ? 'helvetica' : 'times';   // a serifa do Modelo 1 (Times no PDF; idiomas com fonte própria usam a dela)
  let y = TOP;
  const P = (s: string) => pdfTxt(s);
  const PC = (s: string) => P(String(s).split(' ').map(w => w.length > 26 ? w.replace(/([/._-])/g, '$1 ').replace(/(\S{26})/g, '$1 ') : w).join(' '));
  const fonte = (size: number, st: 'normal' | 'bold' | 'italic' = 'normal', cor: RGB = TXT, fam = 'helvetica') => { doc.setFont(fam, st); doc.setFontSize(size); doc.setTextColor(...cor); };
  const quebra = (s: string, size: number, w: number, st: 'normal' | 'bold' | 'italic' = 'normal', fam = 'helvetica') => { fonte(size, st, TXT, fam); return doc.splitTextToSize(P(s), w) as string[]; };
  const LH = (size: number) => size * 1.38;
  const AREA = BASE - TOP;
  const novaPag = () => { doc.addPage(); y = TOP; };
  const cabe = (h: number) => { if (y + h > BASE && y > TOP + 1) { novaPag(); return false; } return true; };
  const pag = () => doc.internal.getNumberOfPages();
  const destinos: Record<string, number> = {};
  const marcadores: { titulo: string; pag: number; nivel: number }[] = [];
  const linksPend: { pag: number; x: number; y: number; w: number; h: number; alvo: string }[] = [];

  // ---------------- capa do Modelo 1 (só no relatório completo) e página do sumário reservada
  if (qual === 'completo') {
    doc.setFillColor(...AZUL); doc.rect(0, 0, W, H, 'F');
    // faixas decorativas, como no Modelo 1
    for (let i = 0; i < 8; i++) { doc.setFillColor(28, 124, 192); doc.rect(W - 300 + i * 18, 420 + i * 22, 300 - i * 18, 8, 'F'); }
    let lx = M + 10; if (logos.length) { doc.setFillColor(...BRANCO); doc.roundedRect(M, 40, logos.reduce((n, l) => n + l.w * 0.9 + 14, 14), 46, 4, 4, 'F'); for (const l of logos) { try { doc.addImage(l.uri, 'PNG', lx, 63 - l.h * 0.45, l.w * 0.9, l.h * 0.9); } catch { /* logo indisponível */ } lx += l.w * 0.9 + 14; } }
    fonte(9, 'normal', [220, 235, 247]); doc.text(P(dataG), W - M, 66, { align: 'right' });
    fonte(9, 'bold', [207, 226, 243]); doc.text(P(t('Relatório de governança de IA na educação').toLocaleUpperCase()), M, 250);
    let yy = 290; for (const l of quebra(m.titulo, 34, LW - 40, 'normal', serifa)) { fonte(34, 'normal', BRANCO, serifa); doc.text(l, M, yy); yy += 38; }
    const sub = [m.input.context.rede, m.input.context.paisNome, t('{n} meses', { n: m.res.horizonte }), m.input.planId].filter(Boolean).join(' · ');
    yy += 4; for (const l of quebra(sub, 13, LW - 40, 'italic', serifa)) { fonte(13, 'italic', [220, 235, 247], serifa); doc.text(l, M, yy); yy += 17; }
    yy += 14; fonte(10, 'bold', m.situacao === 'completo_revisao' ? [43, 122, 75] : PEND);
    const sw = doc.getTextWidth(P(m.situacaoRotulo)) + 18; doc.setFillColor(...(m.situacao === 'completo_revisao' ? [228, 243, 233] as RGB : PENDCL)); doc.roundedRect(M, yy - 12, sw, 17, 8, 8, 'F'); doc.text(P(m.situacaoRotulo), M + 9, yy);
    doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.5); doc.line(M, H - 70, W - M, H - 70);
    fonte(9, 'bold', BRANCO); doc.text('AI in Education Procurement Tool', M, H - 54);
    fonte(9, 'normal', [220, 235, 247]); doc.text(P(t('versão {v} · revisão do plano {r}', { v: m.input.versions.app, r: m.input.revision })), W - M, H - 54, { align: 'right' });
    marcadores.push({ titulo: t('Capa'), pag: 1, nivel: 0 });
    doc.addPage();   // página 2: sumário, desenhado no fim, quando as páginas forem conhecidas
    marcadores.push({ titulo: t('Sumário'), pag: 2, nivel: 0 });
    novaPag();
  } else {
    // exportação de uma camada: identificação compacta, sem capa (a síntese isolada tem 1 a 2 páginas de conteúdo)
    fonte(NOTA, 'bold', AZUL); doc.text(P(t('Relatório de governança de IA na educação').toLocaleUpperCase() + ' · ' + nomeExp.toLocaleUpperCase()), M, y); y += 18;
    for (const l of quebra(m.titulo, 18, LW, 'normal', serifa)) { fonte(18, 'normal', INK, serifa); doc.text(l, M, y); y += 22; }
    fonte(NOTA, 'normal', CINZA); doc.text(P(m.subtitulo), M, y); y += 14;
    fonte(NOTA, 'normal', CINZA); doc.text(P(m.situacaoRotulo + ' · ' + t('versão {v} · revisão do plano {r}', { v: m.input.versions.app, r: m.input.revision })), M, y); y += 14;
    const outras = m.camadas.filter(c => c.id !== qual).map(c => c.n + '. ' + c.titulo).join(' · ');
    nota(t('Esta exportação traz só a camada “{c}”. As demais ({o}) estão no relatório completo, gerado do mesmo cenário.', { c: nomeExp, o: outras }), M, LW);
    y += 6;
  }

  function nota(s: string, x: number, w: number) { const ls = quebra(s, NOTA, w); cabe(ls.length * 11.5); for (const l of ls) { fonte(NOTA, 'normal', CINZA); doc.text(l, x, y + NOTA); y += 11.5; } y += 4; }
  function kvSimples(itens: [string, string][], x: number, w: number, dry: boolean): number {
    const y0 = y, kw = Math.min(160, w * 0.36);
    for (const [k, v] of itens) {
      const lk = quebra(k, NOTA, kw - 8), lv = quebra(v, CORPO, w - kw);
      const h = Math.max(lk.length * 11.5, lv.length * LH(CORPO)) + 3;
      if (!dry) { cabe(h); fonte(NOTA, 'normal', CINZA); doc.text(lk, x, y + 9); fonte(CORPO, 'normal', TXT); doc.text(lv, x + kw, y + 9.5); }
      y += h;
    }
    const h = y - y0; if (dry) y = y0; return h;
  }
  /** altura de uma tabela larga, medida num documento de rascunho (para não deixar 1 ou 2 linhas órfãs) */
  function medirTabela(b: Extract<Bloco, { k: 'tabela' }>): { h: number; ultimaLinha: number } {
    const d: any = new jsPDF({ unit: 'pt', format: 'a4' }); let ult = 0;
    d.autoTable({ ...opcoesTabela(b), startY: 0, margin: { left: M, right: M, top: 0, bottom: 0 }, pageBreak: 'avoid', didDrawCell: (c: any) => { if (c.section === 'body' && c.row.index === b.linhas.length - 1) ult = c.row.height; } });
    return { h: d.lastAutoTable.finalY, ultimaLinha: ult };
  }
  function opcoesTabela(b: Extract<Bloco, { k: 'tabela' }>) {
    return { head: [b.cab.map(PC)], body: b.linhas.map(l => l.map(PC)), foot: b.total ? [b.total.map(PC)] : undefined, showHead: 'everyPage', showFoot: 'lastPage', theme: 'plain', rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: TAB, cellPadding: 3.5, textColor: TXT, lineColor: LINHA, lineWidth: { bottom: 0.5 } as any, overflow: 'linebreak', minCellWidth: 40 },
      headStyles: { fillColor: CLARO, textColor: INK, fontStyle: 'bold' }, footStyles: { fontStyle: 'bold', textColor: INK, lineWidth: { top: 1 } as any },
      columnStyles: Object.fromEntries((b.alinhar || []).map((a, i) => [i, { halign: a === 'r' ? 'right' : 'left' }])) } as any;
  }

  // ---------------- blocos; `dry` mede a altura sem desenhar (blocos curtos ficam inteiros numa página)
  function bloco(b: Bloco, x: number, w: number, dry: boolean, larga: boolean): number {
    if (!dry && b.k !== 'tabela' && b.k !== 'duas') { const s0 = y, h = bloco(b, x, w, true, larga); y = s0; if (h < AREA * 0.6) cabe(h); }
    const y0 = y;
    // texto justificado: todas as linhas do parágrafo, menos a última, ocupam a largura inteira (árabe e chinês ficam como estão)
    const justificar = !/^(ar|zh)/.test(String(m.input.locale || ''));
    const linhaTxt = (ls: string[], size: number, st: 'normal' | 'bold', cor: RGB, recuo = 0, fam = 'helvetica') => { ls.forEach((l, i) => { if (!dry) { cabe(LH(size)); fonte(size, st, cor, fam);
      const pal = l.trim().split(/ +/);
      if (justificar && i < ls.length - 1 && pal.length > 1) { const larg = w - recuo, soma = pal.reduce((a, p) => a + doc.getTextWidth(p), 0), esp = (larg - soma) / (pal.length - 1);
        if (esp < doc.getTextWidth(' ') * 3) { let xx = x + recuo; for (const p of pal) { doc.text(p, xx, y + size); xx += doc.getTextWidth(p) + esp; } } else doc.text(l, x + recuo, y + size);
      } else doc.text(l, x + recuo, y + size); } y += LH(size); }); };
    switch (b.k) {
      case 'p': { const sz = b.nota ? NOTA : b.forte ? 12.5 : CORPO, fam = b.forte ? serifa : 'helvetica'; linhaTxt(quebra(b.txt, sz, w, 'normal', fam), sz, 'normal', b.nota ? CINZA : b.forte ? AZUL : TXT, 0, fam); y += 5; break; }
      case 'lista': for (const it of b.itens) { const s = it.txt + (it.chip ? ' — ' + it.chip : ''); const ls = quebra(s, CORPO, w - 14); if (!dry) { cabe(LH(CORPO)); fonte(CORPO, 'bold', AZUL); doc.text('•', x, y + CORPO); } linhaTxt(ls, CORPO, 'normal', it.chipTipo === 'pend' ? [92, 58, 0] : TXT, 14); } y += 4; break;
      case 'kv': kvSimples(b.itens, x, w, dry); y += 5; break;
      case 'numeros': {
        // valores longos encolhem até caber; rótulos e notas quebram dentro da caixa
        const n = b.itens.length, g = 10, bw = (w - g * (n - 1)) / n, iw = bw - 16;
        const subs = b.itens.map(it => (it.sub ? quebra(it.sub, NOTA - 0.5, iw).slice(0, 2) : []));
        const h = 46 + Math.max(0, ...subs.map(z => z.length)) * 10;
        if (!dry) b.itens.forEach((it, i) => { const bx = x + i * (bw + g); doc.setDrawColor(...LINHA); doc.roundedRect(bx, y, bw, h, 4, 4, 'S');
          fonte(NOTA, 'normal', CINZA); doc.text(quebra(it.rotulo, NOTA, iw)[0] || '', bx + 8, y + 14);
          let sz = 16; fonte(sz, 'bold', INK); while (sz > 9 && doc.getTextWidth(P(it.valor)) > iw) { sz -= 1; fonte(sz, 'bold', INK); }
          doc.text(P(it.valor), bx + 8, y + 34);
          subs[i].forEach((l, k) => { fonte(NOTA - 0.5, 'normal', CINZA); doc.text(l, bx + 8, y + 47 + k * 10); }); });
        y += h + 10; break;
      }
      case 'aviso': {
        const ls = quebra(b.txt, CORPO, w - 18), h = ls.length * LH(CORPO) + 12;
        if (!dry) { doc.setFillColor(...(b.tipo === 'pend' ? PENDCL : CLARO)); doc.rect(x, y, w, h, 'F'); doc.setFillColor(...(b.tipo === 'pend' ? PEND : AZUL)); doc.rect(x, y, 3, h, 'F'); fonte(CORPO, 'normal', b.tipo === 'pend' ? [92, 58, 0] : INK); doc.text(ls, x + 11, y + 16); }
        y += h + 8; break;
      }
      case 'links': {
        if (qual !== 'completo') { linhaTxt(quebra(t('Para aprofundar: {x} (no relatório completo).', { x: b.itens.map(i => i.txt).join('; ') }), CORPO, w), CORPO, 'normal', AZUL); y += 4; break; }
        fonte(CORPO, 'normal', AZUL);
        for (const it of b.itens) { const alvo = it.href.replace(/^#m7-/, '').replace(/^#\/m7\/.*$/, ''); if (!alvo) continue;
          const s = P('→ ' + it.txt); if (!dry) { cabe(LH(CORPO)); fonte(CORPO, 'normal', AZUL); doc.text(s, x, y + CORPO); linksPend.push({ pag: pag(), x, y, w: doc.getTextWidth(s), h: LH(CORPO), alvo }); } y += LH(CORPO); }
        y += 4; break;
      }
      case 'grafico': {
        if (b.titulo) linhaTxt(quebra(b.titulo, NOTA + 0.5, w, 'bold'), NOTA + 0.5, 'bold', INK);
        y += grafico(b.gr, x, w, dry) + 8; break;
      }
      case 'duas': {
        const cw = (w - 20) / 2;
        const med = (bs: Bloco[]) => { const s0 = y; let h = 0; for (const z of bs) h += bloco(z, x, cw, true, false); y = s0; return h; };
        const hl = med(b.esq), hr = med(b.dir), h = Math.max(hl, hr);
        if (dry) { y += h; break; }
        if (h > AREA * 0.8) { for (const z of [...b.esq, ...b.dir]) bloco(z, x, w, false, larga); break; }
        cabe(h);
        const s0 = y; for (const z of b.esq) bloco(z, x, cw, false, false); const fimE = y;
        y = s0; for (const z of b.dir) bloco(z, x + cw + 20, cw, false, false); y = Math.max(fimE, y);
        break;
      }
      case 'tabela': {
        if (larga && !dry) {
          const med = medirTabela(b), tit = b.titulo ? 18 : 0;
          // inteira se couber numa página; senão, começa com espaço para o cabeçalho e ao menos três linhas, e nunca
          // deixa só a última linha para a página seguinte
          if (med.h + tit <= AREA) cabe(med.h + tit); else cabe(tit + 90);
          if (b.titulo) { fonte(CORPO, 'bold', INK); doc.text(P(b.titulo), x, y + 10); y += tit; }
          const resto = BASE - y;
          if (med.h > resto && med.h - resto < med.ultimaLinha + 4 && med.h <= AREA) { novaPag(); }
          doc.autoTable({ ...opcoesTabela(b), startY: y, margin: { left: M, right: M, top: TOP, bottom: H - BASE + 4 },
            didDrawCell: (c: any) => { const raw = String(c.cell.raw || ''); const u = /https?:\/\/\S+/.exec(raw); if (c.section === 'body' && u) doc.link(c.cell.x, c.cell.y, c.cell.width, c.cell.height, { url: u[0] }); } });
          y = doc.lastAutoTable.finalY + 12; break;
        }
        // tabela estreita (numa coluna): texto simples, linha a linha
        const ncol = b.cab.length, cwid = w / ncol;
        const desenhaLinha = (cells: string[], st: 'normal' | 'bold') => { const ls = cells.map(c => quebra(c, TAB, cwid - 5, st)); const h = Math.max(...ls.map(l => l.length)) * 11.5 + 5;
          if (!dry) { cabe(h); ls.forEach((l, i) => { fonte(TAB, st, st === 'bold' ? INK : TXT); doc.text(l, x + i * cwid + (b.alinhar?.[i] === 'r' ? cwid - 5 : 0), y + 10, b.alinhar?.[i] === 'r' ? { align: 'right' } : undefined); }); doc.setDrawColor(...LINHA); doc.line(x, y + h - 1, x + w, y + h - 1); }
          y += h; };
        if (b.titulo) linhaTxt(quebra(b.titulo, CORPO, w, 'bold'), CORPO, 'bold', INK);
        desenhaLinha(b.cab, 'bold'); b.linhas.forEach(l => desenhaLinha(l, 'normal')); if (b.total) desenhaLinha(b.total, 'bold'); y += 8; break;
      }
    }
    return y - y0;
  }

  function grafico(gr: Grafico, x: number, w: number, dry: boolean): number {
    if (gr.g === 'caminho') {
      let h = 0;
      for (const [i, p] of gr.passos.entries()) { const ls = quebra(p.nome, CORPO, w - 18, 'bold'), bh = 16 + ls.length * 13 + 4;
        if (!dry) { doc.setFillColor(...(i === gr.passos.length - 1 ? CLARO : BRANCO)); doc.setDrawColor(...LINHA); doc.rect(x, y + h, w, bh, 'FD'); doc.setFillColor(...AZUL); doc.rect(x, y + h, 3, bh, 'F');
          fonte(NOTA - 0.5, 'normal', CINZA); doc.text(P(p.rotulo.toLocaleUpperCase()), x + 10, y + h + 12); fonte(CORPO, 'bold', INK); doc.text(ls, x + 10, y + h + 25); }
        h += bh + 4; }
      return h;
    }
    if (gr.g === 'barras') {
      const max = Math.max(1, ...gr.itens.map(i => i.valor)), rw = w * 0.38, vw = 86, bw = Math.max(20, w - rw - vw - 8);
      let h = 0;
      for (const it of gr.itens) { const ls = quebra(it.rotulo, NOTA, rw - 6), rh = Math.max(16, ls.length * 11);
        if (!dry) { fonte(NOTA, 'normal', TXT); doc.text(ls, x, y + h + 10); doc.setFillColor(...TRILHO); doc.rect(x + rw, y + h + 3, bw, 9, 'F'); doc.setFillColor(...(it.forte ? AZUL : BARRA)); doc.rect(x + rw, y + h + 3, Math.max(1, it.valor / max * bw), 9, 'F'); fonte(NOTA, 'bold', INK); doc.text(P(it.txt), x + w, y + h + 11, { align: 'right' }); }
        h += rh + 4; }
      return h;
    }
    if (gr.g === 'colunas') {
      const ch = 100, n = gr.itens.length, g = 16, cw = Math.min(80, (w - g * (n - 1)) / n), max = Math.max(1, ...gr.itens.map(i => i.valor));
      if (!dry) gr.itens.forEach((it, i) => { const cx = x + i * (cw + g), bh = Math.max(2, it.valor / max * ch);
        doc.setFillColor(...AZUL); doc.rect(cx + cw * 0.2, y + 14 + ch - bh, cw * 0.6, bh, 'F'); fonte(NOTA, 'bold', INK); doc.text(P(it.txt), cx + cw / 2, y + 10 + ch - bh, { align: 'center' });
        fonte(NOTA, 'normal', TXT); doc.text(P(it.rotulo), cx + cw / 2, y + ch + 27, { align: 'center' }); if (it.sub) { fonte(NOTA - 0.5, 'normal', CINZA); doc.text(P(it.sub), cx + cw / 2, y + ch + 38, { align: 'center' }); } });
      return ch + 42;
    }
    if (gr.g === 'pilha') {
      const tot = Math.max(1, gr.partes.reduce((n, p) => n + p.valor, 0)), cores: RGB[] = [AZUL, BARRA, [201, 211, 238]];
      if (!dry) { let cx = x; gr.partes.forEach((p, i) => { const pw = p.valor / tot * w; doc.setFillColor(...cores[i % 3]); doc.rect(cx, y, pw, 11, 'F'); cx += pw; });
        gr.partes.forEach((p, i) => { doc.setFillColor(...cores[i % 3]); doc.rect(x, y + 20 + i * 14, 8, 8, 'F'); fonte(NOTA, 'normal', TXT); doc.text(P(p.rotulo + ': ' + p.txt + ' (' + Math.round(p.valor / tot * 100) + '%)'), x + 13, y + 27 + i * 14); }); }
      return 22 + gr.partes.length * 14;
    }
    if (gr.g === 'mensal') {
      const ch = 80, n = gr.valores.length, bw = w / n, max = Math.max(...gr.valores);
      if (max <= 0) { if (!dry) { fonte(NOTA, 'normal', CINZA); doc.text(P(t('Sem dados para o gráfico.')), x, y + 10); } return 16; }
      if (!dry) { doc.setFillColor(...AZUL); gr.valores.forEach((v, i) => { const bh = v / max * ch; doc.rect(x + i * bw + 0.6, y + ch - bh, Math.max(0.8, bw - 1.2), bh, 'F'); if (i === 0 || (i + 1) % 6 === 0) { fonte(NOTA - 0.5, 'normal', CINZA); doc.text(String(i + 1), x + i * bw + bw / 2, y + ch + 10, { align: 'center' }); } });
        fonte(NOTA, 'normal', CINZA); doc.text(P(t('Máximo: {v} por mês', { v: gr.txtMax }) + (gr.rotulo ? ' · ' + gr.rotulo : '')), x, y + ch + 23); }
      return ch + 28;
    }
    // gantt
    const rw = Math.min(w > 400 ? 230 : 170, w * 0.4), tw = w - rw - 4, rh = 15, Mx = gr.meses;
    if (!dry) { fonte(NOTA - 0.5, 'normal', CINZA); for (let i = 0; i < Mx; i++) if (i === 0 || (i + 1) % 6 === 0) doc.text(String(i + 1), x + rw + 4 + (i + 0.5) * tw / Mx, y + 7, { align: 'center' }); }
    gr.linhas.forEach((l, i) => { if (dry) return; const ly = y + 12 + i * rh;
      fonte(NOTA, 'normal', TXT); const r = quebra(l.rotulo, NOTA, rw - 6)[0] || ''; doc.text(r, x, ly + 9);
      if (l.tipo !== 'revisao') { doc.setFillColor(...TRILHO); doc.rect(x + rw + 4, ly + 2, tw, 10, 'F'); }
      if (l.marcas) { doc.setFillColor(194, 106, 0); for (const mm of l.marcas) doc.rect(x + rw + 4 + (mm - 1) / Mx * tw, ly + 2, Math.max(1.5, tw / Mx), 10, 'F'); return; }
      const bx = x + rw + 4 + (l.de - 1) / Mx * tw, bw = Math.max(1.5, (l.ate - l.de + 1) / Mx * tw);
      if (l.pendente) { doc.setDrawColor(...AZUL); doc.setLineDashPattern([2, 1.5], 0); doc.setFillColor(207, 226, 243); doc.rect(bx, ly + 2, bw, 10, 'FD'); doc.setLineDashPattern([], 0); }
      else { doc.setFillColor(...(l.tipo === 'entrega' ? AZUL : BARRA)); doc.rect(bx, ly + 2, bw, 10, 'F'); }
      if (l.txt && bw > 24) { fonte(NOTA - 1, 'normal', BRANCO); doc.text(P(l.txt), bx + 2, ly + 9.5); } });
    return 14 + gr.linhas.length * rh;
  }

  // ---------------- camadas, com a faixa azul do Modelo 1 na abertura de cada uma
  for (const [ci, c] of camadas.entries()) {
    if (qual === 'completo' && ci > 0) novaPag();
    if (qual === 'completo' && y > TOP) novaPag();
    destinos['camada-' + c.id] = pag();
    marcadores.push({ titulo: c.n + '. ' + c.titulo, pag: pag(), nivel: 0 });
    const tl = quebra(c.titulo, 20, LW - 30, 'normal', serifa), hb = 40 + tl.length * 24;
    cabe(hb + 60);
    doc.setFillColor(...AZUL); doc.rect(qual === 'completo' ? 0 : M, y - (qual === 'completo' ? TOP : 0), qual === 'completo' ? W : LW, hb + (qual === 'completo' ? TOP : 0), 'F');
    for (let i = 0; i < 5; i++) { doc.setFillColor(28, 124, 192); doc.rect(W - 170 + i * 14, y + 6 + i * 12, 170 - i * 14 - (qual === 'completo' ? 0 : M), 5, 'F'); }
    fonte(9, 'normal', [220, 235, 247]); doc.text(P(t('Camada {n}', { n: c.n }) + ' · ' + c.desc), M + (qual === 'completo' ? 0 : 12), y + 20, { maxWidth: LW - 40 });
    let yy = y + 46; for (const l of tl) { fonte(20, 'normal', BRANCO, serifa); doc.text(l, M + (qual === 'completo' ? 0 : 12), yy); yy += 24; }
    y += hb + 16;
    secoes(c);
  }
  function secoes(c: Camada) {
    for (const s of c.secoes) {
      const s0 = y, medir = (b: Bloco) => b.k === 'tabela' ? medirTabela(b).h + (b.titulo ? 18 : 0) : bloco(b, M, LW, true, true);
      const hs = s.blocos.map(medir); y = s0;
      const hTot = hs.reduce((a, b) => a + b, 0) + 40;
      // seção curta fica inteira (cartões de custo com a explicação); senão, o título vai com o começo do conteúdo
      if (hTot <= AREA * 0.8) cabe(hTot); else cabe(34 + Math.min(hs[0] || 70, AREA * 0.45));
      destinos[s.id] = pag();
      marcadores.push({ titulo: s.titulo, pag: pag(), nivel: 1 });
      if (s.kicker) { fonte(NOTA, 'bold', AZUL); doc.text(P(s.kicker.toLocaleUpperCase()), M, y + 9); y += 13; }
      for (const l of quebra(s.titulo, 15, LW, 'normal', serifa)) { fonte(15, 'normal', INK, serifa); doc.text(l, M, y + 14); y += 19; }
      doc.setFillColor(...AZUL); doc.rect(M, y + 3, 30, 1.6, 'F'); y += 12;
      for (const b of s.blocos) bloco(b, M, LW, false, true);
      y += 8;
    }
  }

  // ---------------- sumário com as páginas reais (página 2), links internos
  if (qual === 'completo') {
    doc.setPage(2);
    doc.setFillColor(...FUNDO_SUM); doc.rect(0, 0, W, H, 'F');
    for (let i = 0; i < 5; i++) { doc.setFillColor(205, 222, 239); doc.rect(W - 200 + i * 16, 20 + i * 11, 200 - i * 16, 5, 'F'); }
    fonte(30, 'normal', AZUL, serifa); doc.text(P(t('Sumário')), M + 10, 120); doc.setFillColor(...AZUL); doc.rect(M + 10, 134, 40, 2.2, 'F');
    let ys = 172;
    const sub: Record<string, string[]> = { sintese: [], execucao: ['contexto', ...m.camadas[1].secoes.filter(s => s.id.startsWith('op-')).map(s => s.id), 'tempo', 'acoes'], memoria: ['memoria-pessoas', 'memoria-adicionais', 'memoria-recursos', 'memoria-fontes', 'memoria-sensibilidade', 'memoria-reconciliacao'] };
    for (const c of m.camadas) {
      const pg = destinos['camada-' + c.id];
      fonte(14, 'normal', AZUL, serifa); doc.text(P(c.n + '. ' + c.titulo), M + 10, ys); fonte(10, 'normal', AZUL); doc.text(String(pg), W - M - 10, ys, { align: 'right' });
      doc.link(M + 10, ys - 13, LW - 20, 30, { pageNumber: pg });
      ys += 14; for (const l of quebra(c.desc, NOTA + 0.5, LW - 80)) { fonte(NOTA + 0.5, 'normal', CINZA); doc.text(l, M + 10, ys); ys += 12; }
      ys += 4;
      for (const id of sub[c.id]) { const s = c.secoes.find(z => z.id === id); if (!s || !destinos[id]) continue;
        fonte(CORPO, 'normal', INK); const tx = P((s.kicker && id.startsWith('op-') ? t('Ficha da opção: {o}', { o: s.titulo }) : s.titulo)); doc.text(tx, M + 26, ys, { maxWidth: LW - 90 }); fonte(9.5, 'normal', AZUL); doc.text(String(destinos[id]), W - M - 10, ys, { align: 'right' });
        doc.link(M + 26, ys - 10, LW - 36, 14, { pageNumber: destinos[id] }); ys += 16; }
      doc.setDrawColor(...LINHA); doc.line(M + 10, ys, W - M - 10, ys); ys += 22;
    }
    fonte(NOTA, 'normal', CINZA); for (const l of quebra(t('Documento de planejamento: não registra aprovação orçamentária ou institucional, não é parecer jurídico nem promessa de conformidade.'), NOTA, LW - 20)) { doc.text(l, M + 10, ys); ys += 11; }
  }
  for (const lk of linksPend) { const pg = destinos[lk.alvo]; if (!pg) continue; doc.setPage(lk.pag); doc.link(lk.x, lk.y, lk.w, lk.h, { pageNumber: pg }); }

  // ---------------- rodapé (datas no fuso do caso) e marcadores
  const N = pag();
  for (let i = 1; i <= N; i++) {
    doc.setPage(i);
    if (qual === 'completo' && i <= 2) continue;
    doc.setDrawColor(...LINHA); doc.setLineWidth(0.5); doc.line(M, H - 42, W - M, H - 42);
    fonte(NOTA, 'normal', CINZA);
    doc.text(P(m.titulo.slice(0, 64) + ' · ' + nomeExp + ' · ' + m.situacaoRotulo), M, H - 29);
    doc.text(P(t('versão {v} · revisão do plano {r} · gerado em {d}', { v: m.input.versions.app, r: m.input.revision, d: dataG })), M, H - 18);
    fonte(NOTA, 'bold', AZUL); doc.text(P(t('Página {n} de {t}', { n: i, t: N })), W - M, H - 29, { align: 'right' });
  }
  if (doc.outline && typeof doc.outline.add === 'function') {
    let pai: any = null;
    for (const mk of marcadores) { const nodo = doc.outline.add(mk.nivel === 0 ? null : pai, P(mk.titulo), { pageNumber: mk.pag }); if (mk.nivel === 0) pai = nodo; }
  }
  doc.setProperties({ title: m.titulo + ' · ' + nomeExp, subject: t('Relatório de governança de IA na educação'), creator: 'AI in Education Procurement Tool ' + m.input.versions.app, keywords: m.input.versions.motor + ' ' + m.situacao });
}
