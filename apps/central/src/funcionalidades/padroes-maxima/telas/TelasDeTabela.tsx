import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';
import { EditorDaTabelaDocumental } from '../componentes/TelaDeTabelaDocumental.tsx';
import { TelaDoPadraoDocumental } from '../componentes/TelaDoPadraoDocumental.tsx';
import { FORMA_DAS_RECOMENDACOES, FORMA_DOS_ALERTAS, FORMA_DOS_MODELOS } from '../dados/formasDasTabelas.ts';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

export function TelaInsumos() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Insumos e embalagens</h1>
      <Indisponivel motivo="Aguarda decisão do dono (pergunta 8 do doc): transformar insumos em padrão versionado ou manter catálogo editável." />
    </MolduraDaPagina>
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
