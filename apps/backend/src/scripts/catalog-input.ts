/**
 * Turns the catalogue in catalog.ts into what Medusa's create workflows
 * expect. Shared by the first-time seed and by sync-catalog.
 */
import { ProductStatus } from "@medusajs/framework/utils"
import { CATEGORY_TREE, PRODUCTS, SeedProduct } from "./catalog"

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

/**
 * A category is shown while it, or one of its sub-categories, has a priced
 * (published) item. Categories whose items are all unpriced drafts stay
 * hidden until they are priced in Admin.
 */
export const categoryIsActive = (name: string): boolean => {
  const own = PRODUCTS.some((p) => !p.draft && p.categories.includes(name))
  const children = CATEGORY_TREE.find((c) => c.name === name)?.children ?? []
  return own || children.some(categoryIsActive)
}

/** Position in the Excel sheet, used to list items in the sheet's order. */
export const catalogRank = (p: SeedProduct) => PRODUCTS.indexOf(p)

export const productInput = (
  p: SeedProduct,
  ids: {
    categoryId: (name: string) => string
    shippingProfileId: string
    salesChannelId: string
  }
) => {
  const handle = slugify(p.title)
  const skuBase = handle.toUpperCase()

  return {
    title: p.title,
    handle,
    description: p.description,
    metadata: { rank: catalogRank(p) },
    // Items without a price in the sheet stay hidden until priced in Admin.
    status: p.draft ? ProductStatus.DRAFT : ProductStatus.PUBLISHED,
    category_ids: p.categories.map(ids.categoryId),
    shipping_profile_id: ids.shippingProfileId,
    sales_channels: [{ id: ids.salesChannelId }],
    options: p.options,
    variants: p.variants.map((v) => {
      const values = Object.values(v.options)
      return {
        title: values.join(" / "),
        sku: [skuBase, ...values.map((x) => slugify(x).toUpperCase())].join("-"),
        options: v.options,
        prices:
          v.price === undefined ? [] : [{ amount: v.price, currency_code: "inr" }],
      }
    }),
  }
}
