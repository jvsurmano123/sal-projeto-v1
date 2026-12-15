import { areaDaFazendaLiberada, podeAbrirAreaDaFazenda } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import { useCallback, type ReactNode } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { ConteudoDaLeitura, SeloDeExemplo, useLeitura, type ErroDaLeitura } from '../../comum';
import type { LidoDaFazenda, OrigemDaLeitura } from '../portas.ts';

const QUEM_AVALIA = new Set(['admin', 'dono_cliente', 'gerente']);

export function usePermissoes() {
  const fazenda = useFazendaDaSessao();
  return {
    fazenda,
    vePreco: podeAbrirAreaDaFazenda(fazenda.papel, 'valores'),
    age: fazenda.papel !== 'leitura',
    aprova: areaDaFazendaLiberada(fazenda, 'aprovacoes'),
    ehDono: fazenda.papel === 'admin' || fazenda.papel === 'dono_cliente',
    avalia: QUEM_AVALIA.has(fazenda.papel),
  };
}

type ModoDoCabecalho = 'completo' | 'sem_sobretitulo' | 'nenhum';

function sobretituloDe(
  props: { readonly area: string; readonly sobretitulo?: string; readonly cabecalho?: ModoDoCabecalho },
  fazenda: string,
) {
  if (props.cabecalho === 'sem_sobretitulo') return {};
  return { sobretitulo: props.sobretitulo ?? `${fazenda} · ${props.area}` };
}

export function TelaDaFazenda<T>(props: {
  readonly ler: (fazendaId: string) => Promise<Resultado<LidoDaFazenda<T>, ErroDaLeitura>>;
  readonly area: string;
  readonly sobretitulo?: string;
  readonly cabecalho?: ModoDoCabecalho;
  readonly titulo: string;
  readonly descricao?: string;
  readonly acaoDoCabecalho?: ReactNode;
  readonly children: (valor: T, origem: OrigemDaLeitura) => ReactNode;
}) {
  const { fazenda } = usePermissoes();
  const { ler } = props;
  const lerDaFazenda = useCallback(() => ler(fazenda.fazendaId), [ler, fazenda.fazendaId]);
  const leitura = useLeitura(lerDaFazenda);
  return (
    <MolduraDaPagina>
      {props.cabecalho === 'nenhum' ? null : (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <CabecalhoDaPagina {...sobretituloDe(props, fazenda.nome)} titulo={props.titulo}>
            {props.descricao}
          </CabecalhoDaPagina>
          {props.acaoDoCabecalho}
        </div>
      )}
      <ConteudoDaLeitura leitura={leitura} rotulo={`Abrindo ${props.titulo}…`}>
        {(lido) => (
          <>
            {lido.origem === 'exemplo' ? <SeloDeExemplo /> : null}
            {props.children(lido.conteudo, lido.origem)}
          </>
        )}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
