import { Marcador } from '../../comum';
import { foiAlterada, type LinhaDistribuida } from './distribuicao.ts';

function Seletor(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly nomes: ReadonlyArray<string>;
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <select
      aria-label={props.rotulo}
      value={props.valor}
      onChange={(evento) => {
        props.aoMudar(evento.target.value);
      }}
      className="h-9 w-full min-w-40 rounded-none border border-input bg-card px-2 text-sm"
    >
      <option value="">Nenhum</option>
      {props.nomes.map((nome) => (
        <option key={nome} value={nome}>
          {nome}
        </option>
      ))}
    </select>
  );
}

export type EdicaoDaLinha = {
  readonly id: string;
  readonly campo: 'responsavel' | 'secundario';
  readonly valor: string;
};

type PropsDaLinha = {
  readonly linha: LinhaDistribuida;
  readonly marcado: 'sim' | 'nao';
  readonly nomes: ReadonlyArray<string>;
  readonly aoMarcar: (id: string) => void;
  readonly aoEditar: (edicao: EdicaoDaLinha) => void;
};

function Linha({ linha, marcado, nomes, aoMarcar, aoEditar }: PropsDaLinha) {
  return (
    <tr className={`border-t border-border ${foiAlterada(linha) ? 'bg-status-warning-soft' : ''}`}>
      <th scope="row" className="px-3 py-2 text-left font-normal">
        <Marcador
          rotulo={linha.nome}
          checked={marcado === 'sim'}
          aoMudar={() => {
            aoMarcar(linha.id);
          }}
        />
        <span className="block pl-7.5 text-xs text-muted-foreground">
          {foiAlterada(linha) ? '• alterado' : linha.detalhe}
        </span>
      </th>
      <td className="px-3 py-2 text-right tabular-nums">{linha.horasPorMes}</td>
      <td className="px-3 py-2">
        <Seletor
          rotulo={`Responsável por ${linha.nome}`}
          valor={linha.responsavel}
          nomes={nomes}
          aoMudar={(valor) => {
            aoEditar({ id: linha.id, campo: 'responsavel', valor });
          }}
        />
      </td>
      <td className="px-3 py-2">
        <Seletor
          rotulo={`Secundário de ${linha.nome}`}
          valor={linha.secundario}
          nomes={nomes}
          aoMudar={(valor) => {
            aoEditar({ id: linha.id, campo: 'secundario', valor });
          }}
        />
      </td>
    </tr>
  );
}

export function TabelaDeDistribuicao(props: {
  readonly linhas: ReadonlyArray<LinhaDistribuida>;
  readonly marcados: ReadonlyArray<string>;
  readonly nomes: ReadonlyArray<string>;
  readonly aoMarcar: (id: string) => void;
  readonly aoEditar: (edicao: EdicaoDaLinha) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Clientes para distribuir" className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            <th scope="col" className="px-3 py-2 text-left">
              Cliente
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              ≈ h/mês
            </th>
            <th scope="col" className="px-3 py-2 text-left">
              Responsável
            </th>
            <th scope="col" className="px-3 py-2 text-left">
              Secundário
            </th>
          </tr>
        </thead>
        <tbody>
          {props.linhas.map((linha) => (
            <Linha
              key={linha.id}
              linha={linha}
              marcado={props.marcados.includes(linha.id) ? 'sim' : 'nao'}
              nomes={props.nomes}
              aoMarcar={props.aoMarcar}
              aoEditar={props.aoEditar}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
