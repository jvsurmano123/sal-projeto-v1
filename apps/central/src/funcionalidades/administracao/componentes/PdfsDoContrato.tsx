import { CONTRATO_PDF_MAXIMO_DE_BYTES, type ContratoArquivoLido } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDaFalha, textoDoDia } from '../../comum';

const BYTES_POR_KB = 1024;
const DIGITOS_DO_DIA = 10;

function salvarPdf(pdf: Uint8Array, nome: string): void {
  const endereco = URL.createObjectURL(new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }));
  const ancora = document.createElement('a');
  ancora.href = endereco;
  ancora.download = nome;
  ancora.click();
  URL.revokeObjectURL(endereco);
}

type SituacaoDoPdf =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'falhou'; readonly texto: string }
  | { readonly tipo: 'enviado' };

function usePdfDoContrato(contratoId: string, aoEnviar: () => void) {
  const { gestao } = useCasosDeUso();
  const [situacao, setSituacao] = useState<SituacaoDoPdf>({ tipo: 'parado' });
  const [escolhido, setEscolhido] = useState<{ readonly arquivo: File; readonly id: string } | null>(null);
  const enviar = gestao.enviarPdfDoContrato;
  const baixar = gestao.baixarPdfDoContrato;
  return {
    situacao,
    podeEnviar: enviar !== undefined,
    escolher: (arquivo: File | null) => {
      setSituacao({ tipo: 'parado' });
      setEscolhido(arquivo === null ? null : { arquivo, id: gestao.novoId() });
    },
    enviar:
      enviar === undefined || escolhido === null
        ? undefined
        : async () => {
            if (escolhido.arquivo.size > CONTRATO_PDF_MAXIMO_DE_BYTES) {
              setSituacao({ tipo: 'falhou', texto: 'O PDF passa de 10 MB. Diminua o arquivo e tente de novo.' });
              return;
            }
            setSituacao({ tipo: 'enviando' });
            const pdf = new Uint8Array(await escolhido.arquivo.arrayBuffer());
            const enviado = await enviar({ id: escolhido.id, contratoId, pdf });
            if (!enviado.ok) {
              setSituacao({ tipo: 'falhou', texto: textoDaFalha(enviado.erro) });
              return;
            }
            setEscolhido(null);
            setSituacao({ tipo: 'enviado' });
            aoEnviar();
          },
    baixar:
      baixar === undefined
        ? undefined
        : async (arquivo: ContratoArquivoLido, nome: string) => {
            const baixado = await baixar(arquivo.caminho);
            if (!baixado.ok) {
              setSituacao({ tipo: 'falhou', texto: textoDaFalha(baixado.erro) });
              return;
            }
            salvarPdf(baixado.valor, nome);
          },
  };
}

function nomeDoPdf(arquivo: ContratoArquivoLido): string {
  return `contrato-assinado-${arquivo.enviadoEm.slice(0, DIGITOS_DO_DIA)}.pdf`;
}

function AvisoDoPdf({ situacao }: { readonly situacao: SituacaoDoPdf }) {
  if (situacao.tipo === 'falhou') {
    return (
      <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
        {situacao.texto}
      </p>
    );
  }
  return (
    <p role="status" className="text-sm text-muted-foreground empty:hidden">
      {situacao.tipo === 'enviado' ? 'PDF guardado.' : ''}
    </p>
  );
}

type Pdf = ReturnType<typeof usePdfDoContrato>;

function ListaDosPdfs(props: {
  readonly arquivos: ReadonlyArray<ContratoArquivoLido>;
  readonly baixar: Pdf['baixar'];
}) {
  const { arquivos, baixar } = props;
  if (arquivos.length === 0) return <p className="text-sm text-muted-foreground">Nenhum PDF assinado guardado.</p>;
  return (
    <ul className="flex flex-col gap-1">
      {arquivos.map((arquivo) => (
        <li key={arquivo.id} className="flex items-center justify-between gap-3 border-b border-border py-2 text-sm">
          <span>
            Enviado em {textoDoDia(arquivo.enviadoEm)} ·{' '}
            <span className="tabular-nums text-muted-foreground">
              {String(Math.max(1, Math.round(arquivo.bytes / BYTES_POR_KB)))} KB
            </span>
          </span>
          {baixar === undefined ? null : (
            <Botao
              variante="secundario"
              onClick={() => {
                void baixar(arquivo, nomeDoPdf(arquivo));
              }}
            >
              Baixar PDF
            </Botao>
          )}
        </li>
      ))}
    </ul>
  );
}

function EnvioDoPdf({ pdf }: { readonly pdf: Pdf }) {
  const { enviar } = pdf;
  if (!pdf.podeEnviar) return null;
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
        Escolher o PDF assinado
        <input
          type="file"
          accept="application/pdf"
          className="h-11 rounded-none border border-input bg-card p-2 text-sm md:h-10"
          onChange={(evento) => {
            pdf.escolher(evento.target.files?.[0] ?? null);
          }}
        />
      </label>
      <Botao
        variante="secundario"
        disabled={enviar === undefined}
        carregando={pdf.situacao.tipo === 'enviando'}
        onClick={() => {
          if (enviar !== undefined) void enviar();
        }}
      >
        Enviar PDF assinado
      </Botao>
    </div>
  );
}

export function PdfsDoContrato(props: {
  readonly contratoId: string;
  readonly arquivos: ReadonlyArray<ContratoArquivoLido>;
  readonly aoEnviar: () => void;
}) {
  const pdf = usePdfDoContrato(props.contratoId, props.aoEnviar);
  return (
    <section aria-label="PDF assinado" className="flex flex-col gap-2">
      <h3 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">PDF assinado</h3>
      <ListaDosPdfs arquivos={props.arquivos} baixar={pdf.baixar} />
      <EnvioDoPdf pdf={pdf} />
      <AvisoDoPdf situacao={pdf.situacao} />
    </section>
  );
}
