import type { DadosDoCadastroEmMassaDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, Dialogo, useDadosDaTela } from '../../cliente/index.ts';
import {
  erroDoNome,
  LINHA_VAZIA,
  LINHAS_INICIAIS,
  lerDoExcel,
  linhaEstaCompleta,
  linhaEstaVazia,
  type CampoDoCadastro,
  type LinhaDoCadastro,
} from '../componentes/cadastroEmMassa.ts';
import { GradeDoCadastro } from '../componentes/GradeDoCadastro.tsx';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-214' as const;

function ColarDoExcel(props: {
  readonly aoFechar: () => void;
  readonly aoColar: (linhas: readonly LinhaDoCadastro[]) => void;
}) {
  const [texto, setTexto] = useState('');
  return (
    <Dialogo
      forma="modal"
      titulo="Colar do Excel"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => {
              props.aoColar(lerDoExcel(texto));
              props.aoFechar();
            }}
          >
            Colar linhas
          </Botao>
        </>
      }
    >
      <label className="flex flex-col gap-1.5 text-[13px] font-medium">
        Cole as linhas copiadas (colunas na ordem da grade, separadas por tabulação)
        <textarea
          rows={6}
          value={texto}
          onChange={(evento) => {
            setTexto(evento.target.value);
          }}
          className="border border-input bg-card px-3 py-2 text-sm font-normal"
        />
      </label>
    </Dialogo>
  );
}

type ResumoDoCadastro = {
  readonly total: number;
  readonly prontas: number;
  readonly comErro: number;
  readonly bloqueado: 'sim' | 'nao';
};

function RodapeDoCadastro(props: {
  readonly fazendaId: string;
  readonly resumo: ResumoDoCadastro;
  readonly aoAdicionar: () => void;
  readonly aoCadastrar: () => void;
}) {
  const { resumo } = props;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <Botao
        variante="texto"
        onClick={() => {
          props.aoAdicionar();
        }}
      >
        + Adicionar linha
      </Botao>
      <span role="status">
        {resumo.prontas} lotes prontos
        {resumo.comErro > 0 ? (
          <span className="font-medium text-destructive"> · ✕ {resumo.comErro} com erro</span>
        ) : null}
      </span>
      <span className="text-muted-foreground">Sem sinal, os lotes ficam salvos no aparelho e são enviados depois.</span>
      <span className="grow" />
      <Link
        to={enderecoDaFazenda(props.fazendaId, 'lotes')}
        className="inline-flex h-10 items-center border border-input bg-card px-4 font-medium hover:bg-secondary"
      >
        Cancelar
      </Link>
      <Botao disabled={resumo.bloqueado === 'sim'} onClick={props.aoCadastrar}>
        {`Cadastrar ${String(resumo.total)} lotes${resumo.comErro > 0 ? ' · corrija o erro' : ''}`}
      </Botao>
    </div>
  );
}

function Cadastro(props: { readonly referencia: DadosDoCadastroEmMassaDaTelaDeRebanho; readonly fazendaId: string }) {
  const [linhas, setLinhas] = useState<readonly LinhaDoCadastro[]>(LINHAS_INICIAIS);
  const [colando, setColando] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacao();
  const preenchidas = linhas.filter((linha) => !linhaEstaVazia(linha));
  const comErro = linhas.filter((_linha, indice) => erroDoNome(indice, linhas, props.referencia) !== undefined).length;
  const prontas = preenchidas.filter((linha) => linhaEstaCompleta(linha)).length - comErro;
  const alterar = (indice: number, campo: CampoDoCadastro, valor: string) => {
    setLinhas(linhas.map((linha, posicao) => (posicao === indice ? { ...linha, [campo]: valor } : linha)));
  };
  const incompleto = comErro > 0 || preenchidas.length === 0 || prontas + comErro < preenchidas.length;
  const bloqueado = incompleto ? 'sim' : 'nao';
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Botao
          variante="secundario"
          onClick={() => {
            setColando('sim');
          }}
        >
          Colar do Excel
        </Botao>
        <Botao variante="secundario" onClick={simular}>
          Baixar modelo
        </Botao>
      </div>
      <GradeDoCadastro
        linhas={linhas}
        referencia={props.referencia}
        aoAlterar={alterar}
        aoRemover={(indice) => {
          setLinhas(linhas.filter((_linha, posicao) => posicao !== indice));
        }}
      />
      <RodapeDoCadastro
        fazendaId={props.fazendaId}
        resumo={{ total: preenchidas.length, prontas, comErro, bloqueado }}
        aoAdicionar={() => {
          setLinhas([...linhas, LINHA_VAZIA]);
        }}
        aoCadastrar={simular}
      />
      {aviso}
      {colando === 'sim' ? (
        <ColarDoExcel
          aoFechar={() => {
            setColando('nao');
          }}
          aoColar={(novas) => {
            setLinhas([...linhas.filter((linha) => !linhaEstaVazia(linha)), ...novas]);
          }}
        />
      ) : null}
    </>
  );
}

export function TelaLotesEmMassa() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.cadastroEmMassa);
  return (
    <PaginaDaAba titulo="Cadastro de lotes em massa" leitura={leitura}>
      {(referencia) => <Cadastro referencia={referencia} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
