import { api } from "@/convex/_generated/api";
import { POLICY_META, type PolicyKey } from "@/convex/cmsDefaults";
import Footer from "@/components/store/Footer";
import Navbar from "@/components/store/Navbar";
import { useQuery } from "convex/react";
import { FileQuestion, Loader2 } from "lucide-react";
import { useParams, Link } from "react-router";
import { useEffect } from "react";

export default function PolicyPage() {
  const { policyKey } = useParams<{ policyKey: string }>();
  const policy = useQuery(api.cms.publicPolicy, { key: policyKey ?? "" });

  const meta = POLICY_META[policyKey as PolicyKey];
  const isKnown = !!meta;

  useEffect(() => {
    const title = policy?.title ?? meta?.title ?? "سياسة";
    document.title = `${title} | ${"تل بغداد"}`;
  }, [policy?.title, meta?.title]);

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-36 sm:px-6 lg:px-8">
        <nav className="mb-8 text-xs text-ink/45" aria-label="مسار">
          <Link to="/" className="transition-colors hover:text-brand-deep">
            الرئيسية
          </Link>
          <span className="mx-2">/</span>
          <span className="text-ink/70">
            {policy?.title ?? meta?.title ?? policyKey}
          </span>
        </nav>

        {!isKnown ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-ink/15 bg-mist px-6 py-20 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-brand/10">
              <FileQuestion className="size-7 text-brand-deep" />
            </span>
            <div>
              <p className="font-display text-xl font-extrabold text-ink">
                الصفحة غير موجودة
              </p>
              <p className="mt-1.5 text-sm text-ink/55">
                هذه السياسة غير متوفرة — عُد إلى الصفحة الرئيسية أو تواصل معنا.
              </p>
            </div>
            <Link
              to="/"
              className="mt-2 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep"
            >
              العودة للرئيسية
            </Link>
          </div>
        ) : policy === undefined ? (
          <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل الصفحة…
          </div>
        ) : (
          <article>
            <span className="bg-brand-gold-grad inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-brand-gold">
              سياسة رسمية
            </span>
            <h1 className="font-display mt-4 text-3xl font-black leading-tight tracking-tight text-ink sm:text-4xl">
              {policy.title}
            </h1>
            <div className="mt-6 flex items-center gap-3">
              <span className="h-px w-16 bg-gradient-to-l from-transparent to-brand" />
              <span className="size-2 rotate-45 bg-gold shadow-gold" />
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-brand/60" />
            </div>

            <div className="mt-10 space-y-6">
              {policy.content
                .split(/\n{2,}/)
                .map((paragraph, i) =>
                  paragraph.trim() ? (
                    <p
                      key={i}
                      className="text-[15px] leading-8 text-ink/70"
                    >
                      {paragraph}
                    </p>
                  ) : null,
                )}
            </div>

            <div className="mt-12 rounded-3xl border border-ink/5 bg-mist p-6">
              <p className="text-sm font-bold text-ink">
                لديك سؤال حول هذه السياسة؟
              </p>
              <p className="mt-1 text-xs leading-6 text-ink/55">
                تواصل مع فريقنا عبر صفحة الاتصال أو واتساب وسنكون سعداء
                بمساعدتك.
              </p>
              <Link
                to="/#contact"
                className="btn-shine mt-4 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white shadow-brand transition-all hover:-translate-y-0.5 hover:bg-brand-deep"
              >
                تواصل معنا
              </Link>
            </div>
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
}
