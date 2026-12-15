import { Botao } from '@central/ui';
import { Download, Info } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Filtros, Vazio } from '../../comum';
import { AbasDaHome } from '../componentes/AbasDaHome.tsx';
import { GraficoDoNucleo } from '../componentes/GraficoDoNucleo.tsx';
import { TabelaDoNucleo, totaisPorMes } from '../componentes/TabelaDoNucleo.tsx';
import { nomeDaPlanilhaDaGestao } from '../componentes/celulasDaPlanilha.ts';
import { abasDaPlanilhaDoNucleo } from '../componentes/planilhaDoNucleo.ts';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import { useExportacaoDaGestao } from '../componentes/useExportacaoDaGestao.tsx';
import { topoDaLeitura } from '../componentes/topoDaLeitura.ts';
import type { AgrupamentoDoNucleo, NucleoDaRegiaoDeExemplo } from '../tipos.ts';
import { useLeituraDaGestao } from '../componentes/useLeituraDaGestao.ts';

export const prancheta = 'T-302' as const;

const AGRUPAMENTOS = [
  { valor: 'nucleo', rotulo: 'Núcleo' },
  { valor: 'consultor', rotulo: 'Consultor' },
  { valor: 'cliente', rotulo: 'Cliente' },
  { valor: 'regiao', rotulo: 'Região' },
] as const;

const PRIMEIRA_COLUNA: Record<AgrupamentoDoNucleo, string> = {
  nucleo: 'Núcleo (Padrões · catálogo)',
  consultor: 'Consultor',
  cliente: 'Cliente',
  regiao: 'Região',
};

function ConteudoDoNucleo({ nucleo }: { readonly nucleo: NucleoDaRegiaoDeExemplo }) {
  const [agrupar, setAgrupar] = useState<AgrupamentoDoNucleo>('nucleo');
  const linhas = nucleo.agrupamentos[agrupar];
  if (linhas.length === 0) {
    return (
      <Vazio titulo="Nenhum PAN publicado na região">
        A previsão soma a demanda de núcleo dos PANs publicados. Assim que um consultor publicar um PAN, ele aparece
        aqui.
      </Vazio>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">Agrupar por</span>
          <Filtros rotulo="Agrupar por" opcoes={AGRUPAMENTOS} ativo={agrupar} aoMudar={setAgrupar} />
        </div>
        <span className="text-[13px] text-muted-foreground">{nucleo.janela} · em toneladas</span>
      </div>
      <p className="flex items-start gap-2 border-l-3 border-status-info bg-status-info-soft p-3 text-sm">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
        <span>
          <strong>Só previsão.</strong> Soma da demanda de núcleo dos PANs publicados. Não compara com vendas nem com
          consumo real, e não gera pedido.
        </span>
      </p>
      <div className="flex flex-col border border-border bg-card">
        <GraficoDoNucleo
          meses={nucleo.meses}
          epocas={nucleo.epocas}
          totais={totaisPorMes(linhas, nucleo.meses.length)}
        />
        <TabelaDoNucleo rotuloDoPrimeiro={PRIMEIRA_COLUNA[agrupar]} meses={nucleo.meses} linhas={linhas} />
      </div>
      <p className="text-[13px] leading-5 text-muted-foreground">
        Clientes sem PAN publicado entram como "sem plano" e não somam ({nucleo.clientesSemPlano} clientes). A diretoria
        soma todas as regiões.
      </p>
    </>
  );
}

export function TelaNucleoDaRegiao() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeituraDaGestao(exemplos.gestao.lerNucleoDaRegiao);
  const exportacao = useExportacaoDaGestao();
  const pronta = leitura.situacao.tipo === 'pronta' ? leitura.situacao.valor : null;
  const topo = topoDaLeitura(leitura.situacao, () => ' · só previsão (D-118)');
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo={topo.sobretitulo}
        origem={topo.origem}
        titulo="Previsão de núcleo"
        acao={
          <Botao
            disabled={exportacao.gerando}
            aria-busy={exportacao.gerando}
            onClick={() => {
              exportacao.exportar({
                origem: pronta?.origem ?? null,
                nome: nomeDaPlanilhaDaGestao('previsao-de-nucleo', pronta?.janela ?? ''),
                abas: () => (pronta === null ? [] : abasDaPlanilhaDoNucleo(pronta)),
              });
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            Exportar planilha
          </Botao>
        }
      />
      <AbasDaHome />
      {exportacao.aviso}
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a previsão…">
        {(nucleo) => <ConteudoDoNucleo nucleo={nucleo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
