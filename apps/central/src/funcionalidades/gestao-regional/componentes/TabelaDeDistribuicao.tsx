import { SeloDeStatus } from '@central/ui';
import { Marcador } from '../../comum';
import type { CargaDoConsultor } from '../tiposDosCustos.ts';
import { foiAlterada, type LinhaDistribuida } from './distribuicao.ts';

type Consultores = ReadonlyArray<Pick<CargaDoConsultor, 'id' | 'nome'>>;

function Seletor(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly consultores: Consultores;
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
      {props.consultores.map(({ id, nome }) => (
        <option key={id} value={id}>
          {nome}
        </option>
      ))}
    </select>
  );
}

function detalheDaLinha(linha: LinhaDistribuida) {
  return linha.trocaAte === null ? linha.detalhe : `${linha.detalhe} · troca temporária até ${linha.trocaAte}`;
}

export type EdicaoDaLinha = {
  readonly id: string;
  readonly campo: 'responsavel' | 'secundario';
  readonly valor: string;
};

type PropsDaLinha = {
  readonly linha: LinhaDistribuida;
  readonly marcado: 'sim' | 'nao';
  readonly consultores: Consultores;
  readonly aoMarcar: (id: string) => void;
  readonly aoEditar: (edicao: EdicaoDaLinha) => void;
};

function Linha({ linha, marcado, consultores, aoMarcar, aoEditar }: PropsDaLinha) {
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
          {foiAlterada(linha) ? '• alterado' : detalheDaLinha(linha)}
        </span>
        {linha.semConsultor && !foiAlterada(linha) ? (
          <span className="block pt-1 pl-7.5">
            <SeloDeStatus estado="warning" palavra="Sem consultor" />
          </span>
        ) : null}
      </th>
      <td className="px-3 py-2 text-right tabular-nums">{linha.horasPorMes}</td>
      <td className="px-3 py-2">
        <Seletor
          rotulo={`Responsável por ${linha.nome}`}
          valor={linha.responsavel}
          consultores={consultores}
          aoMudar={(valor) => {
            aoEditar({ id: linha.id, campo: 'responsavel', valor });
          }}
        />
      </td>
      <td className="px-3 py-2">
        <Seletor
          rotulo={`Secundário de ${linha.nome}`}
          valor={linha.secundario}
          consultores={consultores}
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
  readonly consultores: Consultores;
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
              consultores={props.consultores}
              aoMarcar={props.aoMarcar}
              aoEditar={props.aoEditar}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
