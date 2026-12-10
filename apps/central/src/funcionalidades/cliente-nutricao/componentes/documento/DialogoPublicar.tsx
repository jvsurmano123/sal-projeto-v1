import type { DocumentoDoFechamentoDaTelaDeNutricao, ImpactoDoDocumentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Dialogo } from '../../../cliente/index.ts';

export const prancheta = 'T-291' as const;

function ResumoDeImpacto(props: {
  readonly impacto: ReadonlyArray<ImpactoDoDocumentoDaTelaDeNutricao>;
  readonly versaoNova: number;
}) {
  return (
    <table aria-label="Resumo de impacto" className="w-full border border-border text-left text-sm leading-5">
      <thead className="bg-secondary text-xs leading-4">
        <tr>
          <th scope="col" className="px-3 py-2 font-semibold">
            Resumo de impacto
          </th>
          <th scope="col" className="px-3 py-2 text-right font-semibold">
            v{props.versaoNova - 1}
          </th>
          <th scope="col" className="px-3 py-2 text-right font-semibold">
            v{props.versaoNova}
          </th>
          <th scope="col" className="px-3 py-2 text-right font-semibold">
            Diferença
          </th>
        </tr>
      </thead>
      <tbody>
        {props.impacto.map((linha) => (
          <tr key={linha.rotulo} className="border-t border-border">
            <td className="px-3 py-2">{linha.rotulo}</td>
            <td className="px-3 text-right tabular-nums">{linha.anterior}</td>
            <td className="px-3 text-right tabular-nums">{linha.nova}</td>
            <td className="px-3 text-right font-semibold text-status-warning tabular-nums">{linha.diferenca}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DialogoPublicar(props: {
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly gravando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoVoltar: () => void;
  readonly aoPublicar: () => void;
}) {
  const { documento } = props;
  const versao = `v${String(documento.versaoNova)}`;
  return (
    <Dialogo
      forma="modal"
      sobretitulo="T-291 · Publicar"
      titulo={`Publicar o ${documento.nome} · ${versao}?`}
      aoFechar={props.aoVoltar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoVoltar}>
            Voltar ao rascunho
          </Botao>
          <Botao carregando={props.gravando === 'sim'} textoCarregando="Publicando" onClick={props.aoPublicar}>
            Publicar {versao}
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-foreground">
        Vale a partir de hoje, <strong>{documento.vigenteDesde}</strong>. {documento.consequencia}
      </p>
      <ResumoDeImpacto impacto={documento.impacto} versaoNova={documento.versaoNova} />
      <div className="flex flex-col gap-1 text-sm leading-5">
        <p className="font-semibold">O que mudou</p>
        <p>{documento.oQueMudou}</p>
      </div>
      {props.erro === null ? null : (
        <p role="alert" className="text-sm leading-5 font-medium text-destructive">
          {props.erro}
        </p>
      )}
    </Dialogo>
  );
}
