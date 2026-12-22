import { useId } from "react"
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react"

import { classnames } from "@local/utilities/classnames"

import styles from "./masked-edge.module.scss"

export const MASKED_EDGE_SIDES = ["top", "bottom", "left", "right"] as const

export type MaskedEdgeSide = (typeof MASKED_EDGE_SIDES)[number]

export type MaskedEdgeSides = Partial<Record<MaskedEdgeSide, boolean>>

export type MaskedEdgeArtwork = Partial<Record<MaskedEdgeSide, string>>

type MaskedEdgeOwnProps = {
  /**
   * To set the shared edge mask.
   
   * Applied to every side added to `sides`.
   */
  image?: string

  /**
   * Sides that receive `image`.
   * Defaults to all four sides when only `image` is provided
   */
  sides?: MaskedEdgeSides

  /**
   * Side-specific mask.
   *
   * Define a side and set a unique mask.
   *
   * Setting one also has the option to mirror to the opposite side.
   */
  artwork?: MaskedEdgeArtwork

  /**
   * Tile a mask pattern instead of stretching
   */
  repeat?: boolean

  /**
   * Set the width of the repeated mask tile along the edge when `repeat` is used.
   *
   * Defaults to `height`. Numbers = pixels
   */
  tileWidth?: number

  /**
   * Height of the edge container. Numbers = pixels
   */
  height?: number

  /**
   * Mirror the artwork on the opposite side.
   
   * Set your `top` or `left` mask, add `mirror` and they'll appear flipped on the opposite edge
   */
  mirror?: boolean

  /**
   * Place the `image` over a predictable `frameAspect` container instead of one per edge
   */
  fullFrame?: boolean

  /**
   * Aspect ratio of the container when `fullFrame` is set.
   */
  frameAspect?: string

  children?: ReactNode
}

export type MaskedEdgeProps = MaskedEdgeOwnProps &
  Omit<ComponentPropsWithoutRef<"div">, keyof MaskedEdgeOwnProps>

type Edge = {
  side: MaskedEdgeSide
  src: string
  mirrorAxis: MirrorAxis | null
}

type MirrorAxis = "x" | "y"

type EdgeMask = {
  id: string
  patternId: string
  side: MaskedEdgeSide
  src: string
  mirrorAxis: MirrorAxis
  repeat: boolean
  tileWidth: string
}

type MaskProperties = {
  style: CSSProperties | null
  masks: EdgeMask[]
}

type MaskComposite = "add" | "subtract"

const SIDE_POSITION: Record<MaskedEdgeSide, string> = {
  top: "0 0",
  bottom: "0 100%",
  left: "0 0",
  right: "100% 0",
}

/**
 * Cut a decorative edge from a container's side.
 *
 * The opaque part of your image is used as a mask to allow the background to show through.
 
* The mask can be set
- per side, or 
- one side, or 
- one side and mirrored to the other. 

It can be 
- stretched, 
- tiled
- or a full frame surrounding the container. 

FullFrame is good for inline autoplay videos with a shapely edge.
 *
 * **Note**: SVG artwork that needs to stretch should set `preserveAspectRatio="none"`.
 */
export function MaskedEdge({
  image,
  artwork,
  sides,
  repeat = false,
  tileWidth,
  height = 40,
  mirror = false,
  fullFrame = false,
  frameAspect = "16 / 9",
  className,
  children,
  style,
  ...rest
}: MaskedEdgeProps): React.JSX.Element {
  const edgeHeight = toLength(height, "40px")
  const edgeTileWidth = toLength(tileWidth, edgeHeight)
  const idPrefix = `masked-${useId().replace(/:/g, "")}`

  const suppliedSides = MASKED_EDGE_SIDES.filter((side) => Boolean(artwork?.[side]))
  const requestedSides = parseSides(sides)

  let activeSides: MaskedEdgeSide[]

  if (requestedSides) {
    activeSides = Array.from(new Set([...requestedSides, ...suppliedSides]))
  } else if (image) {
    activeSides = [...MASKED_EDGE_SIDES]
  } else {
    activeSides = suppliedSides
  }

  const edges: Edge[] = activeSides
    .flatMap((side) => {
      const src = artwork?.[side] ?? image

      return src ? [{ side, src, mirrorAxis: mirrorAxis(side, mirror) }] : []
    })
    .filter((edge): edge is Edge => Boolean(edge))

  const { style: maskStyle, masks } = makeMask({
    edges,
    frameSrc: fullFrame ? image : undefined,
    height: edgeHeight,
    repeat,
    tileWidth: edgeTileWidth,
    idPrefix,
  })

  const rootStyle = {
    ...(fullFrame ? { aspectRatio: frameAspect } : null),
    ...maskStyle,
    ...style,
    "--masked-edge-height": edgeHeight,
  } as CSSProperties

  return (
    <div
      {...rest}
      className={classnames([styles.maskedEdge, maskStyle && styles.masked, className])}
      style={rootStyle}
    >
      {masks.length > 0 && (
        <div className={styles.maskSizer}>
          <svg aria-hidden="true" className={styles.maskDefs} focusable="false">
            <defs>
              {masks.map((mask) => {
                const vertical = isVerticalSide(mask.side)
                const bandStyle: CSSProperties = vertical
                  ? {
                      height: "100cqh",
                      width: "var(--masked-edge-height)",
                      x: 0,
                      y: 0,
                    }
                  : {
                      height: "var(--masked-edge-height)",
                      width: "100cqw",
                      x: 0,
                      y: 0,
                    }
                const patternWidth = vertical ? edgeHeight : mask.tileWidth
                const patternHeight = vertical ? mask.tileWidth : edgeHeight

                return (
                  <mask
                    id={mask.id}
                    key={mask.id}
                    height="1"
                    maskContentUnits="userSpaceOnUse"
                    maskUnits="objectBoundingBox"
                    style={{ maskType: "alpha" }}
                    width="1"
                    x="0"
                    y="0"
                  >
                    <g className={edgeTransformClass(mask.side)}>
                      {mask.repeat ? (
                        <>
                          <pattern
                            id={mask.patternId}
                            height={patternHeight}
                            patternUnits="userSpaceOnUse"
                            width={patternWidth}
                          >
                            <image
                              className={classnames([
                                styles.maskImage,
                                mirrorClass(mask.mirrorAxis),
                              ])}
                              href={mask.src}
                              height={patternHeight}
                              preserveAspectRatio="none"
                              width={patternWidth}
                              x="0"
                              y="0"
                            />
                          </pattern>
                          <rect fill={`url(#${mask.patternId})`} style={bandStyle} />
                        </>
                      ) : (
                        <image
                          className={classnames([
                            styles.maskImage,
                            mirrorClass(mask.mirrorAxis),
                          ])}
                          href={mask.src}
                          preserveAspectRatio="none"
                          style={bandStyle}
                        />
                      )}
                    </g>
                  </mask>
                )
              })}
            </defs>
          </svg>
        </div>
      )}

      <div
        className={classnames([
          styles.maskedContent,
          fullFrame ? styles.fullFrame : null,
        ])}
      >
        {children}
      </div>
    </div>
  )
}

