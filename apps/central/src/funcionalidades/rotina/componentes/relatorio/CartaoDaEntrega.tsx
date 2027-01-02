import { novidadeDepoisDaEntrega, podeEntregarORelatorio, type EntregaDaVisita } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import type { PortasDoRelatorio } from '../../dados/portasDoRelatorio.ts';
import { useConsultorResponsavel } from '../../dados/useConsultorResponsavel.ts';
import type { EdicaoDoRelatorio } from '../../dados/useEdicaoDoRelatorio.ts';
import { useEntregaDaVisita, type EntregaDaVisitaNaTela } from '../../dados/useEntregaDaVisita.ts';
import { usePrazoDaVisita } from '../../dados/usePrazoDaVisita.ts';
import type { VisitaAberta, VisitaComRelatorio } from '../../dados/useVisitaAberta.ts';
import { contar, diaEHoraDe, seloDoPrazo } from '../../textos.ts';
import { JanelasDaEntrega } from './JanelasDaEntrega.tsx';
import { avisoDasFotosNoCelular } from './textosDaEntrega.ts';

type Props = {
  readonly aberta: VisitaComRelatorio;
  readonly fazenda: string;
  readonly portas: PortasDoRelatorio;
  readonly edicao: EdicaoDoRelatorio;
  readonly reler: () => Promise<VisitaAberta>;
};

const LARGO = 'h-11 w-full justify-center whitespace-normal';

function Aviso({ children }: { readonly children: string }) {
  return (
    <p role="status" className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm">
      {children}
    </p>
  );
}

function JaEntregue({ entrega, edicao }: { readonly entrega: EntregaDaVisita; readonly edicao: EdicaoDoRelatorio }) {
  const novidade = novidadeDepoisDaEntrega(entrega, edicao.montado);
  const aindaVe = `O cliente ainda vê a versão ${String(entrega.versao)}.`;
  return (
    <>
      <p className="text-sm">
        <SeloDeStatus
          estado="ok"
          palavra={`Entregue em ${diaEHoraDe(entrega.entregueEm)} · versão ${String(entrega.versao)}`}
        />
      </p>
      {novidade === 'dados_novos' ? <Aviso>{`Chegaram dados do celular depois da entrega. ${aindaVe}`}</Aviso> : null}
      {novidade === 'texto_ou_fotos' ? <Aviso>{`O relatório mudou depois da entrega. ${aindaVe}`}</Aviso> : null}
    </>
  );
}

function PrazoDaEntrega({ visitaId }: { readonly visitaId: string }) {
  const prazo = usePrazoDaVisita(visitaId);
  if (prazo === null) return null;
  return (
    <p className="text-sm">
      <SeloDeStatus {...seloDoPrazo(prazo)} />
    </p>
  );
}

function QuemEntrega({ fazendaId }: { readonly fazendaId: string }) {
  const nome = useConsultorResponsavel(fazendaId);
  return (
    <p role="status" className="text-sm">
      {nome === null ? 'Quem entrega é o consultor responsável.' : `Quem entrega é o consultor responsável: ${nome}.`}
    </p>
  );
}

function rotuloDaEntrega(ultima: EntregaDaVisita | undefined, edicao: EdicaoDoRelatorio): string | null {
  if (ultima === undefined) return 'Entregar ao cliente';
  const igual = ultima.relatorio !== null && novidadeDepoisDaEntrega(ultima, edicao.montado) === null;
  return igual ? null : `Entregar versão ${String(ultima.versao + 1)}`;
}

function faltaNoResumo({ montado, longoDemais }: EdicaoDoRelatorio): string | null {
  if (longoDemais) return 'Encurte o resumo para entregar';
  return montado.resumo.situacao === 'vazio' ? 'Escreva o resumo para entregar' : null;
}

function BotoesDaEntrega(props: {
  readonly entrega: EntregaDaVisitaNaTela;
  readonly edicao: EdicaoDoRelatorio;
  readonly rotulo: string | null;
}) {
  const { entrega, edicao, rotulo } = props;
  const { tipo } = entrega.passo;
  const falta = faltaNoResumo(edicao);
  const ocupado = tipo === 'abrindo_previa' || tipo === 'conferindo' || edicao.salvandoFoto;
  return (
    <>
      <Botao
        variante="secundario"
        className={LARGO}
        disabled={ocupado && tipo !== 'abrindo_previa'}
        carregando={tipo === 'abrindo_previa'}
        textoCarregando="Montando a prévia…"
        onClick={() => void entrega.verPrevia()}
      >
        Ver como o cliente recebe
      </Botao>
      {rotulo === null ? null : (
        <Botao
          className={LARGO}
          disabled={falta !== null || edicao.envio.tipo === 'mudou' || (ocupado && tipo !== 'conferindo')}
          carregando={tipo === 'conferindo'}
          textoCarregando="Preparando as fotos…"
          onClick={() => void entrega.conferir()}
        >
          {falta ?? rotulo}
        </Botao>
      )}
    </>
  );
}

export function CartaoDaEntrega(props: Props) {
  const { aberta, edicao } = props;
  const { visita, lido, usuario } = aberta;
  const { montado } = edicao;
  const entrega = useEntregaDaVisita(props);
  const [ultima] = lido.entregas;
  const podeEntregar = podeEntregarORelatorio(usuario, visita.fazendaId).ok;
  const rotulo = podeEntregar ? rotuloDaEntrega(ultima, edicao) : null;
  return (
    <section aria-label="Entrega" className="flex flex-col gap-3 border border-border bg-card p-4 lg:sticky lg:top-4">
      <h2 className="font-body text-titulo-3 font-semibold">Entrega</h2>
      {ultima === undefined ? <PrazoDaEntrega visitaId={visita.id} /> : <JaEntregue entrega={ultima} edicao={edicao} />}
      <p className="text-sm text-muted-foreground tabular-nums">
        {`${contar(montado.fotosQueVao, 'foto', 'fotos')} · ${contar(montado.combinamos.length, 'ação', 'ações')}`}
      </p>
      {montado.fotosNoCelular === 0 ? null : <Aviso>{avisoDasFotosNoCelular(montado.fotosNoCelular)}</Aviso>}
      <BotoesDaEntrega entrega={entrega} edicao={edicao} rotulo={rotulo} />
      {podeEntregar ? null : <QuemEntrega fazendaId={visita.fazendaId} />}
      {entrega.passo.tipo === 'falhou' ? (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm">
          {entrega.passo.texto}
        </p>
      ) : null}
      <JanelasDaEntrega
        fazenda={props.fazenda}
        rotulo={rotulo ?? ''}
        versaoEntregue={ultima?.versao}
        entrega={entrega}
      />
    </section>
  );
}
