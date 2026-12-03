import { podeAbrirAreaDaFazenda } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type { ReactNode } from 'react';
import { CabecalhoDaPagina, MolduraDaPagina, useFazendaDaSessao } from '../../casca';
import { ConteudoDaLeitura, SeloDeExemplo, useLeitura, type ErroDaLeitura } from '../../comum';

export function usePermissoes() {
  const fazenda = useFazendaDaSessao();
  return {
    fazenda,
    vePreco: podeAbrirAreaDaFazenda(fazenda.papel, 'valores'),
    age: fazenda.papel !== 'leitura',
    aprova: podeAbrirAreaDaFazenda(fazenda.papel, 'aprovacoes'),
    ehDono: fazenda.papel === 'admin' || fazenda.papel === 'dono_cliente',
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
  readonly ler: () => Promise<Resultado<T, ErroDaLeitura>>;
  readonly area: string;
  readonly sobretitulo?: string;
  readonly cabecalho?: ModoDoCabecalho;
  readonly titulo: string;
  readonly descricao?: string;
  readonly acaoDoCabecalho?: ReactNode;
  readonly children: (valor: T) => ReactNode;
}) {
  const { fazenda } = usePermissoes();
  const leitura = useLeitura(props.ler);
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
      <SeloDeExemplo />
      <ConteudoDaLeitura leitura={leitura} rotulo={`Abrindo ${props.titulo}…`}>
        {props.children}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
