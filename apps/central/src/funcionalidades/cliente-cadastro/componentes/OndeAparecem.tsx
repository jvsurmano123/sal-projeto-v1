export function OndeAparecem() {
  return (
    <section className="flex w-full min-w-0 flex-1 flex-col gap-1.5 border border-border bg-card p-4">
      <h3 className="text-base leading-[22px] font-semibold text-foreground">Onde estas configurações aparecem</h3>
      <ul className="flex list-disc flex-col pl-5 text-sm leading-[22px] text-foreground">
        <li>
          Demanda da semana em <strong>kg, sacos e viagens</strong> (PBC, bloco 3)
        </li>
        <li>Romaneio e rota do dia no campo</li>
        <li>Composição do lote por raça</li>
      </ul>
    </section>
  );
}
