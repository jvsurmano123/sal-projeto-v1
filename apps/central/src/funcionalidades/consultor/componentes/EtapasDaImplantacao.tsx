import { Botao, SeloDeStatus } from '@central/ui';
import { lazy, Suspense, useState } from 'react';
import { Entrada, Escolha, lerDecimal } from '../../comum';
import type { ImplantacaoDaFazenda, LoteDaImplantacao, OpcaoComId, PastoDaImplantacao } from '../tipos.ts';
import { LinhasDosPastos } from './LinhasDaImplantacao.tsx';
import { LinhasDosLotes, type MudarLinhaDaComposicao } from './LinhasDosLotes.tsx';

const ImportadorDePastos = lazy(() =>
  import('../../cliente-cadastro/importadorDePastos.ts').then((modulo) => ({ default: modulo.ImportadorDePastos })),
);

export const NOMES_DAS_ETAPAS = [
  'Fazenda',
  'Retiros',
  'Pastos',
  'Lotes',
  'Cochos',
  'Estoque',
  'Usuários',
  'Abrir a fazenda',
];

type Aviso = (mensagem: string) => void;

export function EtapaDosRetiros(props: {
  readonly retiros: ReadonlyArray<OpcaoComId>;
  readonly aoAdicionar: (nome: string) => void;
}) {
  const [nome, setNome] = useState('');
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      <ul className="text-sm">
        {props.retiros.map((retiro) => (
          <li key={retiro.id}>{retiro.nome}</li>
        ))}
      </ul>
      <Entrada rotulo="Nome do retiro" valor={nome} aoMudar={setNome} />
      <div>
        <Botao
          variante="secundario"
          disabled={nome.trim() === ''}
          onClick={() => {
            props.aoAdicionar(nome.trim());
            setNome('');
          }}
        >
          Adicionar retiro
        </Botao>
      </div>
    </div>
  );
}

export type PastoDigitado = { readonly nome: string; readonly retiroId: string; readonly areaHa: number };

function NovoPasto(props: {
  readonly retiros: ReadonlyArray<OpcaoComId>;
  readonly aoAdicionar: (pasto: PastoDigitado) => void;
}) {
  const [nome, setNome] = useState('');
  const [retiroId, setRetiroId] = useState(props.retiros[0]?.id ?? '');
  const [area, setArea] = useState('');
  const areaHa = lerDecimal(area);
  const completo = nome.trim() !== '' && retiroId !== '' && areaHa !== null && areaHa > 0;
  const opcoes = props.retiros.map(({ id, nome: rotulo }) => ({ valor: id, rotulo }));
  return (
    <div className="flex max-w-[560px] flex-col gap-3 border-t border-border pt-3">
      <Entrada rotulo="Nome do pasto" valor={nome} aoMudar={setNome} />
      <Escolha rotulo="Retiro" valor={retiroId} opcoes={opcoes} aoMudar={setRetiroId} />
      <Entrada rotulo="Área formada (ha)" inputMode="decimal" valor={area} aoMudar={setArea} />
      <div>
        <Botao
          variante="secundario"
          disabled={!completo}
          onClick={() => {
            if (areaHa === null) return;
            props.aoAdicionar({ nome: nome.trim(), retiroId, areaHa });
            setNome('');
            setArea('');
          }}
        >
          {props.retiros.length === 0 ? 'Cadastre um retiro antes' : 'Adicionar pasto'}
        </Botao>
      </div>
    </div>
  );
}

function ImportacaoDosPastos(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly pastos: ReadonlyArray<PastoDaImplantacao>;
  readonly retiros: ReadonlyArray<OpcaoComId>;
  readonly avisar: Aviso;
  readonly aoImportar: () => void;
}) {
  if (props.implantacao.origem === 'exemplo') {
    return (
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            props.avisar('Nenhum arquivo foi lido.');
          }}
        >
          Importar KML, KMZ ou GeoJSON
        </Botao>
      </div>
    );
  }
  if (props.retiros.length === 0) {
    return <p className="text-sm text-muted-foreground">Cadastre um retiro antes de importar os pastos.</p>;
  }
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Abrindo a importação…</p>}>
      <ImportadorDePastos
        fazendaId={props.implantacao.fazendaId}
        estrutura={{
          retiros: props.retiros,
          pastos: props.pastos.map(({ id, nome, retiro }) => ({ id, nome, retiroId: retiro })),
        }}
        aoGravar={props.aoImportar}
      />
    </Suspense>
  );
}

