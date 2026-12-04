import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

type Estado = 'nenhuma' | 'salvando' | 'publicando';

export function useGravacaoDaProjecao(fazendaId: string, aoAtualizar: () => void) {
  const { salvarProjecaoRebanho, publicarProjecaoRebanho } = useCasosDeUso();
  const [estado, setEstado] = useState<Estado>('nenhuma');
  const [erro, setErro] = useState<string | null>(null);
  const gravar = async (
    acao: Exclude<Estado, 'nenhuma'>,
    pedido: { readonly ano: number; readonly revisao: number; readonly conteudo: Readonly<Record<string, unknown>> },
  ) => {
    setErro(null);
    setEstado(acao);
    const completo = { fazendaId, ...pedido };
    const resultado =
      acao === 'publicando' ? await publicarProjecaoRebanho(completo) : await salvarProjecaoRebanho(completo);
    setEstado('nenhuma');
    if (!resultado.ok) {
      setErro('Não foi possível gravar a projeção. Tente de novo; se o rascunho mudou, recarregue a tela.');
      return;
    }
    aoAtualizar();
  };
  return { estado, erro, gravar };
}
