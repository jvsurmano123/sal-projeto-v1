import { Botao, SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada, Marcador } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { DocumentoDaFazenda, DocumentosDaFazenda } from '../tipos.ts';

export const prancheta = 'T-407' as const;

function SeloDoDocumento({ situacao }: { readonly situacao: DocumentoDaFazenda['situacao'] }) {
  if (situacao === 'em_dia') return <SeloDeStatus estado="ok" palavra="Em dia" />;
  if (situacao === 'vence') return <SeloDeStatus estado="warning" palavra="Vence" />;
  return <SeloDeStatus estado="danger" palavra="Vencido" />;
}

const COLUNAS: ReadonlyArray<ColunaDaTabela<DocumentoDaFazenda>> = [
  { id: 'nome', titulo: 'Documento', tipo: 'texto', ordenarPor: (linha) => linha.nome, celula: (linha) => linha.nome },
  { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (linha) => linha.tipo },
  { id: 'validade', titulo: 'Validade', tipo: 'texto', celula: (linha) => linha.validade ?? 'sem validade' },
  {
    id: 'situacao',
    titulo: 'Situação',
    tipo: 'texto',
    celula: (linha) => <SeloDoDocumento situacao={linha.situacao} />,
  },
  { id: 'evento', titulo: 'Evento ligado', tipo: 'texto', celula: (linha) => linha.evento ?? '—' },
];

function MontarDossie(props: { readonly secoes: ReadonlyArray<string>; readonly aoGerar: () => void }) {
  const { age } = usePermissoes();
  const [periodo, setPeriodo] = useState('01/09/2026 a 30/11/2026');
  const [escolhidas, setEscolhidas] = useState(props.secoes);
  return (
    <Cartao titulo="Montar dossiê">
      <Entrada rotulo="Período do dossiê" valor={periodo} aoMudar={setPeriodo} />
      <fieldset className="flex flex-col gap-1">
        <legend className="text-rotulo font-medium">Seções</legend>
        {props.secoes.map((secao) => (
          <Marcador
            key={secao}
            rotulo={secao}
            checked={escolhidas.includes(secao)}
            aoMudar={(marcado) => {
              setEscolhidas((atual) => (marcado ? [...atual, secao] : atual.filter((outra) => outra !== secao)));
            }}
          />
        ))}
      </fieldset>
      {age ? (
        <div>
          <Botao disabled={escolhidas.length === 0} onClick={props.aoGerar}>
            {escolhidas.length === 0 ? 'Escolha uma seção' : 'Gerar PDF do dossiê'}
          </Botao>
        </div>
      ) : null}
    </Cartao>
  );
}

function CorpoDosDocumentos({ documentos }: { readonly documentos: DocumentosDaFazenda }) {
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <TabelaDensa
        rotulo="Cofre de documentos"
        colunas={COLUNAS}
        linhas={documentos.documentos}
        chaveDaLinha={(linha) => linha.id}
        busca={{ rotulo: 'Buscar documento', textoDaLinha: (linha) => `${linha.nome} ${linha.tipo}` }}
        contador={(linhas) => `${String(linhas.length)} documentos`}
        vazio="Nenhum documento no cofre."
      />
      <AvisoDeExemplo mensagem={aviso} />
      <MontarDossie
        secoes={documentos.secoesDoDossie}
        aoGerar={() => {
          setAviso('O dossiê não foi gerado.');
        }}
      />
    </>
  );
}

export function TelaDocumentos() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerDocumentos}
      area="Acompanhamento"
      titulo="Documentos"
      descricao="Cofre com validade e dossiê para banco ou auditoria."
    >
      {(documentos) => <CorpoDosDocumentos documentos={documentos} />}
    </TelaDaFazenda>
  );
}
