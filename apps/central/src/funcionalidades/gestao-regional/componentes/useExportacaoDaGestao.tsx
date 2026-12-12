import { useState, type ReactNode } from 'react';
import { Indisponivel } from '../../comum';
import { baixarPlanilhaXlsx, type AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import type { OrigemDosDados } from '../tipos.ts';

export const MOTIVO_SEM_BANCO =
  'Esta tela está com dados de exemplo. A planilha só sai de dados do banco. Nada é simulado.';
export const MOTIVO_ABRINDO = 'Os dados ainda estão abrindo. Tente de novo em instantes.';
export const PLANILHA_GERADA = 'Planilha gerada com os filtros aplicados.';
export const FALHA_NA_PLANILHA = 'Não foi possível gerar a planilha agora. Tente de novo.';

export type PedidoDeExportacao = {
  readonly origem: OrigemDosDados | null;
  readonly nome: string;
  readonly abas: () => ReadonlyArray<AbaDaPlanilha>;
};

type Retorno =
  | { readonly tipo: 'nada' }
  | { readonly tipo: 'recusa'; readonly motivo: string }
  | { readonly tipo: 'mensagem'; readonly texto: string };

export function useExportacaoDaGestao(): {
  readonly exportar: (pedido: PedidoDeExportacao) => void;
  readonly gerando: boolean;
  readonly aviso: ReactNode;
} {
  const [gerando, setGerando] = useState<'sim' | 'nao'>('nao');
  const [retorno, setRetorno] = useState<Retorno>({ tipo: 'nada' });
  const exportar = (pedido: PedidoDeExportacao) => {
    if (pedido.origem === null) {
      setRetorno({ tipo: 'recusa', motivo: MOTIVO_ABRINDO });
      return;
    }
    if (pedido.origem !== 'banco') {
      setRetorno({ tipo: 'recusa', motivo: MOTIVO_SEM_BANCO });
      return;
    }
    setRetorno({ tipo: 'nada' });
    setGerando('sim');
    void baixarPlanilhaXlsx(pedido.nome, pedido.abas())
      .then(() => {
        setRetorno({ tipo: 'mensagem', texto: PLANILHA_GERADA });
      })
      .catch(() => {
        setRetorno({ tipo: 'mensagem', texto: FALHA_NA_PLANILHA });
      })
      .finally(() => {
        setGerando('nao');
      });
  };
  return { exportar, gerando: gerando === 'sim', aviso: <AvisoDaExportacao retorno={retorno} /> };
}

function AvisoDaExportacao({ retorno }: { readonly retorno: Retorno }) {
  if (retorno.tipo === 'recusa') return <Indisponivel motivo={retorno.motivo} />;
  if (retorno.tipo === 'nada') return null;
  return (
    <p role="status" className="text-sm leading-5 text-muted-foreground">
      {retorno.texto}
    </p>
  );
}
