// Relatório em páginas: o arquivo PDF é gerado no navegador, página por página (cada folha A4 vira uma imagem em alta
// resolução), sem passar pela janela de impressão. Bibliotecas carregadas só quando a pessoa pede o PDF.

/** As folhas a gravar: no modelo 4, as da versão para impressão (retrato); nos demais, as do documento. */
function folhasDe(raiz: HTMLElement): HTMLElement[] {
  const impressao = raiz.querySelector('.rp4-impressao');
  const base = impressao ?? raiz.querySelector('.rp-doc');
  if (!base) return [];
  return [...base.querySelectorAll<HTMLElement>('.rp-pagina')].filter(e => impressao || !e.closest('.rp4-impressao'));
}

export async function baixarRelatorioPdf(raiz: HTMLElement, nomeArquivo: string, progresso?: (feitas: number, total: number) => void): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  raiz.classList.add('rp-gerando');
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const folhas = folhasDe(raiz);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const W = 210, H = 297;
    for (let i = 0; i < folhas.length; i++) {
      const el = folhas[i];
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
        windowWidth: Math.max(document.documentElement.clientWidth, 1200) });
      const img = canvas.toDataURL('image/jpeg', 0.92);
      if (i > 0) pdf.addPage('a4', 'portrait');
      // a folha tem 210 × 297 mm; se passar da altura, encolhe para caber, centrada
      let w = W, h = W * canvas.height / canvas.width;
      if (h > H) { w = W * H / h; h = H; }
      pdf.addImage(img, 'JPEG', (W - w) / 2, 0, w, h, undefined, 'FAST');
      progresso?.(i + 1, folhas.length);
    }
    pdf.save(nomeArquivo);
  } finally {
    raiz.classList.remove('rp-gerando');
  }
}
