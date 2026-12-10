import type { ClienteDaCarteira } from '@central/aplicacao';
import { SeloDeStatus, type EstadoDoSelo } from '@central/ui';
import { Link } from 'react-router';
import { CAMINHO_DA_CARTEIRA } from '../../casca';
import { AvisoDeFalha, Cartao, useClientesDaCarteira } from '../../comum';

const LINHAS_NO_CARTAO = 4;

type FaixaEmRisco = 'amarelo' | 'vermelho';
type ClienteEmRisco = ClienteDaCarteira & { readonly faixa: FaixaEmRisco };

const SELO_DA_FAIXA: Readonly<Record<FaixaEmRisco, EstadoDoSelo>> = {
  amarelo: 'warning',
  vermelho: 'danger',
};

const COR_DA_RENOVACAO: Readonly<Record<ClienteDaCarteira['renovacaoTom'], string>> = {
  danger: 'text-status-danger',
  warning: 'text-status-warning',
  neutro: 'text-muted-foreground',
};

function emRisco(cliente: ClienteDaCarteira): cliente is ClienteEmRisco {
  const saudeBaixa = cliente.faixa === 'amarelo' || cliente.faixa === 'vermelho';
  return saudeBaixa && cliente.renovacaoTom !== 'neutro';
}

function LinhaDoClienteEmRisco({ cliente }: { readonly cliente: ClienteEmRisco }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-border py-3 text-sm">
      <span className="min-w-0">
        <span className="block font-medium text-foreground">{cliente.clienteNome}</span>
        <span className={`text-[13px] font-medium ${COR_DA_RENOVACAO[cliente.renovacaoTom]}`}>
          {cliente.renovacaoNota}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="text-lg font-semibold text-foreground tabular-nums">
          {cliente.saude === null ? '—' : String(cliente.saude)}
        </span>
        <SeloDeStatus estado={SELO_DA_FAIXA[cliente.faixa]} />
      </span>
    </div>
  );
}

export function ClientesEmRisco() {
  const { clientes, situacao, atualizar } = useClientesDaCarteira();
  const riscos = clientes.filter(emRisco);
  const carregando = situacao.tipo === 'carregando';
  return (
    <Cartao
      titulo="Cliente em risco"
      acao={
        <Link to={CAMINHO_DA_CARTEIRA} className="text-sm font-medium text-primary hover:underline">
          Carteira
        </Link>
      }
    >
      {carregando ? <p className="text-sm text-muted-foreground">Carregando a saúde dos clientes…</p> : null}
      {situacao.tipo === 'falhou' ? <AvisoDeFalha erro={situacao.erro} aoTentar={atualizar} /> : null}
      {situacao.tipo === 'pronta' && riscos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum cliente em risco.</p>
      ) : null}
      {riscos.slice(0, LINHAS_NO_CARTAO).map((cliente) => (
        <LinhaDoClienteEmRisco key={cliente.clienteId} cliente={cliente} />
      ))}
    </Cartao>
  );
}
