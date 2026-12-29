// Relatório dinâmico: tela "Sobre o seu plano" (#/plano/sobre-v9). Fica fora do percurso: só se chega a ela pelo
// relatório. Todas as respostas são opcionais e ficam em caso.rel9 (versão 1); o Modelo 7 (caso.rel7) não é alterado.
import { useMemo } from 'react';
import { useCaso } from '../store/caso';
import { t } from '../percurso/textos';
import { href } from '../percurso/rota';
import { telaOpcoesGov } from '../store/perguntas';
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
  // P2.3: governança. Com papéis: o que já existe é marcado em "Ajustar a equipe"; sem papéis: % já pago
  const govEquipe = f.opcoes.filter(o => o.frente === 'governanca' && (o.total || 0) > 0 && o.equipe.length);
  const govSem = f.opcoes.filter(o => o.frente === 'governanca' && (o.total || 0) > 0 && !o.equipe.length);
  const noPlano = new Set(f.opcoes.map(o => o.id)), decisao = atual.jaExisteDecisao || {};
  const pago = (o: typeof f.opcoes[number]) => <td><input type="number" min={0} max={100} step={1} aria-label={t(o.rotulo)} defaultValue={atual.jaPago?.[o.id] ?? ''}
    onBlur={e => { const v = e.target.value.trim(), n = Number(v); const jp = { ...(atual.jaPago || {}) }; if (v === '' || !isFinite(n)) delete jp[o.id]; else jp[o.id] = Math.min(100, Math.max(0, n)); gravar({ jaPago: jp }); }} /> %</td>;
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
        {deps.length ? deps.map(id => <div key={id}><label className="rp9-sobre-marca"><input type="checkbox" checked={jaExiste.has(id)}
          onChange={e => { const n = new Set(jaExiste); if (e.target.checked) n.add(id); else n.delete(id); gravar({ jaExiste: [...n] }); }} /> {t(rotulo(id))}</label>
          {jaExiste.has(id) && noPlano.has(id) ? <div className="rp9-sobre-decisao" role="radiogroup" aria-label={t('Este item também está no plano. O que fazer?')}>
            <p>{t('Este item também está no plano. O que fazer?')}</p>
            {(['retirar', 'atualizar', 'manter'] as const).map(k => <label key={k}><input type="radio" name={'dec-' + id} checked={(decisao[id] || 'manter') === k}
              onChange={() => gravar({ jaExisteDecisao: { ...decisao, [id]: k } })} /> {t(k === 'retirar' ? 'Retirar do plano' : k === 'atualizar' ? 'Manter para atualizar' : 'Manter como está')}
              {k === 'retirar' ? <> · <a href={href.tela(telaOpcoesGov(id.split('.')[0]))}>{t('desmarcar a opção')}</a></> : null}</label>)}
          </div> : null}</div>)
          : <p>{t('Nenhum item: o plano não depende de outra opção.')}</p>}
      </fieldset>
      <fieldset>
        <legend>{t('Quanto do custo já é pago hoje?')}</legend>
        {govEquipe.length || govSem.length ? <>
          <h2 className="rp9-sobre-sub">{t('Governança')}</h2>
          {govEquipe.length ? <><p className="rp9-sobre-dica">{t('Opções com equipe: marque as pessoas que já existem em “Ajustar a equipe”.')}</p>
            <table className="rp-tabela"><tbody>{govEquipe.map(o => <tr key={o.id}><th scope="row">{t(o.rotulo)}</th><td>{F.m(o.total || 0)}</td>
              <td>{o.existente ? t('Já existe: {v}', { v: F.m(o.existente) }) : ''} <a href={href.tela(telaOpcoesGov(o.categoria))}>{t('Ajustar a equipe')}</a></td></tr>)}</tbody></table></> : null}
          {govSem.length ? <><p className="rp9-sobre-dica">{t('Opções sem equipe: a parte de cada uma que já está em algum orçamento, em %.')}</p>
            <table className="rp-tabela"><tbody>{govSem.map(o => <tr key={o.id}><th scope="row">{t(o.rotulo)}</th><td>{F.m(o.total || 0)}</td>{pago(o)}</tr>)}</tbody></table></> : null}
          <p className="rp9-sobre-dica">{t('Se uma opção tiver as duas coisas, o relatório conta a maior, nunca a soma.')}</p></> : null}
        {linhasLit.length ? <><h2 className="rp9-sobre-sub">{t('Educação sobre IA')}</h2>
          <p className="rp9-sobre-dica">{t('Educação sobre IA: a parte de cada linha que já está em algum orçamento, em %.')}</p>
          <table className="rp-tabela"><tbody>{linhasLit.map(o => <tr key={o.id}><th scope="row">{t(o.rotulo)}</th><td>{F.m(o.total || 0)}</td>{pago(o)}</tr>)}</tbody></table></> : null}
      </fieldset>
      <p><a className="rp9-sobre-volta" href={href.plano('relatorio-v9')}>{t('Voltar ao relatório')}</a></p>
    </main>
  </div>;
}
