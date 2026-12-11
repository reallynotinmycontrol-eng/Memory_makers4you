import React from "react"

import { getStoreContent } from "@lib/data/content"
import { MailIcon, PhoneIcon, WhatsappIcon } from "@modules/store-ui/icons"

import AccountNav from "../components/account-nav"
import { HttpTypes } from "@medusajs/types"

interface AccountLayoutProps {
  customer: HttpTypes.StoreCustomer | null
  children: React.ReactNode
}

const AccountLayout = async ({ customer, children }: AccountLayoutProps) => {
  // Contact details come from Admin → Storefront → Settings.
  const { settings } = await getStoreContent()
  const contacts = [
    settings.whatsapp && {
      href: `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`,
      label: "Chat on WhatsApp",
      Icon: WhatsappIcon,
    },
    settings.phone && {
      href: `tel:${settings.phone.replace(/\s/g, "")}`,
      label: settings.phone,
      Icon: PhoneIcon,
    },
    settings.email && {
      href: `mailto:${settings.email}`,
      label: settings.email,
      Icon: MailIcon,
    },
  ].filter(Boolean) as {
    href: string
    label: string
    Icon: typeof PhoneIcon
  }[]

  return (
    <div className="flex-1 small:py-12" data-testid="account-page">
      <div className="flex-1 content-container h-full max-w-5xl mx-auto bg-white flex flex-col">
        <div className="grid grid-cols-1  small:grid-cols-[240px_1fr] py-12">
          <div>{customer && <AccountNav customer={customer} />}</div>
          <div className="flex-1">{children}</div>
        </div>
        {contacts.length > 0 && (
          <div className="flex flex-col small:flex-row small:items-end justify-between small:border-t border-gray-200 py-12 gap-6">
            <div>
              <h3 className="text-xl-semi mb-2">Need help with an order?</h3>
              <span className="txt-medium text-ui-fg-subtle">
                Message or call us and we&apos;ll be happy to help.
              </span>
            </div>
            <ul className="flex flex-col gap-3 txt-medium">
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
        )}
      </div>
    </div>
  )
}

export default AccountLayout
