import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { useLeitura } from '../../comum';
import { EditorDaTabelaDocumental } from '../componentes/TelaDeTabelaDocumental.tsx';
import { TelaDeTabelaDoPadrao } from '../componentes/TelaDeTabelaDoPadrao.tsx';
import { TelaDoPadraoDocumental } from '../componentes/TelaDoPadraoDocumental.tsx';
import { FORMA_DAS_RECOMENDACOES, FORMA_DOS_ALERTAS, FORMA_DOS_MODELOS } from '../dados/formasDasTabelas.ts';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

const LARGURAS_DOS_INSUMOS = ['w-[21%]', 'w-[12%]', 'w-[16%]', 'w-[15%]', 'w-[36%]'];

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
  return (
    <TelaDoPadraoDocumental tipo="modelos_sanitarios" rotulo="Abrindo os modelos sanitários…">
      {(editor) => <EditorDaTabelaDocumental forma={FORMA_DOS_MODELOS} {...editor} />}
    </TelaDoPadraoDocumental>
  );
}

export function TelaAlertas() {
  return (
    <TelaDoPadraoDocumental tipo="alertas" rotulo="Abrindo os alertas e prazos…">
      {(editor) => <EditorDaTabelaDocumental forma={FORMA_DOS_ALERTAS} {...editor} />}
    </TelaDoPadraoDocumental>
  );
}

export function TelaRecomendacoes() {
  return (
    <TelaDoPadraoDocumental tipo="recomendacoes" rotulo="Abrindo as recomendações padrão…">
      {(editor) => <EditorDaTabelaDocumental forma={FORMA_DAS_RECOMENDACOES} {...editor} />}
    </TelaDoPadraoDocumental>
  );
}
