import { getStoreContent } from "@lib/data/content"
import { Heading } from "@medusajs/ui"
import { contactLinks } from "@modules/store-ui/contact-links"

/** "Need help?" with the shop's WhatsApp, phone and email, if set in Admin. */
const Help = async () => {
  const { settings } = await getStoreContent()
  const contacts = contactLinks(settings)
  if (!contacts.length) return null

  return (
    <div className="mt-6">
      <Heading className="text-base-semi">Need help with this order?</Heading>
      <p className="txt-medium text-ui-fg-subtle mt-1">
        Message or call us with your order number and we&apos;ll be happy to help.
      </p>
      <ul className="my-3 flex flex-col gap-3 txt-medium">
        {contacts.map(({ href, label, Icon }) => (
          <li key={href}>
            <a
              href={href}
              target={href.startsWith("https") ? "_blank" : undefined}
              rel="noreferrer"
              className="flex items-center gap-2 text-peacock-700 hover:text-peacock-900"
            >
              <Icon size={18} />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default Help
