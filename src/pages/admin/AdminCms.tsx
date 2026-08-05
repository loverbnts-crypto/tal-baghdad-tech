import { SettingsTab, HeroTab, SeoTab } from "@/components/admin/cms/CmsBrandingTabs";
import CmsBannersTab from "@/components/admin/cms/CmsBannersTab";
import { AboutTab, ContactTab, FooterTab, SocialTab } from "@/components/admin/cms/CmsContentTabs";
import CmsPoliciesTab from "@/components/admin/cms/CmsPoliciesTab";
import CmsSectionsTab from "@/components/admin/cms/CmsSectionsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  BookOpenText,
  Building2,
  FileText,
  Globe2,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
  Search,
  Share2,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

const TABS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "settings", label: "الإعدادات", icon: Palette },
  { value: "hero", label: "القسم الرئيسي", icon: Sparkles },
  { value: "banners", label: "البنرات", icon: ImageIcon },
  { value: "about", label: "من نحن", icon: Building2 },
  { value: "contact", label: "التواصل", icon: Share2 },
  { value: "social", label: "السوشيال ميديا", icon: Share2 },
  { value: "footer", label: "التذييل", icon: BookOpenText },
  { value: "policies", label: "السياسات", icon: FileText },
  { value: "sections", label: "أقسام الرئيسية", icon: LayoutGrid },
  { value: "seo", label: "SEO", icon: Search },
];

export default function AdminCms() {
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-gold-grad text-white shadow-brand-gold">
            <Globe2 className="size-6" />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              إدارة محتوى الموقع
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              عدّل أي جزء من الموقع — التغييرات تظهر للعملاء فوراً بدون أي كود
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="settings" dir="rtl">
        <TabsList className="no-scrollbar mb-6 flex h-auto w-full flex-nowrap items-center justify-start gap-1.5 overflow-x-auto rounded-2xl border border-ink/5 bg-white p-2 shadow-soft">
          {TABS.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={cn(
                "shrink-0 gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold data-[state=active]:bg-brand-grad data-[state=active]:text-white data-[state=active]:shadow-brand",
              )}
            >
              <tab.icon className="size-3.5" />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="settings">
          <SettingsTab />
        </TabsContent>
        <TabsContent value="hero">
          <HeroTab />
        </TabsContent>
        <TabsContent value="banners">
          <CmsBannersTab />
        </TabsContent>
        <TabsContent value="about">
          <AboutTab />
        </TabsContent>
        <TabsContent value="contact">
          <ContactTab />
        </TabsContent>
        <TabsContent value="social">
          <SocialTab />
        </TabsContent>
        <TabsContent value="footer">
          <FooterTab />
        </TabsContent>
        <TabsContent value="policies">
          <CmsPoliciesTab />
        </TabsContent>
        <TabsContent value="sections">
          <CmsSectionsTab />
        </TabsContent>
        <TabsContent value="seo">
          <SeoTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
