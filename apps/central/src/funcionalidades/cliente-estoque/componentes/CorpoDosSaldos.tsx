import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { Cartao } from '../../cliente/index.ts';
import { GraficoDeConsumo } from './GraficoDeConsumo.tsx';
import { TabelaDeBatidas } from './TabelaDeBatidas.tsx';
import { TabelaDeSaldos } from './TabelaDeSaldos.tsx';

export function CorpoDosSaldos({ conteudo }: { readonly conteudo: DadosDosSaldosDaTelaDeEstoque }) {
  return (
    <>
      <TabelaDeSaldos insumos={conteudo.insumos} podeVerReais={conteudo.podeVerReais} />
      {conteudo.podeVerReais === 'nao' ? (
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          Custos aparecem só para dono, gerente e consultor.
        </p>
      ) : null}
      <Cartao titulo="Consumo de insumos · 6 meses">
        <GraficoDeConsumo meses={conteudo.meses} series={conteudo.consumo} />
      </Cartao>
      <Cartao titulo="Batidas recentes">
        <TabelaDeBatidas batidas={conteudo.batidas} podeVerReais={conteudo.podeVerReais} />
      </Cartao>
    </>
  );
}
