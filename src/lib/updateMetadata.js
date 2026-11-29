import { getPageMetadata, pageMetaElements } from './pageMetadata.js'

export function updateMetadata(pathname) {
  const page = getPageMetadata(pathname)
  document.title = page.title
  document.head.querySelectorAll('[data-page-meta]').forEach((element) => element.remove())
  const fragment = document.createDocumentFragment()
  for (const [tag, attributes] of pageMetaElements(page)) {
    const element = document.createElement(tag)
    element.setAttribute('data-page-meta', '')
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
    fragment.append(element)
  }
  document.head.append(fragment)
}
