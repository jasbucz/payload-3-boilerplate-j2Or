import { expect, test, type Locator, type Page } from '@playwright/test'

import { adminEmail, adminPassword, commentText, seededPosts, targetPost } from './env'

const manualReviewMode = process.env.E2E_MANUAL_REVIEW === 'true'

async function maybeFill(page: Page, label: RegExp, value: string) {
  const field = page.getByLabel(label)

  if (await field.count()) {
    await field.fill(value)
  }
}

async function fillFirst(locator: Locator, value: string) {
  await expect(locator.first()).toBeVisible()
  await locator.first().fill(value)
}

async function fillVisiblePasswordFields(page: Page, value: string) {
  const namedPassword = page.locator('input[name="password"]')
  const namedConfirmPassword = page.locator('input[name="confirmPassword"]')

  if (await namedPassword.count()) {
    await fillFirst(namedPassword, value)
  }

  if (await namedConfirmPassword.count()) {
    await fillFirst(namedConfirmPassword, value)
    return
  }

  const visiblePasswordInputs = page.locator('input[type="password"]:visible')
  const count = await visiblePasswordInputs.count()

  for (let index = 0; index < count; index += 1) {
    await visiblePasswordInputs.nth(index).fill(value)
  }
}

async function expectSeedButton(page: Page, timeout = 15000) {
  await expect(page.getByRole('button', { name: /seed your database/i })).toBeVisible({ timeout })
}

async function createFirstAdmin(page: Page) {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/create-first-user/)

  if (await page.locator('input[name="email"]').count()) {
    await fillFirst(page.locator('input[name="email"]'), adminEmail)
  } else {
    await fillFirst(page.getByLabel(/email/i), adminEmail)
  }

  await maybeFill(page, /^name$/i, 'Playwright Admin')
  await fillVisiblePasswordFields(page, adminPassword)

  await page
    .getByRole('button', {
      name: /create( first user)?|continue|create/i,
    })
    .first()
    .click({ force: true })

  try {
    await expectSeedButton(page, 5000)
    return
  } catch {
    const response = await page.request.post('/api/users/first-register', {
      data: {
        email: adminEmail,
        password: adminPassword,
        name: 'Playwright Admin',
      },
    })

    if (!response.ok()) {
      throw new Error(`First user registration failed with status ${response.status()}`)
    }

    await page.goto('/admin')
  }

  await expectSeedButton(page)
}

async function seedDatabase(page: Page) {
  await page.getByRole('button', { name: /seed your database/i }).click()
  await expect(page.getByText(/database seeded!/i)).toBeVisible({ timeout: 120000 })
}

async function approveComment(page: Page) {
  await page.goto('/admin/collections/comments')

  const commentLink = page.getByRole('link', { name: commentText }).first()
  await expect(commentLink).toBeVisible({ timeout: 30000 })
  await commentLink.click()

  const isApproved = page.getByRole('checkbox', { name: /is approved/i })
  const saveButton = page.getByRole('button', { name: /^save$/i }).first()

  await expect(isApproved).toBeVisible()
  if (!(await isApproved.isChecked())) {
    await isApproved.click()
  }

  if (await saveButton.isDisabled()) {
    await isApproved.click()
    await isApproved.click()
  }

  if (await saveButton.isEnabled()) {
    await saveButton.click()
  } else {
    const commentID = page.url().match(/\/comments\/(\d+)/)?.[1]

    if (!commentID) {
      throw new Error('Unable to determine comment ID for approval fallback')
    }

    const response = await page.request.patch(`/api/comments/${commentID}`, {
      data: {
        isApproved: true,
        publishedAt: new Date().toISOString(),
      },
    })

    if (!response.ok()) {
      throw new Error(`Comment approval fallback failed with status ${response.status()}`)
    }

    await page.reload()
  }

  await expect(isApproved).toBeChecked()
}

async function getApprovedCommentCount(page: Page) {
  const response = await page.request.get('/api/comments', {
    params: {
      depth: '0',
      limit: '10',
      'where[content][equals]': commentText,
      'where[isApproved][equals]': 'true',
    },
  })

  expect(response.ok()).toBeTruthy()

  const body = await response.json()

  return body.docs.length as number
}

