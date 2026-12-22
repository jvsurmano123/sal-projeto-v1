import {
  marcacaoDoResultado,
  type CofreDoCampo,
  type FotoPendente,
  type MarcacaoDoItem,
  type NovoItemDaFila,
  type ResultadoDoEnvio,
} from '@central/aplicacao';
import {
  filaDepoisDoPacote,
  instanteDoAceite,
  pacoteMaisNovo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
} from '@central/dominio';
import { liveQuery } from 'dexie';
import type { BancoDoAparelho, LinhaDaFila } from './bancoDoAparelho.ts';

async function enfileirarUmaVez(banco: BancoDoAparelho, item: NovoItemDaFila): Promise<void> {
  await banco.transaction('rw', banco.fila, async () => {
    const id = item.lancamento.id;
    if ((await banco.fila.get(id)) !== undefined) return;
    const ultima = await banco.fila.orderBy('ordem').last();
    await banco.fila.add({ ...item, id, ordem: (ultima?.ordem ?? 0) + 1 });
  });
}

const ERRO_SEM_O_ORIGINAL = { codigo: 'lancamento_anterior_nao_encontrado', campo: 'corrigeLancamentoId' } as const;

function correcaoReligada(
  lancamento: LancamentoDoCampo,
  idAntigo: string,
  idNovo: string | null,
): LancamentoDoCampo | null {
  if (lancamento.tipo !== 'distribuicao') return null;
  const { corrigeLancamentoId, ...payload } = lancamento.payload;
  if (corrigeLancamentoId !== idAntigo) return null;
  return { ...lancamento, payload: idNovo === null ? payload : { ...payload, corrigeLancamentoId: idNovo } };
}

async function correcoesNoAparelho(banco: BancoDoAparelho, antigo: LinhaDaFila, idNovo: string | null) {
  const fila = await lerFila(banco, antigo.fazendaId);
  return fila.flatMap(({ id, situacao, lancamento }) => {
    const religado = correcaoReligada(lancamento, antigo.id, idNovo);
    const soNoAparelho = situacao === 'aguardando_envio' || situacao === 'recusado' || situacao === 'rejeitado';
    return religado !== null && soNoAparelho ? [{ id, lancamento: religado }] : [];
  });
}

async function descartarItem(banco: BancoDoAparelho, id: string): Promise<void> {
  await banco.transaction('rw', banco.fila, async () => {
    const antigo = await banco.fila.get(id);
    if (antigo === undefined) return;
    for (const { id: dependente, lancamento } of await correcoesNoAparelho(banco, antigo, null)) {
      await banco.fila.update(dependente, {
        lancamento,
        situacao: 'recusado',
        erro: ERRO_SEM_O_ORIGINAL,
        enviadoEm: null,
      });
    }
    await banco.fila.delete(id);
  });
}

async function levarCorrecoes(banco: BancoDoAparelho, antigo: LinhaDaFila, idNovo: string): Promise<void> {
  const ultima = (await banco.fila.orderBy('ordem').last())?.ordem ?? 0;
  for (const [posicao, { id, lancamento }] of (await correcoesNoAparelho(banco, antigo, idNovo)).entries()) {
    await banco.fila.update(id, { lancamento, ordem: ultima + posicao + 1 });
  }
}

async function fotosDoSubstituido(banco: BancoDoAparelho, { id, lancamento }: LinhaDaFila): Promise<FotoPendente[]> {
  const fotos = await banco.fotos.where('eventoId').equals(id).toArray();
  if (lancamento.corrigeEventoId === undefined) return fotos;
  const deAntes = await banco.fotos.where('eventoId').equals(lancamento.corrigeEventoId).toArray();
  return [...fotos, ...deAntes.filter(({ situacao }) => situacao !== 'enviada')];
}

type Substituicao = {
  readonly idAntigo: string;
  readonly novo: NovoItemDaFila;
  readonly fotoDoNovo: (foto: FotoPendente) => FotoPendente;
};

async function substituirItem(banco: BancoDoAparelho, { idAntigo, novo, fotoDoNovo }: Substituicao): Promise<boolean> {
  return banco.transaction('rw', banco.fila, banco.fotos, async () => {
    const antigo = await banco.fila.get(idAntigo);
    if (antigo === undefined) return false;
    const id = novo.lancamento.id;
    if ((await banco.fila.get(id)) === undefined) {
      const ultima = await banco.fila.orderBy('ordem').last();
      await banco.fila.add({ ...novo, id, ordem: (ultima?.ordem ?? 0) + 1 });
    }
    await levarCorrecoes(banco, antigo, id);
    const fotos = await fotosDoSubstituido(banco, antigo);
    await banco.fotos.bulkAdd(fotos.map(fotoDoNovo));
    await banco.fotos.bulkDelete(fotos.filter(({ situacao }) => situacao !== 'enviada').map((foto) => foto.id));
    await banco.fila.delete(idAntigo);
    return true;
  });
}

