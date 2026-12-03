import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Dialogo } from '../../../cliente/index.ts';

export const prancheta = 'T-291' as const;

export function DialogoPublicar(props: {
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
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
          <Botao onClick={props.aoPublicar}>Publicar {versao}</Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-foreground">
        Vale a partir de hoje, <strong>{documento.vigenteDesde}</strong>. {documento.consequencia}
      </p>
      <table aria-label="Resumo de impacto" className="w-full border border-border text-left text-sm leading-5">
        <thead className="bg-secondary text-xs leading-4">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Resumo de impacto
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              v{documento.versaoNova - 1}
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              {versao}
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Diferença
            </th>
          </tr>
        </thead>
        <tbody>
          {documento.impacto.map((linha) => (
            <tr key={linha.rotulo} className="border-t border-border">
              <td className="px-3 py-2">{linha.rotulo}</td>
              <td className="px-3 text-right tabular-nums">{linha.anterior}</td>
              <td className="px-3 text-right tabular-nums">{linha.nova}</td>
              <td className="px-3 text-right font-semibold text-status-warning tabular-nums">{linha.diferenca}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-col gap-1 text-sm leading-5">
        <p className="font-semibold">O que mudou</p>
        <p>{documento.oQueMudou}</p>
      </div>
    </Dialogo>
  );
}
