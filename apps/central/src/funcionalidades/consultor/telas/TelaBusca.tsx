import { TAMANHO_DA_PAGINA_DA_BUSCA, TIPOS_DA_BUSCA_NA_CENTRAL } from '@central/dominio';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { Entrada, Filtros } from '../../comum';
import { ResultadosDaBusca } from '../../comum/componentes/ResultadosDaBusca.tsx';
import { useBuscaNoServidor, type BuscarPagina } from '../../comum/dados/useBuscaNoServidor.ts';
import { caminhoDoResultadoDaBusca } from '../caminhoDoResultado.ts';
import type { ResultadoDeBusca, TipoDeResultado } from '../tipos.ts';

type Filtro = 'todos' | TipoDeResultado;

export const prancheta = 'T-111' as const;

const TIPOS: ReadonlyArray<{ readonly valor: TipoDeResultado; readonly rotulo: string }> = [
  { valor: 'cliente', rotulo: 'Clientes' },
  { valor: 'fazenda', rotulo: 'Fazendas' },
  { valor: 'lote', rotulo: 'Lotes' },
  { valor: 'pasto', rotulo: 'Pastos' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'documento', rotulo: 'Documentos' },
];

const FILTROS: ReadonlyArray<{ readonly valor: Filtro; readonly rotulo: string }> = [
  { valor: 'todos', rotulo: 'Tudo' },
  ...TIPOS,
];

function LinhaDoResultado({ resultado }: { readonly resultado: ResultadoDeBusca }) {
  const caminho = caminhoDoResultadoDaBusca(resultado);
  const conteudo = (
    <>
      <span className="text-base leading-5 font-semibold">{resultado.titulo}</span>
      <span className="text-sm leading-[18px] text-muted-foreground">{resultado.contexto}</span>
    </>
  );
  return (
    <li>
      {caminho === null ? (
        <div className="flex flex-col gap-0.5 px-4 py-3">{conteudo}</div>
      ) : (
        <Link to={caminho} className="flex min-h-11 flex-col gap-0.5 px-4 py-3 hover:bg-secondary">
          {conteudo}
        </Link>
      )}
    </li>
  );
}

function GrupoDeResultados(props: { readonly rotulo: string; readonly itens: ReadonlyArray<ResultadoDeBusca> }) {
  return (
    <section>
      <h2 className="bg-secondary px-4 py-2 font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {props.rotulo}
      </h2>
      <ul className="flex flex-col divide-y divide-border border-b border-border">
        {props.itens.map((resultado) => (
          <LinhaDoResultado key={`${resultado.tipo}:${resultado.id}`} resultado={resultado} />
        ))}
      </ul>
    </section>
  );
}

function ListaPorTipo({ resultados }: { readonly resultados: ReadonlyArray<ResultadoDeBusca> }) {
  return (
    <div className="flex flex-col border-t border-border bg-card">
      {TIPOS.filter(({ valor }) => resultados.some((resultado) => resultado.tipo === valor)).map(
        ({ valor, rotulo }) => (
          <GrupoDeResultados
            key={valor}
            rotulo={rotulo}
            itens={resultados.filter((resultado) => resultado.tipo === valor)}
          />
        ),
      )}
    </div>
  );
}

export function TelaBusca() {
  const { exemplos } = useCasosDeUso();
  const { lerBusca } = exemplos.consultor;
  const [texto, setTexto] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const buscar = useCallback<BuscarPagina<ResultadoDeBusca>>(
    async (termo, deslocamento) => {
      const lido = await lerBusca({
        termo,
        tipos: filtro === 'todos' ? TIPOS_DA_BUSCA_NA_CENTRAL : [filtro],
        deslocamento,
      });
      if (!lido.ok) return lido;
      const { resultados, total, origem } = lido.valor;
      return { ok: true, valor: { resultados, total, exemplo: origem === 'exemplo' } };
    },
    [lerBusca, filtro],
  );
  const busca = useBuscaNoServidor(buscar, texto);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Só online" titulo="Busca" />
      <Entrada
        rotulo="Buscar cliente, fazenda, lote, pasto, entrega ou documento"
        type="search"
        valor={texto}
        aoMudar={setTexto}
      />
      <Filtros rotulo="Tipo de resultado" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <ResultadosDaBusca
        busca={busca}
        vazio={
          <>
            <p className="text-foreground">Nada encontrado para &quot;{busca.termo}&quot; na sua carteira.</p>
            <p>Dica: procure pelo nome do lote, do pasto ou da fazenda, ou tire o filtro de tipo.</p>
          </>
        }
      >
        {(resultados) => <ListaPorTipo resultados={resultados} />}
      </ResultadosDaBusca>
      <p className="text-sm text-muted-foreground">
        Só online · mostra só o que você tem permissão de ver · {TAMANHO_DA_PAGINA_DA_BUSCA} por vez
      </p>
    </MolduraDaPagina>
  );
}
