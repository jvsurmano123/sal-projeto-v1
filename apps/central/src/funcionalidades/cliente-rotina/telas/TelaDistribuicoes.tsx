import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { CorpoDoHistorico } from '../componentes/CorpoDoHistorico.tsx';
import { filtrarPorRetiro, TODOS_OS_RETIROS } from '../componentes/filtroDeRetiro.ts';
import { PainelDeExportacao } from '../componentes/PainelDeExportacao.tsx';

export const prancheta = 'T-265' as const;

function frescor(minutos: number) {
  return minutos > 10
    ? `Dados desatualizados: última leitura há ${String(minutos)} min`
    : `Atualizado há ${String(minutos)} min`;
}

export function TelaDistribuicoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.distribuicoes);
  const [retiro, setRetiro] = useState(TODOS_OS_RETIROS);
  const { aviso, simular } = useSimulacaoDeGravacao();
  const { estado } = leitura;
  const pronto = estado.tipo === 'pronta' ? estado.conteudo : undefined;
  return (
    <PaginaDaAba
      titulo="Histórico de distribuições"
      descricao={
        <>
          Auditorias e repasses em campo.
          {pronto === undefined ? null : ` ${frescor(pronto.atualizadoHaMinutos)} · `}
          <Botao variante="texto" className="h-5" onClick={leitura.tentarDeNovo}>
            Atualizar
          </Botao>
        </>
      }
      leitura={leitura}
      acoes={
        pronto === undefined ? undefined : (
          <PainelDeExportacao
            vazio={filtrarPorRetiro(pronto.lancamentos, retiro).length === 0 ? 'sim' : 'nao'}
            aoExportar={simular}
          />
        )
      }
    >
      {(conteudo) => (
        <>
          <CorpoDoHistorico conteudo={conteudo} retiro={retiro} aoMudarRetiro={setRetiro} aoExcluir={simular} />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
