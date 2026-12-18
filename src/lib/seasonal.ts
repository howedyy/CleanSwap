/**
 * Seasonal event configuration for the Christmas Offer Box in the
 * Pricing & Quotation Guide section (`Services`).
 *
 * When the Christmas event ends, hide the seasonal offer box by flipping
 * `CHRISTMAS_EVENT_ENABLED` to `false` below, or by setting
 * `NEXT_PUBLIC_CHRISTMAS_EVENT=false` in the environment.
 */
const CHRISTMAS_EVENT_ENABLED = true;

export const CHRISTMAS_EVENT_ACTIVE =
  process.env.NEXT_PUBLIC_CHRISTMAS_EVENT !== undefined
    ? process.env.NEXT_PUBLIC_CHRISTMAS_EVENT === "true"
    : CHRISTMAS_EVENT_ENABLED;

export const CHRISTMAS_OFFER = {
  posterSrc: "/christmas-carpet-upholstery-poster.jpg",
  posterAlt:
    "Clean Sweep Oasis LTD Christmas Carpets and Upholstery Price List: Carpet Cleaning from £40, Sofa & Upholstery from £65, Rug Cleaning from £25, Stairs & Landing Carpet from £65, Stain Removal",
  posterWidth: 864,
  posterHeight: 1152,
  quoteSubject: "Christmas Carpets & Upholstery Special",
  items: [
    {
      title: "Carpet Cleaning",
      subtitle: "Breathe new life into your carpets",
      price: "From £40",
    },
    {
      title: "Sofa & Upholstery Cleaning",
      subtitle: "Refresh your furniture",
      price: "From £65",
    },
    {
      title: "Rug Cleaning",
      subtitle: "Bring your rugs back to life",
      price: "From £25",
    },
    {
      title: "Stairs & Landing Carpet",
      subtitle: "Freshen up your stairs & landing",
      price: "From £65",
    },
    {
      title: "Stain Removal",
      subtitle: "Tough stains? No problem!",
      price: "Price varies",
    },
  ],
  highlights: ["Professional Service", "Eco-Friendly Products", "Reliable & Trusted"],
} as const;
