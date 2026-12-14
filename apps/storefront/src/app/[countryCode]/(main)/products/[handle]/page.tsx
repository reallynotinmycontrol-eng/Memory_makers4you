import { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { listProducts } from "@lib/data/products"
import { getRegion, listRegions } from "@lib/data/regions"
import ProductTemplate from "@modules/products/templates"
import { HttpTypes } from "@medusajs/types"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<{ v_id?: string }>
}

export async function generateStaticParams() {
  try {
    const countryCodes = await listRegions().then((regions) =>
      regions?.map((r) => r.countries?.map((c) => c.iso_2)).flat()
    )

    if (!countryCodes) {
      return []
    }

    const promises = countryCodes.map(async (country) => {
      const { response } = await listProducts({
        countryCode: country,
        queryParams: { limit: 100, fields: "handle" },
      })

      return {
        country,
        products: response.products,
      }
    })

    const countryProducts = await Promise.all(promises)

    return countryProducts
      .flatMap((countryData) =>
        countryData.products.map((product) => ({
          countryCode: countryData.country,
          handle: product.handle,
        }))
      )
      .filter((param) => param.handle)
  } catch (error) {
    console.error(
      `Failed to generate static paths for product pages: ${
        error instanceof Error ? error.message : "Unknown error"
      }.`
    )
    return []
  }
}

/**
 * Products that were split into one product per shape, colour or size
 * (December 2026). Old links to them (bookmarks, WhatsApp shares) open the
 * category page that now lists the separate items.
 */
const SPLIT_PRODUCTS: Record<string, string> = {
  "white-glass-kundans": "white-glass-kundans",
  "gold-glass-kundans": "gold-glass-kundans",
  "ceramic-white-kundans": "ceramic-white-kundans",
  "ceramic-gold-kundans": "ceramic-gold-kundans",
  "colour-glass-kundans": "colour-glass-kundans",
  sequins: "sequins",
  "3mm-clip-stone": "3mm-clip-stone",
  "hanging-beads": "hanging-beads",
  "10x7mm-rectangle-clip-stone": "10x7mm-rectangle-clip-stone",
  "10x8mm-drop-clip-stone": "10x8mm-drop-clip-stone",
  "parrot-stencil": "stencils",
  "elephant-stencil": "stencils",
  "lotus-stencil-model-1": "stencils",
  "butterfly-stencil": "stencils",
}

/** For a product that isn't in the shop: its new category page, else 404. */
function productMissing(countryCode: string, handle: string): never {
  const category = SPLIT_PRODUCTS[handle]
  if (category) {
    redirect(`/${countryCode}/categories/${category}`)
  }
  notFound()
}

function getImagesForVariant(
  product: HttpTypes.StoreProduct,
  selectedVariantId?: string
) {
  if (!selectedVariantId || !product.variants) {
    return product.images
  }

  const variant = product.variants!.find((v) => v.id === selectedVariantId)
  if (!variant || !variant.images?.length) {
    return product.images
  }

  const imageIdsMap = new Map(variant.images!.map((i) => [i.id, true]))
  return product.images!.filter((i) => imageIdsMap.has(i.id))
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!product) {
    productMissing(params.countryCode, handle)
  }

  return {
    title: `${product.title}`,
    description: product.description?.slice(0, 160) || `${product.title}`,
    openGraph: {
      title: `${product.title}`,
      description: product.description?.slice(0, 160) || `${product.title}`,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  const searchParams = await props.searchParams

  const selectedVariantId = searchParams.v_id

  if (!region) {
    notFound()
  }

  const pricedProduct = await listProducts({
    countryCode: params.countryCode,
    queryParams: {
      handle: params.handle,
      fields:
        "*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags,*categories,*categories.parent_category",
    } as any,
  }).then(({ response }) => response.products[0])

  if (!pricedProduct) {
    productMissing(params.countryCode, params.handle)
  }

  const images = getImagesForVariant(pricedProduct, selectedVariantId)

  return (
    <ProductTemplate
      product={pricedProduct}
      region={region}
      countryCode={params.countryCode}
      images={images ?? []}
    />
  )
}
