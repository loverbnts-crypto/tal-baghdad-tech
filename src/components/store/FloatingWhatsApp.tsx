import { waLink } from "@/lib/store-data";
import { MessageCircle } from "lucide-react";

export default function FloatingWhatsApp() {
  return (
    <a
      href={waLink("مرحباً تل بغداد 👋 أريد الاستفسار عن منتج")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      className="animate-pulse-ring group fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-[calc(1.5rem+env(safe-area-inset-left))] z-40 flex size-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lift transition-transform duration-300 hover:scale-110"
    >
      <MessageCircle className="size-7 transition-transform duration-300 group-hover:rotate-12" />
      <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
        <span className="relative inline-flex size-3 rounded-full bg-brand" />
      </span>
    </a>
  );
}
