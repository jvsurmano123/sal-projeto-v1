import { Botao } from '@central/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { CofreDeDocumentos } from '../componentes/CofreDeDocumentos.tsx';
import { ID_DO_DOSSIE, PainelDoDossie } from '../componentes/PainelDoDossie.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { DocumentosDaFazenda } from '../tipos.ts';

export const prancheta = 'T-407' as const;

function AcoesDoCabecalho({ aoEnviar }: { readonly aoEnviar: () => void }) {
  const { age } = usePermissoes();
  if (!age) return null;
  return (
    <div className="flex gap-2">
      <Botao variante="secundario" onClick={aoEnviar}>
        <Plus aria-hidden="true" className="size-4" />
        Enviar documento
      </Botao>
      <Botao
        onClick={() => {
          document.getElementById(ID_DO_DOSSIE)?.focus();
        }}
      >
        Montar dossiê
      </Botao>
    </div>
  );
}

function CorpoDosDocumentos(props: {
  readonly documentos: DocumentosDaFazenda;
  readonly aviso: string | null;
  readonly aoGerar: () => void;
}) {
  return (
    <>
      <AvisoDeExemplo mensagem={props.aviso} />
      <div className="flex flex-col items-start gap-4 lg:flex-row">
        <CofreDeDocumentos documentos={props.documentos.documentos} />
        <PainelDoDossie documentos={props.documentos} aoGerar={props.aoGerar} />
      </div>
    </>
  );
}

export function TelaDocumentos() {
  const { exemplos } = useCasosDeUso();
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerDocumentos}
      area="Acompanhamento"
      titulo="Documentos e dossiê"
      descricao="O cofre da fazenda, com validade, e o dossiê para banco e certificadora."
      acaoDoCabecalho={
        <AcoesDoCabecalho
          aoEnviar={() => {
            setAviso('O documento não foi enviado.');
          }}
        />
      }
    >
      {(documentos) => (
        <CorpoDosDocumentos
          documentos={documentos}
          aviso={aviso}
          aoGerar={() => {
            setAviso('O dossiê não foi gerado.');
          }}
        />
      )}
    </TelaDaFazenda>
  );
}
