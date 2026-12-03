import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoDeNovoPreco } from '../componentes/DialogoDeNovoPreco.tsx';
import { GavetaDoHistorico } from '../componentes/GavetaDoHistorico.tsx';
import { TabelaDePrecos } from '../componentes/TabelaDePrecos.tsx';

export const prancheta = 'T-252' as const;

export function TelaTabelaDePrecos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.tabelaDePrecos);
  const [historico, setHistorico] = useState<PrecoDoClienteDaTelaDeEstoque | null>(null);
  const [novo, setNovo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  const podeVer = leitura.estado.tipo !== 'pronta' || leitura.estado.dados.podeVerReais === 'sim';
  return (
    <PaginaDaAba
      sobretitulo="T-252"
      titulo="Tabela de preços do cliente"
      descricao="Preços que o cliente paga. Visíveis para dono, gerente e consultor."
      leitura={leitura}
      acoes={
        podeVer ? (
          <Botao
            onClick={() => {
              setNovo('sim');
            }}
          >
            Novo preço
          </Botao>
        ) : undefined
      }
    >
      {(dados) =>
        dados.podeVerReais === 'nao' ? (
          <Cartao titulo="Sem permissão">
            <p className="text-sm leading-5 text-foreground">
              Preços e custos não aparecem para o seu papel. Peça ao dono, ao gerente ou ao consultor.
            </p>
          </Cartao>
        ) : (
          <>
            <TabelaDePrecos
              precos={dados.precos}
              hojeIso={dados.hojeIso}
              limiteDeIdadeEmMeses={dados.limiteDeIdadeEmMeses}
              aoVerHistorico={setHistorico}
            />
            <p className="text-[13px] leading-[18px] text-muted-foreground">
              Preço com mais de {String(dados.limiteDeIdadeEmMeses)} meses aparece como desatualizado.
            </p>
            {historico === null ? null : (
              <GavetaDoHistorico
                preco={historico}
                aoFechar={() => {
                  setHistorico(null);
                }}
              />
            )}
            {novo === 'sim' ? (
              <DialogoDeNovoPreco
                precos={dados.precos}
                aoFechar={() => {
                  setNovo('nao');
                }}
                aoConfirmar={() => {
                  simular();
                  setNovo('nao');
                }}
              />
            ) : null}
            {aviso}
          </>
        )
      }
    </PaginaDaAba>
  );
}
