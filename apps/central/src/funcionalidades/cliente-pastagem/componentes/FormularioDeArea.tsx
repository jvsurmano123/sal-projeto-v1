import type { UsoDoMesDaAreaDaTela } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MESES_CURTOS } from './GraficoDeChuva.tsx';
import type { Aviso } from './avisoDaGravacao.ts';

const CLASSE_DO_CAMPO = 'h-10 border border-input bg-card px-3 text-sm text-foreground';

function mesesVazios(): ReadonlyArray<UsoDoMesDaAreaDaTela> {
  return Array.from({ length: 12 }, () => 'livre' as const);
}

type CampoDoFormulario = 'nome' | 'origem' | 'tipo' | 'areaHa' | 'kgMsPorHa';

type DefinicaoDoCampo = {
  readonly campo: CampoDoFormulario;
  readonly rotulo: string;
  readonly tipo: 'texto' | 'decimal';
};

const CAMPOS: ReadonlyArray<DefinicaoDoCampo> = [
  { campo: 'nome', rotulo: 'Nome', tipo: 'texto' },
  { campo: 'origem', rotulo: 'Origem', tipo: 'texto' },
  { campo: 'tipo', rotulo: 'Tipo', tipo: 'texto' },
  { campo: 'areaHa', rotulo: 'Hectares', tipo: 'decimal' },
  { campo: 'kgMsPorHa', rotulo: 'Produção (kg MS/ha)', tipo: 'decimal' },
];

function Campo(props: {
  readonly rotulo: string;
  readonly valor: string;
  readonly tipo: 'texto' | 'decimal';
  readonly aoMudar: (valor: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-foreground">{props.rotulo}</span>
      <input
        className={CLASSE_DO_CAMPO}
        inputMode={props.tipo === 'decimal' ? 'decimal' : 'text'}
        value={props.valor}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
      />
    </label>
  );
}

function CamposDaArea(props: {
  readonly campos: Readonly<Record<CampoDoFormulario, string>>;
  readonly aoMudar: (campo: CampoDoFormulario, valor: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
      {CAMPOS.map((definicao) => (
        <Campo
          key={definicao.campo}
          rotulo={definicao.rotulo}
          valor={props.campos[definicao.campo]}
          tipo={definicao.tipo}
          aoMudar={(valor) => {
            props.aoMudar(definicao.campo, valor);
          }}
        />
      ))}
    </div>
  );
}

function MesesDePastejo(props: {
  readonly meses: ReadonlyArray<UsoDoMesDaAreaDaTela>;
  readonly aoAlternar: (indice: number) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-foreground">Meses de pastejo</legend>
      <div className="flex flex-wrap gap-2">
        {MESES_CURTOS.map((mes, indice) => (
          <label key={mes} className="flex items-center gap-2 border border-border bg-card px-2 py-1 text-sm">
            <input
              type="checkbox"
              checked={props.meses[indice] === 'pastejo'}
              onChange={() => {
                props.aoAlternar(indice);
              }}
            />
            <span>{mes}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CabecalhoDoFormulario() {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-titulo-3 font-semibold">Nova área integrada (ILP)</h3>
      <p className="text-sm text-muted-foreground">
        Hectares, tipo e produção em kg MS/ha. A área entra na oferta só nos meses marcados como pastejo.
      </p>
    </div>
  );
}

export function FormularioDeArea(props: {
  readonly fazendaId: string;
  readonly aoGravar: () => void;
  readonly aoAvisar: (aviso: Aviso) => void;
}) {
  const { paginaDoCliente } = useCasosDeUso();
  const gravador = paginaDoCliente.pastagem.gravacaoDeAreasEChuva;
  const [campos, setCampos] = useState({ nome: '', origem: '', tipo: '', areaHa: '', kgMsPorHa: '' });
  const [meses, setMeses] = useState<ReadonlyArray<UsoDoMesDaAreaDaTela>>(mesesVazios());
  const [gravando, setGravando] = useState(false);
  const mudar = (campo: CampoDoFormulario, valor: string) => {
    setCampos((atuais) => ({ ...atuais, [campo]: valor }));
  };
  const alternarMes = (indice: number) => {
    setMeses((atuais) =>
      atuais.map((uso, posicao) => (posicao === indice ? (uso === 'pastejo' ? 'livre' : 'pastejo') : uso)),
    );
  };
  const gravar = async () => {
    if (gravador === undefined) {
      props.aoAvisar({ tom: 'erro', texto: 'Sem conexão para gravar a área integrada.' });
      return;
    }
    setGravando(true);
    const resposta = await gravador.guardarAreaIntegrada({
      fazendaId: props.fazendaId,
      nome: campos.nome,
      origem: campos.origem,
      tipo: campos.tipo,
      areaHa: Number(campos.areaHa.replace(',', '.')),
      kgMsPorHa: Number(campos.kgMsPorHa.replace(',', '.')),
      meses,
    });
    setGravando(false);
    if (!resposta.ok) {
      props.aoAvisar({ tom: 'erro', texto: 'A área integrada não foi aceita. Confira hectares, produção e meses.' });
      return;
    }
    props.aoAvisar({ tom: 'ok', texto: 'Área integrada gravada.' });
    setCampos({ nome: '', origem: '', tipo: '', areaHa: '', kgMsPorHa: '' });
    setMeses(mesesVazios());
    props.aoGravar();
  };
  return (
    <section aria-label="Nova área integrada" className="flex flex-col gap-3 border border-border bg-card p-4 lg:p-6">
      <CabecalhoDoFormulario />
      <CamposDaArea campos={campos} aoMudar={mudar} />
      <MesesDePastejo meses={meses} aoAlternar={alternarMes} />
      <div>
        <Botao variante="primario" onClick={() => void gravar()} carregando={gravando}>
          Gravar área integrada
        </Botao>
      </div>
    </section>
  );
}
