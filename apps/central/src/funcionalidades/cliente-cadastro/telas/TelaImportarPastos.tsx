import type {
  DadosDaImportacaoDaTelaDeCadastro,
  DadosDaEstruturaDaTelaDeCadastro,
  PoligonoDaTelaDeCadastro,
} from '@central/aplicacao';
import type { GeometriaDoPasto } from '@central/contratos';
import { Botao } from '@central/ui';
import { FileUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { Cartao, PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import {
  lerImportacao,
  pastoExistente,
  pontosDoMapa,
  separarPorRetiro,
  type PastoImportado,
} from '../componentes/importacaoDePastos.ts';
import { PreviaDaImportacao } from '../componentes/PreviaDaImportacao.tsx';

export const prancheta = 'T-283' as const;

type Importacao = {
  readonly conteudo: DadosDaImportacaoDaTelaDeCadastro;
  readonly geometrias: ReadonlyMap<string, GeometriaDoPasto>;
};

function montarImportacao(
  arquivo: File,
  importados: ReadonlyArray<PastoImportado>,
  estrutura: DadosDaEstruturaDaTelaDeCadastro,
): Importacao {
  const pontos = pontosDoMapa(importados);
  const poligonos = importados.map((importado) => ({
    id: importado.id,
    nome: importado.nome,
    retiroId: estrutura.retiros[0]?.id ?? '',
    areaHa: importado.areaHa,
    capacidadeUa: null,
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

type ResultadoDaGravacao = { readonly criados: number; readonly pulados: number; readonly parou: boolean };

type PedidoDeGravacao = {
  readonly gestao: ReturnType<typeof useCasosDeUso>['gestao'];
  readonly fazendaId: string;
  readonly estrutura: DadosDaEstruturaDaTelaDeCadastro;
  readonly importacao: Importacao;
  readonly escolhidos: ReadonlyArray<PoligonoDaTelaDeCadastro>;
};

async function gravarPoligonos(pedido: PedidoDeGravacao): Promise<ResultadoDaGravacao> {
  const { gestao, fazendaId, estrutura, importacao, escolhidos } = pedido;
  const enviarPasto = gestao.enviarPasto;
  const guardarGeometria = gestao.guardarGeometria;
  if (enviarPasto === undefined || guardarGeometria === undefined) {
    return { criados: 0, pulados: 0, parou: true };
  }
  let criados = 0;
  let pulados = 0;
  for (const poligono of escolhidos) {
    if (poligono.retiroId === null) continue;
    if (pastoExistente(estrutura.pastos, poligono.nome, poligono.retiroId) !== null) {
      pulados += 1;
      continue;
    }
    const pastoId = gestao.novoId();
    const criado = await enviarPasto({
      chave: gestao.novoId(),
      id: pastoId,
      comando: {
        fazendaId,
        retiroId: poligono.retiroId,
        nome: poligono.nome,
        areaHa: poligono.areaHa,
        pastoId: null,
        modo: 'cadastrar',
      },
    });
    const geometria = importacao.geometrias.get(poligono.id);
    const gravado =
      criado.ok && geometria !== undefined
        ? await guardarGeometria({ chave: gestao.novoId(), id: pastoId, comando: { fazendaId, pastoId, geometria } })
        : criado;
    if (!gravado.ok) return { criados, pulados, parou: true };
    criados += 1;
  }
  return { criados, pulados, parou: false };
}

function useImportacao(fazendaId: string, estrutura: DadosDaEstruturaDaTelaDeCadastro, aoGravar: () => void) {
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
    const resultado = await gravarPoligonos({ gestao, fazendaId, estrutura, importacao, escolhidos });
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

function SemRetiro(props: { readonly endereco: string }) {
  return (
    <Cartao titulo="Antes de importar">
      <p className="text-sm leading-5 text-foreground">Cadastre ao menos um retiro antes de importar pastos por KML.</p>
      <Link to={props.endereco} className="text-sm font-medium text-primary hover:underline">
        Cadastrar retiros
      </Link>
    </Cartao>
  );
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

export function TelaImportarPastos() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.cadastro.estrutura);
  return (
    <PaginaDaAba
      sobretitulo="T-283"
      titulo="Importar pastos"
      descricao="Envie um arquivo KML ou KMZ, vincule retiros e salve os polígonos no mapa. Precisa de internet para salvar."
      leitura={leitura}
    >
      {(estrutura) => (
        <CorpoDaImportacao estrutura={estrutura} fazendaId={leitura.fazendaId} aoGravar={leitura.tentarDeNovo} />
      )}
    </PaginaDaAba>
  );
}

function CorpoDaImportacao(props: {
  readonly estrutura: DadosDaEstruturaDaTelaDeCadastro;
  readonly fazendaId: string;
  readonly aoGravar: () => void;
}) {
  const importacao = useImportacao(props.fazendaId, props.estrutura, props.aoGravar);
  if (props.estrutura.retiros.length === 0) {
    return <SemRetiro endereco={enderecoDaFazenda(props.fazendaId, 'estrutura')} />;
  }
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
