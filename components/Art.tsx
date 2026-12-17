export default function Art({
  name,
  alt = "",
  priority = false,
  sizes = "(max-width: 760px) 95vw, 48vw",
}: {
  name: string;
  alt?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const base = "/art/web/" + name;
  return (
    <img
      src={base + "-1344.webp"}
      srcSet={base + "-640.webp 640w, " + base + "-1344.webp 1344w"}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
    />
  );
}
