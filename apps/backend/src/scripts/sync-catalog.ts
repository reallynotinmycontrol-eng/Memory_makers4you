/**
 * Brings an already-seeded store in line with catalog.ts without starting
 * over: adds missing categories and products (with stock), and removes the
 * old products listed in RETIRED. Products added in Admin are left alone.
 *
 *   npm run sync-catalog
 *
 * Safe to run more than once.
 */
import { CreateInventoryLevelInput, ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  deleteProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { CATEGORY_TREE, PRODUCTS } from "./catalog"
import { catalogRank, categoryIsActive, productInput, slugify } from "./catalog-input"

/**
 * Products that used to hold several shapes, colours or sizes as choices.
 * Each choice is now its own product (December 2026), so these go.
 */
const RETIRED = [
  "white-glass-kundans",
  "gold-glass-kundans",
  "ceramic-white-kundans",
  "ceramic-gold-kundans",
  "colour-glass-kundans",
  "sequins",
  "3mm-clip-stone",
  "hanging-beads",
  "10x7mm-rectangle-clip-stone",
  "10x8mm-drop-clip-stone",
  "parrot-stencil",
  "elephant-stencil",
  "lotus-stencil-model-1",
  "butterfly-stencil",
]

export default async function syncCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentModule = container.resolve(Modules.FULFILLMENT)
  const salesChannelModule = container.resolve(Modules.SALES_CHANNEL)
  const stockLocationModule = container.resolve(Modules.STOCK_LOCATION)
  const inventoryModule = container.resolve(Modules.INVENTORY)

  // ------------------------------------------------------- categories
  const loadCategories = async () => {
    const { data } = await query.graph({
      entity: "product_category",
      fields: ["id", "name", "handle"],
    })
    return new Map(data.map((c) => [c.handle, c]))
  }
  let categories = await loadCategories()

  const newParents = CATEGORY_TREE.map((c, rank) => ({ c, rank })).filter(
    ({ c }) => !categories.has(slugify(c.name))
  )
  if (newParents.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: newParents.map(({ c, rank }) => ({
          name: c.name,
          handle: slugify(c.name),
          is_active: categoryIsActive(c.name),
          rank,
        })),
      },
    })
    categories = await loadCategories()
  }

  const newChildren = CATEGORY_TREE.flatMap((c) =>
    c.children.map((name, rank) => ({ name, rank, parent: c.name }))
  ).filter(({ name }) => !categories.has(slugify(name)))
  if (newChildren.length) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: newChildren.map(({ name, rank, parent }) => ({
          name,
          handle: slugify(name),
          parent_category_id: categories.get(slugify(parent))!.id,
          is_active: categoryIsActive(name),
          rank,
        })),
      },
    })
    categories = await loadCategories()
  }
  logger.info(`Categories added: ${newParents.length + newChildren.length}`)

  const categoryId = (name: string) => {
    const found = categories.get(slugify(name))
    if (!found) throw new Error(`sync-catalog: unknown category "${name}"`)
    return found.id
  }

  // --------------------------------------------------------- products
  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
  })
  const handles = new Set(existing.map((p) => p.handle))
  const toCreate = PRODUCTS.filter((p) => !handles.has(slugify(p.title)))

  if (toCreate.length) {
    const [shippingProfile] = await fulfillmentModule.listShippingProfiles({
      type: "default",
    })
    const [salesChannel] = await salesChannelModule.listSalesChannels({
      name: "Default Sales Channel",
    })
    if (!shippingProfile || !salesChannel) {
      throw new Error("sync-catalog: run the seed first (npm run setup)")
    }
    await createProductsWorkflow(container).run({
      input: {
        products: toCreate.map((p) =>
          productInput(p, {
            categoryId,
            shippingProfileId: shippingProfile.id,
            salesChannelId: salesChannel.id,
          })
        ),
      },
    })
  }
  logger.info(`Products added: ${toCreate.length}`)

  // Keep catalogue items in the Excel sheet's order (metadata.rank).
  const { data: current } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "metadata"],
  })
  const rankByHandle = new Map(PRODUCTS.map((p) => [slugify(p.title), catalogRank(p)]))
  const reranked = current
    .filter((p) => rankByHandle.has(p.handle) && p.metadata?.rank !== rankByHandle.get(p.handle))
    .map((p) => ({ id: p.id, metadata: { ...(p.metadata ?? {}), rank: rankByHandle.get(p.handle) } }))
  if (reranked.length) {
    await updateProductsWorkflow(container).run({ input: { products: reranked } })
  }
  logger.info(`Products put in sheet order: ${reranked.length}`)

  // ------------------------------------------- stock for new variants
  const [location] = await stockLocationModule.listStockLocations({})
  const { data: items } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "location_levels.id"],
  })
  const levels: CreateInventoryLevelInput[] = items
    .filter((i) => !i.location_levels?.length)
    .map((i) => ({ location_id: location.id, stocked_quantity: 100, inventory_item_id: i.id }))
  if (levels.length) {
    await createInventoryLevelsWorkflow(container).run({
      input: { inventory_levels: levels },
    })
  }
  logger.info(`Stock added for ${levels.length} variants`)

  // ---------------------------------------------- retired products
  // Deleted, unless an open order still holds their stock: those are
  // hidden (set to draft) so the order stays intact.
  const { data: retired } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "status", "variants.inventory_items.inventory_item_id"],
    filters: { handle: RETIRED },
  })
  const itemIds = retired.flatMap((p) =>
    (p.variants ?? []).flatMap((v) =>
      (v?.inventory_items ?? []).map((i) => i?.inventory_item_id as string)
    )
  )
  const reservations = itemIds.length
    ? await inventoryModule.listReservationItems({ inventory_item_id: itemIds })
    : []
  const reserved = new Set(reservations.map((r) => r.inventory_item_id))
  const inUse = (p: (typeof retired)[number]) =>
    (p.variants ?? []).some((v) =>
      (v?.inventory_items ?? []).some((i) => reserved.has(i?.inventory_item_id as string))
    )

  const toDelete = retired.filter((p) => !inUse(p))
  const toHide = retired.filter((p) => inUse(p) && p.status !== ProductStatus.DRAFT)
  if (toDelete.length) {
    await deleteProductsWorkflow(container).run({
      input: { ids: toDelete.map((p) => p.id) },
    })
  }
  if (toHide.length) {
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: toHide.map((p) => p.id) },
        update: { status: ProductStatus.DRAFT },
      },
    })
  }
  logger.info(`Old products removed: ${toDelete.length}`)
  if (toHide.length) {
    logger.info(
      `Old products hidden because an open order uses them: ${toHide
        .map((p) => p.handle)
        .join(", ")}`
    )
  }
}
