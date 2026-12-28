// Relatório dinâmico: fichas das opções, por id `categoria.chave`.
import type { ConteudoOpcao } from '../../tipos';
import { OPCOES_LETRAMENTO } from './letramento';
export const OPCOES: Record<string, ConteudoOpcao> = Object.fromEntries(OPCOES_LETRAMENTO.map(o => [o.id, o]));
