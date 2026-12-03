import type { EntregaFeita, FalhaDaEntrega, PedidoDeEntrega, ResumoParaEntrega } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export type LeituraDoResumo =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly falha: FalhaDaEntrega }
  | { readonly tipo: 'pronto'; readonly resumo: ResumoParaEntrega };

export type EstadoDaPrevia =
  | { readonly tipo: 'nenhuma' }
  | { readonly tipo: 'gerando' }
  | { readonly tipo: 'pronta'; readonly endereco: string }
  | { readonly tipo: 'falhou'; readonly falha: FalhaDaEntrega };

export type EstadoDaEntrega =
  | { readonly tipo: 'nenhuma' }
  | { readonly tipo: 'entregando' }
  | { readonly tipo: 'entregue'; readonly entrega: EntregaFeita }
  | { readonly tipo: 'falhou'; readonly falha: FalhaDaEntrega };

const TIPO_DO_PDF = 'application/pdf';

function enderecoDoPdf(pdf: Uint8Array): string {
  return URL.createObjectURL(new Blob([new Uint8Array(pdf)], { type: TIPO_DO_PDF }));
}

function salvarPdf(pdf: Uint8Array, nome: string): void {
  const endereco = enderecoDoPdf(pdf);
  const ancora = document.createElement('a');
  ancora.href = endereco;
  ancora.download = nome;
  ancora.click();
  URL.revokeObjectURL(endereco);
}

function useResumo(pedido: PedidoDeEntrega, tentativa: number) {
  const { resumirParaEntrega } = useCasosDeUso();
  const chave = `${pedido.fazendaId}|${pedido.tipo}|${String(pedido.ano)}|${String(pedido.versao)}|${String(tentativa)}`;
  const [leitura, setLeitura] = useState<LeituraDoResumo & { readonly chave: string }>({ tipo: 'carregando', chave });
  useEffect(() => {
    let ativo = true;
    void resumirParaEntrega(pedido).then((lido) => {
      if (!ativo) return;
      setLeitura(lido.ok ? { tipo: 'pronto', resumo: lido.valor, chave } : { tipo: 'falhou', falha: lido.erro, chave });
    });
    return () => {
      ativo = false;
    };
  }, [resumirParaEntrega, pedido, chave]);
  return leitura.chave === chave ? leitura : ({ tipo: 'carregando' } satisfies LeituraDoResumo);
}

export function useEntregaDoDocumento(pedido: PedidoDeEntrega) {
  const { verPreviaDaEntrega, entregarDocumento, baixarEntrega, novaChaveDeEntrega } = useCasosDeUso();
  const [entregaId] = useState(novaChaveDeEntrega);
  const [tentativa, setTentativa] = useState(0);
  const resumo = useResumo(pedido, tentativa);
  const [previa, setPrevia] = useState<EstadoDaPrevia>({ tipo: 'nenhuma' });
  const [entrega, setEntrega] = useState<EstadoDaEntrega>({ tipo: 'nenhuma' });
  const [falhaAoBaixar, setFalhaAoBaixar] = useState<FalhaDaEntrega | null>(null);

  useEffect(
    () => () => {
      if (previa.tipo === 'pronta') URL.revokeObjectURL(previa.endereco);
    },
    [previa],
  );

  return {
    resumo,
    previa,
    entrega,
    falhaAoBaixar,
    tentarDeNovo: () => {
      setTentativa((anterior) => anterior + 1);
    },
    verPrevia: async (comentario: string | null) => {
      setPrevia({ tipo: 'gerando' });
      const gerada = await verPreviaDaEntrega({ ...pedido, comentario });
      setPrevia(
        gerada.ok ? { tipo: 'pronta', endereco: enderecoDoPdf(gerada.valor) } : { tipo: 'falhou', falha: gerada.erro },
      );
    },
    entregar: async (comentario: string | null) => {
      setEntrega({ tipo: 'entregando' });
      const feita = await entregarDocumento({ ...pedido, comentario, entregaId });
      setEntrega(feita.ok ? { tipo: 'entregue', entrega: feita.valor } : { tipo: 'falhou', falha: feita.erro });
    },
    baixar: async (feita: EntregaFeita, nome: string) => {
      setFalhaAoBaixar(null);
      const baixado = await baixarEntrega(feita.caminho);
      if (!baixado.ok) {
        setFalhaAoBaixar(baixado.erro);
        return;
      }
      salvarPdf(baixado.valor, nome);
    },
  };
}
