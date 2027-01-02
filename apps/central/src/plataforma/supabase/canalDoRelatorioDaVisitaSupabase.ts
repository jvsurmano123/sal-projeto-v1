import type { CanalDoRelatorioDaVisita, FalhaDoPedidoDeGestao } from '@central/aplicacao';
import { esquemaDeRespostaDaFuncao, esquemaDoDocumentoEntregue } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { lerEntregaDoRelatorio } from './relatorioDaVisitaSupabase.ts';

const FUNCAO_DA_ENTREGA = 'entregar-documento';
const TIPO = 'relatorio_visita';
const BYTES_POR_PEDACO = 8192;
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoDocumentoEntregue);

type Dependencias = {
  readonly invocar: (
    cliente: ClienteSupabase,
    funcao: string,
    corpo: object,
  ) => Promise<Resultado<null, FalhaDoPedidoDeGestao>>;
  readonly enviar: (
    cliente: ClienteSupabase,
    funcao: string,
    corpo: object,
  ) => Promise<Resultado<null, FalhaDoPedidoDeGestao>>;
  readonly falhaDaChamada: (erro: unknown) => Promise<FalhaDoPedidoDeGestao>;
};

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (caractere) => caractere.charCodeAt(0));
}

export function base64DosBytes(bytes: Uint8Array): string {
  const pedacos = Array.from({ length: Math.ceil(bytes.length / BYTES_POR_PEDACO) }, (_, posicao) =>
    String.fromCharCode(...bytes.subarray(posicao * BYTES_POR_PEDACO, (posicao + 1) * BYTES_POR_PEDACO)),
  );
  return btoa(pedacos.join(''));
}

export function criarCanalDoRelatorioDaVisitaSupabase(
  cliente: ClienteSupabase,
  { enviar, invocar, falhaDaChamada }: Dependencias,
): CanalDoRelatorioDaVisita {
  const chamarEntrega = async (corpo: object) => {
    const chamada = await cliente.functions.invoke<unknown>(FUNCAO_DA_ENTREGA, {
      body: { ...corpo, tipo: TIPO, comentario: null },
    });
    if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
    const lida = esquemaDaResposta.safeParse(chamada.data);
    return lida.success && lida.data.ok ? sucesso(lida.data.dados) : falha({ codigo: 'falha_no_servidor' } as const);
  };
  return {
    enviarRelatorioDaVisita: (pedido) => enviar(cliente, 'registrar-visita', pedido),
    verPreviaDoRelatorio: async (chave) => {
      const feita = await chamarEntrega({ ...chave, modo: 'previa', entregaId: null });
      if (!feita.ok) return feita;
      if (feita.valor.modo !== 'previa') return falha({ codigo: 'falha_no_servidor' });
      return sucesso(bytesDoBase64(feita.valor.pdfEmBase64));
    },
    entregarRelatorioDaVisita: async (pedido) => {
      const feita = await chamarEntrega({ ...pedido, modo: 'entrega' });
      if (!feita.ok) return feita;
      const lida = await lerEntregaDoRelatorio(cliente, pedido.visitaId);
      if (lida.ok && lida.valor !== null) return sucesso(lida.valor);
      return falha({ codigo: 'falha_no_servidor' });
    },
    guardarFotoDoRelatorio: ({ jpeg, ...foto }) =>
      invocar(cliente, 'guardar-foto-do-relatorio', { ...foto, jpegBase64: base64DosBytes(jpeg) }),
  };
}
