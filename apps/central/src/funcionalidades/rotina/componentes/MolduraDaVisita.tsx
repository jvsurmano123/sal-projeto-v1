import { SeloDeStatus } from '@central/ui';
import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { CabecalhoDaPagina, CAMINHOS_DA_MAXIMA, LinkComoBotao, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, textoDoDia, useFazendasDaCarteira, Vazio } from '../../comum';
import { useVisitaAberta, type VisitaAberta } from '../dados/useVisitaAberta.ts';
import { SELO_DA_VISITA } from '../textos.ts';
import { VisitaEmPartes, type ParteDaVisita } from './VisitaEmPartes.tsx';

type VisitaLida = NonNullable<VisitaAberta>['visita'];

export function MolduraDaVisita(props: {
  readonly titulo: string;
  readonly contexto?: ParteDaVisita;
  readonly children: (visita: VisitaLida, aoGravar: () => void) => ReactNode;
}) {
  const { visitaId } = useParams();
  const { situacao, atualizar, reler } = useVisitaAberta(visitaId ?? '');
  const { nomeDaFazenda } = useFazendasDaCarteira();
  const conteudo = (aberta: NonNullable<VisitaAberta>) => {
    const { visita, tipo } = aberta;
    const fazenda = nomeDaFazenda(visita.fazendaId);
    const dia = textoDoDia(visita.dia);
    const emPartes = tipo === 'em_partes';
    const comTrilha = props.contexto === 'relatorio' && !emPartes;
    return (
      <>
        <CabecalhoDaPagina
          sobretitulo={comTrilha ? `${fazenda} › visita de ${dia.slice(0, 5)}` : fazenda}
          titulo={emPartes ? `Visita de ${dia.slice(0, 5)}` : props.titulo}
        >
          {`${visita.objetivo} · ${dia} às ${visita.hora.slice(0, 5)}`}
        </CabecalhoDaPagina>
        <div>
          <SeloDeStatus {...SELO_DA_VISITA[visita.situacao]} />
        </div>
        {emPartes ? (
          <VisitaEmPartes key={visita.id} aberta={aberta} fazenda={fazenda} inicial={props.contexto} reler={reler} />
        ) : (
          props.children(visita, atualizar)
        )}
      </>
    );
  };
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={{ situacao, atualizar }} rotulo="Carregando a visita">
        {(aberta) =>
          aberta === null ? (
            <Vazio titulo="Visita não encontrada">Ela não existe ou não é da sua carteira.</Vazio>
          ) : (
            conteudo(aberta)
          )
        }
      </ConteudoDaLeitura>
      <LinkComoBotao para={CAMINHOS_DA_MAXIMA.agenda}>Voltar à agenda</LinkComoBotao>
    </MolduraDaPagina>
  );
}
