import type { CategoriaAnimal } from '../tipos.ts';
import { CelulaEditavel } from './CelulaEditavel.tsx';

export type CampoDaCategoria = 'pesoDeReferencia' | 'uaPorCabeca' | 'consumoPercentualDoPv';

function CelulasEditaveis(props: {
  readonly categoria: CategoriaAnimal;
  readonly situacao: 'valida' | 'invalida';
  readonly aoEditar: (campo: CampoDaCategoria) => (valor: number) => void;
}) {
  const c = props.categoria;
  const editar = props.aoEditar;
  return (
    <>
      <td className="px-1 py-1 text-right">
        <span className="inline-flex items-center gap-1">
          {c.pesoEstimado === 'sim' ? <span title="Estimado, sem pesagem">≈</span> : null}
          <CelulaEditavel
            rotulo={`Peso de referência de ${c.nome}`}
            valor={c.pesoDeReferencia}
            original={c.pesoOriginal}
            casas={0}
            invalida="nao"
            aoMudar={editar('pesoDeReferencia')}
          />
        </span>
      </td>
      <td className="px-1 py-1 text-right">
        <CelulaEditavel
          rotulo={`UA por cabeça de ${c.nome}`}
          valor={c.uaPorCabeca}
          original={c.uaOriginal}
          casas={2}
          invalida="nao"
          aoMudar={editar('uaPorCabeca')}
        />
      </td>
      <td className="px-1 py-1 text-right">
        <CelulaEditavel
          rotulo={`Consumo em % do PV de ${c.nome}`}
          valor={c.consumoPercentualDoPv}
          original={c.consumoOriginal}
          casas={1}
          invalida={props.situacao === 'invalida' ? 'sim' : 'nao'}
          aoMudar={editar('consumoPercentualDoPv')}
        />
      </td>
    </>
  );
}

export function LinhaDaCategoria(props: {
  readonly categoria: CategoriaAnimal;
  readonly modo: 'rascunho' | 'publicado';
  readonly situacao: 'valida' | 'invalida';
  readonly maximo: number;
  readonly aoEditar: (id: string, campo: CampoDaCategoria, valor: number) => void;
}) {
  const c = props.categoria;
  const invalido = props.situacao === 'invalida';
  const editar = (campo: CampoDaCategoria) => (valor: number) => {
    props.aoEditar(c.id, campo, valor);
  };
  return (
    <tr className="border-t border-border">
      <th scope="row" className="px-3 py-1.5 text-left font-semibold">
        {c.nome}
      </th>
      <td className="px-3 py-1.5">{c.sexo}</td>
      <td className="px-3 py-1.5">{c.idade}</td>
      {props.modo === 'rascunho' ? (
        <CelulasEditaveis categoria={c} situacao={props.situacao} aoEditar={editar} />
      ) : (
        <>
          <td className="px-3 py-1.5 text-right tabular-nums">{c.pesoDeReferencia}</td>
          <td className="px-3 py-1.5 text-right tabular-nums">{c.uaPorCabeca}</td>
          <td className="px-3 py-1.5 text-right tabular-nums">{c.consumoPercentualDoPv}</td>
        </>
      )}
      <td className={`px-3 py-1.5 ${invalido ? 'text-status-danger' : ''}`}>
        {invalido ? `Acima do máx. (${props.maximo.toLocaleString('pt-BR')} % PV)` : c.passaASer}
      </td>
    </tr>
  );
}
