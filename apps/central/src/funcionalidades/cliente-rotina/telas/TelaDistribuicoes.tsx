import { Botao } from '@central/ui';
import { RefreshCw } from 'lucide-react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDoHistorico } from '../componentes/CorpoDoHistorico.tsx';

export const prancheta = 'T-265' as const;

export function TelaDistribuicoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.distribuicoes);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-265"
      titulo="Histórico de distribuições"
      descricao="Cada Distribuição lançada no cocho, com o filtro aplicado na exportação."
      leitura={leitura}
      acoes={
        <Botao variante="secundario" onClick={leitura.tentarDeNovo}>
          <RefreshCw aria-hidden="true" className="size-4" />
          Atualizar
        </Botao>
      }
    >
      {(conteudo) => (
        <>
          <CorpoDoHistorico conteudo={conteudo} aoExportar={simular} />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
