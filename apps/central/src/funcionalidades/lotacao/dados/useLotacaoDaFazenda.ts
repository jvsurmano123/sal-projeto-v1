import { REVISAO_DE_DOCUMENTO_NOVO, type DocumentoDaLotacao, type LotacaoParaATela } from '@central/aplicacao';
import { autorizar, type RecomendacaoDaLotacao, type UsuarioParaAutorizar } from '@central/dominio';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type LotacaoNasEpocas = { readonly aguas: LotacaoParaATela; readonly seca: LotacaoParaATela };

export type PermissoesNaLotacao = { readonly editar: boolean; readonly publicar: boolean };

export type LotacaoCarregada = {
  readonly usuario: UsuarioParaAutorizar;
  readonly epocas: LotacaoNasEpocas;
  readonly documento: DocumentoDaLotacao;
  readonly permissoes: PermissoesNaLotacao;
};

export type LeituraDaLotacao =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'sem_permissao' }
  | { readonly tipo: 'falhou'; readonly codigo: string }
  | { readonly tipo: 'pronta'; readonly lotacao: LotacaoCarregada };

export type ResultadoDaAcao = { readonly ok: true } | { readonly ok: false; readonly codigo: string };

type CasosDeUso = ReturnType<typeof useCasosDeUso>;

const RECUSAS = new Set(['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil', 'retiro_fora_do_escopo']);

function falhou(codigo: string): LeituraDaLotacao {
  return RECUSAS.has(codigo) ? { tipo: 'sem_permissao' } : { tipo: 'falhou', codigo };
}

function permissoesDo(usuario: UsuarioParaAutorizar, fazendaId: string): PermissoesNaLotacao {
  const fazenda = { id: fazendaId };
  return {
    editar: autorizar(usuario, { tipo: 'editar_lotacao' }, fazenda).ok,
    publicar: autorizar(usuario, { tipo: 'publicar_lotacao' }, fazenda).ok,
  };
}

async function lerLotacao(casos: CasosDeUso, fazendaId: string): Promise<LeituraDaLotacao> {
  const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
  if (!usuario.ok) return falhou(usuario.erro.codigo);
  const pedido = { usuario: usuario.valor, fazendaId };
  const [aguas, seca, documento] = await Promise.all([
    casos.consultarLotacao({ ...pedido, epoca: 'aguas' }),
    casos.consultarLotacao({ ...pedido, epoca: 'seca' }),
    casos.abrirDocumentoDaLotacao(pedido),
  ]);
  if (!aguas.ok) return falhou(aguas.erro.codigo);
  if (!seca.ok) return falhou(seca.erro.codigo);
  if (!documento.ok) return falhou(documento.erro.codigo);
  return {
    tipo: 'pronta',
    lotacao: {
      usuario: usuario.valor,
      epocas: { aguas: aguas.valor, seca: seca.valor },
      documento: documento.valor,
      permissoes: permissoesDo(usuario.valor, fazendaId),
    },
  };
}

function useLeituraDaLotacao(fazendaId: string) {
  const casos = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDaLotacao>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    lerLotacao(casos, fazendaId).then(
      (lida) => {
        if (ativo) setLeitura(lida);
      },
      () => {
        if (ativo) setLeitura({ tipo: 'falhou', codigo: 'falha_desconhecida' });
      },
    );
    return () => {
      ativo = false;
    };
  }, [casos, fazendaId, tentativa]);

  const recarregar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);
  const tentarDeNovo = useCallback(() => {
    setLeitura({ tipo: 'carregando' });
    setTentativa((anterior) => anterior + 1);
  }, []);
  return { casos, leitura, recarregar, tentarDeNovo };
}

function revisaoLida(leitura: LeituraDaLotacao): number {
  return leitura.tipo === 'pronta'
    ? (leitura.lotacao.documento?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO)
    : REVISAO_DE_DOCUMENTO_NOVO;
}

function versaoLida(leitura: LeituraDaLotacao): number | null {
  return leitura.tipo === 'pronta' ? (leitura.lotacao.documento?.versoes.at(-1)?.numero ?? null) : null;
}

export function useLotacaoDaFazenda(fazendaId: string) {
  const { casos, leitura, recarregar, tentarDeNovo } = useLeituraDaLotacao(fazendaId);
  const revisao = revisaoLida(leitura);
  const versaoEsperada = versaoLida(leitura);

  const agir = useCallback(
    async (acao: (usuario: UsuarioParaAutorizar) => Promise<ResultadoDaAcao>): Promise<ResultadoDaAcao> => {
      const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
      if (!usuario.ok) return { ok: false, codigo: usuario.erro.codigo };
      const resultado = await acao(usuario.valor);
      if (resultado.ok) recarregar();
      return resultado;
    },
    [casos, fazendaId, recarregar],
  );

  const salvar = useCallback(
    (epoca: 'aguas' | 'seca', recomendacao: RecomendacaoDaLotacao) =>
      agir(async (usuario) =>
        paraAcao(await casos.salvarRecomendacaoDaLotacao({ usuario, fazendaId, epoca, recomendacao, revisao })),
      ),
    [agir, casos, fazendaId, revisao],
  );

  const publicar = useCallback(
    () => agir(async (usuario) => paraAcao(await casos.publicarLotacao({ usuario, fazendaId, versaoEsperada }))),
    [agir, casos, fazendaId, versaoEsperada],
  );

  return { leitura, tentarDeNovo, salvar, publicar };
}

type ResultadoDoCaso = { readonly ok: true } | { readonly ok: false; readonly erro: { readonly codigo: string } };

function paraAcao(resultado: ResultadoDoCaso): ResultadoDaAcao {
  return resultado.ok ? { ok: true } : { ok: false, codigo: resultado.erro.codigo };
}

export type AcoesDaLotacao = ReturnType<typeof useLotacaoDaFazenda>;
