import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type OrderSummaryProps = {
  order: HttpTypes.StoreOrder
}

/**
 * Same lines as the cart: Items, Shipping, Total. In Medusa 2 the order's
 * "subtotal" already includes shipping, so the items line uses
 * item_subtotal instead.
 */
const OrderSummary = ({ order }: OrderSummaryProps) => {
  const money = (amount?: number | null) =>
    convertToLocale({ amount: amount ?? 0, currency_code: order.currency_code })

  const items =
    order.item_subtotal ?? (order.subtotal ?? 0) - (order.shipping_subtotal ?? 0)
  const discount = (order.discount_total ?? 0) + (order.gift_card_total ?? 0)

  return (
    <div>
      <h2 className="text-base-semi">Order Summary</h2>
      <div className="txt-medium text-ui-fg-subtle my-2 flex flex-col gap-y-2">
        <div className="flex items-center justify-between">
          <span>Items</span>
          <span>{money(items)}</span>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between">
            <span>Discount</span>
            <span>- {money(discount)}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span>Shipping</span>
          <span>{money(order.shipping_total)}</span>
        </div>
        {!!order.tax_total && (
          <div className="flex items-center justify-between">
            <span>Taxes</span>
            <span>{money(order.tax_total)}</span>
          </div>
        )}
      </div>
      <div className="h-px w-full border-b border-gray-200 border-dashed my-4" />
      <div className="flex items-center justify-between text-base-regular text-ui-fg-base mb-1">
        <span>Total</span>
        <span className="font-semibold">{money(order.total)}</span>
      </div>
      <p className="txt-small text-ui-fg-subtle">Prices include GST.</p>
    </div>
  )
}

export default OrderSummary
