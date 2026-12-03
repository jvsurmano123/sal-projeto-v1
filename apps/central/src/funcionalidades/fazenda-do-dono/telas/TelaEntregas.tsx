import { SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Filtros } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { PreviaDaEntrega } from '../componentes/PreviaDaEntrega.tsx';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { OrigemDaLeitura } from '../portas.ts';
import type { EntregaRecebida, TipoDeEntrega } from '../tipos.ts';

export const prancheta = 'T-401' as const;

type Filtro = 'todas' | 'nao_lidas' | TipoDeEntrega;

const FILTROS_DE_TIPO: ReadonlyArray<{ readonly valor: TipoDeEntrega; readonly rotulo: string }> = [
  { valor: 'PAN', rotulo: 'Planos (PAN, metas…)' },
  { valor: 'Fechamento', rotulo: 'Fechamentos' },
  { valor: 'Relatório', rotulo: 'Relatórios de visita' },
  { valor: 'Retrospectiva', rotulo: 'Retrospectiva' },
];

function SeloDaEntrega(props: { readonly entrega: EntregaRecebida; readonly lida: 'sim' | 'nao' }) {
  const { entrega } = props;
  if (props.lida === 'nao') return <SeloDeStatus estado="info" palavra="Nova · não aberta" />;
  if (entrega.vigente === 'sim') return <SeloDeStatus estado="ok" palavra={`v${String(entrega.versao)} · vigente`} />;
  return <SeloDeStatus estado="offline" palavra={`Lida ${entrega.lidaEm ?? 'agora'}`} />;
}

function LinhaDaEntrega(props: {
  readonly entrega: EntregaRecebida;
  readonly lida: 'sim' | 'nao';
  readonly selecionada: 'sim' | 'nao';
  readonly aoSelecionar: () => void;
}) {
  const { entrega } = props;
  return (
    <li className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-pressed={props.selecionada === 'sim'}
        onClick={props.aoSelecionar}
        className={`flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-secondary ${props.selecionada === 'sim' ? 'border-l-3 border-l-primary bg-secondary' : ''}`}
      >
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="text-[15px] leading-[18px] font-semibold">{entrega.titulo}</span>
          <span className="text-[13px] leading-4 text-muted-foreground">
            {entrega.autora} · {entrega.detalhe}
          </span>
        </span>
        <SeloDaEntrega entrega={entrega} lida={props.lida} />
      </button>
    </li>
  );
}

function salvarPdf(pdf: Uint8Array, nome: string): void {
  const endereco = URL.createObjectURL(new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }));
  const ancora = document.createElement('a');
  ancora.href = endereco;
  ancora.download = nome;
  ancora.click();
  URL.revokeObjectURL(endereco);
}

function useComandosDaEntrega(avisar: (mensagem: string | null) => void) {
  const { exemplos, baixarEntrega } = useCasosDeUso();
  return {
    abrir: async (entrega: EntregaRecebida) => {
      const feito = await exemplos.fazenda.marcarEntregaLida(entrega.id);
      if (!feito.ok) avisar('Não deu para registrar a leitura. Tente de novo.');
      else avisar(feito.valor === 'exemplo' ? 'A leitura não foi registrada.' : null);
    },
    baixar: async (entrega: EntregaRecebida) => {
      if (entrega.arquivo === undefined) {
        avisar('O PDF não foi gerado.');
        return;
      }
      const baixado = await baixarEntrega(entrega.arquivo);
      if (baixado.ok) salvarPdf(baixado.valor, `${entrega.titulo} v${String(entrega.versao)}.pdf`);
      else avisar('Não deu para baixar o PDF. Tente de novo.');
    },
  };
}

function CorpoDasEntregas(props: {
  readonly entregas: ReadonlyArray<EntregaRecebida>;
  readonly origem: OrigemDaLeitura;
}) {
  const { entregas } = props;
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [abertas, setAbertas] = useState<ReadonlyArray<string>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const comandos = useComandosDaEntrega(setAviso);
  const lida = (entrega: EntregaRecebida) => entrega.nova === 'nao' || abertas.includes(entrega.id);
  const opcoes = [
    { valor: 'todas' as const, rotulo: `Todas · ${String(entregas.length)}` },
    { valor: 'nao_lidas' as const, rotulo: `Não lidas · ${String(entregas.filter((e) => !lida(e)).length)}` },
    ...FILTROS_DE_TIPO,
  ];
  const visiveis = entregas.filter((entrega) => {
    if (filtro === 'todas') return true;
    return filtro === 'nao_lidas' ? !lida(entrega) : entrega.tipo === filtro;
  });
  const atual = visiveis.find((entrega) => entrega.id === selecionada) ?? visiveis[0];
  return (
    <>
      <Filtros rotulo="Tipo de entrega" opcoes={opcoes} ativo={filtro} aoMudar={setFiltro} />
      <AvisoDeExemplo mensagem={aviso} origem={props.origem} />
      <div className="flex flex-col items-start gap-4 lg:flex-row">
        <ul className="flex w-full min-w-0 grow flex-col border border-border bg-card lg:basis-0">
          {visiveis.map((entrega) => (
            <LinhaDaEntrega
              key={entrega.id}
              entrega={entrega}
              lida={lida(entrega) ? 'sim' : 'nao'}
              selecionada={entrega.id === atual?.id ? 'sim' : 'nao'}
              aoSelecionar={() => {
                setSelecionada(entrega.id);
              }}
            />
          ))}
        </ul>
        {atual === undefined ? null : (
          <PreviaDaEntrega
            entrega={atual}
            avisar={setAviso}
            aoBaixar={() => {
              void comandos.baixar(atual);
            }}
            aoAbrir={() => {
              setAbertas((anteriores) => [...anteriores, atual.id]);
              void comandos.abrir(atual);
            }}
          />
        )}
      </div>
    </>
  );
}

export function TelaEntregas() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerEntregas}
      area="Acompanhamento"
      titulo="Entregas recebidas"
      descricao="O que a Máxima entregou para a fazenda: planos, fechamentos, relatórios e retrospectivas."
    >
      {(entregas, origem) => <CorpoDasEntregas entregas={entregas} origem={origem} />}
    </TelaDaFazenda>
  );
}
