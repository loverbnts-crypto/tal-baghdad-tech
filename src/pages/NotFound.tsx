import { Button } from "@/components/ui/button";
import { Home } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router";

export default function NotFound() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      dir="rtl"
      className="flex min-h-screen flex-col bg-gradient-to-b from-brand/8 via-white to-white"
    >
      <div className="flex flex-1 flex-col items-center justify-center px-4">
        <div className="text-center">
          <span className="bg-brand-grad font-display text-8xl font-black text-transparent sm:text-9xl">
            404
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">
            الصفحة غير موجودة
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink/55">
            يبدو أن الصفحة التي تبحث عنها غير متوفرة. ربما تم نقلها أو حذفها —
            لنعدك إلى الصفحة الرئيسية.
          </p>
          <Link to="/">
            <Button className="btn-shine mt-8 gap-2 rounded-full bg-brand-grad px-8 py-5 text-base font-bold text-white shadow-brand hover:bg-brand-deep">
              <Home className="size-5" />
              العودة إلى الرئيسية
            </Button>
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
