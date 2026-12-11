import type { EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { LinkParaCopiar } from '../../entrega/index.ts';
import { CorpoDasEntregas } from '../componentes/CorpoDasEntregas.tsx';
import { useLinksDasEntregas } from '../dados/useLinksDasEntregas.ts';

export const prancheta = 'T-270' as const;

function baixarPdf(bytes: Uint8Array, nome: string) {
  const copia = new Uint8Array(bytes.byteLength);
  copia.set(bytes);
  const arquivo = new Blob([copia.buffer], { type: 'application/pdf' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = `${nome.replaceAll('/', '-')}.pdf`;
  link.click();
  URL.revokeObjectURL(endereco);
}

function pedidoDoPdf(fazendaId: string, linha: EntregaDaTelaDeDocumentos) {
  const { pdf } = linha;
  if (pdf === undefined) return null;
  if (pdf.tipo === 'carga_suporte') {
    return { fazendaId, tipo: pdf.tipo, ano: null, versao: pdf.versao, comentario: null };
  }
  if (pdf.ano === null) return null;
  return { fazendaId, tipo: pdf.tipo, ano: pdf.ano, versao: pdf.versao, comentario: null };
}

export function TelaEntregas() {
  const { paginaDoCliente, verPreviaDaEntrega } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.entregas);
  const [aviso, setAviso] = useState<string | null>(null);
  const links = useLinksDasEntregas(leitura.fazendaId, leitura.tentarDeNovo);
  const gerarPdf = async (linha: EntregaDaTelaDeDocumentos) => {
    const pedido = pedidoDoPdf(leitura.fazendaId, linha);
    if (pedido === null) return;
    const previa = await verPreviaDaEntrega(pedido);
    if (!previa.ok) {
      setAviso('Não foi possível gerar o PDF desta entrega. Tente de novo.');
      return;
    }
    setAviso(null);
    baixarPdf(previa.valor, linha.nome);
  };
  return (
    <PaginaDaAba sobretitulo="T-270" titulo="Entregas" leitura={leitura}>
      {(conteudo) => (
        <>
          {links.gerado === null ? null : <LinkParaCopiar titulo={links.gerado.titulo} link={links.gerado.link} />}
          <CorpoDasEntregas
            conteudo={conteudo}
            aoEmitir={() => {
              setAviso('Para emitir a nova versão, publique o documento e entregue de novo pela tela dele.');
            }}
            aoGerarPdf={(linha) => {
              void gerarPdf(linha);
            }}
            acoesDoLink={links.acoes}
          />
          {[links.aviso, aviso].map((texto) =>
            texto === null ? null : (
              <p key={texto} role="status" className="text-sm leading-5 text-foreground">
                {texto}
              </p>
            ),
          )}
        </>
      )}
    </PaginaDaAba>
  );
}
