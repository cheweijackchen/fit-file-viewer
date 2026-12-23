import classes from './PreviewControls.module.scss'

/** The compass needle of the /map page's navigation control (see VectorMap.module.scss). */
export function CompassIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 33 33"
      width={29}
      height={29}
    >
      <g transform="matrix(1,0,0,1,-3.24298,2.63257)">
        <g transform="matrix(1.20712,0,0,1.20712,14.9145,2.51292)">
          <path
            className={classes.south}
            d="M2.5,9.406L0,9.406L4,17.875L8,9.406L5.5,9.406C5.483,10.22 4.818,10.875 4,10.875C3.182,10.875 2.517,10.22 2.5,9.406Z"
          />
          <path
            className={classes.north}
            d="M4,0.938L0,9.406L2.5,9.406L2.5,9.375C2.5,8.547 3.172,7.875 4,7.875C4.828,7.875 5.5,8.547 5.5,9.375L5.5,9.406L8,9.406L4,0.938Z"
          />
        </g>
      </g>
    </svg>
  )
}
