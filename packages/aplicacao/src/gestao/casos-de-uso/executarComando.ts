import { falha, sucesso, type ContextoDoComando, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { FalhaDaGravacaoDaGestao, RepositorioDaGestao } from '../portas.ts';

type Registro = { readonly id: string; readonly versao: number };

export type PedidoDeComando<C> = {
  readonly chave: string;
  readonly id: string;
  readonly autor: UsuarioParaAutorizar;
  readonly comando: C;
};

export type DependenciasDoComando<T, C, E> = {
  readonly repositorio: RepositorioDaGestao<T>;
  readonly decidir: (atual: T | null, comando: C, contexto: ContextoDoComando) => Resultado<T, E>;
  readonly relogio: Relogio;
};

export type RegistroGravado = { readonly id: string; readonly versao: number };

export type ErroDoIdDoComando = { readonly codigo: 'id_do_registro_nao_confere' };

export function criarExecutarComando<T extends Registro, C extends object, E>(
  dependencias: DependenciasDoComando<T, C, E>,
) {
  const { repositorio, decidir, relogio } = dependencias;
  return async (
    pedido: PedidoDeComando<C>,
  ): Promise<Resultado<RegistroGravado, E | FalhaDaGravacaoDaGestao | ErroDoIdDoComando>> => {
    const { chave, id, autor, comando } = pedido;
    const [lido, anterior] = await Promise.all([repositorio.ler(id), repositorio.jaGravou(chave)]);
    if (!lido.ok) return lido;
    if (!anterior.ok) return anterior;
    const atual = lido.valor;
    const gravar = async (registro: T, versaoEsperada: number) => {
      const gravado = await repositorio.guardar({ chave, autorId: autor.id, versaoEsperada, comando, registro });
      return gravado.ok ? sucesso({ id, versao: registro.versao }) : gravado;
    };
    if (anterior.valor === 'ja_gravou' && atual !== null) return gravar(atual, atual.versao);
    const decidido = decidir(atual, comando, { autor, agora: new Date(relogio.agora()).toISOString() });
    if (!decidido.ok) return decidido;
    const registro = decidido.valor;
    return registro.id === id ? gravar(registro, registro.versao - 1) : falha({ codigo: 'id_do_registro_nao_confere' });
  };
}
