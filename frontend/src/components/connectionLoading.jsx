import Image from "next/image";

// ponytail: pre-rendered from loading-dots-blue.json; re-render assets if the animation changes.
export default function ConnectionLoading() {
  return (
    <picture aria-hidden="true" className="block h-18 w-18">
      <source
        media="(prefers-reduced-motion: reduce)"
        srcSet="/studio/connection-loading-static.png"
      />
      <Image
        src="/studio/connection-loading.webp"
        alt=""
        width={72}
        height={72}
        className="h-18 w-18 object-contain"
        unoptimized
      />
    </picture>
  );
}
