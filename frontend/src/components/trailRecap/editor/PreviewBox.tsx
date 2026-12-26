import type { ReactNode } from 'react'

interface Props {
  size: { width: number; height: number; };
  /** Widest the picture gets (CSS length). */
  maxWidth?: string;
  children: ReactNode;
}

/** The largest box of the template's shape that fits its parent (which needs a height), centred. */
export function PreviewBox({ size, maxWidth, children }: Props) {
  const ratio = size.width / size.height
  const widths = ['100cqw', `100cqh * ${ratio}`, ...(maxWidth ? [maxWidth] : [])]

  return (
    <div className="flex size-full items-center justify-center [container-type:size]">
      <div
        className="relative shrink-0 overflow-hidden rounded-(--mantine-radius-md)"
        style={{
          width: `min(${widths.join(', ')})`,
          aspectRatio: ratio,
        }}
      >
        {children}
      </div>
    </div>
  )
}
