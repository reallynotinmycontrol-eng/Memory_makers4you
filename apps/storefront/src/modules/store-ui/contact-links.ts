import { MailIcon, PhoneIcon, WhatsappIcon } from "@modules/store-ui/icons"

type ContactSettings = {
  whatsapp?: string | null
  phone?: string | null
  email?: string | null
}

export type ContactLink = {
  href: string
  label: string
  Icon: typeof PhoneIcon
}

/**
 * WhatsApp, phone and email links from Admin → Storefront → Settings.
 * Empty fields are left out, so nothing shows until they are filled in.
 */
export const contactLinks = (settings: ContactSettings): ContactLink[] =>
  [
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
  ].filter(Boolean) as ContactLink[]
