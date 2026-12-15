import type { DadosDosHistoricosDaTelaDeRebanho, TipoDeEventoDoRebanhoDaTelaDeRebanho } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { ChipDeFiltro, FaixaDeNumeros, Numero, PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { inteiro } from '../componentes/formatar.ts';
import { AvisoDoEnvio, useEnvio } from '../../comum';
import { AvisoDeRegra } from '../../comum/componentes/AvisoDeRegra.tsx';
import type { AoDecidirOEvento } from '../componentes/DecisaoDaRevisao.tsx';
import { useQuemDecideARevisao } from '../dados/useQuemDecideARevisao.ts';
import { BotaoDeExportar, type OrigemDosDados } from '../componentes/BotaoDeExportar.tsx';
import { MesDoHistorico, type DecisaoNoHistorico } from '../componentes/MesDoHistorico.tsx';
import { abasDaPlanilhaDosHistoricos, NOME_DA_PLANILHA_DOS_HISTORICOS } from '../componentes/planilhaDosHistoricos.ts';

export const prancheta = 'T-215' as const;

export const TITULO_DO_AVISO_DO_HISTORICO = 'O que se decide aqui';
export const TEXTO_DO_AVISO_DO_HISTORICO =
  'Evento em revisão (conflito entre aparelhos) pode ser aceito ou descartado pelo admin da fazenda ou pelo consultor. Evento já aceito não se reverte por aqui: a correção é lançada pela fazenda, no campo ou no app da fazenda. Compra, venda e abate aguardando aprovação são decididos pela fazenda.';

type Tipo = TipoDeEventoDoRebanhoDaTelaDeRebanho | 'todos';

function Resumo({ historico }: { readonly historico: DadosDosHistoricosDaTelaDeRebanho }) {
  const total = historico.nascimentosMacho + historico.nascimentosFemea;
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="Total de nascimentos"
        valor={inteiro(total)}
        unidade={`${inteiro(historico.nascimentosMacho)} M · ${inteiro(historico.nascimentosFemea)} F`}
      />
      <Numero rotulo="Média mensal" valor={inteiro(Math.round(total / historico.mesesComNascimento))} />
      <Numero rotulo="Maior mês" valor={`${historico.maiorMes.rotulo} · ${inteiro(historico.maiorMes.nascimentos)}`} />
      <Numero
        rotulo="Mortes no período"
        valor={inteiro(historico.mortesNoPeriodo)}
        unidade={historico.percentualDeMortes}
      />
    </FaixaDeNumeros>
  );
}

function Filtros(props: {
  readonly historico: DadosDosHistoricosDaTelaDeRebanho;
  readonly tipo: Tipo;
  readonly lote: string;
  readonly aoTipo: (tipo: Tipo) => void;
  readonly aoLote: (lote: string) => void;
}) {
  const { historico } = props;
  const chips: readonly { readonly valor: Tipo; readonly rotulo: string }[] = [
    { valor: 'todos', rotulo: 'Todos' },
    {
      valor: 'nascimento',
      rotulo: `Nascimentos · ${inteiro(historico.nascimentosMacho + historico.nascimentosFemea)}`,
    },
    { valor: 'morte', rotulo: `Mortes · ${inteiro(historico.mortesNoPeriodo)}` },
    { valor: 'transferencia', rotulo: `Transferências · ${inteiro(historico.contagemDeTransferencias)}` },
    { valor: 'ajuste', rotulo: `Ajustes · ${inteiro(historico.contagemDeAjustes)}` },
  ];
  const lotes = [...new Set(historico.eventos.map((evento) => evento.lote))];
  return (
    <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Filtros do histórico">
      {chips.map((chip) => (
        <ChipDeFiltro
          key={chip.valor}
          ativo={chip.valor === props.tipo ? 'sim' : 'nao'}
          aoClicar={() => {
            props.aoTipo(chip.valor);
          }}
        >
          {chip.rotulo}
        </ChipDeFiltro>
      ))}
      <Seletor
        rotulo="Lote"
        valor={props.lote}
        opcoes={[{ valor: '', rotulo: 'Todos os lotes' }, ...lotes.map((lote) => ({ valor: lote, rotulo: lote }))]}
        aoMudar={props.aoLote}
      />
      <Seletor
        rotulo="Período"
        valor={historico.periodo}
        opcoes={[{ valor: historico.periodo, rotulo: historico.periodo }]}
        aoMudar={() => undefined}
      />
    </div>
  );
}

function Historico({
  historico,
  origem,
  decisao,
}: {
  readonly historico: DadosDosHistoricosDaTelaDeRebanho;
  readonly origem: OrigemDosDados;
  readonly decisao: DecisaoNoHistorico | null;
}) {
  const [tipo, setTipo] = useState<Tipo>('todos');
  const [lote, setLote] = useState('');
  const visiveis = historico.eventos.filter(
    (evento) => (tipo === 'todos' || evento.tipo === tipo) && (lote === '' || evento.lote === lote),
  );
  return (
    <>
      <AvisoDeRegra titulo={TITULO_DO_AVISO_DO_HISTORICO} texto={TEXTO_DO_AVISO_DO_HISTORICO} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Filtros historico={historico} tipo={tipo} lote={lote} aoTipo={setTipo} aoLote={setLote} />
        <BotaoDeExportar
          nome={NOME_DA_PLANILHA_DOS_HISTORICOS}
          origem={origem}
          linhas={visiveis.length}
          abas={() => abasDaPlanilhaDosHistoricos(historico.meses, visiveis)}
        />
      </div>
      <Resumo historico={historico} />
      {historico.meses.map((mes, indice) => (
        <MesDoHistorico
          key={mes.id}
          mes={mes}
          eventos={visiveis.filter((evento) => evento.mes === mes.id)}
          abertoNoInicio={indice === 0 ? 'sim' : 'nao'}
          decisao={decisao}
        />
      ))}
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        &quot;Com problema&quot; abre a correção da pendência.
      </p>
    </>
  );
}

export function TelaHistoricos() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.historicos);
  const { situacao, enviar } = useEnvio(leitura.tentarDeNovo);
  const origem = leitura.estado.tipo === 'pronta' ? leitura.estado.origem : 'exemplo';
  const decidirLancamento = gestao.decidirLancamento;
  const podeDecidir = useQuemDecideARevisao(leitura.fazendaId);
  const aoDecidir: AoDecidirOEvento = (evento, decisao) => {
    if (decidirLancamento === undefined) return;
    enviar(decidirLancamento, { id: evento.id, comando: { fazendaId: leitura.fazendaId, decisao, motivo: null } });
  };
  const decisao: DecisaoNoHistorico | null =
    origem === 'real' && decidirLancamento !== undefined
      ? { enviando: situacao.tipo === 'enviando' ? 'sim' : 'nao', aoDecidir, podeDecidir }
      : null;
  return (
    <PaginaDaAba titulo="Rebanho" leitura={leitura}>
      {(historico) => (
        <>
          <AvisoDoEnvio situacao={situacao} />
          <Historico historico={historico} origem={origem} decisao={decisao} />
        </>
      )}
    </PaginaDaAba>
  );
}
