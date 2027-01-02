import {
  decidirVisita,
  erroDasMedidas,
  falha,
  roteiroDaVisita,
  roteiroRespondido,
  sucesso,
  type ComandoDaVisita,
  type ComandoDoRelatorio,
  type ContextoDoComando,
  type ErroDaMedida,
  type ItemDoRoteiro,
  type MedidaRespondida,
  type RecusaDaVisita,
  type Resultado,
  type RoteiroPublicado,
  type Visita,
} from '@central/dominio';
import type { Leitura, Relogio } from '../../compartilhado/portas.ts';
import {
  criarExecutarComando,
  type ErroDoIdDoComando,
  type PedidoDeComando,
  type RegistroGravado,
} from '../../gestao/casos-de-uso/executarComando.ts';
import {
  criarExecutarRelatorioDaVisita,
  type ErroDoComandoDoRelatorio,
} from '../../gestao/casos-de-uso/executarRelatorioDaVisita.ts';
import type { FalhaDaGravacaoDaGestao, RepositorioDaGestao } from '../../gestao/portas.ts';
import type { RepositorioDoRelatorioDaVisita } from '../../gestao/portasDoRelatorioDaVisita.ts';

export type ComandoNaVisitaOuNoRelatorio = ComandoDaVisita | ComandoDoRelatorio;

export type MedidaRecusada = ErroDaMedida & { readonly campo: string };

export type ErroDeRegistrarNaVisita =
  RecusaDaVisita | MedidaRecusada | ErroDoComandoDoRelatorio | FalhaDaGravacaoDaGestao | ErroDoIdDoComando;

export type DependenciasDeRegistrarNaVisita = {
  readonly visitas: RepositorioDaGestao<Visita>;
  readonly relatorios: RepositorioDoRelatorioDaVisita;
  readonly lerRoteiros: () => Leitura<ReadonlyArray<RoteiroPublicado>>;
  readonly relogio: Relogio;
};

type Gravado = Promise<Resultado<RegistroGravado, ErroDeRegistrarNaVisita>>;
type ItemMedido = { readonly itemId: string; readonly medidas: ReadonlyArray<MedidaRespondida> };

function medidasDoItem({ doCelular, medidas }: ItemDoRoteiro): ReadonlyArray<ItemMedido> {
  return doCelular === undefined || medidas === undefined ? [] : [{ itemId: doCelular.itemId, medidas }];
}

function medidasNovas(atual: Visita | null, comando: ComandoDaVisita): ReadonlyArray<ItemMedido> {
  if (comando.tipo === 'responder_itens') return comando.respostas;
  if (comando.tipo !== 'salvar_roteiro') return [];
  const guardadas = new Set((atual?.roteiro ?? []).flatMap(medidasDoItem).map((item) => JSON.stringify(item)));
  return comando.roteiro.flatMap(medidasDoItem).filter((item) => !guardadas.has(JSON.stringify(item)));
}

function conferirMedidas(
  itens: ReadonlyArray<ItemMedido>,
  roteiro: RoteiroPublicado | null,
): Resultado<null, MedidaRecusada> {
  const { perguntas } = roteiroRespondido([], roteiro);
  for (const { itemId, medidas } of itens) {
    const medida = perguntas.find((pergunta) => pergunta.itemId === itemId)?.medida ?? null;
    const erro = erroDasMedidas(medida, medidas);
    if (erro !== null) return falha({ ...erro, campo: itemId });
  }
  return sucesso(null);
}

function decidirComRoteiro(publicados: ReadonlyArray<RoteiroPublicado>) {
  return (
    atual: Visita | null,
    comando: ComandoDaVisita,
    contexto: ContextoDoComando,
  ): Resultado<Visita, RecusaDaVisita | MedidaRecusada> => {
    const decidida = decidirVisita(atual, comando, contexto);
    if (!decidida.ok) return decidida;
    const roteiro = roteiroDaVisita(decidida.valor, publicados, Date.parse(contexto.agora));
    if (comando.tipo === 'fazer_checkin')
      return sucesso({ ...decidida.valor, roteiroVersaoId: atual?.roteiroVersaoId ?? roteiro?.versaoId ?? null });
    const conferidas = conferirMedidas(medidasNovas(atual, comando), roteiro);
    return conferidas.ok ? decidida : conferidas;
  };
}

function usaORoteiro({ tipo }: ComandoDaVisita): boolean {
  return tipo === 'fazer_checkin' || tipo === 'responder_itens' || tipo === 'salvar_roteiro';
}

async function executarNaVisita(
  { visitas, lerRoteiros, relogio }: DependenciasDeRegistrarNaVisita,
  pedido: PedidoDeComando<ComandoDaVisita>,
): Gravado {
  const publicados = usaORoteiro(pedido.comando) ? await lerRoteiros() : sucesso([]);
  if (!publicados.ok) return publicados;
  const executar = criarExecutarComando({
    repositorio: visitas,
    decidir: decidirComRoteiro(publicados.valor),
    relogio,
  });
  return executar(pedido);
}

export function criarRegistrarNaVisita(dependencias: DependenciasDeRegistrarNaVisita) {
  const executarRelatorio = criarExecutarRelatorioDaVisita({
    repositorio: dependencias.relatorios,
    relogio: dependencias.relogio,
  });
  return async ({ comando, ...pedido }: PedidoDeComando<ComandoNaVisitaOuNoRelatorio>): Gravado => {
    if (comando.tipo === 'salvar_resumo' || comando.tipo === 'escolher_fotos')
      return executarRelatorio({ ...pedido, comando });
    return executarNaVisita(dependencias, { ...pedido, comando });
  };
}
