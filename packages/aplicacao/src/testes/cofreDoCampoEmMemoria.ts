import {
  filaDepoisDoPacote,
  instanteDoAceite,
  pacoteMaisNovo,
  type ContextoDoPacote,
  type LancamentoDoCampo,
  type PacoteDoCampo,
} from '@central/dominio';
import {
  marcacaoDoResultado,
  type CofreDoCampo,
  type CorrecaoDoItem,
  type ItemDaFila,
  type MarcacaoDoItem,
} from '../campo/index.ts';
import type { FotosEmMemoria } from './fotosEmMemoria.ts';

function marcarItem(item: ItemDaFila, marcacoes: ReadonlyArray<MarcacaoDoItem>): ItemDaFila {
  const marcacao = marcacoes.find(({ id }) => id === item.lancamento.id);
  if (marcacao === undefined || (marcacao.de !== undefined && marcacao.de !== item.situacao)) return item;
  const { situacao, erro, enviadoEm, recusadoEm } = marcacao;
  return { ...item, situacao, erro, enviadoEm, ...(recusadoEm === undefined ? {} : { recusadoEm }) };
}

function criarOuvintes() {
  const ouvintes = new Set<() => void>();
  return {
    avisar: () => {
      for (const ouvinte of ouvintes) ouvinte();
      return Promise.resolve();
    },
    observar: (aoMudar: () => void) => {
      ouvintes.add(aoMudar);
      return () => {
        ouvintes.delete(aoMudar);
      };
    },
  };
}

function reabrirItem(item: ItemDaFila, id: string, correcao?: CorrecaoDoItem): ItemDaFila {
  return item.lancamento.id === id
    ? { ...item, ...correcao, situacao: 'aguardando_envio', erro: null, enviadoEm: null }
    : item;
}

function filaComPacote(
  fila: ReadonlyArray<ItemDaFila>,
  pacote: PacoteDoCampo,
  contexto: ContextoDoPacote,
): ReadonlyArray<ItemDaFila> {
  const { mudancas, retirar } = filaDepoisDoPacote(
    pacote,
    fila.filter(({ fazendaId }) => fazendaId === pacote.fazendaId),
    contexto,
  );
  const marcacoes = mudancas.map((mudanca) => ({ ...mudanca, erro: null }));
  return fila.filter(({ lancamento }) => !retirar.includes(lancamento.id)).map((item) => marcarItem(item, marcacoes));
}

function correcaoReligada(lancamento: LancamentoDoCampo, idAntigo: string, idNovo: string | null) {
  if (lancamento.tipo !== 'distribuicao') return null;
  const { corrigeLancamentoId, ...payload } = lancamento.payload;
  if (corrigeLancamentoId !== idAntigo) return null;
  return { ...lancamento, payload: idNovo === null ? payload : { ...payload, corrigeLancamentoId: idNovo } };
}

function semOItem(fila: ReadonlyArray<ItemDaFila>, idAntigo: string, idNovo: string | null): ReadonlyArray<ItemDaFila> {
  const erro = { codigo: 'lancamento_anterior_nao_encontrado', campo: 'corrigeLancamentoId' };
  return fila
    .filter(({ lancamento }) => lancamento.id !== idAntigo)
    .map((item) => {
      const soNoAparelho = ['aguardando_envio', 'recusado', 'rejeitado'].includes(item.situacao);
      const lancamento = soNoAparelho ? correcaoReligada(item.lancamento, idAntigo, idNovo) : null;
      if (lancamento === null) return item;
      return idNovo === null ? { ...item, lancamento, situacao: 'recusado', erro } : { ...item, lancamento };
    });
}

type EstadoDoCofre = {
  readonly pacotes: Map<string, PacoteDoCampo>;
  readonly lerFila: () => ReadonlyArray<ItemDaFila>;
  readonly mudar: (nova: ReadonlyArray<ItemDaFila>) => Promise<void>;
  readonly fotos: FotosEmMemoria | undefined;
};

function sincronizacaoEmMemoria({
  pacotes,
  lerFila,
  mudar,
  fotos,
}: EstadoDoCofre): Pick<CofreDoCampo, 'guardarPacote' | 'marcar' | 'marcarEnviados'> {
  const marcar: CofreDoCampo['marcar'] = (marcacoes) => mudar(lerFila().map((item) => marcarItem(item, marcacoes)));
  return {
    marcar,
    guardarPacote: (pacote, aceitosAntes = []) => {
      if (!pacoteMaisNovo(pacotes.get(pacote.fazendaId) ?? null, pacote)) return Promise.resolve();
      pacotes.set(pacote.fazendaId, pacote);
      const pendentes = (fotos?.fotos() ?? []).filter(({ situacao }) => situacao !== 'enviada');
      const comFoto = new Set(pendentes.map(({ eventoId }) => eventoId));
      const comFotoPendente = lerFila()
        .map(({ lancamento }) => lancamento)
        .filter(({ id, corrigeEventoId = id }) => comFoto.has(id) || comFoto.has(corrigeEventoId))
        .map(({ id }) => id);
      return mudar(filaComPacote(lerFila(), pacote, { aceitosAntes, comFotoPendente }));
    },
    marcarEnviados: (fazendaId, resultados, agora) => {
      const aceitoEm = instanteDoAceite(pacotes.get(fazendaId) ?? null, agora);
      return marcar(resultados.map((resultado) => marcacaoDoResultado(resultado, aceitoEm)));
    },
  };
}

export function criarCofreDoCampoEmMemoria(fotos?: FotosEmMemoria): CofreDoCampo {
  const pacotes = new Map<string, PacoteDoCampo>();
  let fila: ReadonlyArray<ItemDaFila> = [];
  const { avisar, observar } = criarOuvintes();
  const mudar = (nova: ReadonlyArray<ItemDaFila>) => {
    fila = nova;
    return avisar();
  };
  return {
    ...sincronizacaoEmMemoria({ pacotes, lerFila: () => fila, mudar, fotos }),
    lerPacote: (fazendaId) => Promise.resolve(pacotes.get(fazendaId) ?? null),
    lerFila: (fazendaId) => Promise.resolve(fila.filter((item) => item.fazendaId === fazendaId)),
    enfileirar: (item) => mudar([...fila, { ...item, ordem: fila.length + 1 }]),
    descartar: (id) => mudar(semOItem(fila, id, null)),
    reabrir: (id, correcao) => mudar(fila.map((item) => reabrirItem(item, id, correcao))),
    substituir: async (idAntigo, novo, fotoDoNovo) => {
      const antigo = fila.find(({ lancamento }) => lancamento.id === idAntigo);
      if (antigo === undefined) return false;
      fotos?.acompanhar(antigo.lancamento, fotoDoNovo);
      await mudar([...semOItem(fila, idAntigo, novo.lancamento.id), { ...novo, ordem: fila.length + 1 }]);
      return true;
    },
    observar,
  };
}
