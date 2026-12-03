import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { LogoDaMaxima } from '../../../acesso/index.ts';
import { Dialogo } from '../../../cliente/index.ts';

export const prancheta = 'T-293' as const;

function PreviaDoPdf({ documento }: { readonly documento: DocumentoDoFechamentoDaTelaDeNutricao }) {
  return (
    <div
      role="img"
      aria-label="Prévia do PDF"
      className="flex w-full flex-col gap-3 border border-border bg-card p-4 shadow-flutuante lg:w-60"
    >
      <LogoDaMaxima className="h-10 w-auto self-start" />
      <p className="font-display text-base leading-5 font-semibold">
        {documento.nome} · v{documento.versaoNova}
      </p>
      <p className="text-xs leading-4 text-muted-foreground">
        Consultora {documento.consultora} · emitido {documento.emitidoEm}
      </p>
      <span className="h-14 w-full bg-secondary" />
      <p className="text-xs leading-4 text-muted-foreground">Página 1 de 4 · rodapé com versão e data</p>
    </div>
  );
}

function CamposDaEntrega(props: {
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly comentario: string;
  readonly aoSimular: () => void;
}) {
  const { documento } = props;
  return (
    <div className="flex min-w-0 grow flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-[13px] leading-4 font-medium">
        Comentário da consultora (vai no PDF)
        <textarea
          rows={4}
          defaultValue={props.comentario}
          className="border border-input bg-card px-3 py-2 text-sm leading-5 font-normal text-foreground"
        />
      </label>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="link-de-entrega" className="text-[13px] leading-4 font-medium">
          Link para compartilhar
        </label>
        <div className="flex gap-2">
          <input
            id="link-de-entrega"
            readOnly
            value={documento.linkDeEntrega}
            className="h-10 min-w-0 grow border border-input bg-secondary px-3 text-sm"
          />
          <Botao variante="secundario" onClick={props.aoSimular}>
            Copiar
          </Botao>
        </div>
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          Válido por {documento.validadeDoLinkDias} dias · o cliente também recebe no app (Entregas)
        </p>
      </div>
    </div>
  );
}

export function DialogoEntregar(props: {
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly comentario: string;
  readonly aoFechar: () => void;
  readonly aoSimular: () => void;
}) {
  const { documento } = props;
  const versao = `v${String(documento.versaoNova)}`;
  return (
    <Dialogo
      forma="modal"
      sobretitulo="T-293 · Entregar"
      titulo={`Entregar o ${documento.nome} · ${versao}`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoSimular}>
            Baixar PDF
          </Botao>
          <Botao variante="secundario" onClick={props.aoSimular}>
            Enviar por WhatsApp
          </Botao>
          <Botao onClick={props.aoSimular}>Entregar {versao}</Botao>
        </>
      }
    >
      <div className="flex flex-col gap-4 lg:flex-row">
        <PreviaDoPdf documento={documento} />
        <CamposDaEntrega documento={documento} comentario={props.comentario} aoSimular={props.aoSimular} />
      </div>
    </Dialogo>
  );
}
