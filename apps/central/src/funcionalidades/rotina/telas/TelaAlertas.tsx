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
import { useAlertas } from '../dados/leituras.ts';
import { SELO_DA_GRAVIDADE } from '../textos.ts';

export const prancheta = 'T-106' as const;

type Filtro = 'abertos' | 'criticos' | 'tratados';
type Aberto = { readonly tipo: 'tratar' | 'gerar_acao'; readonly alerta: AlertaDaFazenda };

const FILTROS = [
  { valor: 'abertos', rotulo: 'Abertos' },
  { valor: 'criticos', rotulo: 'Só críticos' },
  { valor: 'tratados', rotulo: 'Tratados e fechados' },
] as const;

function filtrar(alertas: ReadonlyArray<AlertaDaFazenda>, filtro: Filtro) {
  return alertas.filter(({ situacao, gravidade }) => {
    if (filtro === 'tratados') return situacao !== 'aberto';
    return situacao === 'aberto' && (filtro === 'abertos' || gravidade === 'critico');
  });
}

function CartaoDoAlerta(props: {
  readonly alerta: AlertaDaFazenda;
  readonly fazenda: string;
  readonly aoAbrir: (aberto: Aberto) => void;
}) {
  const { alerta } = props;
  return (
    <li className="flex flex-col gap-3 border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-col items-start gap-1">
        <SeloDeStatus {...SELO_DA_GRAVIDADE[alerta.gravidade]} />
        <p className="font-semibold">{alerta.titulo}</p>
        <p className="text-sm text-muted-foreground">
          {props.fazenda} · desde {diaEHora(alerta.abertoEm)}
        </p>
        <p className="text-sm">{alerta.justificativa ?? alerta.detalhe}</p>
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

export function TelaAlertas() {
  const leitura = useAlertas();
  const { nomeDaFazenda } = useFazendasDaCarteira();
  const [filtro, setFiltro] = useState<Filtro>('abertos');
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const fechar = () => {
    setAberto(null);
  };
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina titulo="Alertas">
        Hoje o sistema avisa sobre fazenda sem lançamentos e ação vencida.
      </CabecalhoDaPagina>
      <Filtros rotulo="Filtrar alertas" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os alertas">
        {(todos) => {
          const alertas = filtrar(todos, filtro);
          if (alertas.length === 0) return <Vazio titulo="Nenhum alerta aqui">Nada pede a sua atenção.</Vazio>;
          return (
            <ul className="flex flex-col gap-3">
              {alertas.map((alerta) => (
                <CartaoDoAlerta
                  key={alerta.id}
                  alerta={alerta}
                  fazenda={nomeDaFazenda(alerta.fazendaId)}
                  aoAbrir={setAberto}
                />
              ))}
            </ul>
          );
        }}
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
