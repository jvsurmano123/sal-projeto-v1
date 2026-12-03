import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { useLeitura } from '../../comum';
import { TelaDeTabelaDoPadrao } from '../componentes/TelaDeTabelaDoPadrao.tsx';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

const LARGURAS_DOS_INSUMOS = ['w-[21%]', 'w-[12%]', 'w-[16%]', 'w-[15%]', 'w-[36%]'];
const LARGURAS_DOS_MODELOS = ['w-[20%]', 'w-[28%]', 'w-[20%]', 'w-[32%]'];
const LARGURAS_DOS_ALERTAS = ['w-[26%]', 'w-[20%]', 'w-[24%]', 'w-[30%]'];
const LARGURAS_DAS_RECOMENDACOES = ['w-[23%]', 'w-[9%]', 'w-[24%]', 'w-[44%]'];

export function TelaInsumos() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao
      leitura={useLeitura(exemplos.padroes.lerInsumos)}
      codigo="T-604"
      titulo="Insumos e embalagens"
      larguras={LARGURAS_DOS_INSUMOS}
      colunasDiscretas={[]}
      estiloDoSelo="selo"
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
      larguras={LARGURAS_DOS_MODELOS}
      colunasDiscretas={[]}
      estiloDoSelo="selo"
    />
  );
}

export function TelaAlertas() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao
      leitura={useLeitura(exemplos.padroes.lerAlertas)}
      codigo="T-607"
      titulo="Alertas e prazos"
      larguras={LARGURAS_DOS_ALERTAS}
      colunasDiscretas={[]}
      estiloDoSelo="texto"
    />
  );
}

export function TelaRecomendacoes() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeTabelaDoPadrao
      leitura={useLeitura(exemplos.padroes.lerRecomendacoes)}
      codigo="T-610"
      titulo="Recomendações padrão"
      larguras={LARGURAS_DAS_RECOMENDACOES}
      colunasDiscretas={[3]}
      estiloDoSelo="selo"
    />
  );
}
