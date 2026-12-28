// Relatório dinâmico, etapa 1: as regras portadas do protótipo, com os cinco casos testados e os identificadores do catálogo.
import { describe, it, expect } from 'vitest';
import { CATEGORIAS } from '../../src/domain/catalogo_v016.js';
import { regras, ID, idOpcao } from '../../src/percurso/relatorio9/regras';

const F = [{ id: 'piloto', meses: 4 }, { id: 'implantacao', meses: 12 }, { id: 'expansao', meses: 12 }], T = ['G21', 'G22', 'G23', 'A11', 'A12', 'A16'];
const demo = [ID.dadosPessoais, ID.guia, ID.politica, ID.inventario, ID.nuvem, ID.equipe, ID.comite, ID.curso, ID.formadores, ID.avalProf, ID.materiais, ID.acessiveis, ID.kits, ID.avalEst, ID.marco, ID.pilotoCur, ID.apoio];
const casos = {
  demo: { desafios: T, opcoes: demo, fases: F },
  so_professores: { desafios: ['A11'], opcoes: [ID.curso], fases: F },
  so_professores_com_normas_do_pais: { desafios: ['A11'], opcoes: [ID.curso], jaExiste: [ID.politica, ID.guia, ID.formadores], fases: F },
  so_nuvem: { desafios: ['G22'], opcoes: [ID.nuvem], fases: [] },
  sem_piloto: { desafios: ['A11', 'G21'], opcoes: [ID.curso, ID.politica, ID.mentoria], fases: [{ id: 'expansao', meses: 12 }] },
};
const r = Object.fromEntries(Object.entries(casos).map(([k, c]) => [k, regras(c)]));

describe('relatório dinâmico · regras', () => {
  it('todos os identificadores existem no catálogo (categoria.chave)', () => {
    const todos = new Set((['governanca', 'letramento'] as const).flatMap(f => (CATEGORIAS as any)[f].flatMap((c: any) => c.opcoes.map((o: string) => idOpcao(c.id, o)))));
    expect(todos.size).toBe(78);
    for (const [k, v] of Object.entries(ID)) expect(todos.has(v), 'fora do catálogo: ' + k).toBe(true);
  });
  it('demonstração: preparação de 5, 28 e 35 meses, sem alertas, ausências esperadas', () => {
    expect(r.demo.preparo).toBe(5); expect(r.demo.recomendado).toBe(35); expect(r.demo.calculado).toBe(28); expect(r.demo.alertas).toEqual([]);
    expect(r.demo.faltas.A11).toEqual([ID.mentoria, ID.reciclagem]); expect(r.demo.faltas.G22).toEqual([ID.backup, ID.saida]);
    expect(r.demo.faltas.G21).toContain(ID.equidade); expect(r.demo.faltas.A16).toContain(ID.guias);
  });
  it('só o curso de professores: alertas D1, D2 e D6; recomendado de 30 meses; destaca mentoria e atualização', () => {
    expect(r.so_professores.alertas).toEqual(['D1', 'D2', 'D6']); expect(r.so_professores.preparo).toBe(0); expect(r.so_professores.recomendado).toBe(30);
    expect(r.so_professores.faltas.A11).toEqual([ID.mentoria, ID.reciclagem]);
  });
  it('só o curso, em país que já tem política, guia e formadores: nenhum alerta', () => { expect(r.so_professores_com_normas_do_pais.alertas).toEqual([]); });
  it('só nuvem: um capítulo de desafio (G22), alertas D2 e D3, destaca cópia de segurança e inventário, sem comparação de prazo', () => {
    expect(r.so_nuvem.capitulos).toEqual(['resumo', 'contexto', 'financas', 'G22', 'implementacao', 'anexos']); expect(r.so_nuvem.mostraSequencia).toBe(false);
    expect(r.so_nuvem.alertas).toEqual(['D2', 'D3']); expect(r.so_nuvem.faltas.G22).toEqual([ID.backup, ID.inventario]);
  });
  it('sem piloto, com mentoria: sem preparação e mentoria não aparece como ausência', () => {
    expect(r.sem_piloto.preparo).toBe(0); expect(r.sem_piloto.faltas.A11).not.toContain(ID.mentoria);
  });
  it('a ordem dos desafios não depende da ordem dos cliques', () => { expect(regras({ ...casos.demo, desafios: [...T].reverse() }).capitulos[3]).toBe('G21'); });
});
