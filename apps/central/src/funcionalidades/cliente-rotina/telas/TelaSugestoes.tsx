import type { SugestaoDaTelaDeRotina } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';

export const prancheta = 'T-264' as const;

const ESTA_CERTO = 'Está certo';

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
  readonly sugestao: SugestaoDaTelaDeRotina;
  readonly aoAgir: (acao: string) => void;
}) {
  const { sugestao } = props;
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
        <Botao
          variante={sugestao.origem === 'regra' ? 'primario' : 'secundario'}
          className="h-11 justify-center lg:h-10"
          onClick={() => {
            props.aoAgir(sugestao.acaoPrincipal);
          }}
        >
          {sugestao.acaoPrincipal}
        </Botao>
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
  const [certa, setCerta] = useState<SugestaoDaTelaDeRotina>();
  const [tratadas, setTratadas] = useState<readonly string[]>([]);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-264"
      titulo="Sugestões de correção"
      descricao="Lançamentos que parecem errados, achados pelas regras do Padrão Máxima e pela IA. Nada muda sem alguém aceitar."
      leitura={leitura}
    >
      {(dados) => (
        <>
          <ul aria-label="Sugestões" className="border border-border bg-card">
            {dados.sugestoes
              .filter((sugestao) => !tratadas.includes(sugestao.id))
              .map((sugestao) => (
                <LinhaDaSugestao
                  key={sugestao.id}
                  sugestao={sugestao}
                  aoAgir={(acao) => {
                    if (acao === ESTA_CERTO) setCerta(sugestao);
                    else {
                      setTratadas([...tratadas, sugestao.id]);
                      simular();
                    }
                  }}
                />
              ))}
          </ul>
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            “Está certo” pede uma frase de motivo e ensina a regra a não avisar de novo para este lote.
          </p>
          {certa === undefined ? null : (
            <DialogoComMotivo
              titulo="Está certo"
              rotuloDoCampo="Motivo (a regra não avisa de novo para este lote)"
              textoDoBotao="Confirmar que está certo"
              exigeMotivo="sim"
              aoFechar={() => {
                setCerta(undefined);
              }}
              aoConfirmar={() => {
                setTratadas([...tratadas, certa.id]);
                setCerta(undefined);
                simular();
              }}
            />
          )}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
