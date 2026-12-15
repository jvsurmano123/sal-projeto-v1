import { sacosPorViagem } from '@central/dominio';
import { textoDoNumero } from '../formatos.ts';

export function EquivalenteEmSacos(props: {
  readonly capacidadeDoVeiculoKg: number | null;
  readonly pesoDoSacoKg: number | null;
}) {
  const sacos = sacosPorViagem(props.capacidadeDoVeiculoKg, props.pesoDoSacoKg);
  if (sacos === null || props.pesoDoSacoKg === null) return null;
  return (
    <p className="text-[13px] leading-[18px] text-muted-foreground">
      ≈ {textoDoNumero(sacos)} sacos de {textoDoNumero(props.pesoDoSacoKg)} kg
    </p>
  );
}
