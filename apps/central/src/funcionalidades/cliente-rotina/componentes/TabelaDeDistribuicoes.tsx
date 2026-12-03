import type { LancamentoDeDistribuicaoDaTelaDeRotina } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { TabelaDeLeitura } from '../../cliente/index.ts';

const ENVIO: Record<LancamentoDeDistribuicaoDaTelaDeRotina['envio'], { estado: EstadoDoSelo; palavra: string }> = {
  enviado: { estado: 'ok', palavra: 'Enviado' },
  aparelho: { estado: 'offline', palavra: 'No aparelho' },
  revisao: { estado: 'conflict', palavra: 'Em revisão' },
};

function Qualidade({ valor }: { readonly valor: LancamentoDeDistribuicaoDaTelaDeRotina['qualidade'] }) {
  if (valor === null) return <span className="text-muted-foreground">—</span>;
  return valor === 'boa' ? (
    <SeloDeStatus estado="ok" palavra="Boa" />
  ) : (
    <SeloDeStatus estado="warning" palavra="Ruim" />
  );
}

function Sacos({ lancamento }: { readonly lancamento: LancamentoDeDistribuicaoDaTelaDeRotina }) {
  return (
    <span className="flex flex-col items-end">
      <span className="font-semibold text-foreground">{lancamento.sacosAdicionados}</span>
      <span className="text-xs leading-4 text-muted-foreground">
        {lancamento.sacosAntes === null ? 'antes: sem registro' : `antes: ${String(lancamento.sacosAntes)}`}
      </span>
    </span>
  );
}

export function TabelaDeDistribuicoes(props: {
  readonly lancamentos: readonly LancamentoDeDistribuicaoDaTelaDeRotina[];
}) {
  return (
    <TabelaDeLeitura
      rotulo="Distribuições"
      chaveDaLinha={(lancamento) => lancamento.id}
      vazio="Nenhuma distribuição neste filtro."
      linhas={props.lancamentos}
      colunas={[
        { id: 'data', titulo: 'Data', tipo: 'texto', celula: (item) => item.data },
        { id: 'retiro', titulo: 'Retiro', tipo: 'texto', celula: (item) => item.retiro },
        { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (item) => item.pasto },
        {
          id: 'local',
          titulo: 'Localização',
          tipo: 'texto',
          celula: (item) => (item.noMapa === 'sim' ? 'No mapa' : 'Fora do mapa'),
        },
        { id: 'sacos', titulo: 'Sacos', tipo: 'numero', celula: (item) => <Sacos lancamento={item} /> },
        {
          id: 'reservatorio',
          titulo: 'Reservatório',
          tipo: 'texto',
          celula: (item) => item.reservatorio ?? <span className="text-muted-foreground">—</span>,
        },
        {
          id: 'qualidade',
          titulo: 'Qualidade do cocho',
          tipo: 'texto',
          celula: (item) => <Qualidade valor={item.qualidade} />,
        },
        {
          id: 'envio',
          titulo: 'Envio',
          tipo: 'texto',
          celula: (item) => <SeloDeStatus estado={ENVIO[item.envio].estado} palavra={ENVIO[item.envio].palavra} />,
        },
      ]}
    />
  );
}
