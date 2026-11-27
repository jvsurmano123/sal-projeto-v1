/**
 * Campos de lote: opções, normalização e validação compartilhadas entre o
 * formulário de lote, o cadastro em massa e a criação pelo pasto.
 */
import { isLoteArquivado } from './arquivamento';

export const CATEGORIAS_ANIMAIS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'vaca', label: 'Vaca' },
  { value: 'novilha', label: 'Novilha' },
  { value: 'garrote', label: 'Garrote' },
  { value: 'touro', label: 'Touro' },
  { value: 'bezerro', label: 'Bezerro(a)' },
  { value: 'boi_magro', label: 'Boi Magro' },
  { value: 'boi', label: 'Boi' },
];

export const SEXOS_ANIMAIS: ReadonlyArray<{ value: 'macho' | 'femea'; label: string }> = [
  { value: 'macho', label: 'Macho' },
  { value: 'femea', label: 'Fêmea' },
];

/** Valor da opção "Nenhum" nos selects (o Radix não aceita value vazio). */
export const OPCAO_NENHUM = 'none';

/** Converte a escolha de um select de id (vazio ou "Nenhum") para o uuid ou `null`. */
export function idOuNulo(valor: string | null | undefined): string | null {
  if (valor == null) return null;
  const v = valor.trim();
  if (!v || v === OPCAO_NENHUM) return null;
  return v;
}

/** Texto opcional: vazio vira `null` (para o banco limpar o campo). */
export function textoOuNulo(valor: string | null | undefined): string | null {
  const v = (valor ?? '').trim();
  return v ? v : null;
}

/**
 * Lê um peso digitado (aceita vírgula ou ponto como separador decimal).
 * Vazio ou inválido vira `null`; negativo também.
 */
export function lerPeso(valor: string | number | null | undefined): number | null {
  if (valor == null) return null;
  if (typeof valor === 'number') return Number.isFinite(valor) && valor >= 0 ? valor : null;
  const v = valor.trim().replace(',', '.');
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Nome comparável: sem espaços sobrando, sem acento e sem diferença de caixa. */
export function normalizarNomeLote(nome: string | null | undefined): string {
  return (nome ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('pt-BR');
}

interface LoteComNome {
  id: string;
  name: string;
  arquivado_em?: string | null;
}

/** Lote ativo da fazenda com o mesmo nome (ignorando o próprio lote em edição). */
export function loteAtivoComMesmoNome<T extends LoteComNome>(
  lotes: readonly T[] | null | undefined,
  nome: string,
  ignorarId?: string | null,
): T | undefined {
  const alvo = normalizarNomeLote(nome);
  if (!alvo) return undefined;
  return (lotes ?? []).find(
    (l) => l.id !== ignorarId && !isLoteArquivado(l) && normalizarNomeLote(l.name) === alvo,
  );
}

export interface CamposObrigatoriosLote {
  name: string;
  pasture_id: string | null | undefined;
  animal_category: string | null | undefined;
  animal_sex: string | null | undefined;
  average_weight_kg: number | null | undefined;
}

/**
 * Valida os campos obrigatórios na criação de um lote.
 * Devolve a primeira mensagem de erro, ou `null` se estiver tudo certo.
 */
export function validarNovoLote(campos: CamposObrigatoriosLote): string | null {
  if (!campos.name.trim()) return 'Informe o nome do lote.';
  if (!idOuNulo(campos.pasture_id)) return 'Escolha o pasto do lote.';
  if (!campos.animal_category) return 'Escolha a categoria dos animais.';
  if (!campos.animal_sex) return 'Escolha o sexo dos animais.';
  if (campos.average_weight_kg == null || !(campos.average_weight_kg > 0)) {
    return 'Informe o peso médio (kg).';
  }
  return null;
}
