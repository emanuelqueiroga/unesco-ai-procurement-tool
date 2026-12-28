// Modelo 7 · roteiro de aceite no navegador (build servido em http://127.0.0.1:4931). Uso: node tests/e2e/m7-aceite.cjs
// Cobre a avaliação v7: AJ-01 (mesma conta no plano e no relatório), AJ-02 (prioridade desmarcada), AJ-03 (fechamento),
// AJ-04 (cobertura nos dois editores), AJ-06 (percurso), AJ-13 (barras a 390 px), AJ-14 (estado vazio), CA-03, CA-04, CA-34.
const { chromium } = require('playwright');
const path = require('path');
const F = path.join(__dirname, '../fixtures/m7/protecao-dados.json');
const U = 'http://127.0.0.1:4931/';
const K = 'protecao-de-dados-pessoais-e-privacidade';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1100, height: 1300 }, acceptDownloads: true }); const p = await ctx.newPage();
  const erros = [], ok = [], falhas = []; p.on('pageerror', e => erros.push(e.message));
  const conf = (nome, cond, det = '') => (cond ? ok : falhas).push(nome + (det ? ' · ' + det : ''));
  const go = async h => { await p.goto(U + h); await p.waitForTimeout(900); };
  const sit = async () => (await p.locator('.m7-situacao').first().innerText()).trim();
  const txt = async (id, v) => { await p.fill('#' + id, v); await p.locator('#' + id).blur(); await p.waitForTimeout(160); };
  const corpo = async () => p.evaluate(() => document.body.innerText);
  await go(''); await p.locator('[data-testid="abrir-plano-salvo"]').setInputFiles(F); await p.waitForTimeout(1000);
  await go(''); await p.selectOption('.pc-idioma-select', 'pt'); await p.waitForTimeout(400);
  // massa sintética montada pelo editor único da equipe (etapa 4)
  await go('#/m7/entregas');
  const unit = [10000, 10000, 8000, 8000, 5000, 3000], qtd = [1, 2, 1, 1, 1, 1];
  for (let i = 0; i < 6; i++) { await txt('u-' + K + '-p' + i, String(unit[i])); await txt('q-' + K + '-p' + i, String(qtd[i])); }
  await go('#/m7/recursos');
  await p.selectOption('#ad-q-viagens', 'sim'); await p.selectOption('#ad-q-overhead', 'nao'); await p.selectOption('#ad-q-taxa', 'onu'); await p.waitForTimeout(200);
  await txt('ad-p-viagens', '25'); await txt('ad-p-overhead', '15'); await txt('ad-p-taxa', '7');
  await go('#/plano/relatorio-v7'); conf('AJ-01 massa no relatório: R$ 658.800,00', (await corpo()).includes('658.800,00'));
  await go('#/plano'); conf('AJ-01 massa no plano principal: R$ 658.800,00', (await corpo()).includes('658.800'));
  // AJ-01: coordenação a 25%
  await go('#/m7/entregas'); await txt('d-' + K + '-p0', '25');
  await go('#/plano/relatorio-v7'); conf('AJ-01 25% no relatório: R$ 613.050,00', (await corpo()).includes('613.050,00'));
  await go('#/plano'); conf('AJ-01 25% no plano principal', (await corpo()).includes('613.050'));
  await go('#/plano/detalhe'); conf('AJ-01 25% no detalhamento', (await corpo()).includes('613.050'));
  await go('#/m7/entregas'); await txt('d-' + K + '-p0', '50');
  // AJ-04: cobertura de 100% na etapa 6 aparece marcada no editor original
  await go('#/m7/recursos'); await txt('rc-' + K + '-p0', '100');
  await go('#/plano/relatorio-v7'); conf('AJ-04 recurso novo R$ 598.800,00 no relatório', (await corpo()).includes('598.800,00'));
  await go('#/capitulo/2/gov-opcoes-g11'); await p.locator('summary:has-text("Ajustar a equipe")').first().click().catch(() => {}); await p.waitForTimeout(300);
  conf('AJ-04 caixa "servidor que já existe" marcada no editor original', await p.locator('.pv-equipe-existente input').first().isChecked().catch(() => false));
  await go('#/m7/recursos'); await txt('rc-' + K + '-p0', '0');
  // AJ-15: negativo rejeitado com mensagem
  await go('#/m7/entregas'); await p.fill('#d-' + K + '-p1', '-1'); await p.locator('#d-' + K + '-p1').blur(); await p.waitForTimeout(200);
  conf('AJ-15 valor inválido mostra erro e não entra', (await p.locator('.m7f-erro').count()) > 0 && (await sit()) !== 'Parcial');
  await txt('d-' + K + '-p1', '');
  // AJ-02: prioridade desmarcada → estado vazio; marcada de novo → volta
  await go('#/m7/desafios'); await p.locator('.m7f-sel input').first().uncheck(); await p.waitForTimeout(300);
  await go('#/plano/relatorio-v7'); conf('AJ-02/AJ-14 sem governança: estado vazio', (await p.locator('.m7-vazio').count()) === 1 && !(await corpo()).includes('613.050'));
  await go('#/m7/desafios'); await p.locator('.m7f-sel input').first().check(); await p.waitForTimeout(300);
  await go('#/plano/relatorio-v7'); conf('AJ-02 governança marcada de novo restaura o plano', (await corpo()).includes('658.800,00'));
  // AJ-03: completar contexto, 1 de 4 entregas e condições sem responsável → continua pendente
  await go('#/m7/contexto'); await txt('c-nome', 'Plano de proteção de dados da rede demonstrativa'); await p.selectOption('#c-nivel', 'institucional'); await txt('c-abr', 'Secretaria e escolas da rede'); await txt('c-resp', 'Coordenação de dados educacionais');
  await go('#/m7/entregas'); await p.locator('.m7f-entrega button:has-text("Confirmar")').first().click(); await p.waitForTimeout(200);
  await go('#/m7/execucao');
  for (const d of ['D1', 'D2', 'D3']) { await p.selectOption('#dp-' + K + d, 'condicao'); await p.waitForTimeout(150); }
  await go('#/m7/recursos'); await p.locator('.m7f-check input').check(); await p.waitForTimeout(200);
  await go('#/m7/revisao'); await p.locator('.m7f-check input').check(); await p.waitForTimeout(300);
  conf('AJ-03 1 de 4 entregas e condições sem responsável: não fica completo', (await sit()) !== 'Completo para revisão', await sit());
  // completar tudo
  await go('#/m7/execucao');
  const meses = { 'ENT-01': [1, 2], 'ENT-02': [2, 6], 'ENT-03': [5, 8], 'ENT-04': [8, 12] };
  for (const [id, [a, f]] of Object.entries(meses)) { await txt('x-e-' + id, 'Jurídico'); await txt('x-a-' + id, 'Gabinete'); await txt('x-i-' + id, String(a)); await txt('x-f-' + id, String(f)); }
  for (const id of ['ENT-02', 'ENT-03', 'ENT-04']) { await p.locator('#m7f-ent-' + id + ' button:has-text("Confirmar")').click(); await p.waitForTimeout(150); }
  for (const d of ['D1', 'D2', 'D3']) { await txt('dpr-' + K + d, 'Jurídico'); await txt('dpq-' + K + d, 'Até o mês 3'); }
  for (const i of ['I1', 'I2', 'I3']) { await txt('in-i-' + i, '0'); await txt('in-a-' + i, '100%'); await txt('in-p-' + i, 'Mês 24'); await txt('in-r-' + i, 'Coordenação'); }
  for (const [r, pp, ii] of [['R1', 2, 4], ['R2', 3, 2], ['R3', 3, 3], ['R4', 3, 4]]) { await txt('rk-pr-' + r, String(pp)); await txt('rk-im-' + r, String(ii)); await txt('rk-r-' + r, 'Jurídico'); }
  await go('#/m7/revisao'); conf('AJ-03 tudo definido: completo para revisão', (await sit()) === 'Completo para revisão', await sit());
  await p.reload(); await p.waitForTimeout(1200); conf('CA-03 persiste após recarregar', (await sit()) === 'Completo para revisão');
  // resumo executivo: painel com recomendação por regras e prontidão; sem a "síntese" antiga
  await go('#/plano/relatorio-v7'); { const c = await corpo(); conf('Resumo executivo: painel, alternativas, riscos e recomendação', ['Painel executivo', 'Análise de alternativas e value for money', 'Riscos e conformidade', 'Prosseguir com condicionantes', 'TCO em 3 anos'].every(x => c.includes(x)) && !c.includes('Síntese para decisão')); }
  // CA-04: revisar a partir da camada 2 e voltar ao bloco
  await go('#/plano/relatorio-v7'); await p.click('#m7-adicionais a.m7-revisar'); await p.waitForTimeout(700);
  const urlRev = p.url().split('#')[1]; await p.click('.m7-barra button'); await p.waitForTimeout(900);
  conf('CA-04 revisar e voltar ao bloco', urlRev.startsWith('/m7/recursos') && (await p.evaluate(() => document.activeElement?.id)) === 'm7-adicionais-t');
  // AJ-13: a 390 px, o conteúdo começa logo
  await p.setViewportSize({ width: 390, height: 844 }); await go('#/plano/relatorio-v7');
  const topo = await p.evaluate(() => (document.querySelector('#m7-capa')?.getBoundingClientRect().top ?? 9999) + window.scrollY);
  conf('AJ-13 a 390 px o documento começa a menos de 250 px do topo', topo < 250, Math.round(topo) + ' px');
  await p.setViewportSize({ width: 1100, height: 1300 }); await go('#/plano/relatorio-v7');
  // CA-34: exportar e importar em outro navegador
  await p.click('.m7-menu summary'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('.m7-menu button:has-text("JSON")')]); await d.saveAs('m7-caso.json');
  const p2 = await (await b.newContext({ viewport: { width: 1100, height: 1300 } })).newPage();
  await p2.goto(U); await p2.waitForTimeout(600); await p2.locator('[data-testid="abrir-plano-salvo"]').setInputFiles(F); await p2.waitForTimeout(900);
  await p2.goto(U + '#/plano/relatorio-v7'); await p2.waitForTimeout(900); await p2.click('.m7-menu summary');
  await p2.locator('.m7-importar input').setInputFiles('m7-caso.json'); await p2.waitForTimeout(1200);
  conf('CA-34 JSON importado: cenário congelado identificado', (await p2.locator('.m7-aviso.info').count()) > 0);
  if (process.env.PDFS && process.env.L) { await go(''); await p.selectOption('.pc-idioma-select', process.env.L); await p.waitForTimeout(500); await go('#/plano/relatorio-v7'); }
  if (process.env.PDFS) { // evidências: os 4 PDFs e o JSON do mesmo caso completo
    for (const [i, q] of ['completo', 'sintese', 'execucao', 'memoria'].entries()) { await p.evaluate(() => { document.querySelector('.m7-menu').open = true; }); await p.waitForTimeout(150);
      const [dd] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), p.click('.m7-menu > div button >> nth=' + i)]); await dd.saveAs(process.env.PDFS + '/relatorio7-' + q + '.pdf'); }
    require('fs').copyFileSync('m7-caso.json', process.env.PDFS + '/relatorio7-caso.json');
    await p.evaluate(() => { document.querySelector('.m7-menu').open = false; }); await p.goto(U + '#/plano/relatorio-v7'); await p.waitForTimeout(1200); await p.screenshot({ path: process.env.PDFS + '/tela-capa.png' });
    for (const id of ['m7-sintese', 'm7-ficha', 'm7-memoria']) { await p.goto(U + '#/plano/relatorio-v7'); await p.waitForTimeout(900);
      await p.evaluate(i => document.getElementById(i)?.scrollIntoView(), id); await p.waitForTimeout(400); await p.screenshot({ path: process.env.PDFS + '/tela-' + id + '.png' }); }
  }
  console.log(JSON.stringify({ ok, falhas, erros }, null, 1)); await b.close();
})();
