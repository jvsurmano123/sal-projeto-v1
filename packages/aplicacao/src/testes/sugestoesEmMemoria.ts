import { falha, sucesso, type EfeitosDoLancamento, type PacoteDoCampo } from '@central/dominio';
import type {
  DecisaoDaSugestaoNoBanco,
  MarcaDeSuspeita,
  RepositorioDasSugestoes,
  SugestaoParaDecidir,
} from '../sugestoes/index.ts';

export type RegistroDoLivroEmMemoria = {
  readonly id: string;
  readonly tipo: 'correcao' | 'anulacao';
  readonly sobre: string;
  readonly autorId: string;
  readonly sacos: number | null;
};

type SugestaoGuardada = SugestaoParaDecidir & { readonly versao: number; readonly motivo: string | null };

type EstadoDasSugestoes = {
  readonly pacote: Map<'atual', PacoteDoCampo>;
  readonly sugestoes: Map<string, SugestaoGuardada>;
  readonly livro: RegistroDoLivroEmMemoria[];
  readonly marcas: MarcaDeSuspeita[];
  readonly refazer: string[];
};

function trocarPeloId<T extends { readonly id: string }>(
  atuais: ReadonlyArray<T>,
  mudados: ReadonlyArray<Partial<T> & { readonly id: string }>,
): ReadonlyArray<T> {
  return atuais.map((atual) => ({ ...atual, ...mudados.find(({ id }) => id === atual.id) }));
}

function comEfeitos(pacote: PacoteDoCampo, efeitos: EfeitosDoLancamento | null): PacoteDoCampo {
  if (efeitos === null) return pacote;
  return {
    ...pacote,
    suplementos: trocarPeloId(pacote.suplementos, efeitos.suplementos),
    camadas: trocarPeloId(pacote.camadas, efeitos.camadas),
    sequencia: pacote.sequencia + 1,
  };
}

function pacoteDe(estado: EstadoDasSugestoes): PacoteDoCampo {
  const pacote = estado.pacote.get('atual');
  if (pacote === undefined) throw new Error('pacote em memória ausente');
  return pacote;
}

function aceitar(estado: EstadoDasSugestoes, decisao: DecisaoDaSugestaoNoBanco, sugestao: SugestaoParaDecidir) {
  const original = sugestao.lancamento;
  if (original === null) return;
  const anular = sugestao.regra === 'distribuicao_repetida';
  estado.livro.push({
    id: decisao.correcaoId,
    tipo: anular ? 'anulacao' : 'correcao',
    sobre: original.id,
    autorId: decisao.autorId,
    sacos: anular ? null : sugestao.sacosSugeridos,
  });
  estado.pacote.set('atual', comEfeitos(pacoteDe(estado), decisao.efeitos));
  fecharAsOutras(estado, sugestao, anular ? 0 : sugestao.sacosSugeridos);
}

function fecharAsOutras(estado: EstadoDasSugestoes, aceita: SugestaoParaDecidir, vigentes: number | null) {
  for (const outra of estado.sugestoes.values()) {
    if (outra.lancamento?.id !== aceita.lancamento?.id) continue;
    const aberta = outra.id !== aceita.id && (outra.situacao === 'aberta' || outra.situacao === 'sugerida');
    estado.sugestoes.set(outra.id, {
      ...outra,
      sacosVigentes: vigentes,
      ...(aberta
        ? { situacao: 'descartada' as const, motivo: 'Lançamento já corrigido por outra sugestão aceita' }
        : {}),
    });
  }
}

function deveRefazer(estado: EstadoDasSugestoes, decisao: DecisaoDaSugestaoNoBanco): boolean {
  if (decisao.decisao !== 'aceita') return false;
  if (decisao.sequencia !== pacoteDe(estado).sequencia) return true;
  return estado.refazer.splice(0, 1).length > 0;
}

function decidirEmMemoria(estado: EstadoDasSugestoes): RepositorioDasSugestoes['decidir'] {
  return (decisao) => {
    const sugestao = estado.sugestoes.get(decisao.sugestaoId);
    if (sugestao?.situacao !== 'sugerida') return Promise.resolve(falha({ codigo: 'sugestao_recusada_pelo_banco' }));
    if (deveRefazer(estado, decisao)) return Promise.resolve(sucesso('refazer' as const));
    if (decisao.decisao === 'aceita') aceitar(estado, decisao, sugestao);
    const versao = sugestao.versao + 1;
    const atual = estado.sugestoes.get(sugestao.id) ?? sugestao;
    estado.sugestoes.set(sugestao.id, { ...atual, situacao: decisao.decisao, motivo: decisao.motivo, versao });
    return Promise.resolve(sucesso({ id: sugestao.id, versao }));
  };
}

function repositorioEmMemoria(estado: EstadoDasSugestoes): RepositorioDasSugestoes {
  return {
    lerParaDecidir: (fazendaId, sugestaoId) => {
      const sugestao = estado.sugestoes.get(sugestaoId);
      return Promise.resolve(sucesso(sugestao?.fazendaId === fazendaId ? sugestao : null));
    },
    decidir: decidirEmMemoria(estado),
    enviarDoConsultor: (envio) => Promise.resolve(sucesso({ id: envio.sugestaoId ?? envio.eventoId ?? '', versao: 2 })),
    descartar: (descarte) => Promise.resolve(sucesso({ id: descarte.sugestaoId, versao: 2 })),
    marcar: (marca) => {
      estado.marcas.push(marca);
      return Promise.resolve(sucesso(true));
    },
  };
}

export function criarSugestoesEmMemoria(pacote: PacoteDoCampo, sugestoes: ReadonlyArray<SugestaoParaDecidir>) {
  const estado: EstadoDasSugestoes = {
    pacote: new Map([['atual', pacote]]),
    sugestoes: new Map(sugestoes.map((sugestao) => [sugestao.id, { ...sugestao, versao: 1, motivo: null }])),
    livro: [],
    marcas: [],
    refazer: [],
  };
  return {
    repositorio: repositorioEmMemoria(estado),
    lerPacote: (fazendaId: string) => {
      const atual = pacoteDe(estado);
      return Promise.resolve(sucesso(fazendaId === atual.fazendaId ? atual : null));
    },
    pacoteAtual: () => pacoteDe(estado),
    livro: () => [...estado.livro],
    marcas: () => [...estado.marcas],
    sugestao: (id: string) => estado.sugestoes.get(id),
    refazerUmaVez: () => {
      estado.refazer.push('refazer');
    },
  };
}
