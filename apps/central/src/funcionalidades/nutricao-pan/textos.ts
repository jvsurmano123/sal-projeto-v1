import type { CategoriaAnimal } from '@central/dominio';

export const NOMES_DAS_CATEGORIAS: Readonly<Record<CategoriaAnimal, string>> = {
  bezerro_mamando: 'Bezerro mamando',
  bezerra_mamando: 'Bezerra mamando',
  bezerro_desmamado: 'Bezerro desmamado',
  bezerra_desmamada: 'Bezerra desmamada',
  garrote: 'Garrote',
  tourinho: 'Tourinho',
  novilha: 'Novilha',
  boi_magro: 'Boi magro',
  novilha_erada: 'Novilha erada',
  boi_terminacao: 'Boi de terminação',
  vaca_solteira: 'Vaca solteira',
  vaca_prenhe: 'Vaca prenhe',
  vaca_com_cria: 'Vaca com cria',
  primipara: 'Primípara',
  vaca_descarte: 'Vaca de descarte',
  touro: 'Touro',
  touro_descarte: 'Touro de descarte',
  rufiao: 'Rufião',
};

export const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const NOMES_CURTOS_DOS_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const MIL = 1000;
const DEZ_MIL = 10_000;

export function nomeDoMes(mes: number): string {
  return NOMES_CURTOS_DOS_MESES[mes - 1] ?? String(mes);
}

export function formatarInteiro(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}

export function formatarQuilos(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatarCentavos(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatarReais(valor: number): string {
  return `R$ ${formatarCentavos(valor)}`;
}

export function formatarReaisResumido(valor: number): string {
  if (Math.abs(valor) < DEZ_MIL) return formatarReais(valor);
  return `R$ ${formatarQuilos(valor / MIL)} mil`;
}

export function formatarDiferenca(valor: number, formatar: (absoluto: number) => string): string {
  if (valor === 0) return '=';
  return `${valor > 0 ? '+' : '−'}${formatar(Math.abs(valor))}`;
}

export function formatarReaisPorKg(valor: number): string {
  return `R$ ${formatarCentavos(valor)}/kg`;
}

const CONFLITOS = new Set(['rascunho_desatualizado', 'versao_desatualizada', 'documento_travado']);

export function mensagemDaFalha(codigo: string): string {
  if (CONFLITOS.has(codigo))
    return 'Outra pessoa alterou este PAN enquanto você editava. Recarregue a página para ver a versão nova; nada foi sobrescrito.';
  if (codigo === 'sem_conexao') return 'Sem sinal: a alteração não foi salva. Confira a conexão e tente de novo.';
  if (codigo === 'sem_sessao') return 'Sua sessão terminou. Entre de novo para continuar.';
  if (codigo === 'pan_ja_existe') return 'Este PAN já foi criado em outra aba. Recarregue a página.';
  if (codigo === 'so_no_primeiro_pan_da_fazenda')
    return 'Preencher com o uso atual só vale no primeiro PAN da fazenda.';
  if (codigo === 'suplemento_sem_consumo_de_referencia')
    return 'Este suplemento não tem consumo de referência na fórmula. Cadastre a referência no catálogo.';
  if (codigo === 'celulas_vazias_com_cabecas')
    return 'Ainda há célula sem plano. Resolva as pendências e publique de novo.';
  return 'O servidor não respondeu. Tente de novo em alguns minutos.';
}

export function formatarDiaCurto(dia: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}
