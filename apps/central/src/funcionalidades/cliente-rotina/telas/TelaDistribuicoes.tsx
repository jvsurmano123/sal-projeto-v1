import type { DadosDoHistoricoDeDistribuicoesDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { CorpoDoHistorico } from '../componentes/CorpoDoHistorico.tsx';
import { filtrarPorRetiro, TODOS_OS_RETIROS } from '../componentes/filtroDeRetiro.ts';
import { baixarPlanilhaXlsx } from '../../comum/exportacao/planilha.ts';
import { exportarRelatorio } from '../../comum/exportacao/relatorioDoHistorico.ts';
import { PainelDeExportacao } from '../componentes/PainelDeExportacao.tsx';
import { abasDaPlanilhaDaRotina, nomeDaPlanilhaDaRotina } from '../componentes/planilhaDoHistoricoDaRotina.ts';

export const prancheta = 'T-265' as const;

function frescor(minutos: number) {
  return minutos > 10
    ? `Dados desatualizados: última leitura há ${String(minutos)} min`
    : `Atualizado há ${String(minutos)} min`;
}

type SaidaDaExportacao = 'auditoria' | 'desvios' | 'planilha';

const MENSAGEM_DO_RESULTADO: Readonly<Record<string, string>> = {
  gerado: 'Relatório em PDF gerado com os lançamentos do período.',
  sem_dados: 'Nada para exportar no período.',
  periodo_invalido: 'Período inválido: o início é depois do fim.',
  sem_permissao: 'Indisponível: você não tem acesso a esta fazenda.',
  falhou: 'Não foi possível gerar o PDF agora. Tente de novo.',
};

function useExportacaoDaRotina(
  historico: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
  fazendaId: string,
  retiro: string,
) {
  const [aviso, setAviso] = useState<string | null>(null);
  const exportar = async (saida: SaidaDaExportacao) => {
    const filtrado = { ...historico, lancamentos: filtrarPorRetiro(historico.lancamentos, retiro) };
    if (saida === 'planilha') {
      await baixarPlanilhaXlsx(nomeDaPlanilhaDaRotina(filtrado), abasDaPlanilhaDaRotina(filtrado));
      return;
    }
    if (historico.inicio === undefined || historico.fim === undefined) {
      setAviso('Indisponível: o período do histórico ainda não foi carregado.');
      return;
    }
    const resultado = await exportarRelatorio({
      fazendaId,
      saida,
      inicio: historico.inicio,
      fim: historico.fim,
    });
    setAviso(MENSAGEM_DO_RESULTADO[resultado] ?? MENSAGEM_DO_RESULTADO['falhou'] ?? null);
  };
  const avisar = useCallback((mensagem: string) => {
    setAviso(mensagem);
  }, []);
  return { aviso, exportar, avisar };
}

export function TelaDistribuicoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.distribuicoes);
  const [retiro, setRetiro] = useState(TODOS_OS_RETIROS);
  const { estado } = leitura;
  const pronto = estado.tipo === 'pronta' ? estado.conteudo : undefined;
  const { aviso, exportar, avisar } = useExportacaoDaRotina(
    pronto ?? {
      periodo: '',
      retiros: [],
      kgPorSaco: 0,
      sacosNoPeriodo: 0,
      lancamentosNoFiltro: 0,
      pastosNoTotal: 0,
      pastosSemDistribuicao: [],
      atualizadoHaMinutos: 0,
      lancamentos: [],
    },
    leitura.fazendaId,
    retiro,
  );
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
            aoExportar={exportar}
          />
        )
      }
    >
      {(conteudo) => (
        <>
          <CorpoDoHistorico
            conteudo={conteudo}
            retiro={retiro}
            aoMudarRetiro={setRetiro}
            aoExcluir={() => {
              avisar('Indisponível: o estorno de distribuição aguarda a função de anulação do dono.');
            }}
          />
          {aviso === null ? null : <p className="text-sm leading-5 text-muted-foreground">{aviso}</p>}
        </>
      )}
    </PaginaDaAba>
  );
}
