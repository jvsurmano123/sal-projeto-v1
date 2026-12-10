import type { DadosDoMapaDaTelaDePastagem, PastoDaTelaDePastagem } from '@central/aplicacao';
import {
  classificarPeloIndicador,
  INDICADORES_DO_MAPA,
  legendaDoIndicador,
  rotuloDoIndicador,
  type CorDoIndicador,
  type EntradaDoIndicador,
  type IndicadorDoMapa,
} from '@central/dominio';
import { Plus, Upload } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { LinkDeAcao } from '../componentes/LinkDeAcao.tsx';
import { MapaDeTiles } from '../componentes/MapaDeTiles.tsx';

export const prancheta = 'T-230' as const;

const CLASSE_DA_COR: Readonly<Record<CorDoIndicador, string>> = {
  verde: 'bg-signal',
  amarelo: 'bg-status-warning',
  vermelho: 'bg-status-danger',
  cinza: 'bg-muted-foreground',
};

const INDICADOR_PADRAO: IndicadorDoMapa = 'lotacao';

function entradaDoPasto(pasto: PastoDaTelaDePastagem): EntradaDoIndicador {
  const relacao = pasto.lotacaoUaHa === null || pasto.suporteUaHa === 0 ? null : pasto.lotacaoUaHa / pasto.suporteUaHa;
  return {
    relacaoCargaSuporte: relacao,
    condicao: pasto.condicao,
    infestacao: pasto.perfilDeInvasoras === 'sem base' ? null : pasto.nivelDeInfestacao,
    diasDeDescanso: pasto.vedadoHaDias,
    lote: pasto.lote,
  };
}

function classificacao(pasto: PastoDaTelaDePastagem, indicador: IndicadorDoMapa) {
  return classificarPeloIndicador(indicador, entradaDoPasto(pasto));
}

function resumo(conteudo: DadosDoMapaDaTelaDePastagem) {
  const area = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  const efetiva = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  const ha = (valor: number) => valor.toLocaleString('pt-BR');
  return `Pastagem · ${String(conteudo.pastos.length)} pastos · ${ha(area)} ha · ${ha(efetiva)} ha efetivos`;
}

function AcoesDoMapa({ fazendaId }: { readonly fazendaId: string }) {
  return (
    <>
      <LinkDeAcao tipo="secundario" icone={Upload} para={enderecoDaFazenda(fazendaId, 'importar-pastos')}>
        Importar KML/KMZ
      </LinkDeAcao>
      <LinkDeAcao tipo="secundario" icone={Plus} para={enderecoDaFazenda(fazendaId, 'estrutura')}>
        Novo pasto
      </LinkDeAcao>
    </>
  );
}

function Legenda({ indicador }: { readonly indicador: IndicadorDoMapa }) {
  return (
    <ul aria-label={`Legenda de ${rotuloDoIndicador(indicador)}`} className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {legendaDoIndicador(indicador).map((faixa) => (
        <li key={faixa.palavra} className="flex items-center gap-2">
          <span aria-hidden="true" className={`inline-block h-3 w-3 ${CLASSE_DA_COR[faixa.cor]}`} />
          <span className="text-foreground">{faixa.palavra}</span>
        </li>
      ))}
    </ul>
  );
}

function LinhaDoPasto({
  pasto,
  indicador,
}: {
  readonly pasto: PastoDaTelaDePastagem;
  readonly indicador: IndicadorDoMapa;
}) {
  const faixa = classificacao(pasto, indicador);
  const semGeometria = pasto.poligono.length < 3;
  return (
    <li className="flex flex-col gap-1 border-t border-border py-2 first:border-t-0">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-foreground">{pasto.nome}</span>
        <span className="flex items-center gap-2 text-sm">
          <span aria-hidden="true" className={`inline-block h-3 w-3 ${CLASSE_DA_COR[faixa.cor]}`} />
          <span className="text-foreground">{faixa.palavra}</span>
        </span>
      </div>
      <span className="text-xs text-muted-foreground">
        {pasto.retiro} · {pasto.areaHa.toLocaleString('pt-BR')} ha
      </span>
      {semGeometria ? (
        <span className="border border-dashed border-muted-foreground bg-status-estimated-soft px-2 py-1 text-xs leading-4 text-foreground">
          Sem geometria neste pasto: ele aparece na lista, mas ainda não é desenhado no mapa.
        </span>
      ) : null}
    </li>
  );
}

