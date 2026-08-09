import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { LayoutDashboard, LogOut, Smartphone, Store } from "lucide-react";
import { useNavigate } from "react-router";

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <main dir="rtl" className="min-h-screen bg-gradient-to-b from-brand/8 via-white to-white px-6 py-10 text-ink">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              مساحة العمل الخاصة بك
            </p>
            <h1 className="font-display mt-1 text-3xl font-extrabold tracking-tight">
              مرحباً{user?.name ? `، ${user.name}` : " بك"} 👋
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer gap-2 self-start rounded-full"
              onClick={() => navigate("/")}
            >
              <Store className="size-4" />
              العودة إلى المتجر
            </Button>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer gap-2 self-start rounded-full"
              onClick={handleSignOut}
            >
              <LogOut className="size-4" />
              تسجيل الخروج
            </Button>
          </div>
        </header>

        <Card className="rounded-3xl border-border/70 shadow-soft">
          <CardHeader>
            <div className="bg-brand-grad mb-3 flex size-10 items-center justify-center rounded-xl text-white shadow-brand">
              <Smartphone className="size-5" />
            </div>
            <CardTitle className="font-display text-xl font-extrabold">
              مساحة العمل جاهزة
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-6 text-muted-foreground">
            مرحباً بك في تل بغداد للتقنيات الحديثة. هذا هو حسابك الشخصي —
            قريباً ستجد هنا طلباتك، فواتير التقسيط، وتفاصيل الضمان الخاصة بك.
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { icon: LayoutDashboard, title: "طلباتي", desc: "تتبع حالة طلباتك السابقة" },
            { icon: Smartphone, title: "منتجاتي", desc: "الأجهزة المشمولة بالضمان" },
          ].map((item) => (
            <Card
              key={item.title}
              className="cursor-pointer rounded-3xl border-border/70 shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift"
            >
              <CardContent className="flex items-center gap-4 p-6">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand-deep">
                  <item.icon className="size-6" />
                </span>
                <div>
                  <p className="font-display text-base font-extrabold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
