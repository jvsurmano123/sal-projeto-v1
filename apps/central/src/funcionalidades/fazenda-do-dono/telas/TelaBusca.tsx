import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, caminhoNaFazenda, MolduraDaPagina } from '../../casca';
import { Entrada, Filtros } from '../../comum';
import { ResultadosDaBusca } from '../../comum/componentes/ResultadosDaBusca.tsx';
import { useBuscaNoServidor, type BuscarPagina } from '../../comum/dados/useBuscaNoServidor.ts';
import { usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { ResultadoDeBusca } from '../tipos.ts';

export const prancheta = 'T-111' as const;

type Tipo = ResultadoDeBusca['tipo'];

type Filtro = 'todos' | Tipo;

const TIPOS_DA_FAZENDA: ReadonlyArray<Tipo> = ['lote', 'pasto', 'entrega', 'documento'];

const FILTROS: ReadonlyArray<{ readonly valor: Filtro; readonly rotulo: string }> = [
  { valor: 'todos', rotulo: 'Tudo' },
  { valor: 'lote', rotulo: 'Lotes' },
  { valor: 'pasto', rotulo: 'Pastos' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'documento', rotulo: 'Documentos' },
];

const TRECHO_DO_TIPO: Readonly<Record<Tipo, string>> = {
  lote: 'rebanho',
  pasto: 'pastagem',
  entrega: 'entregas',
  documento: 'documentos',
};

function ListaDaFazenda(props: { readonly fazendaId: string; readonly resultados: ReadonlyArray<ResultadoDeBusca> }) {
  return (
    <ul className="flex flex-col divide-y divide-border border border-border bg-card">
      {props.resultados.map((resultado) => (
        <li key={resultado.id}>
          <Link
            to={caminhoNaFazenda(props.fazendaId, TRECHO_DO_TIPO[resultado.tipo])}
            className="flex min-h-11 flex-col gap-0.5 px-4 py-3 text-sm hover:bg-secondary"
          >
            <span className="font-medium">{resultado.titulo}</span>
            <span className="text-[13px] text-muted-foreground">{resultado.contexto}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TelaBusca() {
  const { exemplos } = useCasosDeUso();
  const { lerBusca } = exemplos.fazenda;
  const { fazenda } = usePermissoes();
  const { fazendaId } = fazenda;
  const [texto, setTexto] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const buscar = useCallback<BuscarPagina<ResultadoDeBusca>>(
    async (termo, deslocamento) => {
      const lido = await lerBusca({
        fazendaId,
        termo,
        tipos: filtro === 'todos' ? TIPOS_DA_FAZENDA : [filtro],
        deslocamento,
      });
      if (!lido.ok) return lido;
      const { conteudo, origem } = lido.valor;
      return { ok: true, valor: { ...conteudo, exemplo: origem === 'exemplo' } };
    },
    [lerBusca, fazendaId, filtro],
  );
  const busca = useBuscaNoServidor(buscar, texto);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo={`${fazenda.nome} · Só online`} titulo="Busca" />
      <Entrada
        rotulo={`Buscar em ${fazenda.nome}: lote, pasto, entrega…`}
        type="search"
        valor={texto}
        aoMudar={setTexto}
      />
      <Filtros rotulo="Tipo de resultado" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <ResultadosDaBusca busca={busca} vazio="Tente outro nome ou tire o filtro de tipo.">
        {(resultados) => <ListaDaFazenda fazendaId={fazendaId} resultados={resultados} />}
      </ResultadosDaBusca>
      <p className="text-[13px] text-muted-foreground">Só online · só o que é de {fazenda.nome}</p>
    </MolduraDaPagina>
  );
}
