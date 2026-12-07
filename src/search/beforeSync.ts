import { BeforeSync, DocToSync } from '@payloadcms/plugin-search/types'

export const beforeSyncWithSearch: BeforeSync = async ({ originalDoc, searchDoc, payload, req }) => {
  const {
    doc: { relationTo: collection },
  } = searchDoc

  const { slug, id, categories, title, meta } = originalDoc

  const modifiedDoc: DocToSync = {
    ...searchDoc,
    slug,
    meta: {
      ...meta,
      title: meta?.title || title,
      image: meta?.image?.id || meta?.image,
      description: meta?.description,
    },
    categories: [],
  }

  if (categories && Array.isArray(categories) && categories.length > 0) {
    // Keep a flattened copy of each category's most important properties.
    // `categories` may hold populated docs or bare IDs, depending on the request depth.
    try {
      modifiedDoc.categories = await Promise.all(
        categories.map(async (category) => {
          const populated =
            typeof category === 'object' && category !== null
              ? category
              : await payload.findByID({
                  collection: 'categories',
                  id: category,
                  depth: 0,
                  req,
                })

          return {
            relationTo: 'categories',
            categoryId: String(populated.id),
            title: populated.title,
          }
        }),
      )
    } catch (err) {
      payload.logger.error({
        err,
        msg: `Category not found when syncing collection '${collection}' with id: '${id}' to search.`,
      })
    }
  }

  return modifiedDoc
}
