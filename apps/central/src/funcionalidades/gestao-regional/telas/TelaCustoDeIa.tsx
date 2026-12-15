import { Botao, SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { BarraDeUso, Cartao, ConteudoDaLeitura, GradeDeNumeros, Numero, textoEmReais, useLeitura } from '../../comum';
import { useIndisponivel } from '../../comum';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import type { CustoDeIaDeExemplo, PessoaDoCustoDeIa } from '../tiposDosCustos.ts';

export const prancheta = 'T-309' as const;

const FATIAS = ['bg-status-ok', 'bg-status-warning', 'bg-status-info', 'bg-status-estimated'];

function percentualDaCota(pessoa: PessoaDoCustoDeIa): number {
  return Math.round((pessoa.gasto / pessoa.cota) * 100);
}

function SituacaoDaCota({ pessoa }: { readonly pessoa: PessoaDoCustoDeIa }) {
  const percentual = percentualDaCota(pessoa);
  if (percentual >= 100) return <SeloDeStatus estado="danger" palavra="Bloqueado até dia 1º" />;
  if (percentual >= 80) return <SeloDeStatus estado="warning" palavra="Perto da cota" />;
  return <SeloDeStatus estado="ok" palavra="Normal" />;
}

const COLUNAS: ColunaDaTabela<PessoaDoCustoDeIa>[] = [
  {
    id: 'pessoa',
    titulo: 'Pessoa · papel',
    tipo: 'texto',
    ordenarPor: ({ nome }) => nome,
    celula: (p) => (
      <span className="flex flex-col">
        <span className="font-semibold">{p.nome}</span>
        <span className="text-xs font-normal text-muted-foreground">{p.papel}</span>
      </span>
    ),
  },
  { id: 'regiao', titulo: 'Região', tipo: 'texto', celula: (p) => p.regiao },
  { id: 'pedidos', titulo: 'Pedidos', tipo: 'numero', ordenarPor: (p) => p.pedidos, celula: (p) => p.pedidos },
  { id: 'gasto', titulo: 'Gasto', tipo: 'numero', ordenarPor: (p) => p.gasto, celula: (p) => textoEmReais(p.gasto) },
  {
    id: 'cota',
    titulo: 'Uso da cota mensal',
    tipo: 'texto',
    celula: (p) => (
      <span className="flex min-w-48 items-center gap-2">
        <BarraDeUso rotulo={`Uso da cota de ${p.nome}`} percentual={percentualDaCota(p)} />
        <span className="text-xs text-muted-foreground">de {textoEmReais(p.cota)}</span>
      </span>
    ),
  },
  { id: 'situacao', titulo: 'Situação', tipo: 'texto', celula: (p) => <SituacaoDaCota pessoa={p} /> },
];

function Resumo({ exemplo }: { readonly exemplo: CustoDeIaDeExemplo }) {
  const perto = exemplo.pessoas.filter((pessoa) => percentualDaCota(pessoa) >= 80).length;
  const bloqueadas = exemplo.pessoas.filter((pessoa) => percentualDaCota(pessoa) >= 100).length;
  return (
    <GradeDeNumeros>
      <Numero
        rotulo="Gasto do mês × orçamento"
        valor={textoEmReais(exemplo.gasto)}
        detalhe={`de ${textoEmReais(exemplo.orcamento)} · ${String(Math.round((exemplo.gasto / exemplo.orcamento) * 100))}% · ≈ ${textoEmReais(exemplo.projecao)} no fim do mês, no ritmo atual`}
        tom="ok"
      />
      <Numero
        rotulo="Pessoas que usaram"
        valor={String(exemplo.pessoasQueUsaram)}
        detalhe={`de ${String(exemplo.pessoasComAcesso)} com acesso`}
      />
      <Numero
        rotulo="Perto da cota"
        valor={String(perto)}
        detalhe={`Atenção · ${String(bloqueadas)} bloqueado até dia 1º`}
        tom="warning"
      />
    </GradeDeNumeros>
  );
}

function OndeVaiODinheiro({ exemplo }: { readonly exemplo: CustoDeIaDeExemplo }) {
  return (
    <Cartao titulo="Onde o dinheiro vai">
      <div aria-hidden="true" className="flex h-3">
        {exemplo.porUso.map(({ rotulo, percentual }, indice) => (
          <span key={rotulo} className={FATIAS[indice % FATIAS.length]} style={{ width: `${String(percentual)}%` }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {exemplo.porUso.map(({ rotulo, percentual }, indice) => (
          <li key={rotulo} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2.5 ${FATIAS[indice % FATIAS.length] ?? ''}`} />
            {rotulo} · {percentual}%
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function Conteudo({ exemplo }: { readonly exemplo: CustoDeIaDeExemplo }) {
  return (
    <>
      <Resumo exemplo={exemplo} />
      <OndeVaiODinheiro exemplo={exemplo} />
      <TabelaDensa
        rotulo="Consumo por pessoa"
        colunas={COLUNAS}
        linhas={exemplo.pessoas}
        chaveDaLinha={({ id }) => id}
        busca={{ rotulo: 'Buscar pessoa', textoDaLinha: ({ nome, regiao }) => `${nome} ${regiao}` }}
        contador={(visiveis) => `${String(visiveis.length)} pessoas`}
        vazio="Nenhuma pessoa usou o assistente."
      />
      <Cartao className="md:flex-row md:items-center md:justify-between md:gap-8">
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <strong>Cotas por papel</strong>
          {exemplo.cotasPorPapel.map(({ papel, cota }) => (
            <span key={papel}>
              {papel} {textoEmReais(cota)}
            </span>
          ))}
        </p>
        <p className="max-w-sm text-right text-[13px] text-muted-foreground">
          Ao chegar em 100%, o assistente para até o dia 1º; a diretoria pode liberar mais (D-885).
        </p>
      </Cartao>
    </>
  );
}

export function TelaCustoDeIa() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.gestao.lerCustoDeIa);
  const indisponivel = useIndisponivel('Editar as cotas de IA ainda não está disponível. Nada é simulado.');
  const pronta = leitura.situacao.tipo === 'pronta' ? leitura.situacao.valor : undefined;
  const origem = pronta?.origem ?? 'banco';
  return (
    <MolduraDaPagina>
      <TopoDaTela
        sobretitulo={
          pronta === undefined ? 'Diretoria · todas as regiões' : `Diretoria · todas as regiões · ${pronta.periodo}`
        }
        titulo="Custo de IA"
        origem={origem}
        acao={
          <Botao
            variante="secundario"
            onClick={() => {
              indisponivel.tentar();
            }}
          >
            Editar cotas
          </Botao>
        }
      />
      {indisponivel.aviso}
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo o custo de IA…">
        {(exemplo) => <Conteudo exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
