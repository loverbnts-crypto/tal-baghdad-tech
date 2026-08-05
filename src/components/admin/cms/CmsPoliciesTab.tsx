import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { POLICY_KEYS, POLICY_META, type PolicyKey } from "@/convex/cmsDefaults";
import { cmsInputClass, cmsTextareaClass, errorText } from "@/lib/cms-utils";
import { useMutation, useQuery } from "convex/react";
import { ExternalLink, FileText, Loader2, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { SectionCard } from "./CmsShared";

interface PolicyDraft {
  key: PolicyKey;
  title: string;
  content: string;
  dirty: boolean;
  saving: boolean;
}

export default function CmsPoliciesTab() {
  const policies = useQuery(api.cms.listPolicies);
  const savePolicy = useMutation(api.cms.savePolicy);
  const [drafts, setDrafts] = useState<Record<string, PolicyDraft>>({});

  useEffect(() => {
    if (!policies) return;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const p of policies) {
        const existing = next[p.key];
        if (!existing || !existing.dirty) {
          next[p.key] = {
            key: p.key as PolicyKey,
            title: p.title,
            content: p.content,
            dirty: false,
            saving: false,
          };
        }
      }
      return next;
    });
  }, [policies]);

  const update = (key: string, patch: Partial<PolicyDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch, dirty: true },
    }));
  };

  const save = async (draft: PolicyDraft) => {
    update(draft.key, { saving: true });
    try {
      await savePolicy({ key: draft.key, title: draft.title, content: draft.content });
      toast.success("تم حفظ سياسة «" + draft.title + "»");
      setDrafts((prev) => ({
        ...prev,
        [draft.key]: { ...prev[draft.key], dirty: false, saving: false },
      }));
    } catch (error) {
      toast.error(errorText(error));
      setDrafts((prev) => ({ ...prev, [draft.key]: { ...prev[draft.key], saving: false } }));
    }
  };

  return (
    <SectionCard
      icon={<FileText className="size-5" />}
      title="صفحات السياسات"
      description="سياسة الخصوصية والشروط والاسترجاع والشحن — تظهر للعملاء في روابط التذييل"
    >
      <div className="flex flex-col gap-4">
        {policies === undefined ? (
          <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            جارٍ تحميل السياسات…
          </div>
        ) : (
          POLICY_KEYS.map((key) => {
            const draft = drafts[key] ?? {
              key,
              title: POLICY_META[key].title,
              content: POLICY_META[key].defaultContent,
              dirty: false,
              saving: false,
            };
            return (
              <div
                key={key}
                className="rounded-2xl border border-ink/8 bg-white p-4 shadow-soft sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand-deep">
                      <FileText className="size-4" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-extrabold text-ink">
                        {draft.title || POLICY_META[key].title}
                      </p>
                      <p className="text-[11px] text-muted-foreground" dir="ltr">
                        /policy/{key}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {draft.dirty && (
                      <Badge className="rounded-full bg-gold/15 text-[10px] font-bold text-gold-deep">
                        تعديل غير محفوظ
                      </Badge>
                    )}
                    <Link
                      to={`/policy/${key}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 py-1.5 text-[11px] font-bold text-ink/60 transition-colors hover:border-brand/40 hover:text-brand-deep"
                    >
                      <ExternalLink className="size-3" />
                      معاينة
                    </Link>
                  </div>
                </div>

                <div className="mt-4 grid gap-3">
                  <input
                    value={draft.title}
                    onChange={(e) => update(key, { title: e.target.value })}
                    className={cmsInputClass}
                    placeholder="عنوان السياسة"
                  />
                  <textarea
                    rows={8}
                    value={draft.content}
                    onChange={(e) => update(key, { content: e.target.value })}
                    className={cmsTextareaClass}
                    placeholder="محتوى السياسة — افصل الفقرات بسطر فارغ"
                  />
                </div>

                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    onClick={() => void save(draft)}
                    disabled={draft.saving}
                    className="gap-2 rounded-full bg-brand px-6 text-xs font-bold text-white shadow-brand hover:bg-brand-deep"
                  >
                    {draft.saving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    حفظ هذه السياسة
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </SectionCard>
  );
}