function PainelDosPastos(props: {
  readonly conteudo: DadosDoMapaDaTelaDePastagem;
  readonly indicador: IndicadorDoMapa;
  readonly fazendaId: string;
}) {
  const { conteudo, indicador } = props;
  const area = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  const efetiva = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  const retiros = new Set(conteudo.pastos.map((pasto) => pasto.retiro)).size;
  return (
    <aside aria-label="Pastos cadastrados" className="flex flex-col gap-4 border border-border bg-card p-4">
      <div>
        <h3 className="font-semibold text-foreground">Pastos cadastrados</h3>
        <p className="text-sm leading-5 text-muted-foreground">
          {conteudo.mapaOffline.baixadoEm} · {conteudo.mapaOffline.tamanho}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Pastos</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{conteudo.pastos.length}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Retiros</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{retiros}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Área oficial</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{area.toLocaleString('pt-BR')} ha</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Área efetiva</dt>
          <dd className="text-xl font-semibold tabular-nums text-foreground">{efetiva.toLocaleString('pt-BR')} ha</dd>
        </div>
      </dl>
      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold text-foreground">{rotuloDoIndicador(indicador)}</h4>
        <ul aria-label="Pastos por indicador" className="flex flex-col">
          {conteudo.pastos.map((pasto) => (
            <LinhaDoPasto key={pasto.id} pasto={pasto} indicador={indicador} />
          ))}
        </ul>
      </div>
      <LinkDeAcao tipo="secundario" para={enderecoDaFazenda(props.fazendaId, 'estrutura')}>
        Abrir cadastro de pastos
      </LinkDeAcao>
    </aside>
  );
}

function Corpo(props: {
  readonly conteudo: DadosDoMapaDaTelaDePastagem;
  readonly indicador: IndicadorDoMapa;
  readonly fazendaId: string;
}) {
  const corDoPasto = useCallback(
    (pasto: PastoDaTelaDePastagem) => classificacao(pasto, props.indicador).cor,
    [props.indicador],
  );
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-label="Mapa base" className="flex flex-col gap-3 border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-foreground">Desenho dos pastos</h3>
          <span className="text-xs text-muted-foreground">{props.conteudo.mapaBase.atribuicao}</span>
        </div>
        <Legenda indicador={props.indicador} />
        <MapaDeTiles mapa={props.conteudo.mapaBase} pastos={props.conteudo.pastos} corDoPasto={corDoPasto} />
      </section>
      <PainelDosPastos conteudo={props.conteudo} indicador={props.indicador} fazendaId={props.fazendaId} />
    </div>
  );
}

export function TelaMapa() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.mapa);
  const [indicador, setIndicador] = useState<IndicadorDoMapa>(INDICADOR_PADRAO);
  const pronta = leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo : undefined;
  return (
    <PaginaDaAba
      {...(pronta ? { sobretitulo: resumo(pronta), descricao: `${pronta.dadosDe} · ${pronta.avaliacoesDe}` } : {})}
      titulo="Mapa e pastos"
      leitura={leitura}
      acoes={
        <>
          <Seletor
            rotulo="Pintar por"
            valor={indicador}
            aoMudar={(valor) => {
              const escolhido = INDICADORES_DO_MAPA.find((item) => item.indicador === valor);
              setIndicador(escolhido?.indicador ?? INDICADOR_PADRAO);
            }}
            opcoes={INDICADORES_DO_MAPA.map(({ indicador: valor, rotulo }) => ({ valor, rotulo }))}
          />
          <AcoesDoMapa fazendaId={leitura.fazendaId} />
        </>
      }
    >
      {(conteudo) => <Corpo conteudo={conteudo} indicador={indicador} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
