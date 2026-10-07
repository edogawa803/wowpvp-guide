"use client";

/**
 * 攻略正文图片点击放大（lightbox）
 * 事件委托：点击 .prose-wow 内的 <img> 打开遮罩层，
 * ESC / 点击遮罩或关闭按钮退出。z-index 10000，高于技能 tooltip。
 */
import { useEffect, useState } from "react";

export default function ImageLightbox() {
  const [img, setImg] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName !== "IMG") return;
      const article = t.closest(".prose-wow");
      if (!article) return;
      const el = t as HTMLImageElement;
      if (!el.src) return;
      e.preventDefault();
      setImg({ src: el.src, alt: el.alt || "" });
    };
    document.addEventListener("click", onClick, true);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setImg(null);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = img ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [img]);

  if (!img) return null;

  return (
    <div
      className="lightbox-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) setImg(null);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="图片预览"
    >
      <button
        className="lightbox-close"
        onClick={() => setImg(null)}
        aria-label="关闭"
      >
        ✕
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="lightbox-img" src={img.src} alt={img.alt} />
      {img.alt && <div className="lightbox-caption">{img.alt}</div>}
    </div>
  );
}
