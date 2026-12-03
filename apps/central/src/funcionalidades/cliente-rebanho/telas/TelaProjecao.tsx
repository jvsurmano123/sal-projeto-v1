import type { DadosDaProjecaoDaTelaDeRebanho } from '@central/aplicacao';
import { BarraDoDocumento, Botao } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { CabecalhoDaAba, MolduraDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { ConteudoDaLeitura } from '../componentes/ConteudoDaLeitura.tsx';
import { DialogoDeAcao } from '../componentes/DialogoDeAcao.tsx';
import { GradeDaProjecaoEditavel } from '../componentes/GradeDaProjecao.tsx';
import { GraficoOriginalAtual } from '../componentes/GraficoOriginalAtual.tsx';
import { IndicesDaProjecao } from '../componentes/IndicesDaProjecao.tsx';
import { MovimentosPlanejados } from '../componentes/MovimentosPlanejados.tsx';
import { useGradeDaProjecao } from '../componentes/useGradeDaProjecao.ts';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-212' as const;

function DialogoDeAdicionar(props: { readonly aoFechar: () => void; readonly aoConfirmar: () => void }) {
  return (
    <DialogoDeAcao
      titulo="Adicionar compra ou venda planejada"
      descricao="Informe mês, tipo, categoria e cabeças. O abate vem travado do Plano Tático."
      campos={[
        { rotulo: 'Mês', valor: '' },
        { rotulo: 'Categoria', valor: '' },
        { rotulo: 'Cabeças', valor: '' },
      ]}
      rotuloDeConfirmar="Adicionar"
      aoFechar={props.aoFechar}
      aoConfirmar={props.aoConfirmar}
    />
  );
}

function ProjecaoEmEdicao(props: {
  readonly projecao: DadosDaProjecaoDaTelaDeRebanho;
  readonly fazendaId: string;
  readonly avisoDeExemplo: ReactNode;
}) {
  const { projecao } = props;
  const grade = useGradeDaProjecao(projecao);
  const [adicionando, setAdicionando] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacao();
  return (
    <>
      <BarraDoDocumento
        documento={projecao.documento}
        alteracoes={grade.alteracoes}
        versaoBase={projecao.versaoBase}
        detalheDaBase={projecao.detalheDaBase}
        editando={projecao.editando}
        acoes={
          <Botao variante="texto" onClick={simular}>
            Histórico e versões
          </Botao>
        }
        aoSalvar={simular}
        aoPublicar={simular}
      />
      <MolduraDaAba>
        <Link
          to={enderecoDaFazenda(props.fazendaId, 'lotes')}
          className="inline-flex min-h-11 items-center text-[13px] text-primary lg:min-h-0"
        >
          ‹ Rebanho
        </Link>
        <CabecalhoDaAba titulo="Projeção de rebanho · 2027" descricao="Ordem: projeção → PAN → insumos (D-319)" />
        {props.avisoDeExemplo}
        <IndicesDaProjecao indices={projecao.indices} />
        <GradeDaProjecaoEditavel projecao={projecao} grade={grade} />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <MovimentosPlanejados
            movimentos={projecao.movimentos}
            aoAdicionar={() => {
              setAdicionando('sim');
            }}
          />
          <GraficoOriginalAtual projecao={projecao} />
        </div>
        {aviso}
        {adicionando === 'sim' ? (
          <DialogoDeAdicionar
            aoFechar={() => {
              setAdicionando('nao');
            }}
            aoConfirmar={simular}
          />
        ) : null}
      </MolduraDaAba>
    </>
  );
}

export function TelaProjecao() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.projecao);
  return (
    <ConteudoDaLeitura leitura={leitura} oQue="a projeção de rebanho">
      {(projecao, aviso) => (
        <ProjecaoEmEdicao projecao={projecao} fazendaId={leitura.fazendaId} avisoDeExemplo={aviso} />
      )}
    </ConteudoDaLeitura>
  );
}
