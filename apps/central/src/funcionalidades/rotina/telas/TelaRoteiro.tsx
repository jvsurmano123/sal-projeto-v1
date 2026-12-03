import type { Visita } from '@central/dominio';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, LinkComoBotao, MolduraDaPagina } from '../../casca';
import {
  Cartao,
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
        <li key={visita.id} className="flex items-center gap-4 border-t border-border py-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {posicao + 1}
          </span>
          <span>
            <span className="block font-semibold">
              {nomeDaFazenda(visita.fazendaId)} · {nomeDoDia(visita.dia)} {textoDoDia(visita.dia).slice(0, 5)} ·{' '}
              {visita.hora.slice(0, 5)}
            </span>
            <span className="block text-sm text-muted-foreground">{visita.objetivo}</span>
          </span>
        </li>
      ))}
    </ol>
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
            <Cartao titulo="Ordem por dia e hora">
              <OrdemDasVisitas visitas={visitas} />
              <p className="text-sm text-muted-foreground">
                O mapa e a ordem de menor distância ainda não existem: falta o serviço de rotas.
              </p>
            </Cartao>
          );
        }}
      </ConteudoDaLeitura>
      <LinkComoBotao para={CAMINHOS_DA_MAXIMA.agenda}>Voltar à agenda</LinkComoBotao>
    </MolduraDaPagina>
  );
}
