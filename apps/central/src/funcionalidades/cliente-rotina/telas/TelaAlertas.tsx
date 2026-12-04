import type { AlertaDaTelaDeRotina, DadosDosAlertasDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { MotivoDaDecisao, useEnvio } from '../../comum';
import { FormularioDaAcao } from '../../rotina/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { destinoDaAcao } from '../componentes/destinos.ts';
import { LinkDeTexto } from '../componentes/LinkDeTexto.tsx';
import { TextoDaSituacao } from '../componentes/TextoDaSituacao.tsx';

export const prancheta = 'T-262' as const;

const DISPENSAR = 'Dispensar com motivo';
const CRIAR_ACAO = 'Criar ação';
const TAMANHO_DO_TITULO = 160;

function CartaoDoAlerta(props: {
  readonly fazendaId: string;
  readonly alerta: AlertaDaTelaDeRotina;
  readonly aoAgir: (acao: string) => void;
}) {
  const { alerta } = props;
  return (
    <li className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-5 text-foreground">
        <TextoDaSituacao estado={alerta.gravidade} palavra={alerta.rotulo} />
        <span>· {alerta.texto}</span>
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {alerta.acoes.map((acao) => {
          const destino = destinoDaAcao(props.fazendaId, acao);
          if (destino !== undefined) {
            return (
              <LinkDeTexto key={acao} para={destino}>
                {acao}
              </LinkDeTexto>
            );
          }
          return (
            <Botao
              key={acao}
              variante="texto"
              aria-label={`${acao} · ${alerta.id}`}
              onClick={() => {
                props.aoAgir(acao);
              }}
            >
              {acao}
            </Botao>
          );
        })}
      </div>
    </li>
  );
}

function ListaDeAlertas(props: {
  readonly fazendaId: string;
  readonly conteudo: DadosDosAlertasDaTelaDeRotina;
  readonly dispensados: readonly string[];
  readonly aoAgir: (alerta: AlertaDaTelaDeRotina, acao: string) => void;
}) {
  const ativos = props.conteudo.alertas.filter((alerta) => !props.dispensados.includes(alerta.id));
  if (ativos.length === 0) {
    return <p className="text-sm leading-5 text-foreground">Nenhum alerta ativo para este cliente.</p>;
  }
  return (
    <>
      <p className="text-sm leading-5 text-muted-foreground">
        {ativos.length} {ativos.length === 1 ? 'alerta ativo' : 'alertas ativos'}
      </p>
      <ul aria-label="Alertas" className="border border-border bg-card px-4">
        {ativos.map((alerta) => (
          <CartaoDoAlerta
            key={alerta.id}
            fazendaId={props.fazendaId}
            alerta={alerta}
            aoAgir={(acao) => {
              props.aoAgir(alerta, acao);
            }}
          />
        ))}
      </ul>
    </>
  );
}

function DialogoDeDispensa(props: {
  readonly alerta: AlertaDaTelaDeRotina;
  readonly modo: 'real' | 'exemplo';
  readonly situacao: ReturnType<typeof useEnvio>['situacao'];
  readonly aoFechar: () => void;
  readonly aoSimular: () => void;
  readonly aoEnviar: (justificativa: string) => void;
}) {
  if (props.modo === 'exemplo') {
    return (
      <DialogoComMotivo
        titulo="Dispensar alerta"
        rotuloDoCampo="Motivo (fica no histórico)"
        textoDoBotao="Dispensar"
        exigeMotivo="sim"
        aoFechar={props.aoFechar}
        aoConfirmar={() => {
          props.aoSimular();
          props.aoFechar();
        }}
      >
        <p className="text-sm leading-5 text-foreground">{props.alerta.texto}</p>
      </DialogoComMotivo>
    );
  }
  return (
    <MotivoDaDecisao
      titulo="Dispensar alerta"
      rotulo="Motivo (fica no histórico)"
      confirmar="Dispensar"
      situacao={props.situacao}
      aoFechar={props.aoFechar}
      aoConfirmar={props.aoEnviar}
    />
  );
}

function useAcoesDaTela(modo: 'real' | 'exemplo', simular: () => void, recarregar: () => void) {
  const [dispensando, setDispensando] = useState<AlertaDaTelaDeRotina>();
  const [criando, setCriando] = useState<AlertaDaTelaDeRotina>();
  const [dispensados, setDispensados] = useState<readonly string[]>([]);
  const aoGravar = () => {
    setCriando(undefined);
    setDispensando(undefined);
    recarregar();
  };
  const agir = (alerta: AlertaDaTelaDeRotina, acao: string) => {
    if (acao === DISPENSAR) {
      setDispensando(alerta);
      return;
    }
    if (acao === CRIAR_ACAO && modo === 'real') {
      setCriando(alerta);
      return;
    }
    setDispensados([...dispensados, alerta.id]);
    simular();
  };
  return {
    dispensando,
    criando,
    dispensados,
    agir,
    aoGravar,
    dispensarExemplo: (id: string) => {
      setDispensados([...dispensados, id]);
      simular();
    },
    fecharDispensa: () => {
      setDispensando(undefined);
    },
    fecharCriacao: () => {
      setCriando(undefined);
    },
  };
}

function DialogosDaTela(props: {
  readonly dispensando: AlertaDaTelaDeRotina | undefined;
  readonly criando: AlertaDaTelaDeRotina | undefined;
  readonly modo: 'real' | 'exemplo';
  readonly situacao: ReturnType<typeof useEnvio>['situacao'];
  readonly fazendaId: string;
  readonly aoFecharDispensa: () => void;
  readonly aoSimular: () => void;
  readonly aoEnviar: (justificativa: string) => void;
  readonly aoFecharCriacao: () => void;
  readonly aoGravar: () => void;
}) {
  return (
    <>
      {props.dispensando === undefined ? null : (
        <DialogoDeDispensa
          alerta={props.dispensando}
          modo={props.modo}
          situacao={props.situacao}
          aoFechar={props.aoFecharDispensa}
          aoSimular={props.aoSimular}
          aoEnviar={props.aoEnviar}
        />
      )}
      {props.criando === undefined ? null : (
        <FormularioDaAcao
          origem={{
            origem: 'alerta',
            origemId: props.criando.id,
            titulo: props.criando.texto.slice(0, TAMANHO_DO_TITULO),
            fazendaId: props.fazendaId,
          }}
          aoFechar={props.aoFecharCriacao}
          aoGravar={props.aoGravar}
        />
      )}
    </>
  );
}

export function TelaAlertas() {
  const { paginaDoCliente, gestao } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.alertas);
  const { aviso, simular } = useSimulacaoDeGravacao();
  const real = leitura.estado.tipo === 'pronta' && leitura.estado.origem === 'real';
  const modo = real ? 'real' : 'exemplo';
  const acoes = useAcoesDaTela(modo, simular, leitura.tentarDeNovo);
  const { situacao, enviar } = useEnvio(acoes.aoGravar);
  return (
    <PaginaDaAba sobretitulo="T-262" titulo="Alertas do cliente" leitura={leitura}>
      {(conteudo) => (
        <>
          <ListaDeAlertas
            fazendaId={leitura.fazendaId}
            conteudo={conteudo}
            dispensados={acoes.dispensados}
            aoAgir={acoes.agir}
          />
          <DialogosDaTela
            dispensando={acoes.dispensando}
            criando={acoes.criando}
            modo={modo}
            situacao={situacao}
            fazendaId={leitura.fazendaId}
            aoFecharDispensa={acoes.fecharDispensa}
            aoSimular={() => {
              if (acoes.dispensando === undefined) return;
              acoes.dispensarExemplo(acoes.dispensando.id);
            }}
            aoEnviar={(justificativa) => {
              if (acoes.dispensando === undefined) return;
              enviar(gestao.enviarAlerta, {
                id: acoes.dispensando.id,
                comando: { tipo: 'tratar', justificativa },
              });
            }}
            aoFecharCriacao={acoes.fecharCriacao}
            aoGravar={acoes.aoGravar}
          />
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
