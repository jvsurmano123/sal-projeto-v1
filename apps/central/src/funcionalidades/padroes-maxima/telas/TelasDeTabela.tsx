import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { useLeitura } from '../../comum';
import { TelaDeTabelaDoPadrao } from '../componentes/TelaDeTabelaDoPadrao.tsx';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

export function TelaInsumos() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao
      leitura={useLeitura(exemplos.padroes.lerInsumos)}
      codigo="T-604"
      titulo="Insumos e embalagens"
    />
  );
}

export function TelaModelosSanitarios() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao
      leitura={useLeitura(exemplos.padroes.lerModelosSanitarios)}
      codigo="T-605"
      titulo="Modelos sanitários"
    />
  );
}

export function TelaAlertas() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao leitura={useLeitura(exemplos.padroes.lerAlertas)} codigo="T-607" titulo="Alertas e prazos" />
  );
}

export function TelaRecomendacoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao
      leitura={useLeitura(exemplos.padroes.lerRecomendacoes)}
      codigo="T-610"
      titulo="Recomendações padrão"
    />
  );
}
