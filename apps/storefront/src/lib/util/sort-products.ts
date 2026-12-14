import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

interface MinPricedProduct extends HttpTypes.StoreProduct {
  _minPrice?: number
}

/**
 * Helper function to sort products by price until the store API supports sorting by price
 * @param products
 * @param sortBy
 * @returns products sorted by price
 */
export function sortProducts(
  products: HttpTypes.StoreProduct[],
  sortBy: SortOptions
): HttpTypes.StoreProduct[] {
  let sortedProducts = products as MinPricedProduct[]

  if (["price_asc", "price_desc"].includes(sortBy)) {
    // Precompute the minimum price for each product
    sortedProducts.forEach((product) => {
      if (product.variants && product.variants.length > 0) {
        product._minPrice = Math.min(
          ...product.variants.map(
            (variant) => variant?.calculated_price?.calculated_amount || 0
          )
        )
      } else {
        product._minPrice = Infinity
      }
    })

    // Sort products based on the precomputed minimum prices
    sortedProducts.sort((a, b) => {
      const diff = a._minPrice! - b._minPrice!
      return sortBy === "price_asc" ? diff : -diff
    })
  }

  if (sortBy === "created_at") {
    // Items added later in Admin come first, newest first; the catalogue
    // items follow in the Excel sheet's order (saved as metadata.rank).
    const rank = (p: HttpTypes.StoreProduct) => {
      const r = Number((p.metadata as Record<string, unknown> | null)?.rank)
      return Number.isFinite(r) ? r : -1
    }
    const time = (p: HttpTypes.StoreProduct) => new Date(p.created_at!).getTime()
    sortedProducts.sort((a, b) => rank(a) - rank(b) || time(b) - time(a))
  }

  return sortedProducts
}
