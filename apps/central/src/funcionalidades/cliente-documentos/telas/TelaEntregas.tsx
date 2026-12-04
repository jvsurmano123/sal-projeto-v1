import type { EntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { CorpoDasEntregas } from '../componentes/CorpoDasEntregas.tsx';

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

export function TelaEntregas() {
  const { paginaDoCliente, verPreviaDaEntrega } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.entregas);
  const [aviso, setAviso] = useState<string | null>(null);
  const gerarPdf = async (linha: EntregaDaTelaDeDocumentos) => {
    if (linha.pdf === undefined) return;
    const pedido =
      linha.pdf.tipo === 'carga_suporte'
        ? { fazendaId: leitura.fazendaId, tipo: linha.pdf.tipo, ano: null, versao: linha.pdf.versao, comentario: null }
        : linha.pdf.ano === null
          ? null
          : {
              fazendaId: leitura.fazendaId,
              tipo: linha.pdf.tipo,
              ano: linha.pdf.ano,
              versao: linha.pdf.versao,
              comentario: null,
            };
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
          <CorpoDasEntregas
            conteudo={conteudo}
            aoEmitir={() => {
              setAviso('Indisponível: aguarda decisão do dono. Não há mecanismo de link seguro no banco.');
            }}
            aoGerarPdf={(linha) => {
              void gerarPdf(linha);
            }}
          />
          {aviso === null ? null : <p className="text-sm leading-5 text-muted-foreground">{aviso}</p>}
        </>
      )}
    </PaginaDaAba>
  );
}
