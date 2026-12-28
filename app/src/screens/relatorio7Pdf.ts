// v022.1 · Modelo 7: PDF com texto pesquisável (jsPDF + autotable), gerado do mesmo documento da tela (ReportModel).
// Relatório completo com capa, índice e marcadores; exportações por camada com identificação própria e sem capa
// (EXP-01 a EXP-04). Árabe, chinês e bambara usam as fontes embutidas da ferramenta (plano/pdf.js).
import { carregarJsPDF, carregarFontesPDF, fontePDF, pdfTxt, limparFontePDF, IDIOMAS_FONTE } from '../plano/pdf.js';
import { t } from '../percurso/textos';
import type { ReportModel, Bloco, Grafico, Camada } from '../percurso/m7/modelo';

type Qual = 'completo' | 'sintese' | 'execucao' | 'memoria';
const AZUL: [number, number, number] = [0, 105, 180], INK: [number, number, number] = [23, 34, 48], TXT: [number, number, number] = [52, 64, 78], CINZA: [number, number, number] = [95, 111, 128];
const LINHA: [number, number, number] = [217, 222, 229], CLARO: [number, number, number] = [233, 241, 249], TRILHO: [number, number, number] = [232, 236, 241], BARRA: [number, number, number] = [143, 163, 184];
const PEND: [number, number, number] = [143, 90, 0], PENDCL: [number, number, number] = [253, 243, 215];

export async function baixarPdfM7(m: ReportModel, qual: Qual, lang: string): Promise<void> {
  const doc = await gerarPdfM7(m, qual, lang);
  doc.save(m.arquivo + '-' + qual + '.pdf');
}

export async function gerarPdfM7(m: ReportModel, qual: Qual, lang: string, opts: { comprimir?: boolean } = {}): Promise<any> {
  const jsPDF = await carregarJsPDF();
  const fontes = IDIOMAS_FONTE.includes(lang) ? await carregarFontesPDF() : null;
  const doc: any = new jsPDF({ unit: 'pt', format: 'a4', compress: opts.comprimir !== false });
  try {
    fontePDF(doc, fontes, lang);
    desenhar(doc, m, qual);
    return doc;
  } finally { limparFontePDF(); }
}

