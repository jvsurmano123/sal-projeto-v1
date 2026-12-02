import { useCarteira } from '../dados/ProvedorDaCarteira.tsx';

export function ContadorDaCarteira() {
  const { leitura } = useCarteira();
  if (leitura.tipo !== 'pronta') return null;
  return (
    <span aria-hidden="true" data-contador="clientes" className="text-xs leading-4 text-muted-foreground tabular-nums">
      {leitura.carteira.totalDeClientes.toLocaleString('pt-BR')}
    </span>
  );
}
