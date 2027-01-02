import type { CanalDoRelatorioDaVisita, EnvioDaGestao } from '@central/aplicacao';
import { falha, type ComandoDoRelatorio } from '@central/dominio';

const TENTATIVAS = 5;

type Pedido<C> = { readonly chave: string; readonly id: string; readonly comando: C };

export function comNovaTentativa<C>(canal: (pedido: Pedido<C>) => EnvioDaGestao, novoId: () => string) {
  return async (pedido: Pedido<C>): EnvioDaGestao => {
    for (let tentativa = 1; tentativa < TENTATIVAS; tentativa += 1) {
      const chave = tentativa === 1 ? pedido.chave : novoId();
      const enviado = await canal({ ...pedido, chave });
      if (enviado.ok || enviado.erro.codigo !== 'registro_desatualizado') return enviado;
    }
    return falha({ codigo: 'registro_desatualizado' });
  };
}

export type EnviarNoRelatorio = (comando: ComandoDoRelatorio) => EnvioDaGestao;

export function criarEnvioDoRelatorio(dependencias: {
  readonly canal: CanalDoRelatorioDaVisita['enviarRelatorioDaVisita'];
  readonly novoId: () => string;
  readonly visitaId: string;
}): EnviarNoRelatorio {
  const { canal, novoId, visitaId } = dependencias;
  const chaves = new Map<string, string>();
  const fila: { ultimo: Promise<unknown> } = { ultimo: Promise.resolve() };
  const enviar = comNovaTentativa(canal, novoId);
  const enviarUm = async (comando: ComandoDoRelatorio) => {
    const conteudo = JSON.stringify(comando);
    const chave = chaves.get(conteudo) ?? novoId();
    chaves.set(conteudo, chave);
    const enviado = await enviar({ chave, id: visitaId, comando });
    if (enviado.ok || enviado.erro.codigo !== 'sem_conexao') chaves.delete(conteudo);
    return enviado;
  };
  return (comando) => {
    const enviado = fila.ultimo.then(() => enviarUm(comando));
    fila.ultimo = enviado;
    return enviado;
  };
}
