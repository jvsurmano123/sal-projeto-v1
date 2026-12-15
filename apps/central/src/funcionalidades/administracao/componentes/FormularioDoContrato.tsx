import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { FREQUENCIAS_DE_VISITA, type DadosDoContrato } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Entrada, Escolha, Gaveta, lerDecimal, Marcador, somarDias, useEnvio } from '../../comum';
import { ROTULO_DA_FREQUENCIA, ROTULO_DA_RENOVACAO } from '../textos.ts';
import { useVisaoDoValor } from '../valorSoDaDiretoria.ts';

const DIAS_DO_ANO = 365;

type Props = {
  readonly contrato: ContratoLido | null;
  readonly fazendas: ReadonlyArray<FazendaDaCarteira>;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
};

function iniciais({ contrato, fazendas }: Props, id: string, hoje: string): DadosDoContrato {
  if (contrato !== null) {
    const { clienteId, inicio, fim, renovacao, fazendas: cobertas } = contrato;
    return { id: contrato.id, clienteId, inicio, fim, renovacao, fazendas: cobertas };
  }
  return {
    id,
    clienteId: fazendas[0]?.clienteId ?? '',
    inicio: hoje,
    fim: somarDias(hoje, DIAS_DO_ANO),
    renovacao: 'manual',
    fazendas: [],
  };
}

type Edicao = {
  readonly valores: DadosDoContrato;
  readonly aoMudar: (mudanca: Partial<DadosDoContrato>) => void;
};

function FazendasCobertas({ valores, aoMudar, fazendas }: Edicao & Pick<Props, 'fazendas'>) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-1 text-sm font-semibold">Fazendas cobertas e frequência de visita</legend>
      {fazendas
        .filter(({ clienteId }) => clienteId === valores.clienteId)
        .map(({ fazendaId, nome }) => {
          const coberta = valores.fazendas.find((fazenda) => fazenda.fazendaId === fazendaId);
          const outras = valores.fazendas.filter((fazenda) => fazenda.fazendaId !== fazendaId);
          return (
            <div key={fazendaId} className="flex flex-col gap-1">
              <Marcador
                rotulo={nome}
                checked={coberta !== undefined}
                aoMudar={(marcada) => {
                  aoMudar({ fazendas: marcada ? [...outras, { fazendaId, frequencia: 'mensal' }] : outras });
                }}
              />
              {coberta === undefined ? null : (
                <Escolha
                  rotulo={`Frequência em ${nome}`}
                  valor={coberta.frequencia}
                  opcoes={FREQUENCIAS_DE_VISITA.map((valor) => ({ valor, rotulo: ROTULO_DA_FREQUENCIA[valor] }))}
                  aoMudar={(valor) => {
                    const frequencia = FREQUENCIAS_DE_VISITA.find((candidata) => candidata === valor) ?? 'mensal';
                    aoMudar({ fazendas: [...outras, { fazendaId, frequencia }] });
                  }}
                />
              )}
            </div>
          );
        })}
    </fieldset>
  );
}

function Vigencia({ valores, aoMudar }: Edicao) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Entrada
          rotulo="Início"
          type="date"
          valor={valores.inicio}
          aoMudar={(inicio) => {
            aoMudar({ inicio });
          }}
        />
        <Entrada
          rotulo="Fim"
          type="date"
          valor={valores.fim}
          aoMudar={(fim) => {
            aoMudar({ fim });
          }}
        />
      </div>
      <Escolha
        rotulo="Renovação"
        valor={valores.renovacao}
        opcoes={[
          { valor: 'manual', rotulo: ROTULO_DA_RENOVACAO.manual },
          { valor: 'automatica', rotulo: ROTULO_DA_RENOVACAO.automatica },
        ]}
        aoMudar={(valor) => {
          aoMudar({ renovacao: valor === 'automatica' ? 'automatica' : 'manual' });
        }}
      />
    </>
  );
}

function EscolhaDoCliente({ valores, aoMudar, fazendas, contrato }: Edicao & Pick<Props, 'fazendas' | 'contrato'>) {
  const clientes = new Map(fazendas.map(({ clienteId, clienteNome }) => [clienteId, clienteNome]));
  return (
    <Escolha
      rotulo="Cliente"
      valor={valores.clienteId}
      disabled={contrato !== null}
      opcoes={[...clientes].map(([valor, rotulo]) => ({ valor, rotulo }))}
      aoMudar={(clienteId) => {
        aoMudar({ clienteId, fazendas: [] });
      }}
    />
  );
}

function CampoDaMensalidade(props: {
  readonly texto: string;
  readonly aoMudar: (texto: string) => void;
  readonly contrato: ContratoLido | null;
}) {
  const editando = props.contrato !== null;
  return (
    <>
      <Entrada
        rotulo="Mensalidade (R$)"
        inputMode="decimal"
        valor={props.texto}
        aoMudar={props.aoMudar}
        disabled={editando}
      />
      {editando ? (
        <p className="text-[13px] leading-5 text-muted-foreground">
          Para mudar o valor, use Reajustar valor: ele cria uma versão nova com data de vigência (D-623).
        </p>
      ) : null}
    </>
  );
}

function textoInicial(contrato: ContratoLido | null): string {
  return contrato === null ? '' : String(contrato.mensalidade ?? 0).replace('.', ',');
}

export function FormularioDoContrato(props: Props) {
  const { gestao } = useCasosDeUso();
  const comValor = useVisaoDoValor() === 'com_valor';
  const { situacao, enviar } = useEnvio(props.aoGravar);
  const [valores, setValores] = useState(() => iniciais(props, gestao.novoId(), gestao.hoje()));
  const [texto, setTexto] = useState(() => textoInicial(props.contrato));
  const mensalidade = lerDecimal(texto);
  const faltaValor = comValor && mensalidade === null;
  const edicao = {
    valores,
    aoMudar: (mudanca: Partial<DadosDoContrato>) => {
      setValores((anterior) => ({ ...anterior, ...mudanca }));
    },
  };
  const gravar = () => {
    if (faltaValor) return;
    const tipo = props.contrato === null ? 'criar' : 'editar';
    const contrato = comValor && mensalidade !== null ? { ...valores, mensalidade } : valores;
    enviar(gestao.enviarContrato, { id: valores.id, comando: { tipo, contrato } });
  };
  return (
    <Gaveta
      titulo={props.contrato === null ? 'Novo contrato' : 'Editar contrato'}
      aoFechar={props.aoFechar}
      rodape={
        <Botao
          disabled={faltaValor || valores.fazendas.length === 0}
          carregando={situacao.tipo === 'enviando'}
          onClick={gravar}
        >
          Salvar contrato
        </Botao>
      }
    >
      <EscolhaDoCliente {...edicao} fazendas={props.fazendas} contrato={props.contrato} />
      <Vigencia {...edicao} />
      {comValor ? <CampoDaMensalidade texto={texto} aoMudar={setTexto} contrato={props.contrato} /> : null}
      <FazendasCobertas {...edicao} fazendas={props.fazendas} />
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