function desenhar(doc: any, m: ReportModel, qual: Qual) {
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 46, TOP = 58, BASE = H - 56, LW = W - 2 * M;
  const camadas = qual === 'completo' ? m.camadas : m.camadas.filter(c => c.id === qual);
  const nomeExp = qual === 'completo' ? t('Relatório completo') : camadas[0].titulo;
  let y = TOP;
  const P = (s: string) => pdfTxt(s);
  /** célula de tabela: palavras muito longas (endereços) ganham pontos de quebra para não espremer as colunas */
  const PC = (s: string) => P(String(s).split(' ').map(w => w.length > 26 ? w.replace(/([/._-])/g, '$1 ').replace(/(\S{26})/g, '$1 ') : w).join(' '));
  const fonte = (size: number, st: 'normal' | 'bold' = 'normal', cor: [number, number, number] = TXT) => { doc.setFont('helvetica', st); doc.setFontSize(size); doc.setTextColor(...cor); };
  const quebra = (s: string, size: number, w: number, st: 'normal' | 'bold' = 'normal') => { fonte(size, st); return doc.splitTextToSize(P(s), w) as string[]; };
  const LH = (size: number) => size * 1.36;
  const novaPag = () => { doc.addPage(); y = TOP; };
  const cabe = (h: number) => { if (y + h > BASE) { novaPag(); return false; } return true; };
  const marcadores: { titulo: string; pag: number; nivel: number }[] = [];
  const marcar = (titulo: string, nivel: number) => marcadores.push({ titulo, pag: doc.internal.getNumberOfPages(), nivel });

  // ---------------- capa (só no relatório completo) ou identificação compacta (exportação de uma camada)
  if (qual === 'completo') {
    doc.setFillColor(...AZUL); doc.rect(0, 0, W, 250, 'F');
    fonte(10, 'bold', [207, 226, 243]); doc.text(P(t('Relatório de governança de IA na educação').toLocaleUpperCase()), M, 70);
    let yy = 104; for (const l of quebra(m.titulo, 26, LW, 'bold')) { fonte(26, 'bold', [255, 255, 255]); doc.text(l, M, yy); yy += 32; }
    for (const l of quebra(m.subtitulo, 11, LW)) { fonte(11, 'normal', [230, 240, 248]); doc.text(l, M, yy + 4); yy += 15; }
    y = 290;
    situacao();
    y += 10; kvSimples(m.identificacao, M, LW, false);
    y += 10;
    fonte(13, 'bold', INK); doc.text(P(t('Índice')), M, y); y += 18;
    for (const c of camadas) {
      fonte(11, 'bold', AZUL); doc.text(P(c.n + '. ' + c.titulo), M, y); y += 14;
      for (const l of quebra(c.desc, 9.5, LW - 14)) { fonte(9.5, 'normal', CINZA); doc.text(l, M + 14, y); y += 12; } y += 4;
    }
    y += 8; nota(t('Documento de planejamento: não registra aprovação orçamentária ou institucional, não é parecer jurídico nem promessa de conformidade.'), M, LW);
    marcar(t('Capa e índice'), 0);
    novaPag();
  } else {
    fonte(9, 'bold', AZUL); doc.text(P(t('Relatório de governança de IA na educação').toLocaleUpperCase() + ' · ' + nomeExp.toLocaleUpperCase()), M, y); y += 18;
    for (const l of quebra(m.titulo, 18, LW, 'bold')) { fonte(18, 'bold', INK); doc.text(l, M, y); y += 22; }
    fonte(9.5, 'normal', CINZA); doc.text(P(m.subtitulo), M, y); y += 16;
    situacao(); y += 6;
    kvSimples(m.identificacao.slice(2), M, LW, false); y += 4;
    const outras = m.camadas.filter(c => c.id !== qual).map(c => c.n + '. ' + c.titulo).join(' · ');
    nota(t('Esta exportação traz só a camada “{c}”. As demais ({o}) estão no relatório completo, gerado do mesmo cenário.', { c: nomeExp, o: outras }), M, LW);
    y += 6;
  }

  function situacao() {
    const txt = P(m.situacaoRotulo), pend = m.res.issues.filter(i => i.severity !== 'aviso').length;
    fonte(10, 'bold', m.situacao === 'completo_revisao' ? [43, 122, 75] : PEND);
    const w = doc.getTextWidth(txt) + 16;
    doc.setFillColor(...(m.situacao === 'completo_revisao' ? [228, 243, 233] as [number, number, number] : PENDCL)); doc.roundedRect(M, y - 11, w, 16, 8, 8, 'F');
    doc.text(txt, M + 8, y + 1);
    fonte(9.5, 'normal', CINZA); doc.text(P(pend === 1 ? t('1 pendência') : t('{n} pendências', { n: pend })), M + w + 10, y + 1);
    y += 18;
  }
  function nota(s: string, x: number, w: number) { for (const l of quebra(s, 8.5, w)) { cabe(11); fonte(8.5, 'normal', CINZA); doc.text(l, x, y); y += 11; } y += 3; }
  function kvSimples(itens: [string, string][], x: number, w: number, dry: boolean): number {
    const y0 = y, kw = Math.min(150, w * 0.36);
    for (const [k, v] of itens) {
      const lk = quebra(k, 8.5, kw - 6), lv = quebra(v, 9.5, w - kw);
      const h = Math.max(lk.length * 11, lv.length * LH(9.5)) + 3;
      if (!dry) { cabe(h); fonte(8.5, 'normal', CINZA); doc.text(lk, x, y + 9); fonte(9.5, 'normal', TXT); doc.text(lv, x + kw, y + 9); }
      y += h;
    }
    const h = y - y0; if (dry) y = y0; return h;
  }

  // ---------------- blocos; `dry` mede a altura sem desenhar (para pôr texto e gráfico lado a lado)
  function bloco(b: Bloco, x: number, w: number, dry: boolean, larga: boolean): number {
    const y0 = y;
    const linhaTxt = (ls: string[], size: number, st: 'normal' | 'bold', cor: [number, number, number], recuo = 0) => { for (const l of ls) { if (!dry) { cabe(LH(size)); fonte(size, st, cor); doc.text(l, x + recuo, y + size); } y += LH(size); } };
    switch (b.k) {
      case 'p': linhaTxt(quebra(b.txt, b.nota ? 8.5 : b.forte ? 10.5 : 9.5, w, b.forte ? 'bold' : 'normal'), b.nota ? 8.5 : b.forte ? 10.5 : 9.5, b.forte ? 'bold' : 'normal', b.nota ? CINZA : b.forte ? INK : TXT); y += 4; break;
      case 'lista': for (const it of b.itens) { const s = it.txt + (it.chip ? ' — ' + it.chip : ''); const ls = quebra(s, 9.5, w - 12); if (!dry) { cabe(LH(9.5)); fonte(9.5, 'bold', AZUL); doc.text('•', x, y + 9.5); } linhaTxt(ls, 9.5, 'normal', it.chipTipo === 'pend' ? [92, 58, 0] : TXT, 12); } y += 3; break;
      case 'kv': kvSimples(b.itens, x, w, dry); y += 4; break;
      case 'numeros': {
        const n = b.itens.length, g = 8, bw = (w - g * (n - 1)) / n, h = 50;
        if (!dry) { cabe(h + 6); b.itens.forEach((it, i) => { const bx = x + i * (bw + g); doc.setDrawColor(...LINHA); doc.roundedRect(bx, y, bw, h, 4, 4, 'S'); fonte(8, 'normal', CINZA); doc.text(P(it.rotulo), bx + 8, y + 13); fonte(14, 'bold', INK); doc.text(P(it.valor), bx + 8, y + 32); if (it.sub) { fonte(8, 'normal', CINZA); doc.text(P(it.sub), bx + 8, y + 44); } }); }
        y += h + 8; break;
      }
      case 'aviso': {
        const ls = quebra(b.txt, 9.5, w - 16), h = ls.length * LH(9.5) + 10;
        if (!dry) { cabe(h); doc.setFillColor(...(b.tipo === 'pend' ? PENDCL : CLARO)); doc.rect(x, y, w, h, 'F'); doc.setFillColor(...(b.tipo === 'pend' ? PEND : AZUL)); doc.rect(x, y, 3, h, 'F'); fonte(9.5, 'normal', b.tipo === 'pend' ? [92, 58, 0] : INK); doc.text(ls, x + 10, y + 14); }
        y += h + 6; break;
      }
      case 'links': {
        const s = qual === 'completo' ? t('Para aprofundar: {x} (camadas 2 e 3 deste relatório).', { x: b.itens.map(i => i.txt).join('; ') }) : t('Para aprofundar: {x} (no relatório completo).', { x: b.itens.map(i => i.txt).join('; ') });
        linhaTxt(quebra(s, 9, w), 9, 'normal', AZUL); y += 4; break;
      }
      case 'grafico': {
        if (b.titulo) linhaTxt(quebra(b.titulo, 8.5, w, 'bold'), 8.5, 'bold', INK);
        y += grafico(b.gr, x, w, dry) + 6; break;
      }
      case 'duas': {
        const cw = (w - 18) / 2;
        const med = (bs: Bloco[]) => { const s0 = y; let h = 0; for (const z of bs) h += bloco(z, x, cw, true, false); y = s0; return h; };
        const hl = med(b.esq), hr = med(b.dir), h = Math.max(hl, hr);
        if (dry) { y += h; break; }
        if (h > BASE - TOP) { for (const z of [...b.esq, ...b.dir]) bloco(z, x, w, false, larga); break; }
        cabe(h);
        const s0 = y; for (const z of b.esq) bloco(z, x, cw, false, false); const fimE = y;
        y = s0; for (const z of b.dir) bloco(z, x + cw + 18, cw, false, false); y = Math.max(fimE, y);
        break;
      }
      case 'tabela': {
        if (larga && !dry) {
          if (b.titulo) { cabe(60); fonte(9.5, 'bold', INK); doc.text(P(b.titulo), x, y + 9); y += 16; }
          else cabe(40);
          doc.autoTable({ startY: y, margin: { left: M, right: M, top: TOP, bottom: H - BASE + 4 }, head: [b.cab.map(PC)], body: b.linhas.map(l => l.map(PC)), foot: b.total ? [b.total.map(PC)] : undefined,
            showHead: 'everyPage', showFoot: 'lastPage', theme: 'plain', rowPageBreak: 'avoid',
            styles: { font: 'helvetica', fontSize: 8, cellPadding: 3, minCellWidth: 34, textColor: TXT, lineColor: LINHA, lineWidth: { bottom: 0.5 } as any, overflow: 'linebreak' },
            headStyles: { fillColor: CLARO, textColor: INK, fontStyle: 'bold' }, footStyles: { fontStyle: 'bold', textColor: INK, lineWidth: { top: 1 } as any },
            columnStyles: Object.fromEntries((b.alinhar || []).map((a, i) => [i, { halign: a === 'r' ? 'right' : 'left' }])) });
          y = doc.lastAutoTable.finalY + 10; break;
        }
        // tabela estreita (numa coluna): texto simples, linha a linha
        const ncol = b.cab.length, cwid = w / ncol;
        const desenhaLinha = (cells: string[], st: 'normal' | 'bold') => { const ls = cells.map(c => quebra(c, 7.5, cwid - 4, st)); const h = Math.max(...ls.map(l => l.length)) * 9.5 + 4;
          if (!dry) { cabe(h); ls.forEach((l, i) => { fonte(7.5, st, st === 'bold' ? INK : TXT); doc.text(l, x + i * cwid + (b.alinhar?.[i] === 'r' ? cwid - 4 : 0), y + 8, b.alinhar?.[i] === 'r' ? { align: 'right' } : undefined); }); doc.setDrawColor(...LINHA); doc.line(x, y + h - 1, x + w, y + h - 1); }
          y += h; };
        if (b.titulo) linhaTxt(quebra(b.titulo, 9, w, 'bold'), 9, 'bold', INK);
        desenhaLinha(b.cab, 'bold'); b.linhas.forEach(l => desenhaLinha(l, 'normal')); if (b.total) desenhaLinha(b.total, 'bold'); y += 6; break;
      }
    }
    return y - y0;
  }

  function grafico(gr: Grafico, x: number, w: number, dry: boolean): number {
    if (gr.g === 'caminho') {
      let h = 0;
      for (const [i, p] of gr.passos.entries()) { const ls = quebra(p.nome, 9, w - 16, 'bold'), bh = 14 + ls.length * 11 + 4;
        if (!dry) { doc.setFillColor(...(i === gr.passos.length - 1 ? CLARO : [255, 255, 255] as [number, number, number])); doc.setDrawColor(...LINHA); doc.rect(x, y + h, w, bh, 'FD'); doc.setFillColor(...AZUL); doc.rect(x, y + h, 3, bh, 'F');
          fonte(7, 'normal', CINZA); doc.text(P(p.rotulo.toLocaleUpperCase()), x + 9, y + h + 10); fonte(9, 'bold', INK); doc.text(ls, x + 9, y + h + 21); }
        h += bh + 4; }
      return h;
    }
    if (gr.g === 'barras') {
      const max = Math.max(1, ...gr.itens.map(i => i.valor)), rw = w * 0.38, vw = 70, bw = Math.max(20, w - rw - vw - 8);
      let h = 0;
      for (const it of gr.itens) { const ls = quebra(it.rotulo, 8, rw - 4), rh = Math.max(14, ls.length * 10);
        if (!dry) { fonte(8, 'normal', TXT); doc.text(ls, x, y + h + 9); doc.setFillColor(...TRILHO); doc.rect(x + rw, y + h + 3, bw, 8, 'F'); doc.setFillColor(...(it.forte ? AZUL : BARRA)); doc.rect(x + rw, y + h + 3, Math.max(1, it.valor / max * bw), 8, 'F'); fonte(8, 'bold', INK); doc.text(P(it.txt), x + w, y + h + 10, { align: 'right' }); }
        h += rh + 3; }
      return h;
    }
    if (gr.g === 'colunas') {
      const ch = 90, n = gr.itens.length, g = 14, cw = Math.min(70, (w - g * (n - 1)) / n), max = Math.max(1, ...gr.itens.map(i => i.valor));
      if (!dry) gr.itens.forEach((it, i) => { const cx = x + i * (cw + g), bh = Math.max(2, it.valor / max * ch);
        doc.setFillColor(...AZUL); doc.rect(cx + cw * 0.2, y + 12 + ch - bh, cw * 0.6, bh, 'F'); fonte(7.5, 'bold', INK); doc.text(P(it.txt), cx + cw / 2, y + 8 + ch - bh, { align: 'center' });
        fonte(8, 'normal', TXT); doc.text(P(it.rotulo), cx + cw / 2, y + ch + 24, { align: 'center' }); if (it.sub) { fonte(7, 'normal', CINZA); doc.text(P(it.sub), cx + cw / 2, y + ch + 33, { align: 'center' }); } });
      return ch + 38;
    }
    if (gr.g === 'pilha') {
      const tot = Math.max(1, gr.partes.reduce((n, p) => n + p.valor, 0)), cores = [AZUL, BARRA, [201, 211, 238] as [number, number, number]];
      if (!dry) { let cx = x; gr.partes.forEach((p, i) => { const pw = p.valor / tot * w; doc.setFillColor(...cores[i % 3]); doc.rect(cx, y, pw, 10, 'F'); cx += pw; });
        gr.partes.forEach((p, i) => { doc.setFillColor(...cores[i % 3]); doc.rect(x, y + 18 + i * 12, 7, 7, 'F'); fonte(8, 'normal', TXT); doc.text(P(p.rotulo + ': ' + p.txt + ' (' + Math.round(p.valor / tot * 100) + '%)'), x + 11, y + 24 + i * 12); }); }
      return 20 + gr.partes.length * 12;
    }
    if (gr.g === 'mensal') {
      const ch = 70, n = gr.valores.length, bw = w / n, max = Math.max(1, ...gr.valores);
      if (!dry) { doc.setFillColor(...AZUL); gr.valores.forEach((v, i) => { const bh = v / max * ch; doc.rect(x + i * bw + 0.6, y + ch - bh, Math.max(0.8, bw - 1.2), bh, 'F'); if (i === 0 || (i + 1) % 6 === 0) { fonte(6.5, 'normal', CINZA); doc.text(String(i + 1), x + i * bw + bw / 2, y + ch + 9, { align: 'center' }); } });
        fonte(7.5, 'normal', CINZA); doc.text(P(t('Máximo: {v} por mês', { v: gr.txtMax }) + (gr.rotulo ? ' · ' + gr.rotulo : '')), x, y + ch + 20); }
      return ch + 24;
    }
    // gantt
    const rw = Math.min(150, w * 0.36), tw = w - rw - 4, rh = 12, Mx = gr.meses;
    if (!dry) { fonte(6.5, 'normal', CINZA); for (let i = 0; i < Mx; i++) if (i === 0 || (i + 1) % 6 === 0) doc.text(String(i + 1), x + rw + 4 + (i + 0.5) * tw / Mx, y + 6, { align: 'center' }); }
    gr.linhas.forEach((l, i) => { if (dry) return; const ly = y + 10 + i * rh;
      fonte(7, 'normal', TXT); const r = quebra(l.rotulo, 7, rw - 4)[0] || ''; doc.text(r, x, ly + 8);
      if (l.tipo !== 'revisao') { doc.setFillColor(...TRILHO); doc.rect(x + rw + 4, ly + 2, tw, 8, 'F'); }
      if (l.marcas) { doc.setFillColor(194, 106, 0); for (const mm of l.marcas) doc.rect(x + rw + 4 + (mm - 1) / Mx * tw, ly + 2, Math.max(1.5, tw / Mx), 8, 'F'); return; }
      const bx = x + rw + 4 + (l.de - 1) / Mx * tw, bw = Math.max(1.5, (l.ate - l.de + 1) / Mx * tw);
      if (l.pendente) { doc.setDrawColor(...AZUL); doc.setLineDashPattern([2, 1.5], 0); doc.setFillColor(207, 226, 243); doc.rect(bx, ly + 2, bw, 8, 'FD'); doc.setLineDashPattern([], 0); }
      else { doc.setFillColor(...(l.tipo === 'entrega' ? AZUL : l.tipo === 'revisao' ? [194, 106, 0] as [number, number, number] : BARRA)); doc.rect(bx, ly + 2, bw, 8, 'F'); }
      if (l.txt && bw > 18) { fonte(6, 'normal', [255, 255, 255]); doc.text(P(l.txt), bx + 2, ly + 8); } });
    return 12 + gr.linhas.length * rh;
  }

  // ---------------- camadas
  for (const [ci, c] of camadas.entries()) {
    if (qual === 'completo' && ci > 0) novaPag();
    marcar(c.n + '. ' + c.titulo, 0);
    cabe(70);
    doc.setFillColor(...AZUL); doc.rect(M, y, LW, 44, 'F');
    fonte(7.5, 'bold', [207, 226, 243]); doc.text(P(t('Camada {n}', { n: c.n }).toLocaleUpperCase()), M + 10, y + 13);
    fonte(14, 'bold', [255, 255, 255]); doc.text(P(c.titulo), M + 10, y + 30);
    y += 52;
    nota(c.desc, M, LW);
    secoes(c);
  }
  function secoes(c: Camada) {
    for (const s of c.secoes) {
      // título nunca sozinho no pé da página: exige espaço para o título e o começo do conteúdo
      const primeiro = s.blocos[0]; const s0 = y; const hPrim = primeiro && primeiro.k !== 'tabela' ? bloco(primeiro, M, LW, true, true) : 60; y = s0;
      cabe(28 + Math.min(hPrim, 160));
      marcar(s.titulo, 1);
      if (s.kicker) { fonte(7.5, 'bold', AZUL); doc.text(P(s.kicker.toLocaleUpperCase()), M, y + 8); y += 11; }
      for (const l of quebra(s.titulo, 12.5, LW, 'bold')) { fonte(12.5, 'bold', INK); doc.text(l, M, y + 12); y += 16; }
      doc.setDrawColor(...LINHA); doc.line(M, y + 2, M + LW, y + 2); y += 8;
      for (const b of s.blocos) bloco(b, M, LW, false, true);
      y += 6;
    }
  }

  // ---------------- rodapé e marcadores
  const N = doc.internal.getNumberOfPages();
  for (let i = 1; i <= N; i++) {
    doc.setPage(i);
    if (qual === 'completo' && i === 1) continue;
    doc.setDrawColor(...LINHA); doc.line(M, H - 40, W - M, H - 40);
    fonte(7.5, 'normal', CINZA);
    doc.text(P(m.titulo.slice(0, 70) + ' · ' + nomeExp + ' · ' + m.situacaoRotulo), M, H - 28);
    doc.text(P(t('{a} · gerado em {d}', { a: m.input.versions.motor + ' / ' + m.input.versions.conteudo, d: m.input.geradoEm.slice(0, 10) })), M, H - 18);
    doc.text(P(t('Página {n} de {t}', { n: i, t: N })), W - M, H - 28, { align: 'right' });
  }
  if (doc.outline && typeof doc.outline.add === 'function') {
    const pais: any[] = [];
    for (const mk of marcadores) { const nodo = doc.outline.add(mk.nivel === 0 ? null : pais[pais.length - 1] || null, P(mk.titulo), { pageNumber: mk.pag }); if (mk.nivel === 0) pais.push(nodo); }
  }
  doc.setProperties({ title: m.titulo + ' · ' + nomeExp, subject: t('Relatório de governança de IA na educação'), creator: 'AI in Education Procurement Tool ' + m.input.versions.app, keywords: m.input.versions.motor + ' ' + m.situacao });
}