async function marcarItens(banco: BancoDoAparelho, marcacoes: ReadonlyArray<MarcacaoDoItem>): Promise<void> {
  if (marcacoes.length === 0) return;
  await banco.transaction('rw', banco.fila, async () => {
    for (const { id, de, ...marcacao } of marcacoes) {
      if (de !== undefined && (await banco.fila.get(id))?.situacao !== de) continue;
      await banco.fila.update(id, marcacao);
    }
  });
}

function lerFila(banco: BancoDoAparelho, fazendaId: string): Promise<LinhaDaFila[]> {
  return banco.fila.where('[fazendaId+ordem]').between([fazendaId, 0], [fazendaId, Infinity]).toArray();
}

async function comFotoPendente(banco: BancoDoAparelho, linhas: ReadonlyArray<LinhaDaFila>): Promise<string[]> {
  if (linhas.length === 0) return [];
  const eventosDaLinha = ({ id, lancamento: { corrigeEventoId } }: LinhaDaFila) =>
    corrigeEventoId === undefined ? [id] : [id, corrigeEventoId];
  const fotos = await banco.fotos.where('eventoId').anyOf(linhas.flatMap(eventosDaLinha)).toArray();
  const pendentes = new Set(fotos.filter(({ situacao }) => situacao !== 'enviada').map(({ eventoId }) => eventoId));
  return linhas.filter((linha) => eventosDaLinha(linha).some((evento) => pendentes.has(evento))).map(({ id }) => id);
}

async function guardarPacoteEConferirFila(
  banco: BancoDoAparelho,
  pacote: PacoteDoCampo,
  aceitosAntes: ReadonlyArray<string>,
): Promise<void> {
  await banco.transaction('rw', banco.pacotes, banco.fila, banco.fotos, async () => {
    if (!pacoteMaisNovo((await banco.pacotes.get(pacote.fazendaId)) ?? null, pacote)) return;
    await banco.pacotes.put(pacote);
    const fila = await lerFila(banco, pacote.fazendaId);
    const candidatos = new Set(filaDepoisDoPacote(pacote, fila, { aceitosAntes, comFotoPendente: [] }).retirar);
    const linhas = fila.filter(({ id }) => candidatos.has(id));
    const contexto = { aceitosAntes, comFotoPendente: await comFotoPendente(banco, linhas) };
    const { mudancas, retirar } = filaDepoisDoPacote(pacote, fila, contexto);
    for (const { id, ...mudanca } of mudancas) await banco.fila.update(id, { ...mudanca, erro: null });
    await banco.fila.bulkDelete([...retirar]);
  });
}

async function marcarOsEnviados(banco: BancoDoAparelho, { fazendaId, resultados, agora }: Remessa): Promise<void> {
  await banco.transaction('rw', banco.pacotes, banco.fila, async () => {
    const aceitoEm = instanteDoAceite((await banco.pacotes.get(fazendaId)) ?? null, agora);
    await marcarItens(
      banco,
      resultados.map((resultado) => marcacaoDoResultado(resultado, aceitoEm)),
    );
  });
}

type Remessa = {
  readonly fazendaId: string;
  readonly resultados: ReadonlyArray<ResultadoDoEnvio>;
  readonly agora: string;
};

export function criarCofreDoCampoDexie(banco: BancoDoAparelho): CofreDoCampo {
  return {
    lerPacote: async (fazendaId) => (await banco.pacotes.get(fazendaId)) ?? null,
    guardarPacote: (pacote, aceitosAntes = []) => guardarPacoteEConferirFila(banco, pacote, aceitosAntes),
    lerFila: (fazendaId) => lerFila(banco, fazendaId),
    enfileirar: (item) => enfileirarUmaVez(banco, item),
    marcar: (marcacoes) => marcarItens(banco, marcacoes),
    marcarEnviados: (fazendaId, resultados, agora) => marcarOsEnviados(banco, { fazendaId, resultados, agora }),
    descartar: (id) => descartarItem(banco, id),
    reabrir: async (id, correcao) => {
      await banco.fila.update(id, { ...correcao, situacao: 'aguardando_envio', erro: null, enviadoEm: null });
    },
    substituir: (idAntigo, novo, fotoDoNovo) => substituirItem(banco, { idAntigo, novo, fotoDoNovo }),
    observar: (aoMudar) => {
      const assinatura = liveQuery(async () => {
        const [pacotes, fila] = await Promise.all([banco.pacotes.toCollection().primaryKeys(), banco.fila.toArray()]);
        return { pacotes, fila };
      }).subscribe({
        next: () => {
          aoMudar();
        },
      });
      return () => {
        assinatura.unsubscribe();
      };
    },
  };
}
