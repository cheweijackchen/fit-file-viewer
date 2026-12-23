interface Props {
  title: string;
  children: React.ReactNode;
}

export function InfoSection({ title, children }: Props) {
  return (
    <section className="flex flex-col gap-1.5 border-0 border-b border-solid border-(--ts-border) p-4">
      <h3 className="m-0 text-sm font-bold">{title}</h3>
      <div className="text-[13px] leading-relaxed text-(--ts-muted)">{children}</div>
    </section>
  )
}
