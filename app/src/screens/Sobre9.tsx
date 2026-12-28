// Relatório dinâmico: tela "Sobre o seu plano" (#/plano/sobre-v9). Fica fora do percurso: só se chega a ela pelo
// relatório. Todas as respostas são opcionais e ficam em caso.rel9 (versão 1); o Modelo 7 (caso.rel7) não é alterado.
import { useMemo } from 'react';
import { useCaso } from '../store/caso';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { lerNumero } from '../domain';
import { fatos } from '../percurso/relatorio9/fatos';
import { regras } from '../percurso/relatorio9/regras';
import type { Rel9 } from '../percurso/relatorio9/tipos';
import { CATEGORIAS } from '../domain/catalogo_v016.js';
import { chaveOpcao } from '../percurso/custosV017';
import { fmtRelatorio9 } from './Relatorio9';
import './relatorio.css';
import './relatorio9.css';

const rotulo = (id: string) => { const [cat, k] = id.split('.'); for (const f of ['governanca', 'letramento']) { const c = (CATEGORIAS as any)[f].find((x: any) => x.id === cat); const o = c?.opcoes.find((x: string) => chaveOpcao(x) === k); if (o) return o as string; } return id; };

export function PaginaSobre9() {
  const s = useCaso();
  const est = s.estado();
  const atual: Rel9 = ((est.caso as any)?.rel9?.versao === 1 ? (est.caso as any).rel9 : { versao: 1 }) as Rel9;
  const { f, deps } = useMemo(() => {
    const f = fatos(est as any);
    const r = regras({ desafios: f.desafios, opcoes: f.opcoes.map(o => o.id), jaExiste: [], fases: f.fases.map(x => ({ id: x.id, meses: x.meses })) });
    return { f, deps: [...new Set(r.deps.map(d => d.antes))] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(est.ctx), JSON.stringify((est.caso as any)?.pais)]);
  const F = fmtRelatorio9(f.moeda);
  const gravar = (mud: Partial<Rel9>) => {
    const novo: Rel9 = { ...atual, ...mud, versao: 1 };
    useCaso.getState().preencher([{ campo: 'rel9', valor: novo }]);
  };
  const texto = (k: 'problema' | 'coordenacao' | 'inicio' | 'fonteRecurso') => ({ value: String(atual[k] || ''), onChange: (e: { target: { value: string } }) => gravar({ [k]: e.target.value }) });
  const linhasLit = f.opcoes.filter(o => o.frente === 'letramento' && (o.total || 0) > 0);
  const jaExiste = new Set(atual.jaExiste || []);
  return <div className="rp-tela">
    <div className="rp-barra-acoes" role="toolbar" aria-label={t('Sobre o seu plano')}>
      <a href={href.plano('relatorio-v9')}><span aria-hidden="true">←</span> {t('Voltar ao relatório')}</a>
    </div>
    <main className="rp9-sobre">
      <h1>{t('Sobre o seu plano')}</h1>
      <p>{t('Todas as respostas são opcionais. Elas aparecem no relatório dinâmico e ficam salvas com o plano.')}</p>
      <label>{t('Que problema o país quer resolver?')}<textarea rows={4} {...texto('problema')} /></label>
      <label>{t('Quem vai coordenar?')}<input type="text" {...texto('coordenacao')} /></label>
      <label>{t('Em que mês e ano começa?')}<input type="month" {...texto('inicio')} /></label>
      <div className="rp9-sobre-duas">
        <label>{t('Quanto já está disponível?')}
          <input type="text" inputMode="decimal" defaultValue={typeof atual.disponivel === 'number' ? String(atual.disponivel) : ''}
            onBlur={e => { const v = e.target.value.trim(); const n = v ? Number(lerNumero(v)) : NaN; gravar({ disponivel: v && isFinite(n) && n >= 0 ? n : null }); }} />
          <small>{t('Valor na moeda do plano ({moeda}).', { moeda: f.moeda })}{typeof atual.disponivel === 'number' ? ' ' + F.m(atual.disponivel) : ''}</small></label>
        <label>{t('De onde vem esse recurso?')}<input type="text" {...texto('fonteRecurso')} /></label>
      </div>
      <fieldset>
        <legend>{t('O que destes itens o país já tem?')}</legend>
        <p className="rp9-sobre-dica">{t('Itens de que o plano depende. Marque só o que já existe e funciona.')}</p>
        {deps.length ? deps.map(id => <label key={id} className="rp9-sobre-marca"><input type="checkbox" checked={jaExiste.has(id)}
          onChange={e => { const n = new Set(jaExiste); if (e.target.checked) n.add(id); else n.delete(id); gravar({ jaExiste: [...n] }); }} /> {t(rotulo(id))}</label>)
          : <p>{t('Nenhum item: o plano não depende de outra opção.')}</p>}
      </fieldset>
      <fieldset>
        <legend>{t('Quanto do custo já é pago hoje?')}</legend>
        <p className="rp9-sobre-dica">{t('Educação sobre IA: a parte de cada linha que já está em algum orçamento, em %.')}</p>
        {linhasLit.length ? <table className="rp-tabela"><tbody>{linhasLit.map(o => <tr key={o.id}><th scope="row">{t(o.rotulo)}</th><td>{F.m(o.total || 0)}</td>
          <td><input type="number" min={0} max={100} step={1} aria-label={t(o.rotulo)} defaultValue={atual.jaPago?.[o.id] ?? ''}
            onBlur={e => { const v = e.target.value.trim(), n = Number(v); const jp = { ...(atual.jaPago || {}) }; if (v === '' || !isFinite(n)) delete jp[o.id]; else jp[o.id] = Math.min(100, Math.max(0, n)); gravar({ jaPago: jp }); }} /> %</td></tr>)}</tbody></table>
          : <p>{t('Nenhuma linha com custo na educação sobre IA.')}</p>}
      </fieldset>
      <p><a className="rp9-sobre-volta" href={href.plano('relatorio-v9')}>{t('Voltar ao relatório')}</a></p>
    </main>
  </div>;
}