async function verifySeededPosts(page: Page) {
  for (const post of seededPosts) {
    await page.goto('/posts')
    await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible()
    await expect(page.getByRole('link', { name: post.title })).toBeVisible()

    const response = await page.goto(`/posts/${post.slug}`)

    expect(
      response?.ok(),
      `Expected seeded post page /posts/${post.slug} to respond successfully`,
    ).toBeTruthy()
    await expect(page.getByRole('heading', { name: post.title })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Comments' })).toBeVisible()
  }
}

test('supports onboarding, seeding, and comment moderation', async ({ browser, page }) => {
  await createFirstAdmin(page)

  const payload4Notice = page.getByRole('region', { name: /payload 4 is out/i })
  await expect(payload4Notice).toBeVisible()
  await expect(
    payload4Notice.getByRole('link', { name: /deploy the payload 4 template/i }),
  ).toHaveAttribute('href', /railway\.com\/deploy\/payload-cms-4-website-beta/)

  await seedDatabase(page)

  const publicContext = await browser.newContext()
  const publicPage = await publicContext.newPage()

  await verifySeededPosts(publicPage)
  await publicPage.goto(`/posts/${targetPost.slug}`)
  await expect(publicPage.getByRole('heading', { name: 'Comments' })).toBeVisible()

  await fillFirst(publicPage.getByLabel(/^name$/i), 'Playwright Visitor')
  await fillFirst(publicPage.getByLabel(/email/i), 'visitor@example.com')
  await fillFirst(publicPage.getByLabel(/comment/i), commentText)
  await publicPage.getByRole('button', { name: /submit comment/i }).click()

  await expect(publicPage.getByText(/comment submitted successfully/i)).toBeVisible()
  await expect(publicPage.getByText(commentText)).toHaveCount(0)

  await approveComment(page)

  // REST reads require a session or API key, so query as the logged-in admin.
  await expect
    .poll(async () => getApprovedCommentCount(page), {
      timeout: 30000,
    })
    .toBe(1)

  await expect
    .poll(
      async () => {
        await publicPage.reload()
        return publicPage.getByText(commentText).count()
      },
      {
        timeout: 30000,
      },
    )
    .toBe(1)

  if (manualReviewMode) {
    await publicPage.bringToFront()
    await publicPage.pause()
  }

  await publicContext.close()
})

// Regression: publishing a second post with an already-used category returned success while
// the post stayed a draft (search index stored the category ID in the array row's primary key).
// Runs after the onboarding test, which creates the admin user.
test('publishes posts that share a category', async ({ page, request }) => {
  const login = await request.post('/api/users/login', {
    data: { email: adminEmail, password: adminPassword },
  })
  expect(login.ok()).toBeTruthy()

  const category = await request.post('/api/categories', {
    data: { title: 'E2E shared category' },
  })
  expect(category.ok()).toBeTruthy()
  const categoryID = (await category.json()).doc.id

  const content = {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          textFormat: 0,
          textStyle: '',
          children: [
            {
              type: 'text',
              version: 1,
              text: 'E2E post body',
              format: 0,
              detail: 0,
              mode: 'normal',
              style: '',
            },
          ],
        },
      ],
    },
  }

  for (const n of [1, 2]) {
    const title = `E2E category post ${n}`
    const slug = `e2e-category-post-${n}`

    const draft = await request.post('/api/posts?draft=true', {
      data: { title, slug, content, categories: [categoryID], _status: 'draft' },
    })
    expect(draft.ok()).toBeTruthy()
    const postID = (await draft.json()).doc.id

    // Same request shape as "Publish changes" in the admin panel.
    const publish = await request.patch(`/api/posts/${postID}?draft=false&depth=0`, {
      data: { title, slug, content, categories: [categoryID], _status: 'published' },
    })
    expect(publish.ok()).toBeTruthy()

    const stored = await request.get(`/api/posts/${postID}?depth=0`)
    expect(stored.ok()).toBeTruthy()
    expect((await stored.json())._status, `${title} must be stored as published`).toBe('published')

    await page.goto(`/posts/${slug}`)
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
  }

  const search = await request.get('/api/search', {
    params: { depth: '0', limit: '10', 'where[slug][like]': 'e2e-category-post' },
  })
  expect(search.ok()).toBeTruthy()
  const searchDocs = (await search.json()).docs as Array<{
    categories?: Array<{ categoryId?: string }>
  }>
  expect(searchDocs).toHaveLength(2)
  for (const doc of searchDocs) {
    expect(doc.categories?.map((c) => c.categoryId)).toEqual([String(categoryID)])
  }
})

// Regression: a rich text link to an internal document failed validation on publish (400),
// because the hidden `url` field was still required.
test('publishes a post with an internal link', async ({ page, request }) => {
  const login = await request.post('/api/users/login', {
    data: { email: adminEmail, password: adminPassword },
  })
  expect(login.ok()).toBeTruthy()

  const targetResponse = await request.get('/api/posts', {
    params: { depth: '0', limit: '1', 'where[slug][equals]': targetPost.slug },
  })
  expect(targetResponse.ok()).toBeTruthy()
  const targetID = (await targetResponse.json()).docs[0].id

  const text = (value: string) => ({
    type: 'text',
    version: 1,
    text: value,
    format: 0,
    detail: 0,
    mode: 'normal',
    style: '',
  })
  const content = {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          textFormat: 0,
          textStyle: '',
          children: [
            text('Read '),
            {
              type: 'link',
              version: 3,
              direction: null,
              format: '',
              indent: 0,
              id: 'e2e-internal-link',
              fields: {
                linkType: 'internal',
                newTab: false,
                doc: { relationTo: 'posts', value: targetID },
              },
              children: [text('the linked post')],
            },
          ],
        },
      ],
    },
  }

  const title = 'E2E internal link post'
  const slug = 'e2e-internal-link-post'
  const draft = await request.post('/api/posts?draft=true', {
    data: { title, slug, content, _status: 'draft' },
  })
  expect(draft.ok()).toBeTruthy()
  const postID = (await draft.json()).doc.id

  // Same request shape as "Publish changes" in the admin panel.
  const publish = await request.patch(`/api/posts/${postID}?draft=false&depth=0`, {
    data: { title, slug, content, _status: 'published' },
  })
  expect(publish.status(), await publish.text()).toBe(200)

  await page.goto(`/posts/${slug}`)
  await expect(page.getByRole('link', { name: 'the linked post' })).toHaveAttribute(
    'href',
    `/posts/${targetPost.slug}`,
  )
})