function toLength(value: number | string | undefined, fallback: string): string {
  if (value === undefined || value === "") return fallback
  return typeof value === "number" ? `${value}px` : value
}

function isVerticalSide(side: MaskedEdgeSide): boolean {
  return side === "left" || side === "right"
}

function edgeContainerSize(side: MaskedEdgeSide, height: string): string {
  return isVerticalSide(side) ? `${height} 100%` : `100% ${height}`
}

function repeatLayerSize(
  side: MaskedEdgeSide,
  height: string,
  tileWidth: string
): string {
  return isVerticalSide(side) ? `${height} ${tileWidth}` : `${tileWidth} ${height}`
}

function parseSides(value?: MaskedEdgeSides): MaskedEdgeSide[] | null {
  if (value === undefined) return null

  return MASKED_EDGE_SIDES.filter((side) => value[side])
}

/**
 * - bottom and right edges point inwards when mirrored
 */
function mirrorAxis(side: MaskedEdgeSide, mirror: boolean): MirrorAxis | null {
  if (!mirror) return null
  if (side === "bottom") return "y"
  if (side === "right") return "x"

  return null
}

function makeMask({
  edges,
  frameSrc,
  height,
  repeat,
  tileWidth,
  idPrefix,
}: {
  edges: Edge[]
  frameSrc?: string
  height: string
  repeat: boolean
  tileWidth: string
  idPrefix: string
}): MaskProperties {
  const images: string[] = []
  const heights: string[] = []
  const positions: string[] = []
  const repeats: string[] = []
  const composites: MaskComposite[] = []
  const masks: EdgeMask[] = []

  const addMaskingLayer = (
    image: string,
    layerSize: string,
    position: string,
    layerRepeat: string,
    composite: MaskComposite
  ) => {
    images.push(image)
    heights.push(layerSize)
    positions.push(position)
    repeats.push(layerRepeat)
    composites.push(composite)
  }

  addMaskingLayer(
    "linear-gradient(#000, #000)",
    "100% 100%",
    "0 -1px", // clip 1px overflow
    "no-repeat",
    "subtract"
  )

  if (frameSrc) {
    addMaskingLayer(`url("${frameSrc}")`, "100% 100%", "0 0", "no-repeat", "add")
  } else {
    edges.forEach(({ side, src, mirrorAxis }) => {
      if (mirrorAxis) {
        const id = `${idPrefix}-${side}`

        masks.push({
          id,
          patternId: `${id}-tile`,
          side,
          src,
          mirrorAxis,
          repeat,
          tileWidth: tileWidth,
        })

        addMaskingLayer(`url(#${id})`, "100% 100%", "0 0", "no-repeat", "add")
        return
      }

      const vertical = isVerticalSide(side)

      addMaskingLayer(
        `url("${src}")`,
        repeat
          ? repeatLayerSize(side, height, tileWidth)
          : edgeContainerSize(side, height),
        SIDE_POSITION[side],
        repeat ? (vertical ? "repeat-y" : "repeat-x") : "no-repeat",
        "add"
      )
    })
  }

  if (images.length < 2) return { style: null, masks }

  return {
    masks,
    style: {
      maskComposite: composites.join(", "),
      maskImage: images.join(", "),
      maskPosition: positions.join(", "),
      maskRepeat: repeats.join(", "),
      maskSize: heights.join(", "),
    },
  }
}

function mirrorClass(mirrorAxis: MirrorAxis): string {
  return mirrorAxis === "x" ? styles.mirrorX : styles.mirrorY
}

function edgeTransformClass(side: MaskedEdgeSide): string | undefined {
  if (side === "bottom") return styles.edgeBottom
  if (side === "right") return styles.edgeRight

  return undefined
}
