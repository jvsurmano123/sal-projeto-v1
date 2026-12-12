import { Botao, TabelaDensa } from '@central/ui';
import { Download } from 'lucide-react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { Cartao, ConteudoDaLeitura } from '../../comum';
import { nomeDaPlanilhaDaGestao } from '../componentes/celulasDaPlanilha.ts';
import { abasDaPlanilhaDoCusto, baseDoNomeDoCusto } from '../componentes/planilhaDoCusto.ts';
import { useExportacaoDaGestao } from '../componentes/useExportacaoDaGestao.tsx';
import { BarraDeCarga, percentualSeHouverBase, textoDoPercentual } from '../componentes/BarraDeCarga.tsx';
import { colunasDoCusto, SeloSoDiretoria, totalDoCusto, type VisaoDoCusto } from '../componentes/TabelaDeCusto.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import type { CapacidadeEMargemDeExemplo } from '../tiposDosCustos.ts';
import { useLeituraDaGestao } from '../componentes/useLeituraDaGestao.ts';

export const prancheta = 'T-305' as const;

function CargaPorConsultor({ exemplo }: { readonly exemplo: CapacidadeEMargemDeExemplo }) {
  return (
    <Cartao>
      <header className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-body text-xl font-semibold">Carga por consultor</h2>
        <p className="text-sm text-muted-foreground">horas do mês × capacidade-alvo · linha tracejada = 100%</p>
      </header>
      <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ul className="flex flex-col gap-3">
          {exemplo.carga.map(({ id, nome, horas, capacidade }) => (
            <li key={id} className="grid grid-cols-[8rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
              <span>{nome}</span>
              <BarraDeCarga horas={horas} capacidade={capacidade} />
              <span className="tabular-nums">{textoDoPercentual(percentualSeHouverBase(horas, capacidade))}</span>
            </li>
          ))}
        </ul>
        <div className="text-[13px] leading-5 text-muted-foreground">
          <p className="font-semibold text-foreground">Como as horas são contadas (D-639)</p>
          <p>
            Visitas: check-in até check-out. Escritório: tempo padrão por entrega (PAN = 4 h, relatório de visita = 1,5
            h…), definido em T-608. Sem apontamento manual.
          </p>
        </div>
      </div>
    </Cartao>
  );
}

function ConteudoDoCusto(props: { readonly exemplo: CapacidadeEMargemDeExemplo; readonly visao: VisaoDoCusto }) {
  return (
    <>
      <CargaPorConsultor exemplo={props.exemplo} />
      <Cartao titulo="Custo por cliente" acao={props.visao === 'margem' ? <SeloSoDiretoria /> : undefined}>
        <TabelaDensa
          rotulo="Custo por cliente"
          colunas={colunasDoCusto(props.visao)}
          linhas={props.exemplo.clientes}
          chaveDaLinha={({ id }) => id}
          busca={{ rotulo: 'Buscar cliente', textoDaLinha: ({ cliente, consultor }) => `${cliente} ${consultor}` }}
          contador={(visiveis) => `${String(visiveis.length)} clientes`}
          vazio="Nenhum cliente."
          total={() => totalDoCusto(props.exemplo.total, props.visao)}
        />
      </Cartao>
      <p className="text-[13px] leading-5 text-muted-foreground">
        Custo = horas × custo-hora do consultor + despesas aprovadas (D-637, D-640). Horas de escritório são estimadas
        (≈). Sem custo-hora, tempo padrão de escritório ou despesa aprovada, o valor aparece como "sem base".{' '}
        {props.visao === 'margem'
          ? 'Margem abaixo de 20% fica Crítico (padrão da diretoria).'
          : 'Mensalidade e margem aparecem só para a diretoria.'}
      </p>
    </>
  );
}

export function TelaDoCusto({ visao }: { readonly visao: VisaoDoCusto }) {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeituraDaGestao(exemplos.gestao.lerCapacidadeEMargem);
  const exportacao = useExportacaoDaGestao();
  const titulo = visao === 'margem' ? 'Margem por cliente' : 'Capacidade e custo por cliente';
  const area = visao === 'margem' ? 'Diretoria' : 'Gestão';
  const pronta = leitura.situacao.tipo === 'pronta' ? leitura.situacao.valor : null;
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo={pronta === null ? area : `${area} · ${pronta.alcance} · ${pronta.periodo}`}
        origem={pronta?.origem ?? 'banco'}
        titulo={titulo}
        acao={
          <Botao
            disabled={exportacao.gerando}
            aria-busy={exportacao.gerando}
            onClick={() => {
              exportacao.exportar({
                origem: pronta?.origem ?? null,
                nome: nomeDaPlanilhaDaGestao(baseDoNomeDoCusto(visao), pronta?.periodo ?? ''),
                abas: () => (pronta === null ? [] : abasDaPlanilhaDoCusto(pronta, visao)),
              });
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            Exportar planilha
          </Botao>
        }
      />
      {exportacao.aviso}
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo os custos…">
        {(exemplo) => <ConteudoDoCusto exemplo={exemplo} visao={visao} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}

export function TelaCapacidade() {
  return <TelaDoCusto visao="capacidade" />;
}

export function TelaMargem() {
  return <TelaDoCusto visao="margem" />;
}
