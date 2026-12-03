import type { AlertaDaTelaDeRotina } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { destinoDaAcao } from '../componentes/destinos.ts';
import { LinkDeTexto } from '../componentes/LinkDeTexto.tsx';
import { TextoDaSituacao } from '../componentes/TextoDaSituacao.tsx';

export const prancheta = 'T-262' as const;

const DISPENSAR = 'Dispensar com motivo';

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

export function TelaAlertas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.alertas);
  const [dispensando, setDispensando] = useState<AlertaDaTelaDeRotina>();
  const [dispensados, setDispensados] = useState<readonly string[]>([]);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba sobretitulo="T-262" titulo="Alertas do cliente" leitura={leitura}>
      {(conteudo) => {
        const ativos = conteudo.alertas.filter((alerta) => !dispensados.includes(alerta.id));
        return (
          <>
            <p className="text-sm leading-5 text-muted-foreground">
              {ativos.length} {ativos.length === 1 ? 'alerta ativo' : 'alertas ativos'}
            </p>
            {ativos.length === 0 ? (
              <p className="text-sm leading-5 text-foreground">Nenhum alerta ativo para este cliente.</p>
            ) : (
              <ul aria-label="Alertas" className="border border-border bg-card px-4">
                {ativos.map((alerta) => (
                  <CartaoDoAlerta
                    key={alerta.id}
                    fazendaId={leitura.fazendaId}
                    alerta={alerta}
                    aoAgir={(acao) => {
                      if (acao === DISPENSAR) setDispensando(alerta);
                      else simular();
                    }}
                  />
                ))}
              </ul>
            )}
            {dispensando === undefined ? null : (
              <DialogoComMotivo
                titulo="Dispensar alerta"
                rotuloDoCampo="Motivo (fica no histórico)"
                textoDoBotao="Dispensar"
                exigeMotivo="sim"
                aoFechar={() => {
                  setDispensando(undefined);
                }}
                aoConfirmar={() => {
                  setDispensados([...dispensados, dispensando.id]);
                  setDispensando(undefined);
                  simular();
                }}
              >
                <p className="text-sm leading-5 text-foreground">{dispensando.texto}</p>
              </DialogoComMotivo>
            )}
            {aviso}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
