import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { useMutation } from "convex/react";
import {
  GripVertical,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useRef, useState } from "react";

/** One slot in the product image list. New uploads carry a preview URL. */
export interface UploadedImage {
  /** Stable key for React lists (NOT the storage id). */
  key: string;
  /** Convex storage id once uploaded (missing while still uploading). */
  storageId?: string;
  /** Preview URL — object URL for new uploads, storage URL for existing. */
  url: string;
}

interface ProductImageUploaderProps {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
}

/**
 * Multiple image upload with drag & drop sorting, main-image selection and
 * per-image deletion. Files are uploaded straight to Convex storage the moment
 * they are picked; the ordered storageIds are saved with the product.
 */
export function ProductImageUploader({
  images,
  onChange,
}: ProductImageUploaderProps) {
  const generateUploadUrl = useMutation(api.products.generateUploadUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const uploadFiles = async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    setUploading(true);
    try {
      const added: UploadedImage[] = [];
      for (const file of imageFiles) {
        const uploadUrl = await generateUploadUrl();
        const result = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!result.ok) throw new Error("upload failed");
        const { storageId } = (await result.json()) as { storageId: string };
        added.push({
          key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          storageId,
          url: URL.createObjectURL(file),
        });
      }
      onChange([...images, ...added]);
    } catch (error) {
      console.error("Image upload failed:", error);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = (key: string) => {
    onChange(images.filter((img) => img.key !== key));
  };

  const makeMain = (key: string) => {
    const index = images.findIndex((img) => img.key === key);
    if (index <= 0) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.unshift(moved);
    onChange(next);
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    const next = [...images];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
    setDragIndex(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Existing / uploaded images */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {images.map((img, index) => (
            <div
              key={img.key}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(index)}
              onDragEnd={() => setDragIndex(null)}
              className={cn(
                "group relative aspect-square cursor-grab overflow-hidden rounded-xl border border-ink/10 bg-mist shadow-soft transition-all duration-200 active:cursor-grabbing",
                dragIndex === index && "opacity-50 ring-2 ring-brand",
                index === 0 && "ring-2 ring-gold",
              )}
            >
              <img
                src={img.url}
                alt={`صورة المنتج ${index + 1}`}
                className="size-full object-cover"
              />
              {/* Main image badge */}
              {index === 0 ? (
                <span className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                  <Star className="size-2.5 fill-current" />
                  الرئيسية
                </span>
              ) : (
                <span className="absolute right-1.5 top-1.5 rounded-full bg-ink/60 px-1.5 py-0.5 text-[10px] font-bold text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                  {index + 1}
                </span>
              )}
              {/* Hover actions */}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-ink/80 to-transparent p-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                {index > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 rounded-lg bg-white/90 px-2 text-[11px] font-bold text-ink hover:bg-white"
                    onClick={() => makeMain(img.key)}
                  >
                    <Star className="size-3" />
                    رئيسية
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 rounded-lg bg-white/90 px-2 text-[11px] font-bold text-brand hover:bg-white"
                  onClick={() => removeImage(img.key)}
                >
                  <Trash2 className="size-3" />
                  حذف
                </Button>
              </div>
              {/* Drag handle */}
              <span className="absolute left-1.5 top-1.5 flex size-6 items-center justify-center rounded-lg bg-ink/60 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                <GripVertical className="size-3.5" />
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Dropzone / add button */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void uploadFiles(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all duration-200",
          dragging
            ? "border-brand bg-brand/5"
            : "border-ink/15 bg-mist/50 hover:border-brand/50 hover:bg-brand/5",
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="size-6 animate-spin text-brand" />
            <p className="text-xs font-bold text-ink/70">جارٍ رفع الصور…</p>
          </>
        ) : (
          <>
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <UploadCloud className="size-5" />
            </span>
            <p className="text-sm font-bold text-ink">
              اسحب الصور هنا أو اضغط للاختيار
            </p>
            <p className="text-[11px] text-muted-foreground">
              الصورة الأولى هي الرئيسية — يمكنك السحب لإعادة الترتيب
            </p>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) =>
            void uploadFiles(Array.from(e.target.files ?? []))
          }
        />
      </div>
    </div>
  );
}

export { ImagePlus as ImagePlusIcon };
