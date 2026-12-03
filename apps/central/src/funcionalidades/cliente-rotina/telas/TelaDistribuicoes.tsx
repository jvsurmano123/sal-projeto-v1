import type { LancamentoDeDistribuicaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { FiltroPorChips, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { PainelDeExportacao } from '../componentes/PainelDeExportacao.tsx';
import { NotaDeAtualizacao, ResumoDasDistribuicoes } from '../componentes/ResumoDasDistribuicoes.tsx';
import { TabelaDeDistribuicoes } from '../componentes/TabelaDeDistribuicoes.tsx';

export const prancheta = 'T-265' as const;

const TODOS = 'todos';

type FiltroDeEnvio = typeof TODOS | LancamentoDeDistribuicaoDaTelaDeRotina['envio'];

export function TelaDistribuicoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.distribuicoes);
  const [retiro, setRetiro] = useState<string>(TODOS);
  const [envio, setEnvio] = useState<FiltroDeEnvio>(TODOS);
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
      {(dados) => {
        const visiveis = dados.lancamentos.filter(
          (item) => (retiro === TODOS || item.retiro === retiro) && (envio === TODOS || item.envio === envio),
        );
        const semFiltro = retiro === TODOS && envio === TODOS;
        const total = semFiltro ? dados.lancamentosNoFiltro : visiveis.length;
        return (
          <>
            <ResumoDasDistribuicoes dados={dados} />
            <NotaDeAtualizacao minutos={dados.atualizadoHaMinutos} />
            <FiltroPorChips
              rotulo="Retiro"
              valor={retiro}
              aoMudar={setRetiro}
              opcoes={[{ valor: TODOS, rotulo: 'Todos os retiros' }, ...dados.retiros.map((nome) => ({ valor: nome, rotulo: nome }))]}
            />
            <FiltroPorChips
              rotulo="Situação do envio"
              valor={envio}
              aoMudar={setEnvio}
              opcoes={[
                { valor: TODOS, rotulo: 'Todos os envios' },
                { valor: 'enviado', rotulo: 'Enviados' },
                { valor: 'aparelho', rotulo: 'No aparelho' },
                { valor: 'revisao', rotulo: 'Em revisão' },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm leading-5 text-muted-foreground">
                {total.toLocaleString('pt-BR')} lançamentos no filtro · mostrando {visiveis.length}
              </p>
              <PainelDeExportacao vazio={visiveis.length === 0 ? 'sim' : 'nao'} aoExportar={simular} />
            </div>
            <TabelaDeDistribuicoes lancamentos={visiveis} />
            {aviso}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
