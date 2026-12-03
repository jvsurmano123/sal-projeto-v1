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
  readonly aoNovaBatida: () => void;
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
            <span className="flex items-center gap-1.5 text-[13px] leading-[22px] font-medium text-primary">
              <button type="button" className="cursor-pointer hover:underline" onClick={props.aoNovaBatida}>
                + Nova batida
              </button>
              <span aria-hidden="true">·</span>
              <Link to={distribuicoes} className="hover:underline">
                Ver todas →
              </Link>
            </span>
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
