import { ErroInterno, falha, sucesso } from '@central/dominio';
import type { ServidorDoEstoqueDaFazenda } from '../estoqueDaFazenda.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../resposta.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';

type ErroDoBanco = { readonly code: string; readonly message: string };

const NAO_ENCONTRADO = 'P0002';
const UNICIDADE = '23505';
const RECUSAS_DO_ESTOQUE = ['catalogo_sem_o_insumo', 'entrada_sem_preco_pendente'] as const;

export function falhaDoEstoqueNoBanco(erro: ErroDoBanco, acao: string): FalhaNaFuncao {
  if (erro.code === NAO_ENCONTRADO) {
    const recusa = RECUSAS_DO_ESTOQUE.find((codigo) => erro.message.includes(codigo));
    if (recusa !== undefined) return falhaNaFuncao('regra', { codigo: recusa });
  }
  if (erro.code === UNICIDADE) return falhaNaFuncao('regra', { codigo: 'insumo_ja_cadastrado' });
  throw new ErroInterno(`falha ao ${acao}: ${erro.code}`);
}

export function criarEstoqueDaFazendaSupabase(
  cliente: ClienteDoServidor,
): Omit<ServidorDoEstoqueDaFazenda, 'lerUsuarioParaAutorizar'> {
  return {
    criarInsumoDoCatalogo: async (pedido) => {
      const criado = await cliente.rpc('criar_insumo_da_fazenda_do_catalogo', {
        p_fazenda_id: pedido.fazendaId,
        p_codigo: pedido.codigo,
        p_autor_id: pedido.autorId,
      });
      if (criado.error !== null) return falha(falhaDoEstoqueNoBanco(criado.error, 'criar o insumo da fazenda'));
      if (typeof criado.data !== 'string') throw new ErroInterno('insumo criado sem o id');
      return sucesso(criado.data);
    },
    completarPrecoDaEntrada: async (pedido) => {
      const completado = await cliente.rpc('completar_preco_da_entrada', {
        p_fazenda_id: pedido.fazendaId,
        p_entrada_evento_id: pedido.entradaEventoId,
        p_preco_kg: pedido.precoKg,
        p_autor_id: pedido.autorId,
      });
      if (completado.error !== null) {
        return falha(falhaDoEstoqueNoBanco(completado.error, 'completar o preço da entrada'));
      }
      return sucesso(null);
    },
  };
}

export function comporEstoqueDaFazenda(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoEstoqueDaFazenda {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    ...criarEstoqueDaFazendaSupabase(cliente),
  };
}
