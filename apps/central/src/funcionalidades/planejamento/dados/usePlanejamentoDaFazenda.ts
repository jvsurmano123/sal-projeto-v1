import {
  REVISAO_DE_DOCUMENTO_NOVO,
  type DocumentoDoPlanejamentoForrageiro,
  type PlanejamentoForrageiroConsultado,
} from '@central/aplicacao';
import { autorizar, type AjusteLocalDaFazenda, type PremissaDoLote, type UsuarioParaAutorizar } from '@central/dominio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type PermissoesNoPlanejamento = { readonly editar: boolean; readonly publicar: boolean };

export type PlanejamentoCarregado = {
  readonly geracao: number;
  readonly ano: number;
  readonly planejamento: PlanejamentoForrageiroConsultado;
  readonly documento: DocumentoDoPlanejamentoForrageiro;
  readonly permissoes: PermissoesNoPlanejamento;
};

export type LeituraDoPlanejamento =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'sem_permissao' }
  | { readonly tipo: 'sem_pastos' }
  | { readonly tipo: 'falhou'; readonly codigo: string }
  | { readonly tipo: 'pronta'; readonly carregado: PlanejamentoCarregado };

export type ResultadoDaAcao = { readonly ok: true } | { readonly ok: false; readonly codigo: string };

type CasosDeUso = ReturnType<typeof useCasosDeUso>;

type Recarga = 'nova_geracao' | 'mesma_geracao';

const RECUSAS = new Set(['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil', 'retiro_fora_do_escopo']);

function falhou(codigo: string): LeituraDoPlanejamento {
  if (RECUSAS.has(codigo)) return { tipo: 'sem_permissao' };
  if (codigo === 'fazenda_sem_pasto_com_parametros') return { tipo: 'sem_pastos' };
  return { tipo: 'falhou', codigo };
}

function permissoesDo(usuario: UsuarioParaAutorizar, fazendaId: string): PermissoesNoPlanejamento {
  const fazenda = { id: fazendaId };
  return {
    editar: autorizar(usuario, { tipo: 'editar_planejamento_forrageiro' }, fazenda).ok,
    publicar: autorizar(usuario, { tipo: 'publicar_planejamento_forrageiro' }, fazenda).ok,
  };
}

async function lerPlanejamento(casos: CasosDeUso, fazendaId: string, geracao: number): Promise<LeituraDoPlanejamento> {
  const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
  if (!usuario.ok) return falhou(usuario.erro.codigo);
  const ano = casos.anoDoPlanejamentoAtual();
  const pedido = { usuario: usuario.valor, fazendaId, ano };
  const [planejamento, documento] = await Promise.all([
    casos.consultarPlanejamentoForrageiro(pedido),
    casos.abrirDocumentoDoPlanejamentoForrageiro(pedido),
  ]);
  if (!planejamento.ok) return falhou(planejamento.erro.codigo);
  if (!documento.ok) return falhou(documento.erro.codigo);
  return {
    tipo: 'pronta',
    carregado: {
      geracao,
      ano,
      planejamento: planejamento.valor,
      documento: documento.valor,
      permissoes: permissoesDo(usuario.valor, fazendaId),
    },
  };
}

function useLeituraDoPlanejamento(fazendaId: string) {
  const casos = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDoPlanejamento>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);
  const geracao = useRef(0);

  useEffect(() => {
    let ativo = true;
    lerPlanejamento(casos, fazendaId, geracao.current).then(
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

  const recarregar = useCallback((recarga: Recarga) => {
    if (recarga === 'nova_geracao') geracao.current += 1;
    setTentativa((anterior) => anterior + 1);
  }, []);
  const tentarDeNovo = useCallback(() => {
    setLeitura({ tipo: 'carregando' });
    setTentativa((anterior) => anterior + 1);
  }, []);
  return { casos, leitura, recarregar, tentarDeNovo };
}

type ResultadoDoCaso = { readonly ok: true } | { readonly ok: false; readonly erro: { readonly codigo: string } };

function paraAcao(resultado: ResultadoDoCaso): ResultadoDaAcao {
  return resultado.ok ? { ok: true } : { ok: false, codigo: resultado.erro.codigo };
}

function revisaoLida(leitura: LeituraDoPlanejamento): number {
  return leitura.tipo === 'pronta'
    ? (leitura.carregado.documento?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO)
    : REVISAO_DE_DOCUMENTO_NOVO;
}

function versaoLida(leitura: LeituraDoPlanejamento): number | null {
  return leitura.tipo === 'pronta' ? (leitura.carregado.documento?.versoes.at(-1)?.numero ?? null) : null;
}

export type RascunhoEditado = {
  readonly premissas: ReadonlyArray<PremissaDoLote>;
  readonly recomendacao: string;
};

export function usePlanejamentoDaFazenda(fazendaId: string) {
  const { casos, leitura, recarregar, tentarDeNovo } = useLeituraDoPlanejamento(fazendaId);
  const revisao = revisaoLida(leitura);
  const versaoEsperada = versaoLida(leitura);

  const agir = useCallback(
    async (
      acao: (usuario: UsuarioParaAutorizar) => Promise<ResultadoDaAcao>,
      recarga: Recarga = 'nova_geracao',
    ): Promise<ResultadoDaAcao> => {
      const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
      if (!usuario.ok) return { ok: false, codigo: usuario.erro.codigo };
      const resultado = await acao(usuario.valor);
      if (resultado.ok) recarregar(recarga);
      return resultado;
    },
    [casos, fazendaId, recarregar],
  );

  const salvar = useCallback(
    (ano: number, rascunho: RascunhoEditado) =>
      agir(async (usuario) =>
        paraAcao(await casos.salvarRascunhoDoPlanejamentoForrageiro({ usuario, fazendaId, ano, ...rascunho, revisao })),
      ),
    [agir, casos, fazendaId, revisao],
  );

  const publicar = useCallback(
    (ano: number, rascunho: RascunhoEditado) =>
      agir(async (usuario) => {
        const salvo = await casos.salvarRascunhoDoPlanejamentoForrageiro({
          usuario,
          fazendaId,
          ano,
          ...rascunho,
          revisao,
        });
        if (!salvo.ok) return paraAcao(salvo);
        return paraAcao(await casos.publicarPlanejamentoForrageiro({ usuario, fazendaId, ano, versaoEsperada }));
      }),
    [agir, casos, fazendaId, revisao, versaoEsperada],
  );

  const ajustarPremissasDaFazenda = useCallback(
    (ajuste: AjusteLocalDaFazenda) =>
      agir(
        async (usuario) => paraAcao(await casos.ajustarPremissasDaFazenda({ usuario, fazendaId, ajuste })),
        'mesma_geracao',
      ),
    [agir, casos, fazendaId],
  );

  return { leitura, tentarDeNovo, salvar, publicar, ajustarPremissasDaFazenda };
}

export type AcoesDoPlanejamento = ReturnType<typeof usePlanejamentoDaFazenda>;
