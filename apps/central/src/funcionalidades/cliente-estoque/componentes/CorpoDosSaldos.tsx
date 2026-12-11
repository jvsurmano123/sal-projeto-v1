import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { Link, useParams } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { CartaoDoPainel } from './CartaoDoPainel.tsx';
import { GraficoDeConsumo } from './GraficoDeConsumo.tsx';
import { TabelaDeBatidas } from './TabelaDeBatidas.tsx';
import { TabelaDeSaldos, type AcoesDoSaldo } from './TabelaDeSaldos.tsx';

export function CorpoDosSaldos(props: {
  readonly conteudo: DadosDosSaldosDaTelaDeEstoque;
  readonly acoes: AcoesDoSaldo;
}) {
  const { conteudo } = props;
  const { fazendaId = '' } = useParams();
  const distribuicoes = enderecoDaFazenda(fazendaId, 'distribuicoes');
  return (
    <>
      <TabelaDeSaldos
        insumos={conteudo.insumos}
        podeVerReais={conteudo.podeVerReais}
        acoes={props.acoes}
        enderecoDasBatidas={distribuicoes}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
        <CartaoDoPainel
          titulo="Batidas recentes"
          acao={
            <Link to={distribuicoes} className="text-[13px] leading-[22px] font-medium text-primary hover:underline">
              Ver todas →
            </Link>
          }
        >
          <TabelaDeBatidas
            batidas={conteudo.batidas}
            podeVerReais={conteudo.podeVerReais}
            enderecoDasRevisoes={enderecoDaFazenda(fazendaId, 'revisoes')}
          />
        </CartaoDoPainel>
        <CartaoDoPainel titulo="Consumo de insumos · 6 meses">
          <GraficoDeConsumo meses={conteudo.meses} series={conteudo.consumo} />
        </CartaoDoPainel>
      </div>
    </>
  );
}
