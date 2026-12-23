interface Props {
  label: string;
  /** Current value, shown opposite the label. */
  value?: string;
  children: React.ReactNode;
}

export function Field({ label, value, children }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
        <span>{label}</span>
        {value !== undefined && <span className="font-mono text-sm font-medium">{value}</span>}
      </div>
      {children}
    </div>
  )
}
