import type { AcaoDaTelaDeRotina } from '@central/aplicacao';
import { SeloDeStatus, Botao, type EstadoDoSelo } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { FiltroPorChips, PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { DialogoComMotivo } from '../componentes/DialogoSimples.tsx';

export const prancheta = 'T-261' as const;

type Filtro = 'todas' | AcaoDaTelaDeRotina['situacao'];

const ESTADO: Record<AcaoDaTelaDeRotina['situacao'], EstadoDoSelo> = {
  atrasada: 'danger',
  vence: 'warning',
  andamento: 'info',
  aberta: 'info',
};

function contar(acoes: readonly AcaoDaTelaDeRotina[], filtro: Filtro) {
  return filtro === 'todas' ? acoes.length : acoes.filter((acao) => acao.situacao === filtro).length;
}

function LinhaDaAcao(props: { readonly acao: AcaoDaTelaDeRotina; readonly aoConcluir: () => void }) {
  const { acao } = props;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border py-3 first:border-t-0">
      <SeloDeStatus estado={ESTADO[acao.situacao]} palavra={acao.rotuloDaSituacao} />
      <span className="min-w-0 flex-1 text-sm leading-5 text-foreground">
        {acao.titulo} · {acao.responsavel} · {acao.prazo}
      </span>
      <Botao variante="texto" aria-label={`Concluir ${acao.titulo}`} onClick={props.aoConcluir}>
        Concluir
      </Botao>
    </li>
  );
}

export function TelaAcoes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rotina.acoes);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [feitas, setFeitas] = useState<readonly string[]>([]);
  const [abrindo, setAbrindo] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-261"
      titulo="Ações do cliente"
      leitura={leitura}
      acoes={
        <Botao
          onClick={() => {
            setAbrindo('sim');
          }}
        >
          + Nova ação
        </Botao>
      }
    >
      {(dados) => {
        const abertas = dados.acoes.filter((acao) => !feitas.includes(acao.id));
        const visiveis = filtro === 'todas' ? abertas : abertas.filter((acao) => acao.situacao === filtro);
        return (
          <>
            <FiltroPorChips
              rotulo="Situação das ações"
              valor={filtro}
              aoMudar={setFiltro}
              opcoes={[
                { valor: 'todas', rotulo: `Todas · ${abertas.length}` },
                { valor: 'atrasada', rotulo: `Atrasadas · ${contar(abertas, 'atrasada')}` },
                { valor: 'vence', rotulo: `Vencem logo · ${contar(abertas, 'vence')}` },
                { valor: 'andamento', rotulo: `Em andamento · ${contar(abertas, 'andamento')}` },
                { valor: 'aberta', rotulo: `Abertas · ${contar(abertas, 'aberta')}` },
              ]}
            />
            {visiveis.length === 0 ? (
              <p className="text-sm leading-5 text-muted-foreground">Nenhuma ação nesta situação.</p>
            ) : (
              <ul aria-label="Ações" className="border border-border bg-card px-4">
                {visiveis.map((acao) => (
                  <LinhaDaAcao
                    key={acao.id}
                    acao={acao}
                    aoConcluir={() => {
                      setFeitas([...feitas, acao.id]);
                      simular();
                    }}
                  />
                ))}
              </ul>
            )}
            <p className="text-sm leading-5 text-muted-foreground">
              {dados.concluidasNoAno + feitas.length} concluídas este ano
            </p>
            {abrindo === 'sim' ? (
              <DialogoComMotivo
                titulo="Nova ação"
                rotuloDoCampo="O que precisa ser feito"
                textoDoBotao="Criar ação"
                exigeMotivo="sim"
                mensagemDaFalta="Descreva a ação"
                aoFechar={() => {
                  setAbrindo('nao');
                }}
                aoConfirmar={() => {
                  simular();
                  setAbrindo('nao');
                }}
              />
            ) : null}
            {aviso}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
