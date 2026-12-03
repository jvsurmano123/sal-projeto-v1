import { esquemaDaLinhaDaConfiguracaoDaFazenda } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  ErroDeExemplo,
  PedidoDosAjustes,
  ResultadoDoComando,
} from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { AjustesDaFazenda, PreferenciasDaPessoa } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { perfilDaPessoa } from '../linhasDoConsultor.ts';
import { chamarFuncao } from '../nucleo/chamarFuncao.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { linhasDa, quemSou } from './consultasDaFazenda.ts';

const SEM_CONFIGURACAO: AjustesDaFazenda = { versao: 0, pesoDoSacoKg: null, capacidadeDoVeiculoKg: null };

export async function lerAjustes(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<AjustesDaFazenda, ErroDeExemplo>> {
  const lida = linhasDa(
    await cliente
      .from('configuracao_da_fazenda')
      .select('versao, peso_do_saco_kg, capacidade_do_veiculo_kg')
      .eq('fazenda_id', fazendaId),
  );
  if (!lida.ok) return lida;
  const registro = lida.valor[0];
  if (registro === undefined) return sucesso(SEM_CONFIGURACAO);
  const linha = esquemaDaLinhaDaConfiguracaoDaFazenda.safeParse(registro);
  if (!linha.success) return falha({ codigo: 'falha_no_servidor' });
  const { versao, pesoDoSacoKg, capacidadeDoVeiculoKg } = linha.data;
  return sucesso({ versao, pesoDoSacoKg, capacidadeDoVeiculoKg });
}

export async function salvarAjustes(cliente: ClienteSupabase, pedido: PedidoDosAjustes): ResultadoDoComando {
  const { chave, fazendaId, pesoDoSacoKg, capacidadeDoVeiculoKg } = pedido;
  const feito = await chamarFuncao(cliente, 'salvar-configuracao-fazenda', {
    chave,
    id: fazendaId,
    comando: { tipo: 'salvar', configuracao: { fazendaId, pesoDoSacoKg, capacidadeDoVeiculoKg } },
  });
  return feito.ok ? sucesso('gravado') : feito;
}

export async function lerPreferencias(
  cliente: ClienteSupabase,
): Promise<Resultado<PreferenciasDaPessoa, ErroDeExemplo>> {
  const eu = await quemSou(cliente);
  if (eu === null) return falha({ codigo: 'sem_sessao' });
  const usuario = await cliente.from('usuario').select('nome').eq('id', eu).maybeSingle();
  if (usuario.error !== null) return falha(falhaDaConsulta(usuario.status));
  return sucesso({ iniciais: perfilDaPessoa(usuario.data?.nome ?? '', []).iniciais, pendentes: null });
}
