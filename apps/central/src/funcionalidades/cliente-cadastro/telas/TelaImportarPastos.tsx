import type { DadosDaEstruturaDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, useDadosDaTela, type LeituraDaTela } from '../../cliente/index.ts';
import { casarComPastos, lerImportacao, type PastoImportadoCasar } from '../componentes/importacaoDePastos.ts';

export const prancheta = 'T-283' as const;

function useImportacao(
  leitura: LeituraDaTela<DadosDaEstruturaDaTelaDeCadastro>,
  gestao: ReturnType<typeof useCasosDeUso>['gestao'],
) {
  const [arquivo, setArquivo] = useState('');
  const [importados, setImportados] = useState<readonly PastoImportadoCasar[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const escolher = async (file: File, pastos: Parameters<typeof casarComPastos>[1]) => {
    setErro(null);
    setArquivo(file.name);
    const lido = lerImportacao(file.name, await file.text());
    if (!lido.ok) {
      setImportados([]);
      setErro(lido.erro);
      return;
    }
    setImportados(casarComPastos(lido.valor, pastos));
  };
  const gravar = async (casados: readonly PastoImportadoCasar[]) => {
    if (gestao.guardarGeometria === undefined) return;
    setSalvando('sim');
    setErro(null);
    for (const importado of casados) {
      if (importado.pastoId === null) continue;
      const gravado = await gestao.guardarGeometria({
        chave: gestao.novoId(),
        id: importado.id,
        comando: { fazendaId: leitura.fazendaId, pastoId: importado.pastoId, geometria: importado.geometria },
      });
      if (!gravado.ok) {
        setSalvando('nao');
        setErro('A geometria não foi gravada. Tente de novo.');
        return;
      }
    }
    setSalvando('nao');
    setImportados([]);
    leitura.tentarDeNovo();
  };
  return { arquivo, importados, erro, salvando, escolher, gravar };
}

function ListaDaPrevia(props: { readonly arquivo: string; readonly importados: readonly PastoImportadoCasar[] }) {
  const casados = props.importados.filter((importado) => importado.pastoId !== null);
  return (
    <Cartao titulo="2 · Prévia do arquivo">
      <p className="text-sm leading-5 text-foreground">
        {`${props.arquivo}: ${String(props.importados.length)} polígonos, ${String(casados.length)} com pasto de mesmo nome.`}
      </p>
      <ul aria-label="Polígonos do arquivo" className="flex flex-col divide-y divide-border border border-border">
        {props.importados.map((importado) => (
          <li key={importado.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="font-medium text-foreground">{importado.nome}</span>
            <span className={importado.pastoId === null ? 'text-destructive' : 'text-status-ok'}>
              {importado.pastoId === null ? 'Sem pasto correspondente' : 'Bate com o pasto'}
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function AcoesDaGravacao(props: { readonly importacao: ReturnType<typeof useImportacao> }) {
  const casados = props.importacao.importados.filter((importado) => importado.pastoId !== null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Botao
        disabled={casados.length === 0 || props.importacao.salvando === 'sim'}
        carregando={props.importacao.salvando === 'sim'}
        onClick={() => {
          void props.importacao.gravar(casados);
        }}
      >
        {casados.length === 0 ? 'Nenhum pasto corresponde' : `Gravar ${String(casados.length)} geometrias`}
      </Botao>
      <p className="text-[13px] leading-4 text-muted-foreground">Polígonos sem pasto de mesmo nome não são criados.</p>
    </div>
  );
}

export function TelaImportarPastos() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.estrutura);
  const entrada = useRef<HTMLInputElement>(null);
  const importacao = useImportacao(leitura, gestao);
  return (
    <PaginaDaAba
      sobretitulo="T-283"
      titulo="Importar pastos"
      descricao="Envie KML ou GeoJSON e confira os nomes antes de gravar. Nada é gravado antes da confirmação."
      leitura={leitura}
    >
      {(conteudo) => {
        return (
          <>
            <Cartao titulo="1 · Escolha o arquivo">
              <p className="text-sm leading-5 text-foreground">
                Aceita KML e GeoJSON. KMZ fica indisponível enquanto não houver descompactação aprovada.
              </p>
              <input
                ref={entrada}
                type="file"
                accept=".kml,.geojson,.json,.kmz"
                className="sr-only"
                aria-label="Arquivo KML ou GeoJSON"
                onChange={(evento) => {
                  const arquivos = evento.target.files;
                  const file = arquivos === null ? undefined : arquivos[0];
                  if (file !== undefined) void importacao.escolher(file, conteudo.pastos);
                }}
              />
              <Botao
                onClick={() => {
                  entrada.current?.click();
                }}
              >
                <FileUp aria-hidden="true" className="size-4" />
                Escolher arquivo
              </Botao>
            </Cartao>
            {importacao.importados.length === 0 ? null : (
              <ListaDaPrevia arquivo={importacao.arquivo} importados={importacao.importados} />
            )}
            {importacao.erro === null ? null : (
              <p role="alert" className="text-sm leading-5 text-destructive">
                {importacao.erro}
              </p>
            )}
            {importacao.importados.length === 0 ? null : <AcoesDaGravacao importacao={importacao} />}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
