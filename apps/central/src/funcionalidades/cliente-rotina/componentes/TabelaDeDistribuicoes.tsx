import type { LancamentoDeDistribuicaoDaTelaDeRotina } from '@central/aplicacao';
import type { EstadoDoSelo } from '@central/ui';
import { Link, useParams } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { TabelaDeLeitura } from '../../cliente/index.ts';
import { TextoDaSituacao } from './TextoDaSituacao.tsx';

type Lancamento = LancamentoDeDistribuicaoDaTelaDeRotina;

const ENVIO: Record<Lancamento['envio'], { estado: EstadoDoSelo; palavra: string }> = {
  enviado: { estado: 'ok', palavra: 'Enviado' },
  aparelho: { estado: 'offline', palavra: 'No aparelho' },
  revisao: { estado: 'conflict', palavra: 'Em revisão' },
};

const TRACO = <span className="text-muted-foreground">—</span>;

function Qualidade({ valor }: { readonly valor: Lancamento['qualidade'] }) {
  if (valor === null) return TRACO;
  return valor === 'boa' ? (
    <TextoDaSituacao estado="ok" palavra="Boa" />
  ) : (
    <TextoDaSituacao estado="danger" palavra="Ruim" />
  );
}

function Envio({ valor }: { readonly valor: Lancamento['envio'] }) {
  const { estado, palavra } = ENVIO[valor];
  if (valor === 'enviado') return <span className="text-[13px] font-medium text-status-ok">{palavra}</span>;
  if (valor === 'aparelho') return <span className="text-[13px] font-medium text-status-offline">{palavra}</span>;
  return <TextoDaSituacao estado={estado} palavra={palavra} />;
}

function Localizacao({ lancamento }: { readonly lancamento: Lancamento }) {
  const { fazendaId = '' } = useParams();
  if (lancamento.noMapa === 'nao') return <span className="text-muted-foreground">N/A</span>;
  return (
    <Link
      to={enderecoDaFazenda(fazendaId, 'mapa')}
      aria-label={`Ver ${lancamento.pasto} no mapa`}
      className="text-primary hover:underline"
    >
      ver no mapa
    </Link>
  );
}

export function TabelaDeDistribuicoes(props: {
  readonly lancamentos: readonly Lancamento[];
  readonly selecionados: ReadonlySet<string>;
  readonly aoAlternar: (id: string) => void;
}) {
  return (
    <TabelaDeLeitura
      rotulo="Distribuições"
      chaveDaLinha={(lancamento) => lancamento.id}
      vazio="Nenhuma distribuição neste filtro."
      linhas={props.lancamentos}
      colunas={[
        {
          id: 'selecao',
          titulo: '',
          tipo: 'texto',
          celula: (item) => (
            <input
              type="checkbox"
              aria-label={`Selecionar ${item.pasto} · ${item.data}`}
              checked={props.selecionados.has(item.id)}
              onChange={() => {
                props.aoAlternar(item.id);
              }}
              className="size-4 accent-primary"
            />
          ),
        },
        { id: 'data', titulo: 'Data', tipo: 'texto', celula: (item) => item.data },
        { id: 'retiro', titulo: 'Retiro', tipo: 'texto', celula: (item) => item.retiro },
        { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (item) => item.pasto },
        {
          id: 'local',
          titulo: 'Localização',
          tipo: 'texto',
          celula: (item) => <Localizacao lancamento={item} />,
        },
        {
          id: 'sacos',
          titulo: 'Sacos (antes → +)',
          tipo: 'numero',
          celula: (item) =>
            `${item.sacosAntes === null ? '—' : String(item.sacosAntes)} → +${String(item.sacosAdicionados)}`,
        },
        {
          id: 'reservatorio',
          titulo: 'Reservatório',
          tipo: 'texto',
          celula: (item) => item.reservatorio ?? TRACO,
        },
        { id: 'qualidade', titulo: 'Qualidade', tipo: 'texto', celula: (item) => <Qualidade valor={item.qualidade} /> },
        { id: 'envio', titulo: 'Envio', tipo: 'texto', celula: (item) => <Envio valor={item.envio} /> },
      ]}
    />
  );
}
