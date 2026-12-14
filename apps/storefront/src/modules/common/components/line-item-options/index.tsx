import { HttpTypes } from "@medusajs/types"
import { Text } from "@medusajs/ui"

type LineItemOptionsProps = {
  variant: HttpTypes.StoreProductVariant | undefined
  "data-testid"?: string
  "data-value"?: HttpTypes.StoreProductVariant
}

const LineItemOptions = ({
  variant,
  "data-testid": dataTestid,
  "data-value": dataValue,
}: LineItemOptionsProps) => {
  // "Pack: 50 g" when the option names are loaded, else the variant title.
  const named = (variant?.options ?? [])
    .filter((o) => o?.option?.title && o.value)
    .map((o) => `${o.option!.title}: ${o.value}`)
  const label = named.length ? named.join(", ") : `Variant: ${variant?.title ?? ""}`

  return (
    <Text
      data-testid={dataTestid}
      data-value={dataValue}
      className="inline-block txt-medium text-ui-fg-subtle w-full overflow-hidden text-ellipsis"
    >
      {label}
    </Text>
  )
}

export default LineItemOptions
