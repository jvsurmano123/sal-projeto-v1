import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { AjustesDaFazenda } from '../tipos.ts';

export const prancheta = 'T-284' as const;

function erroDoNumero(texto: string) {
  const valor = Number(texto.replace(',', '.'));
  return Number.isFinite(valor) && valor > 0 ? undefined : 'Informe um número maior que zero.';
}

function CorpoDasConfiguracoes({ ajustes }: { readonly ajustes: AjustesDaFazenda }) {
  const [saco, setSaco] = useState(String(ajustes.pesoDoSacoKg));
  const [veiculo, setVeiculo] = useState(String(ajustes.capacidadeDoVeiculoKg));
  const [aviso, setAviso] = useState<string | null>(null);
  const invalido = erroDoNumero(saco) !== undefined || erroDoNumero(veiculo) !== undefined;
  return (
    <Cartao titulo="Medidas da fazenda">
      <div className="grid max-w-[560px] gap-4">
        <Entrada
          rotulo="Peso do saco (kg)"
          inputMode="decimal"
          valor={saco}
          aoMudar={setSaco}
          erro={erroDoNumero(saco)}
        />
        <Entrada
          rotulo="Capacidade do veículo (kg)"
          inputMode="decimal"
          valor={veiculo}
          aoMudar={setVeiculo}
          erro={erroDoNumero(veiculo)}
        />
      </div>
      <AvisoDeExemplo mensagem={aviso} />
      <div>
        <Botao
          disabled={invalido}
          onClick={() => {
            setAviso('As medidas não foram salvas.');
          }}
        >
          {invalido ? 'Corrija os números' : 'Salvar configurações'}
        </Botao>
      </div>
    </Cartao>
  );
}

export function TelaConfiguracoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerAjustes}
      area="Administração"
      titulo="Configurações da fazenda"
      descricao="Medidas usadas nos cálculos de sacos e viagens."
    >
      {(ajustes) => <CorpoDasConfiguracoes ajustes={ajustes} />}
    </TelaDaFazenda>
  );
}
