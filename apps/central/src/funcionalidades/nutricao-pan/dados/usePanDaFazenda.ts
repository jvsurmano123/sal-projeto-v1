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
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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

function chaveDoDocumento(fazendaId: string, ano: number): string {
  return `${fazendaId}:${String(ano)}`;
}

function revisaoAtual(
  guardada: { readonly chave: string; readonly valor: number },
  chave: string,
  lida: number,
): { readonly chave: string; valor: number } {
  if (guardada.chave !== chave) return { chave, valor: lida };
  return lida > guardada.valor ? { chave, valor: lida } : guardada;
}

function useLeituraDoPan(fazendaId: string, ano: number) {
  const casos = useCasosDeUso();
  const chave = chaveDoDocumento(fazendaId, ano);
  const [estado, setEstado] = useState<{ readonly chave: string; readonly leitura: LeituraDoPan }>({
    chave,
    leitura: { tipo: 'carregando' },
  });
  const [tentativa, setTentativa] = useState(0);
  const leitura: LeituraDoPan = estado.chave === chave ? estado.leitura : { tipo: 'carregando' };

  useEffect(() => {
    let ativo = true;
    lerPan(casos, fazendaId, ano).then(
      (lida) => {
        if (ativo) setEstado({ chave, leitura: lida });
      },
      () => {
        if (ativo) setEstado({ chave, leitura: { tipo: 'falhou', codigo: 'falha_desconhecida' } });
      },
    );
    return () => {
      ativo = false;
    };
  }, [casos, fazendaId, ano, chave, tentativa]);

  const recarregar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);
  const tentarDeNovo = useCallback(() => {
    setEstado({ chave, leitura: { tipo: 'carregando' } });
    setTentativa((anterior) => anterior + 1);
  }, [chave]);
  return { casos, leitura, recarregar, tentarDeNovo };
}

function revisaoDoGuardado(valor: unknown): number | undefined {
  if (typeof valor !== 'object' || valor === null || !('revisao' in valor)) return undefined;
  return typeof valor.revisao === 'number' ? valor.revisao : undefined;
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
  const revisaoLida = lido?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO;
  const versaoEsperada = lido?.versaoPublicada ?? null;
  const chave = chaveDoDocumento(fazendaId, ano);
  const revisao = useRef<{ readonly chave: string; valor: number }>({ chave, valor: revisaoLida });
  useLayoutEffect(() => {
    revisao.current = revisaoAtual(revisao.current, chave, revisaoLida);
  }, [chave, revisaoLida]);
  const guardar = async (resultado: Promise<ResultadoDaAcao>) => {
    const guardado = await resultado;
    const nova = guardado.ok ? revisaoDoGuardado(guardado.valor) : undefined;
    if (nova !== undefined && revisao.current.chave === chave) revisao.current = { chave, valor: nova };
    return guardado;
  };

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
      agir(async (usuario) =>
        guardar(
          casos.editarCelulaDoPan({ ...pedido(usuario), categoria, mes, celula, revisao: revisao.current.valor }),
        ),
      ),
    editarCabecas: (categoria: CategoriaAnimal, mes: number, cabecas: number) =>
      agir(async (usuario) =>
        guardar(
          casos.editarCabecasPlanejadas({
            ...pedido(usuario),
            categoria,
            mes,
            cabecas,
            revisao: revisao.current.valor,
          }),
        ),
      ),
    publicar: () => agir((usuario) => guardar(casos.publicarPan({ ...pedido(usuario), versaoEsperada }))),
  };
}

export type AcoesDoPan = ReturnType<typeof usePanDaFazenda>;
