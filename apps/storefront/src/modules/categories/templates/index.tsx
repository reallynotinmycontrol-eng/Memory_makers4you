import { notFound } from "next/navigation"
import { Suspense } from "react"

import { getCategoryTiles } from "@lib/data/catalog"
import CategoryGrid from "@modules/home/components/category-grid"
import { getCategoryAndDescendantIds } from "@lib/data/categories"
import { HttpTypes } from "@medusajs/types"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import ListingHeader from "@modules/store-ui/listing-header"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"

export default async function CategoryTemplate({
  category,
  sortBy,
  page,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions
  page?: string
  countryCode: string
}) {
  if (!category || !countryCode) notFound()

  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  const parents: HttpTypes.StoreProductCategory[] = []
  let p = category.parent_category
  while (p) {
    parents.unshift(p)
    p = p.parent_category
  }

  const [subTiles, categoryIds] = await Promise.all([
    getCategoryTiles(category.handle, 60),
    getCategoryAndDescendantIds(category.handle),
  ])

  const crumbs = parents.map((c) => ({ label: c.name, href: `/categories/${c.handle}` }))

  // A category with sub-categories (e.g. Kundans) shows them as big photo
  // tiles to pick from, one simple step at a time, instead of every item.
  if (subTiles.length > 0) {
    return (
      <div className="content-container py-8" data-testid="category-container">
        <ListingHeader
          title={category.name}
          description={category.description || "Choose a type to see all its shapes."}
          crumbs={crumbs}
        />
        <CategoryGrid tiles={subTiles} embedded />
      </div>
    )
  }

  return (
    <div className="content-container py-8" data-testid="category-container">
      <ListingHeader
        title={category.name}
        description={category.description}
        crumbs={crumbs}
        sortBy={sort}
      />

      <Suspense fallback={<SkeletonProductGrid numberOfProducts={8} />}>
        <PaginatedProducts
          sortBy={sort}
          page={pageNumber}
          categoryIds={categoryIds.length ? categoryIds : [category.id]}
          countryCode={countryCode}
        />
      </Suspense>
    </div>
  )
}
