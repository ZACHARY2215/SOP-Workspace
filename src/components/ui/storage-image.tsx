import Image, { type ImageProps } from "next/image";

interface StorageImageProps
  extends Omit<ImageProps, "src" | "unoptimized" | "loader"> {
  src: string;
}

/**
 * Optimized Next.js image wrapper for Supabase Storage signed URLs and local blob/data previews.
 */
export function StorageImage({
  src,
  alt,
  priority,
  loading,
  decoding = "async",
  quality = 85,
  ...props
}: StorageImageProps) {
  const isLocalPreview =
    src.startsWith("blob:") || src.startsWith("data:");

  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      quality={quality}
      priority={priority}
      fetchPriority={priority ? "high" : undefined}
      loading={priority ? undefined : (loading ?? "lazy")}
      decoding={decoding}
      unoptimized={isLocalPreview}
    />
  );
}
