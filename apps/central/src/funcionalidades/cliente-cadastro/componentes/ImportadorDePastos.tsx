import type { PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao } from '../../cliente/index.ts';
import {
  gravarPoligonos,
  type EstruturaParaImportarPastos,
  type Importacao,
} from '../telas/gravarPoligonosDaImportacao.ts';
import { lerImportacao, pontosDoMapa, separarPorRetiro, type PastoImportado } from './importacaoDePastos.ts';
import { PreviaDaImportacao } from './PreviaDaImportacao.tsx';

function montarImportacao(
  arquivo: File,
  importados: ReadonlyArray<PastoImportado>,
  estrutura: EstruturaParaImportarPastos,
): Importacao {
  const pontos = pontosDoMapa(importados);
  const poligonos = importados.map((importado) => ({
    id: importado.id,
    nome: importado.nome,
    retiroId: estrutura.retiros[0]?.id ?? '',
    areaHa: importado.areaHa,
    pontos: pontos.get(importado.id) ?? '',
  }));
  return {
    conteudo: {
      arquivo: arquivo.name,
      tamanhoKb: Math.max(1, Math.round(arquivo.size / 1024)),
      retiros: estrutura.retiros,
      retiroPadraoId: estrutura.retiros[0]?.id ?? '',
      poligonosOcultos: 0,
      poligonos,
    },
    geometrias: new Map(importados.map((importado) => [importado.id, importado.geometria])),
  };
}

function useImportacao(fazendaId: string, estrutura: EstruturaParaImportarPastos, aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const [importacao, setImportacao] = useState<Importacao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [versao, setVersao] = useState(0);

  const escolher = async (file: File) => {
    setErro(null);
    setMensagem(null);
    const lido = await lerImportacao(file.name, await file.arrayBuffer());
    if (!lido.ok) {
      setImportacao(null);
      setErro(lido.erro);
      return;
    }
    setImportacao(montarImportacao(file, lido.valor, estrutura));
    setVersao((atual) => atual + 1);
  };

  const descartar = () => {
    setImportacao(null);
    setErro(null);
    setMensagem(null);
  };

  const separar = () => {
    if (importacao === null) return;
    const poligonos = importacao.conteudo.poligonos.map((poligono) => ({
      ...poligono,
      retiroId: separarPorRetiro(poligono.nome, estrutura.retiros) ?? poligono.retiroId,
    }));
    setImportacao({ ...importacao, conteudo: { ...importacao.conteudo, poligonos } });
    setVersao((atual) => atual + 1);
  };

  const salvar = async (escolhidos: ReadonlyArray<PoligonoDaTelaDeCadastro>) => {
    if (importacao === null) return;
    setSalvando(true);
    setErro(null);
    const resultado = await gravarPoligonos({
      enviarPasto: gestao.enviarPasto,
      guardarGeometria: gestao.guardarGeometria,
      novoId: gestao.novoId,
      fazendaId,
      estrutura,
      importacao,
      escolhidos,
    });
    setSalvando(false);
    if (resultado.parou) {
      setErro('A importação parou antes do fim. Nada do que já entrou foi perdido.');
      return;
    }
    setMensagem(
      `Importação concluída: ${String(resultado.criados)} pastos novos${resultado.pulados > 0 ? `, ${String(resultado.pulados)} já existiam` : ''}.`,
    );
    setImportacao(null);
    aoGravar();
  };

  return { importacao, erro, mensagem, salvando, versao, escolher, descartar, separar, salvar };
}

function EscolhaDoArquivo(props: { readonly aoEscolher: (file: File) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  return (
    <Cartao titulo="1 · Escolha o arquivo">
      <p className="text-sm leading-5 text-foreground">Aceita KML, KMZ e GeoJSON.</p>
      <input
        ref={entrada}
        type="file"
        accept=".kml,.kmz,.geojson,.json"
        className="sr-only"
        aria-label="Arquivo KML, KMZ ou GeoJSON"
        onChange={(evento) => {
          const file = evento.target.files?.[0];
          if (file !== undefined) props.aoEscolher(file);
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
  );
}

export function ImportadorDePastos(props: {
  readonly estrutura: EstruturaParaImportarPastos;
  readonly fazendaId: string;
  readonly aoGravar: () => void;
}) {
  const importacao = useImportacao(props.fazendaId, props.estrutura, props.aoGravar);
  return (
    <>
      {importacao.importacao === null ? (
        <EscolhaDoArquivo
          aoEscolher={(file) => {
            void importacao.escolher(file);
          }}
        />
      ) : (
        <PreviaDaImportacao
          key={importacao.versao}
          conteudo={importacao.importacao.conteudo}
          aoTrocar={importacao.descartar}
          aoSeparar={importacao.separar}
          aoConfirmar={(poligonos) => {
            void importacao.salvar(poligonos);
          }}
        />
      )}
      {importacao.salvando ? <p className="text-sm text-muted-foreground">Salvando os pastos…</p> : null}
      {importacao.erro === null ? null : (
        <p role="alert" className="text-sm leading-5 text-destructive">
          {importacao.erro}
        </p>
      )}
      {importacao.mensagem === null ? null : (
        <p role="status" className="text-sm leading-5 text-status-ok">
          {importacao.mensagem}
        </p>
      )}
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Estados: arquivo ilegível (“Verifique se o KML ou o KMZ está íntegro”) · nenhum polígono válido · offline
        (“Precisa de internet para salvar”) · pastos já existentes no retiro são pulados com aviso.
      </p>
    </>
  );
}
