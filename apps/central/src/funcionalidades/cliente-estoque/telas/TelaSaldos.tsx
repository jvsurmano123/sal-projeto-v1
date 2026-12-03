import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoDeEstoque, type ModoDoEstoque } from '../componentes/DialogoDeEstoque.tsx';
import { GraficoDeConsumo } from '../componentes/GraficoDeConsumo.tsx';
import { TabelaDeBatidas } from '../componentes/TabelaDeBatidas.tsx';
import { TabelaDeSaldos } from '../componentes/TabelaDeSaldos.tsx';

export const prancheta = 'T-250' as const;

export function TelaSaldos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.saldos);
  const [aberto, setAberto] = useState<ModoDoEstoque | null>(null);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-250"
      titulo="Saldos de estoque"
      descricao={
        leitura.estado.tipo === 'pronta'
          ? `Atualizado há ${String(leitura.estado.dados.atualizadoHaMin)} min`
          : undefined
      }
      leitura={leitura}
      acoes={
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              setAberto('ajuste');
            }}
          >
            Ajustar saldo
          </Botao>
          <Botao
            onClick={() => {
              setAberto('entrada');
            }}
          >
            Entrada de estoque
          </Botao>
        </>
      }
    >
      {(dados) => (
        <>
          <TabelaDeSaldos insumos={dados.insumos} podeVerReais={dados.podeVerReais} />
          {dados.podeVerReais === 'nao' ? (
            <p className="text-[13px] leading-[18px] text-muted-foreground">
              Custos aparecem só para dono, gerente e consultor.
            </p>
          ) : null}
          <Cartao titulo="Consumo de insumos · 6 meses">
            <GraficoDeConsumo meses={dados.meses} series={dados.consumo} />
          </Cartao>
          <Cartao titulo="Batidas recentes">
            <TabelaDeBatidas batidas={dados.batidas} podeVerReais={dados.podeVerReais} />
          </Cartao>
          {aberto === null ? null : (
            <DialogoDeEstoque
              modo={aberto}
              insumos={dados.insumos}
              aoFechar={() => {
                setAberto(null);
              }}
              aoConfirmar={() => {
                simular();
                setAberto(null);
              }}
            />
          )}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
