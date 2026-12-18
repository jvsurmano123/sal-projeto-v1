import {
  esquemaDaChamadaDoAgente,
  esquemaDaFazendaDoAgente,
  esquemaDaLinhaDaBuscaNaCentral,
  type BuscarPeloAgente,
} from '@central/contratos';
import { ErroInterno } from '@central/dominio';
import { z } from 'zod';
import type { DiarioDoAgente, LeiturasDoAgente, VinculoDaSessaoDoAgente } from '../agente.ts';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarBancoDoAgente } from './bancoDoAgente.ts';
import { criarClienteDoUsuario, type ClienteDoServidor } from './clienteDoServidor.ts';

type AmbienteDoUsuario = Pick<AmbienteDoServidor, 'urlDoSupabase' | 'chaveAnonima'>;

function linhasValidas<T extends z.ZodType>(esquema: T, bruto: unknown, origem: string): Array<z.output<T>> {
  const lidas = z.array(esquema).safeParse(bruto);
  if (!lidas.success) throw new ErroInterno(`${origem}: resposta do banco fora do contrato`);
  return lidas.data;
}

export function criarVinculoDaSessaoDoAgenteSupabase(ambiente: AmbienteDoUsuario): VinculoDaSessaoDoAgente {
  return async (token) => {
    const { data, error } = await criarClienteDoUsuario(ambiente, token).rpc('vincular_sessao_do_agente');
    if (error !== null) throw new ErroInterno(`falha ao vincular a sessão do agente: ${error.code}`);
    return data;
  };
}

export function criarDiarioDoAgenteSupabase(cliente: ClienteDoServidor): DiarioDoAgente {
  return async (chamada) => {
    const valida = esquemaDaChamadaDoAgente.parse(chamada);
    const { error } = await cliente.from('chamada_de_agente').insert({
      usuario_id: valida.usuarioId,
      cliente_oauth_id: valida.clienteOauthId,
      sessao_id: valida.sessaoId,
      ferramenta: valida.ferramenta,
      fazenda_id: valida.fazendaId,
      requisicao_id: valida.requisicaoId,
      resultado: valida.resultado,
    });
    if (error !== null) throw new ErroInterno(`falha ao registrar a chamada do agente: ${error.code}`);
  };
}

async function buscar(cliente: ClienteDoServidor, pedido: BuscarPeloAgente) {
  const argumentos = { p_termo: pedido.termo, p_tipos: [...pedido.tipos], p_limite: pedido.limite, p_deslocamento: 0 };
  const { data, error } = await cliente.rpc(
    'buscar_na_central',
    pedido.fazendaId === undefined ? argumentos : { ...argumentos, p_fazenda_id: pedido.fazendaId },
  );
  if (error !== null) throw new ErroInterno(`falha na busca do agente: ${error.code}`);
  return linhasValidas(esquemaDaLinhaDaBuscaNaCentral, data, 'busca do agente');
}

export function criarLeiturasDoAgenteSupabase(ambiente: AmbienteDoServidor): LeiturasDoAgente {
  return {
    ...criarBancoDoAgente(ambiente),
    minhasFazendas: async (token) => {
      const { data, error } = await criarClienteDoUsuario(ambiente, token)
        .from('fazenda')
        .select('id, nome, municipio, uf, ativa, cliente_id, cliente(nome)')
        .order('nome');
      if (error !== null) throw new ErroInterno(`falha ao ler as fazendas do agente: ${error.code}`);
      return linhasValidas(esquemaDaFazendaDoAgente, data, 'fazendas do agente');
    },
    buscar: (token, pedido) => buscar(criarClienteDoUsuario(ambiente, token), pedido),
  };
}
