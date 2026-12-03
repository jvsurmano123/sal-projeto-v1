import type { Visita } from '@central/dominio';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, LinkComoBotao, MolduraDaPagina } from '../../casca';
import {
  ConteudoDaLeitura,
  diasDaSemanaDe,
  nomeDoDia,
  textoDoDia,
  useFazendasDaCarteira,
  Vazio,
} from '../../comum';
import { useVisitas } from '../dados/leituras.ts';

export const prancheta = 'T-103' as const;

function OrdemDasVisitas({ visitas }: { readonly visitas: ReadonlyArray<Visita> }) {
  const { nomeDaFazenda } = useFazendasDaCarteira();
  return (
    <ol className="flex flex-col">
      {visitas.map((visita, posicao) => (
        <li key={visita.id} className="flex gap-3 border-b border-border px-4 py-3 last:border-b-0">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
            {posicao + 1}
          </span>
          <span className="flex min-w-0 grow flex-col gap-0.5">
            <span className="text-sm leading-[18px] font-semibold">
              {nomeDaFazenda(visita.fazendaId)} · {nomeDoDia(visita.dia)} {textoDoDia(visita.dia).slice(0, 5)}
            </span>
            <span className="text-rotulo text-muted-foreground">{visita.objetivo}</span>
          </span>
          <span className="shrink-0 text-sm leading-[18px] font-semibold tabular-nums">
            {visita.hora.slice(0, 5)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function CartaoDaOrdem({ visitas }: { readonly visitas: ReadonlyArray<Visita> }) {
  return (
    <section className="flex max-w-[560px] flex-col border border-border bg-card">
      <header className="flex flex-col gap-0.5 border-b border-border px-4 py-3.5">
        <h2 className="font-body text-titulo-3 font-semibold">Ordem por dia e hora</h2>
        <p className="text-rotulo text-muted-foreground">
          {visitas.length} {visitas.length === 1 ? 'visita' : 'visitas'} na semana
        </p>
      </header>
      <OrdemDasVisitas visitas={visitas} />
      <p className="bg-status-offline-soft px-4 py-3 text-xs leading-4 text-status-offline">
        O mapa e a ordem de menor distância ainda não existem: falta o serviço de rotas.
      </p>
    </section>
  );
}

export function TelaRoteiro() {
  const { gestao } = useCasosDeUso();
  const dias = diasDaSemanaDe(gestao.hoje());
  const leitura = useVisitas(dias[0] ?? '', dias.at(-1) ?? '');
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Agenda › roteiro" titulo="Roteiro da semana">
        {`${textoDoDia(dias[0] ?? '')} a ${textoDoDia(dias.at(-1) ?? '')}`}
      </CabecalhoDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando o roteiro">
        {(todas) => {
          const visitas = todas.filter(({ situacao }) => situacao !== 'cancelada');
          if (visitas.length === 0) return <Vazio titulo="Nenhuma visita na semana">Agende a primeira visita.</Vazio>;
          return (
            <CartaoDaOrdem visitas={visitas} />
          );
        }}
      </ConteudoDaLeitura>
      <LinkComoBotao para={CAMINHOS_DA_MAXIMA.agenda}>Voltar à agenda</LinkComoBotao>
    </MolduraDaPagina>
  );
}
