import type { AlertaDaFazenda } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import {
  ConteudoDaLeitura,
  diaEHora,
  Filtros,
  MotivoDaDecisao,
  useEnvio,
  useFazendasDaCarteira,
  Vazio,
} from '../../comum';
import { FormularioDaAcao } from '../componentes/FormularioDaAcao.tsx';
import { SoUmRegistro, useRegistroDoEndereco } from '../componentes/SoUmRegistro.tsx';
import { useAlertas } from '../dados/leituras.ts';
import { SELO_DA_GRAVIDADE } from '../textos.ts';

export const prancheta = 'T-106' as const;

type Filtro = 'abertos' | 'criticos' | 'atencao' | 'tratados';
type Aberto = { readonly tipo: 'tratar' | 'gerar_acao'; readonly alerta: AlertaDaFazenda };

const FILTROS = [
  { valor: 'abertos', rotulo: 'Abertos' },
  { valor: 'criticos', rotulo: 'Crítico' },
  { valor: 'atencao', rotulo: 'Atenção' },
  { valor: 'tratados', rotulo: 'Tratados e fechados' },
] as const;

const BORDA_DA_GRAVIDADE: Readonly<Record<AlertaDaFazenda['gravidade'], string>> = {
  critico: 'border-l-status-danger',
  atencao: 'border-l-status-warning',
};

function filtrar(alertas: ReadonlyArray<AlertaDaFazenda>, filtro: Filtro) {
  return alertas.filter(({ situacao, gravidade }) => {
    if (filtro === 'tratados') return situacao !== 'aberto';
    if (situacao !== 'aberto') return false;
    if (filtro === 'criticos') return gravidade === 'critico';
    return filtro === 'abertos' || gravidade === 'atencao';
  });
}

function opcoesDosFiltros(todos: ReadonlyArray<AlertaDaFazenda>) {
  return FILTROS.map(({ valor, rotulo }) => ({
    valor,
    rotulo: valor === 'tratados' ? rotulo : `${rotulo} · ${String(filtrar(todos, valor).length)}`,
  }));
}

function CartaoDoAlerta(props: {
  readonly alerta: AlertaDaFazenda;
  readonly fazenda: string;
  readonly aoAbrir: (aberto: Aberto) => void;
}) {
  const { alerta } = props;
  return (
    <li
      className={`flex flex-col gap-3 border-b border-l-3 border-b-border bg-card px-4 py-3 last:border-b-0 md:flex-row md:items-center md:justify-between ${BORDA_DA_GRAVIDADE[alerta.gravidade]}`}
    >
      <div className="flex min-w-0 gap-3">
        <span className="w-20 shrink-0">
          <SeloDeStatus {...SELO_DA_GRAVIDADE[alerta.gravidade]} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-medium text-foreground">{alerta.titulo}</p>
          <p className="text-[13px] text-muted-foreground">
            {props.fazenda} · desde {diaEHora(alerta.abertoEm)}
          </p>
          <p className="text-[13px] text-muted-foreground">{alerta.justificativa ?? alerta.detalhe}</p>
        </div>
      </div>
      {alerta.situacao === 'aberto' ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Botao
            variante="secundario"
            onClick={() => {
              props.aoAbrir({ tipo: 'gerar_acao', alerta });
            }}
          >
            Gerar ação
          </Botao>
          <Botao
            onClick={() => {
              props.aoAbrir({ tipo: 'tratar', alerta });
            }}
          >
            Tratar
          </Botao>
        </div>
      ) : null}
    </li>
  );
}

function PainelDoAlerta(props: {
  readonly aberto: Aberto;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
}) {
  const { gestao } = useCasosDeUso();
  const { situacao, enviar } = useEnvio(props.aoGravar);
  const { alerta, tipo } = props.aberto;
  if (tipo === 'gerar_acao') {
    const origem = {
      origem: 'alerta',
      origemId: alerta.id,
      titulo: alerta.titulo,
      fazendaId: alerta.fazendaId,
    } as const;
    return <FormularioDaAcao origem={origem} aoFechar={props.aoFechar} aoGravar={props.aoGravar} />;
  }
  return (
    <MotivoDaDecisao
      titulo={alerta.titulo}
      rotulo="O que foi feito ou por que não precisa de ação"
      confirmar="Marcar como tratado"
      situacao={situacao}
      aoFechar={props.aoFechar}
      aoConfirmar={(justificativa) => {
        enviar(gestao.enviarAlerta, { id: alerta.id, comando: { tipo: 'tratar', justificativa } });
      }}
    />
  );
}

function AlertasFiltrados(props: {
  readonly todos: ReadonlyArray<AlertaDaFazenda>;
  readonly nomeDaFazenda: (id: string) => string;
  readonly aoAbrir: (aberto: Aberto) => void;
}) {
  const { todos } = props;
  const [filtro, setFiltro] = useState<Filtro>('abertos');
  const { id, verTodos } = useRegistroDoEndereco('alerta');
  const alertas = id === null ? filtrar(todos, filtro) : todos.filter((alerta) => alerta.id === id);
  const filtros =
    id === null ? (
      <Filtros rotulo="Filtrar alertas" opcoes={opcoesDosFiltros(todos)} ativo={filtro} aoMudar={setFiltro} />
    ) : (
      <SoUmRegistro texto="Mostrando só o alerta que você abriu." rotulo="Ver todos os alertas" aoVerTodos={verTodos} />
    );
  if (alertas.length === 0) {
    return (
      <>
        {filtros}
        <Vazio titulo="Nenhum alerta aqui">Nada pede a sua atenção.</Vazio>
      </>
    );
  }
  return (
    <>
      {filtros}
      <ul className="flex flex-col border border-border">
        {alertas.map((alerta) => (
          <CartaoDoAlerta
            key={alerta.id}
            alerta={alerta}
            fazenda={props.nomeDaFazenda(alerta.fazendaId)}
            aoAbrir={props.aoAbrir}
          />
        ))}
      </ul>
    </>
  );
}

export function TelaAlertas() {
  const leitura = useAlertas();
  const { nomeDaFazenda } = useFazendasDaCarteira();
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const fechar = () => {
    setAberto(null);
  };
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Rotina" titulo="Alertas da carteira">
        Hoje o sistema avisa sobre a rotina da fazenda, o rebanho, o estoque, o sanitário, a renovação do contrato e as
        visitas fora da frequência contratada. Cada alerta traz a origem e o limite aplicado.
      </CabecalhoDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os alertas">
        {(todos) => <AlertasFiltrados todos={todos} nomeDaFazenda={nomeDaFazenda} aoAbrir={setAberto} />}
      </ConteudoDaLeitura>
      {aberto === null ? null : (
        <PainelDoAlerta
          aberto={aberto}
          aoFechar={fechar}
          aoGravar={() => {
            fechar();
            leitura.atualizar();
          }}
        />
      )}
    </MolduraDaPagina>
  );
}
