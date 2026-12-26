import clsx from 'clsx'

interface Props {
  className?: string;
  /** Fills the 9:16 screen. */
  children: React.ReactNode;
}

/** The outline of a phone, nothing else; the caller picks the width. */
export function PhoneFrame({ className, children }: Props) {
  return (
    <div className={clsx('box-border rounded-[1.75rem] border border-solid border-(--mantine-color-dark-3) bg-(--mantine-color-dark-8) p-1.5 shadow-xl lg:rounded-[2.5rem] lg:p-2', className)}>
      <div className="relative aspect-9/16 overflow-hidden rounded-[1.375rem] bg-(--mantine-color-dark-9) lg:rounded-[2rem]">
        {children}
      </div>
    </div>
  )
}
