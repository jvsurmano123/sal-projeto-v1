import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Indisponivel, useLeitura } from '../../comum';
import { EditorDosInsumos } from '../componentes/EditorDosInsumos.tsx';
import { EditorDaTabelaDocumental } from '../componentes/EditorDaTabelaDocumental.tsx';
import { TelaDoPadraoDocumental } from '../componentes/TelaDoPadraoDocumental.tsx';
import { motivoDoPadraoSemEfeito } from '../dados/catalogoDosPadroes.ts';
import { FORMA_DOS_ALERTAS, FORMA_DOS_MODELOS } from '../dados/formasDasTabelas.ts';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

export function TelaInsumos() {
  const { padroesDeTabela } = useCasosDeUso();
  const ler = useCallback(() => padroesDeTabela.lerConteudo('insumos'), [padroesDeTabela]);
  const leitura = useLeitura(ler);
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Insumos e embalagens</h1>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo os insumos…">
        {(publicado) =>
          publicado.tipo === 'insumos' ? (
            <EditorDosInsumos key={publicado.versao} publicado={publicado} atualizar={leitura.atualizar} />
          ) : null
        }
      </ConteudoDaLeitura>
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
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Recomendações padrão</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('recomendacoes')} />
    </MolduraDaPagina>
  );
}
