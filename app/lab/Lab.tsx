"use client";

import { useEffect, useState } from "react";
import { GraduationCap, ChartNoAxesColumn } from "lucide-react";
import Basics from "./Basics";
import Ladder from "./Ladder";

export default function Lab({ codes }: { codes: string[] }) {
  const [showLadder, setShowLadder] = useState(false);
  const [lessonLink, remember] = useState("#basics");

  useEffect(() => {
    const read = () => {
      const id = location.hash.slice(1).split("/")[0];
      setShowLadder(id === "talents");
      if (id === "basics") remember(location.hash);
      if (id === "talents") window.scrollTo(0, 0);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <section className="arena" data-arena-lab="">
      <nav className="tabs" aria-label="竞技场研习社">
        <a href={lessonLink} aria-current={!showLadder ? "page" : undefined}>
          <GraduationCap />基础教学
        </a>
        <a href="#talents" aria-current={showLadder ? "page" : undefined}>
          <ChartNoAxesColumn />天梯查询
        </a>
      </nav>
      <div hidden={showLadder}>
        <Basics />
      </div>
      {showLadder && <Ladder codes={codes} />}
    </section>
  );
}
