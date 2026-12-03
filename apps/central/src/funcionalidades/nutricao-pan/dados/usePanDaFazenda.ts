import {
  REVISAO_DE_DOCUMENTO_NOVO,
  type CelulaInformada,
  type LinhaDaPreviaDoUsoAtual,
  type ResumoDoPan,
  type SuplementoDaFazenda,
} from '@central/aplicacao';
import {
  autorizar,
  type CabecasDaCategoria,
  type CategoriaAnimal,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export type PanCarregado = {
  readonly usuario: UsuarioParaAutorizar;
  readonly resumo: ResumoDoPan;
  readonly suplementos: ReadonlyArray<SuplementoDaFazenda>;
  readonly rebanhoDeHoje: ReadonlyArray<CabecasDaCategoria>;
};

export type LeituraDoPan =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'sem_permissao' }
  | { readonly tipo: 'falhou'; readonly codigo: string }
  | {
      readonly tipo: 'sem_pan';
      readonly rebanhoDeHoje: ReadonlyArray<CabecasDaCategoria>;
      readonly previa: ReadonlyArray<LinhaDaPreviaDoUsoAtual>;
      readonly suplementos: ReadonlyArray<SuplementoDaFazenda>;
    }
  | { readonly tipo: 'pronto'; readonly pan: PanCarregado };

export type ErroDaAcao = { readonly codigo: string };

export type ResultadoDaAcao = Resultado<unknown, ErroDaAcao>;

type CasosDeUso = ReturnType<typeof useCasosDeUso>;

async function lerPan(casos: CasosDeUso, fazendaId: string, ano: number): Promise<LeituraDoPan> {
  const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
  if (!usuario.ok) return { tipo: 'falhou', codigo: usuario.erro.codigo };
  if (!autorizar(usuario.valor, { tipo: 'editar_pan' }, { id: fazendaId }).ok) return { tipo: 'sem_permissao' };
  const [resumo, suplementos, rebanho] = await Promise.all([
    casos.resumoDoPan({ usuario: usuario.valor, fazendaId, ano }),
    casos.lerSuplementosDaFazenda(fazendaId),
    casos.lerCabecasPorCategoria(fazendaId),
  ]);
  if (!rebanho.ok) return falhou(rebanho.erro);
  if (!resumo.ok) {
    if (resumo.erro.codigo !== 'pan_nao_encontrado') return falhou(resumo.erro);
    const previa = await casos.previaDoUsoAtual({ usuario: usuario.valor, fazendaId });
    return {
      tipo: 'sem_pan',
      rebanhoDeHoje: rebanho.valor,
      previa: previa.ok ? previa.valor : [],
      suplementos: suplementos.ok ? suplementos.valor : [],
    };
  }
  if (!suplementos.ok) return falhou(suplementos.erro);
  return {
    tipo: 'pronto',
    pan: { usuario: usuario.valor, resumo: resumo.valor, suplementos: suplementos.valor, rebanhoDeHoje: rebanho.valor },
  };
}

function falhou(erro: ErroDaAcao): LeituraDoPan {
  return { tipo: 'falhou', codigo: erro.codigo };
}

function useLeituraDoPan(fazendaId: string, ano: number) {
  const casos = useCasosDeUso();
  const [leitura, setLeitura] = useState<LeituraDoPan>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    lerPan(casos, fazendaId, ano).then(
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
  }, [casos, fazendaId, ano, tentativa]);

  const recarregar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);
  const tentarDeNovo = useCallback(() => {
    setLeitura({ tipo: 'carregando' });
    setTentativa((anterior) => anterior + 1);
  }, []);
  return { casos, leitura, recarregar, tentarDeNovo };
}

export function usePanDaFazenda(fazendaId: string, ano: number) {
  const { casos, leitura, recarregar, tentarDeNovo } = useLeituraDoPan(fazendaId, ano);

  const agir = useCallback(
    async (acao: (usuario: UsuarioParaAutorizar) => Promise<ResultadoDaAcao>): Promise<ResultadoDaAcao> => {
      const usuario = await casos.lerUsuarioNaFazenda(fazendaId);
      if (!usuario.ok) return usuario;
      const resultado = await acao(usuario.valor);
      if (resultado.ok) recarregar();
      return resultado;
    },
    [casos, fazendaId, recarregar],
  );

  const pedido = (usuario: UsuarioParaAutorizar) => ({ usuario, fazendaId, ano });
  const lido = leitura.tipo === 'pronto' ? leitura.pan.resumo : undefined;
  const revisao = lido?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO;
  const versaoEsperada = lido?.versaoPublicada ?? null;

  return {
    leitura,
    tentarDeNovo,
    comecarEmBranco: () => agir((usuario) => casos.criarRascunhoDoPan(pedido(usuario))),
    preencherComUsoAtual: () =>
      agir(async (usuario) => {
        const criado = await casos.criarRascunhoDoPan(pedido(usuario));
        if (!criado.ok) return criado;
        return casos.preencherComUsoAtual(pedido(usuario));
      }),
    editarCelula: (categoria: CategoriaAnimal, mes: number, celula: CelulaInformada) =>
      agir(async (usuario) => casos.editarCelulaDoPan({ ...pedido(usuario), categoria, mes, celula, revisao })),
    editarCabecas: (categoria: CategoriaAnimal, mes: number, cabecas: number) =>
      agir(async (usuario) =>
        casos.editarCabecasPlanejadas({
          ...pedido(usuario),
          categoria,
          mes,
          cabecas,
          revisao,
        }),
      ),
    publicar: () => agir((usuario) => casos.publicarPan({ ...pedido(usuario), versaoEsperada })),
  };
}

export type AcoesDoPan = ReturnType<typeof usePanDaFazenda>;
