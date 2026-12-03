import type { SugestaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';
import { destinoDaAcao } from '../componentes/destinos.ts';
import { LinkDeTexto } from '../componentes/LinkDeTexto.tsx';

export const prancheta = 'T-264' as const;

const ESTA_CERTO = 'Está certo';
const CORRIGIR = 'Corrigir outro valor';

type Dialogo = { readonly sugestao: SugestaoDaTelaDeRotina; readonly acao: string };

function Descricao({ sugestao }: { readonly sugestao: SugestaoDaTelaDeRotina }) {
  const partes = sugestao.destaque === '' ? [sugestao.descricao] : sugestao.descricao.split(sugestao.destaque);
  return (
    <p className="text-sm leading-5 text-muted-foreground">
      {partes[0]}
      {partes.length > 1 ? <strong className="text-foreground">{sugestao.destaque}</strong> : null}
      {partes.slice(1).join(sugestao.destaque)}
    </p>
  );
}

function LinhaDaSugestao(props: {
  readonly fazendaId: string;
  readonly sugestao: SugestaoDaTelaDeRotina;
  readonly aoAgir: (acao: string) => void;
}) {
  const { sugestao } = props;
  const destinoPrincipal = destinoDaAcao(props.fazendaId, sugestao.acaoPrincipal);
  return (
    <li className="flex flex-col gap-4 border-t border-border p-4 first:border-t-0 lg:flex-row lg:items-start lg:p-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <SeloDeStatus estado={sugestao.origem === 'regra' ? 'warning' : 'info'} palavra={sugestao.rotuloDaOrigem} />
        <h3 className="text-base leading-6 font-semibold text-foreground">{sugestao.titulo}</h3>
        <Descricao sugestao={sugestao} />
      </div>
      <div className="flex flex-col gap-1 lg:w-56 lg:items-end lg:text-right">
        <span className="text-xs leading-4 text-muted-foreground">{sugestao.sugestaoRotulo}</span>
        <span className="text-xl leading-7 font-semibold text-foreground tabular-nums">{sugestao.sugestaoTexto}</span>
      </div>
      <div className="flex flex-col items-stretch gap-2 lg:w-52">
        {destinoPrincipal === undefined ? (
          <Botao
            variante={sugestao.origem === 'regra' ? 'primario' : 'secundario'}
            className="h-11 justify-center lg:h-10"
            onClick={() => {
              props.aoAgir(sugestao.acaoPrincipal);
            }}
          >
            {sugestao.acaoPrincipal}
          </Botao>
        ) : (
          <LinkDeTexto para={destinoPrincipal} forma="secundario">
            {sugestao.acaoPrincipal}
          </LinkDeTexto>
        )}
        <div className="flex flex-wrap justify-center gap-x-3">
          {sugestao.acoesSecundarias.map((acao) => (
            <Botao
              key={acao}
              variante="texto"
              aria-label={`${acao} · ${sugestao.id}`}
              onClick={() => {
                props.aoAgir(acao);
              }}
            >
              {acao}
            </Botao>
          ))}
        </div>
      </div>
    </li>
  );
}

export function TelaSugestoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.sugestoes);
  const [dialogo, setDialogo] = useState<Dialogo>();
  const [tratadas, setTratadas] = useState<readonly string[]>([]);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-264"
      titulo="Sugestões de correção"
      descricao="Lançamentos que parecem errados, achados pelas regras do Padrão Máxima e pela IA. Nada muda sem alguém aceitar."
      leitura={leitura}
    >
      {(dados) => {
        const pendentes = dados.sugestoes.filter((sugestao) => !tratadas.includes(sugestao.id));
        return (
        <>
          {pendentes.length === 0 ? (
            <p className="text-sm leading-5 text-foreground">Nenhuma sugestão pendente.</p>
          ) : (
            <ul aria-label="Sugestões" className="border border-border bg-card">
              {pendentes.map((sugestao) => (
                <LinhaDaSugestao
                  key={sugestao.id}
                  fazendaId={leitura.fazendaId}
                  sugestao={sugestao}
                  aoAgir={(acao) => {
                    if (acao === ESTA_CERTO || acao === CORRIGIR) setDialogo({ sugestao, acao });
                    else {
                      setTratadas([...tratadas, sugestao.id]);
                      simular();
                    }
                  }}
                />
              ))}
            </ul>
          )}
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            “Está certo” pede uma frase de motivo e ensina a regra a não avisar de novo para este lote.
          </p>
          {dialogo === undefined ? null : (
            <DialogoComMotivo
              titulo={dialogo.acao}
              rotuloDoCampo={
                dialogo.acao === CORRIGIR ? 'Valor correto' : 'Motivo (a regra não avisa de novo para este lote)'
              }
              textoDoBotao={dialogo.acao === CORRIGIR ? 'Registrar correção' : 'Confirmar que está certo'}
              exigeMotivo="sim"
              mensagemDaFalta={dialogo.acao === CORRIGIR ? 'Informe o valor correto' : 'Escreva o motivo'}
              aoFechar={() => {
                setDialogo(undefined);
              }}
              aoConfirmar={() => {
                setTratadas([...tratadas, dialogo.sugestao.id]);
                setDialogo(undefined);
                simular();
              }}
            >
              <p className="text-sm leading-5 text-foreground">{dialogo.sugestao.titulo}</p>
            </DialogoComMotivo>
          )}
          {aviso}
        </>
        );
      }}
    </PaginaDaAba>
  );
}
