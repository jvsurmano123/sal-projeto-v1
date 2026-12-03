import type {
  DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
  LancamentoDeDistribuicaoDaTelaDeRotina,
} from '@central/aplicacao';
import { useState } from 'react';
import { FiltroPorChips } from '../../cliente/index.ts';
import { PainelDeExportacao } from './PainelDeExportacao.tsx';
import { NotaDeAtualizacao, ResumoDasDistribuicoes } from './ResumoDasDistribuicoes.tsx';
import { TabelaDeDistribuicoes } from './TabelaDeDistribuicoes.tsx';

const TODOS = 'todos';

type FiltroDeEnvio = typeof TODOS | LancamentoDeDistribuicaoDaTelaDeRotina['envio'];

export function CorpoDoHistorico(props: {
  readonly conteudo: DadosDoHistoricoDeDistribuicoesDaTelaDeRotina;
  readonly aoExportar: () => void;
}) {
  const { conteudo } = props;
  const [retiro, setRetiro] = useState<string>(TODOS);
  const [envio, setEnvio] = useState<FiltroDeEnvio>(TODOS);
  const visiveis = conteudo.lancamentos.filter(
    (item) => (retiro === TODOS || item.retiro === retiro) && (envio === TODOS || item.envio === envio),
  );
  const total = retiro === TODOS && envio === TODOS ? conteudo.lancamentosNoFiltro : visiveis.length;
  return (
    <>
      <ResumoDasDistribuicoes conteudo={conteudo} />
      <NotaDeAtualizacao minutos={conteudo.atualizadoHaMinutos} />
      <FiltroPorChips
        rotulo="Retiro"
        valor={retiro}
        aoMudar={setRetiro}
        opcoes={[
          { valor: TODOS, rotulo: 'Todos os retiros' },
          ...conteudo.retiros.map((nome) => ({ valor: nome, rotulo: nome })),
        ]}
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
        <PainelDeExportacao vazio={visiveis.length === 0 ? 'sim' : 'nao'} aoExportar={props.aoExportar} />
      </div>
      <TabelaDeDistribuicoes lancamentos={visiveis} />
    </>
  );
}
