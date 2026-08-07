/* PhonesSection is now the shared BrandGridSection — the homepage shows
   exactly two product areas (Phones + Laptops), both rendered by it.
   This re-export keeps any legacy import working. */
export {
  default,
  PHONE_BRANDS,
  LAPTOP_BRANDS,
} from "./BrandGridSection";
