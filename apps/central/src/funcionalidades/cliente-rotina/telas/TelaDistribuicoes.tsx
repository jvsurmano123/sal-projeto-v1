import { Botao } from '@central/ui';
import { useState } from 'react';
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

export function TelaDistribuicoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.distribuicoes);
  const [retiro, setRetiro] = useState(TODOS_OS_RETIROS);
  const [aviso, setAviso] = useState<string | null>(null);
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
            aoExportar={async (saida) => {
              const filtrado = { ...pronto, lancamentos: filtrarPorRetiro(pronto.lancamentos, retiro) };
              if (saida === 'planilha') {
                await baixarPlanilhaXlsx(nomeDaPlanilhaDaRotina(filtrado), abasDaPlanilhaDaRotina(filtrado));
                return;
              }
              if (pronto.inicio === undefined || pronto.fim === undefined) {
                setAviso('Indisponível: o período do histórico ainda não foi carregado.');
                return;
              }
              const resultado = await exportarRelatorio(leitura.fazendaId, saida, pronto.inicio, pronto.fim);
              setAviso(
                resultado === 'gerado'
                  ? 'Relatório em PDF gerado com os lançamentos do período.'
                  : resultado === 'sem_dados'
                    ? 'Nada para exportar no período.'
                    : resultado === 'sem_permissao'
                      ? 'Indisponível: você não tem acesso a esta fazenda.'
                      : 'Não foi possível gerar o PDF agora. Tente de novo.',
              );
            }}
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
              setAviso('Indisponível: o estorno de distribuição aguarda a função de anulação do dono.');
            }}
          />
          {aviso === null ? null : <p className="text-sm leading-5 text-muted-foreground">{aviso}</p>}
        </>
      )}
    </PaginaDaAba>
  );
}
