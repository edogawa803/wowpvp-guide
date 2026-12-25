"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, Expand, Minus, Plus, X } from "lucide-react";
import { chapters } from "./chapters";

export function ChapterNav() {
  const bar = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const sections = chapters.map(({ id }) => document.getElementById(id));
    const update = () => {
      const edge = (bar.current?.getBoundingClientRect().bottom ?? 110) + 48;
      let current = 0;
      sections.forEach((s, i) => {
        if (s && s.getBoundingClientRect().top <= edge) current = i;
      });
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = sections.length - 1;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useEffect(() => {
    const nav = bar.current;
    const link = nav?.children[active] as HTMLElement | undefined;
    if (nav && link) nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [active]);

  return (
    <nav ref={bar} className="fg-nav" aria-label="火法攻略目录">
      {chapters.map(({ id, name }, i) => (
        <a key={id} href={"#" + id} aria-current={i === active ? "location" : undefined}>{name}</a>
      ))}
    </nav>
  );
}

export function CopyBuild({ code }: { code: string }) {
  const [state, setState] = useState<"ready" | "ok" | "manual">("ready");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state === "manual") box.current?.select();
    if (state !== "ok") return;
    const timeout = setTimeout(() => setState("ready"), 2400);
    return () => clearTimeout(timeout);
  }, [state]);
  if (!code) return <a className="fg-cta" href="/specs/mage-fire#sec-1">查看原文天赋</a>;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("ok");
    } catch {
      setState("manual");
      box.current?.select();
    }
  }
  return (
    <div className="fg-copy">
      <button type="button" className="fg-cta" onClick={copy} aria-live="polite">
        {state === "ok" ? <Check size={16} /> : <Copy size={16} />}
        {state === "ok" ? "已复制天赋码" : "复制日怒天赋"}
      </button>
      {state === "manual" && (
        <label>
          浏览器未允许自动复制，请手动复制这段天赋码
          <textarea ref={box} value={code} aria-label="天赋导入码" readOnly onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}

export function Choices({ label, items, value, onChange }: {
  label: string; items: readonly string[]; value: number; onChange: (index: number) => void;
}) {
  return (
    <div className="fg-choices" role="group" aria-label={label}>
      {items.map((item, i) => (
        <button key={item} type="button" aria-pressed={value === i} onClick={() => onChange(i)}>
          {item}
        </button>
      ))}
    </div>
  );
}

export type GuideImage = { src: string; alt: string };
export function OriginalImage({ pic }: { pic: GuideImage }) {
  // 站点把 uploads 独立保存在服务器上。新克隆的项目可能没有这些图片。
  const [failure, setFailure] = useState(0);
  const remote = "https://wowpvp.top" + pic.src;
  if (failure >= 2) return <span className="fg-missing">{pic.alt} · 暂时无法加载</span>;
  return <img loading="lazy" src={failure ? remote : pic.src} alt={pic.alt} onError={() => setFailure((x) => x + 1)} />;
}

export function ZoomImages({ images, children, start = 0, className = "" }: {
  images: GuideImage[]; children: ReactNode; start?: number; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [open, setOpen] = useState(false);
  const current = images[index] ?? images[0];
  const multiple = images.length > 1;
  const change = (n: number) => {
    setIndex((n + images.length) % images.length);
    setZoom(false);
  };
  function show() {
    change(start);
    setOpen(true);
    dialog.current?.showModal();
  }
  return (
    <>
      <button type="button" className={"fg-view " + className} onClick={show} aria-haspopup="dialog">
        {children}<Expand size={15} aria-hidden />
      </button>
      <dialog ref={dialog} className="fg-dialog" aria-label="原图预览"
        onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}
        onClose={() => setOpen(false)}
        onKeyDown={(e) => {
          if (multiple && e.key === "ArrowRight") change(index + 1);
          if (multiple && e.key === "ArrowLeft") change(index - 1);
        }}>
        {open && (
          <div>
            <header>
              <strong aria-live="polite">{current.alt}</strong>
              <button type="button" onClick={() => setZoom(!zoom)} aria-label={zoom ? "适应屏幕" : "查看实际大小"}>
                {zoom ? <Minus size={20} /> : <Plus size={20} />}
              </button>
              <button type="button" aria-label="关闭原图" onClick={() => dialog.current?.close()}><X size={22} /></button>
            </header>
            <div key={index} className={zoom ? "fg-zoom actual" : "fg-zoom"} onClick={() => setZoom(!zoom)}>
              <OriginalImage pic={current} key={current.src} />
            </div>
            {multiple && (
              <footer>
                <button type="button" onClick={() => change(index - 1)}><ChevronLeft size={18} />上一张</button>
                <span>{index + 1} / {images.length}</span>
                <button type="button" onClick={() => change(index + 1)}>下一张<ChevronRight size={18} /></button>
              </footer>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
