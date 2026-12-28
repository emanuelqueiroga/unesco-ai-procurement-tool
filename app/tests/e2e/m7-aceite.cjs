const { chromium } = require('playwright');
const F = '' + require('path').join(__dirname, '../fixtures/m7/protecao-dados.json') + '';
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1100, height: 1300 }, acceptDownloads: true }); const p = await ctx.newPage();
  const erros = []; p.on('pageerror', e => erros.push(e.message));
  const go = async h => { await p.goto('http://127.0.0.1:4931/' + h); await p.waitForTimeout(900); };
  const sit = async () => (await p.locator('.m7-situacao').first().innerText()).trim();
  await go(''); await p.locator('[data-testid="abrir-plano-salvo"]').setInputFiles(F); await p.waitForTimeout(1000);
  await go(''); await p.selectOption('.pc-idioma-select', 'pt'); await p.waitForTimeout(500);
  await go('#/m7/contexto'); console.log('inicial:', await sit());
  const txt = async (id, v) => { await p.fill('#' + id, v); await p.locator('#' + id).blur(); await p.waitForTimeout(150); };
  await txt('c-nome', 'Plano de proteção de dados da rede demonstrativa'); await p.selectOption('#c-nivel', 'institucional'); await p.waitForTimeout(150);
  await txt('c-abr', 'Secretaria de educação e escolas da rede'); await txt('c-resp', 'Coordenação de dados educacionais');
  // CA-05: dedicação inválida
  await go('#/m7/entregas'); await txt('d-protecao-de-dados-pessoais-e-privacidade-p1', '150');
  console.log('erro dedicação visível:', await p.locator('.m7f-erro').count() > 0, '·', await sit());
  await txt('d-protecao-de-dados-pessoais-e-privacidade-p1', '100');
  for (let i = 0; i < 4; i++) { await p.locator('.m7f-entrega button:has-text("Confirmar")').first().click(); await p.waitForTimeout(150); }
  await go('#/m7/execucao');
  for (const id of ['ENT-01', 'ENT-02', 'ENT-03', 'ENT-04']) { await txt('x-e-' + id, 'Jurídico'); await txt('x-a-' + id, 'Gabinete'); }
  const meses = { 'ENT-01': [1, 2], 'ENT-02': [2, 6], 'ENT-03': [5, 8], 'ENT-04': [8, 12] };
  for (const [id, [a, f]] of Object.entries(meses)) { await txt('x-i-' + id, String(a)); await txt('x-f-' + id, String(f)); }
  for (const d of ['D1', 'D2', 'D3']) { await p.selectOption('#dp-protecao-de-dados-pessoais-e-privacidade' + d, 'condicao'); await p.waitForTimeout(150); }
  await go('#/m7/recursos'); await p.locator('.m7f-check input').check(); await p.waitForTimeout(200);
  await go('#/m7/revisao'); await p.locator('.m7f-check input').check(); await p.waitForTimeout(300);
  console.log('depois de completar:', await sit());
  // CA-03: recarregar
  await p.reload(); await p.waitForTimeout(1200); console.log('após recarregar:', await sit());
  // CA-04: revisar a partir da camada 2 e voltar
  await go('#/plano/relatorio-v7'); await p.click('#m7-adicionais a.m7-revisar'); await p.waitForTimeout(700);
  console.log('revisar abriu:', p.url().split('#')[1]); await p.click('.m7-barra button'); await p.waitForTimeout(900);
  console.log('voltou para:', p.url().split('#')[1], 'foco:', await p.evaluate(() => document.activeElement?.id));
  // CA-34: exportar e reimportar
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("JSON do caso")')]); await d.saveAs('m7-caso.json');
  const p2 = await (await b.newContext({ viewport: { width: 1100, height: 1300 } })).newPage();
  await p2.goto('http://127.0.0.1:4931/#/plano/relatorio-v7'); await p2.waitForTimeout(800);
  await p2.goto('http://127.0.0.1:4931/'); await p2.waitForTimeout(600); await p2.locator('[data-testid="abrir-plano-salvo"]').setInputFiles(F); await p2.waitForTimeout(900);
  await p2.goto('http://127.0.0.1:4931/#/plano/relatorio-v7'); await p2.waitForTimeout(900);
  await p2.locator('.m7-importar input').setInputFiles('m7-caso.json'); await p2.waitForTimeout(1200);
  console.log('importado:', (await p2.locator('.m7-situacao').first().innerText()).trim(), '· congelado:', await p2.locator('.m7-aviso.info >> nth=0').count());
  await p.screenshot({ path: 'm7-completo.png', fullPage: false });
  console.log('erros', erros); await b.close(); })();
