import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { exigirPapel, type ContextoDoComando, type PapelNoComando, type RecusaDoComando } from './registro.ts';

export const PESO_MAXIMO_DO_SACO_KG = 100;
export const CAPACIDADE_MAXIMA_DO_VEICULO_KG = 100_000;

export const QUEM_CONFIGURA_A_FAZENDA: ReadonlyArray<PapelNoComando> = ['admin', 'consultor_responsavel'];

export type ConfiguracaoDaFazenda = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly pesoDoSacoKg: number | null;
  readonly capacidadeDoVeiculoKg: number | null;
};

export type ComandoDaConfiguracaoDaFazenda = {
  readonly tipo: 'salvar';
  readonly configuracao: Omit<ConfiguracaoDaFazenda, 'id' | 'versao'>;
};

export type RecusaDaConfiguracaoDaFazenda =
  | RecusaDoComando
  | { readonly codigo: 'configuracao_de_outra_fazenda' }
  | { readonly codigo: 'peso_do_saco_fora_da_faixa' }
  | { readonly codigo: 'capacidade_do_veiculo_fora_da_faixa' };

function foraDaFaixa(valor: number | null, maximo: number): boolean {
  return valor !== null && (valor <= 0 || valor > maximo);
}

function recusaDosValores(
  campos: ComandoDaConfiguracaoDaFazenda['configuracao'],
): RecusaDaConfiguracaoDaFazenda | null {
  if (foraDaFaixa(campos.pesoDoSacoKg, PESO_MAXIMO_DO_SACO_KG)) return { codigo: 'peso_do_saco_fora_da_faixa' };
  if (foraDaFaixa(campos.capacidadeDoVeiculoKg, CAPACIDADE_MAXIMA_DO_VEICULO_KG)) {
    return { codigo: 'capacidade_do_veiculo_fora_da_faixa' };
  }
  return null;
}

export function decidirConfiguracaoDaFazenda(
  atual: ConfiguracaoDaFazenda | null,
  comando: ComandoDaConfiguracaoDaFazenda,
  { autor }: ContextoDoComando,
): Resultado<ConfiguracaoDaFazenda, RecusaDaConfiguracaoDaFazenda> {
  const { fazendaId } = comando.configuracao;
  const papel = exigirPapel(autor, fazendaId, QUEM_CONFIGURA_A_FAZENDA);
  if (!papel.ok) return papel;
  if (atual !== null && atual.fazendaId !== fazendaId) return falha({ codigo: 'configuracao_de_outra_fazenda' });
  const recusa = recusaDosValores(comando.configuracao);
  if (recusa !== null) return falha(recusa);
  return sucesso({ ...comando.configuracao, id: fazendaId, versao: (atual?.versao ?? 0) + 1 });
}

export function sacosPorViagem(capacidadeDoVeiculoKg: number | null, pesoDoSacoKg: number | null): number | null {
  if (capacidadeDoVeiculoKg === null || pesoDoSacoKg === null) return null;
  if (capacidadeDoVeiculoKg <= 0 || pesoDoSacoKg <= 0) return null;
  return Math.floor(capacidadeDoVeiculoKg / pesoDoSacoKg);
}