export function EtapaDosPastos(props: {
  readonly implantacao: ImplantacaoDaFazenda;
  readonly pastos: ReadonlyArray<PastoDaImplantacao>;
  readonly retiros: ReadonlyArray<OpcaoComId>;
  readonly aoMudar: (id: string, parte: Partial<PastoDaImplantacao>) => void;
  readonly aoAdicionar: (pasto: PastoDigitado) => void;
  readonly aoImportar: () => void;
  readonly avisar: Aviso;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">
        Importe o mapa da fazenda: cada polígono vira um pasto com a área calculada. Pastos que já existem no retiro são
        pulados. O assistente precisa de internet para salvar.
      </p>
      <ImportacaoDosPastos
        implantacao={props.implantacao}
        pastos={props.pastos}
        retiros={props.retiros}
        avisar={props.avisar}
        aoImportar={props.aoImportar}
      />
      <LinhasDosPastos pastos={props.pastos} retiros={props.retiros} aoMudar={props.aoMudar} />
      <NovoPasto retiros={props.retiros} aoAdicionar={props.aoAdicionar} />
    </div>
  );
}

export function EtapaDosLotes(props: {
  readonly lotes: ReadonlyArray<LoteDaImplantacao>;
  readonly implantacao: ImplantacaoDaFazenda;
  readonly aoMudar: (id: string, parte: Partial<LoteDaImplantacao>) => void;
  readonly aoMudarLinha: MudarLinhaDaComposicao;
  readonly aoSomarLinha: (loteId: string) => void;
  readonly aoTirarLinha: (loteId: string, linhaId: string) => void;
  readonly aoRemover: (id: string) => void;
  readonly aoAdicionar: () => void;
}) {
  const nomes = props.lotes.map((lote) => lote.nome);
  const repetido = nomes.length !== new Set(nomes).size;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">
        Informe a era (mês de nascimento) quando souber; sem ela, a era fica estimada pela categoria (D-312).
      </p>
      <LinhasDosLotes
        lotes={props.lotes}
        pastos={props.implantacao.pastos.map(({ id, nome }) => ({ id, nome }))}
        categorias={props.implantacao.categorias}
        racas={props.implantacao.racas}
        aoMudar={props.aoMudar}
        aoMudarLinha={props.aoMudarLinha}
        aoSomarLinha={props.aoSomarLinha}
        aoTirarLinha={props.aoTirarLinha}
        aoRemover={props.aoRemover}
      />
      {repetido ? (
        <p role="alert" className="text-sm text-destructive">
          Há dois lotes com o mesmo nome.
        </p>
      ) : null}
      <div>
        <Botao variante="secundario" onClick={props.aoAdicionar}>
          Adicionar mais uma linha
        </Botao>
      </div>
    </div>
  );
}

export function EtapaDeResumo(props: { readonly linhas: ReadonlyArray<string> }) {
  return (
    <ul className="flex max-w-[560px] flex-col gap-1 text-sm">
      {props.linhas.map((linha) => (
        <li key={linha}>{linha}</li>
      ))}
    </ul>
  );
}

export function EtapaDoEstoque() {
  return (
    <div className="flex max-w-[560px] flex-col gap-2 text-sm">
      <p>Estoque inicial é opcional.</p>
      <p className="flex items-center gap-2">
        <SeloDeStatus estado="estimated" palavra="Pulado" />
        Saldo inicial desconhecido até alguém contar (D-313).
      </p>
    </div>
  );
}
