import type { ErroDoUsuarioNaFazenda, RevisaoDaImportacao } from '@central/aplicacao';
import type { CategoriaAnimal, Resultado, UsuarioParaAutorizar } from '@central/dominio';
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type LeituraDaRevisao =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: ErroDoUsuarioNaFazenda }
  | { readonly tipo: 'sem_permissao' }
  | { readonly tipo: 'pronta'; readonly revisao: RevisaoDaImportacao };

export type ResultadoDaGravacao = { readonly ok: true } | { readonly ok: false; readonly codigo: string };

export const JUSTIFICATIVA_DA_FORRAGEIRA_REVISADA = 'Forrageira escolhida na revisão da importação (D-830)';

export type EscolhaDaForrageira = {
  readonly pastoId: string;
  readonly forrageiraId: string;
  readonly fracaoDaAreaEfetiva: number;
};

type RevisaoDaFazenda = {
  readonly leitura: LeituraDaRevisao;
  readonly tentarDeNovo: () => void;
  readonly escolherCategoria: (loteId: string, categoria: CategoriaAnimal) => Promise<ResultadoDaGravacao>;
  readonly escolherForrageira: (escolha: EscolhaDaForrageira) => Promise<ResultadoDaGravacao>;
  readonly concluirRevisao: () => Promise<ResultadoDaGravacao>;
};

const ContextoDaRevisao = createContext<RevisaoDaFazenda | null>(null);

type Lida = { readonly fazendaId: string; readonly leitura: LeituraDaRevisao; readonly usuario?: UsuarioParaAutorizar };

function useLeituraDaRevisao(fazendaId: string) {
  const { lerUsuarioNaFazenda, consultarRevisaoDaImportacao } = useCasosDeUso();
  const [lida, setLida] = useState<Lida>({ fazendaId, leitura: { tipo: 'carregando' } });

  const ler = useCallback(async (): Promise<Lida> => {
    const usuario = await lerUsuarioNaFazenda(fazendaId);
    if (!usuario.ok) return { fazendaId, leitura: { tipo: 'falhou', erro: usuario.erro } };
    const consultada = await consultarRevisaoDaImportacao({ usuario: usuario.valor, fazendaId });
    if (consultada.ok)
      return { fazendaId, usuario: usuario.valor, leitura: { tipo: 'pronta', revisao: consultada.valor } };
    const { erro } = consultada;
    if (erro.codigo === 'sem_conexao' || erro.codigo === 'falha_no_servidor') {
      return { fazendaId, leitura: { tipo: 'falhou', erro } };
    }
    return { fazendaId, leitura: { tipo: 'sem_permissao' } };
  }, [consultarRevisaoDaImportacao, fazendaId, lerUsuarioNaFazenda]);

  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void ler().then((nova) => {
      if (ativo) setLida(nova);
    });
    return () => {
      ativo = false;
    };
  }, [ler, tentativa]);

  const atualizar = useCallback(async () => {
    setLida(await ler());
  }, [ler]);

  return {
    lida: lida.fazendaId === fazendaId ? lida : ({ fazendaId, leitura: { tipo: 'carregando' } } as const),
    atualizar,
    tentarDeNovo: () => {
      setLida({ fazendaId, leitura: { tipo: 'carregando' } });
      setTentativa((anterior) => anterior + 1);
    },
  };
}

export function ProvedorDaRevisaoDaImportacao(props: { readonly fazendaId: string; readonly children: ReactNode }) {
  const { fazendaId } = props;
  const {
    corrigirCategoriaDoLote,
    ajustarParametrosDoPastoDaImportacao: ajustarParametrosDoPasto,
    concluirRevisaoDaImportacao,
  } = useCasosDeUso();
  const { lida, atualizar, tentarDeNovo } = useLeituraDaRevisao(fazendaId);
  const { usuario } = lida;

  const gravar = async (
    acao: (quem: UsuarioParaAutorizar) => Promise<Resultado<unknown, { readonly codigo: string }>>,
  ): Promise<ResultadoDaGravacao> => {
    if (usuario === undefined) return { ok: false, codigo: 'sem_sessao' };
    const gravado = await acao(usuario);
    if (!gravado.ok) return { ok: false, codigo: gravado.erro.codigo };
    await atualizar();
    return { ok: true };
  };

  const revisao: RevisaoDaFazenda = {
    leitura: lida.leitura,
    tentarDeNovo,
    escolherCategoria: (loteId, categoria) =>
      gravar((quem) => corrigirCategoriaDoLote({ usuario: quem, fazendaId, loteId, categoria })),
    escolherForrageira: (escolha) =>
      gravar((quem) =>
        ajustarParametrosDoPasto({
          usuario: quem,
          fazendaId,
          ...escolha,
          justificativa: JUSTIFICATIVA_DA_FORRAGEIRA_REVISADA,
          valores: {},
        }),
      ),
    concluirRevisao: () => gravar((quem) => concluirRevisaoDaImportacao({ usuario: quem, fazendaId })),
  };

  return <ContextoDaRevisao value={revisao}>{props.children}</ContextoDaRevisao>;
}

export function useRevisaoDaImportacao(): RevisaoDaFazenda {
  const revisao = use(ContextoDaRevisao);
  if (revisao === null)
    throw new Error('useRevisaoDaImportacao precisa estar dentro do ProvedorDaRevisaoDaImportacao.');
  return revisao;
}
