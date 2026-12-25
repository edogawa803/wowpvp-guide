import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  ArrowUpRight,
  Search,
  X,
  Footprints,
  Crosshair,
  Shield,
  Swords,
  SlidersHorizontal,
  Users,
  Target,
  List,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { chapters, lessons, references, type Lesson } from "./lessons";
import Tactics from "./Tactics";

const icons = [Footprints, Crosshair, Swords, Shield, SlidersHorizontal, Users];
const link = (lesson: Lesson) => "#basics/" + lesson.id;
const chapterOf = (lesson: Lesson) =>
  chapters.findIndex((c) => c.lessons.includes(lesson));
const progressKey = "arena:lessons:correct";
const num = (lesson: Lesson) =>
  String(lessons.indexOf(lesson) + 1).padStart(2, "0");

function Question({
  lesson,
  onCorrect,
}: {
  lesson: Lesson;
  onCorrect: () => void;
}) {
  const [answer, select] = useState<number | null>(null);
  const [prompt, a, b, correct, explain] = lesson.check;
  const ok = answer === correct;
  return (
    <div className="bs-question">
      <h2>
        <CircleHelp />
        实战判断
      </h2>
      <p>{prompt}</p>
      <div className="bs-answers">
        {[a, b].map((option, i) => (
          <button
            key={i}
            aria-pressed={answer === i}
            className={answer === i ? (ok ? "pass" : "retry") : ""}
            onClick={() => {
              select(i);
              if (i === correct) onCorrect();
            }}
          >
            <span>{i ? "B" : "A"}</span>
            {option}
          </button>
        ))}
      </div>
      <div role="status">
        {answer !== null && (
          <p className="bs-feedback">
            <strong className={ok ? "pass" : "retry"}>
              {ok ? "答对了" : "再想一想"}
            </strong>
            {explain}
          </p>
        )}
      </div>
    </div>
  );
}

export default function Basics() {
  const [lesson, pick] = useState(lessons[0]);
  const [query, search] = useState("");
  const [open, expand] = useState<number | null>(0);
  const [menu, showMenu] = useState(false);
  const [done, mark] = useState<string[]>([]);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const index = lessons.indexOf(lesson);
  const current = chapterOf(lesson);
  const keyword = query.toLowerCase().trim();
  const direct = (l: Lesson) =>
    [l.title, l.tags].join(" ").toLowerCase().includes(keyword);
  const hasDirect = lessons.some(direct);
  const results = chapters.map((ch) => ({
    ...ch,
    lessons: ch.lessons.filter((l) =>
      hasDirect
        ? direct(l)
        : [ch.title, l.summary, ...l.actions.flat(), l.practice, ...l.check]
            .join(" ")
            .toLowerCase()
            .includes(keyword),
    ),
  }));
  const matches = results.reduce((n, ch) => n + ch.lessons.length, 0);

  useEffect(() => {
    try {
      const ids = JSON.parse(window.localStorage.getItem(progressKey) || "[]");
      if (Array.isArray(ids))
        mark(lessons.filter((l) => ids.includes(l.id)).map((l) => l.id));
    } catch {
      /* 私密浏览下仍可做题 */
    }
    function read() {
      const [tab, id] = location.hash.slice(1).split("/");
      if (tab && tab !== "basics") return;
      const selected = lessons.find((l) => l.id === id) ?? lessons[0];
      pick(selected);
      expand(chapterOf(selected));
      search("");
      showMenu(false);
    }
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    const area = list.current;
    if (!area || !area.clientHeight || keyword || open === null) return;
    const group = area.querySelector<HTMLElement>("#bs-unit-" + open);
    if (!group) return;
    const bounds = area.getBoundingClientRect();
    const active =
      group.querySelector<HTMLElement>("[aria-current]") ??
      group.firstElementChild;
    if (!active) return;
    const { top, bottom } = active.getBoundingClientRect();
    if (top < bounds.top || bottom > bounds.bottom)
      area.scrollTop += top - bounds.top - area.clientHeight / 2;
  }, [lesson, menu, open, keyword]);

  function record() {
    if (done.includes(lesson.id)) return;
    const next = [...done, lesson.id];
    mark(next);
    try {
      window.localStorage.setItem(progressKey, JSON.stringify(next));
    } catch {}
  }
  function navigate(selected: Lesson) {
    // 将目录和正文一起滚回页签下方，保留浏览器前进、后退的原生行为。
    search("");
    showMenu(false);
    expand(chapterOf(selected));
    requestAnimationFrame(() => {
      if (panel.current && panel.current.getBoundingClientRect().top < 115)
        window.scrollTo({ top: 0 });
    });
  }

  return (
    <section className="bs" ref={panel} aria-label="基础教学">
      <div className={"bs-sidebar" + (menu ? " is-open" : "")}>
        <div className="bs-sidehead">
          <h2>
            <BookOpen />
            基础教学
          </h2>
          <span title="已答对的实战判断">
            {done.length
              ? "答对 " + done.length + " / " + lessons.length
              : "共 " + lessons.length + " 讲"}
          </span>
          <button
            className="bs-toggle"
            aria-expanded={menu}
            aria-controls="bs-directory"
            onClick={() => showMenu(!menu)}
          >
            {menu ? <X /> : <List />}
            {menu ? "收起" : "目录"}
          </button>
        </div>
        <div className="bs-directory" id="bs-directory">
          <div className="bs-search">
            <Search />
            <input
              placeholder="搜索走位、骗打断、交章…"
              aria-label="搜索基础教学"
              type="text"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                if (list.current) list.current.scrollTop = 0;
              }}
            />
            {!!query && (
              <button aria-label="清空搜索" onClick={() => search("")}>
                <X />
              </button>
            )}
          </div>
          <nav ref={list} aria-label="课程目录">
            {keyword && (
              <div className="bs-result" role="status">
                {matches
                  ? "找到 " + matches + " 讲"
                  : "没有匹配的教学，换个关键词试试。"}
              </div>
            )}
            {results.map((c, i) => {
              if (!c.lessons.length) return null;
              const Icon = icons[i];
              const expanded = !!keyword || open === i;
              return (
                <div key={c.title} className="bs-unit">
                  {keyword ? (
                    <div className="bs-group">
                      <Icon />
                      {c.title}
                    </div>
                  ) : (
                    <button
                      className="bs-group"
                      aria-expanded={expanded}
                      aria-controls={"bs-unit-" + i}
                      onClick={() => expand(expanded ? null : i)}
                    >
                      <Icon />
                      {c.title}
                      <span>{c.lessons.length}</span>
                      <ChevronDown />
                    </button>
                  )}
                  <div hidden={!expanded} id={"bs-unit-" + i}>
                    {c.lessons.map((l) => (
                      <a
                        className="bs-item"
                        key={l.id}
                        href={link(l)}
                        onClick={() => navigate(l)}
                        aria-current={l === lesson ? "page" : undefined}
                      >
                        <span>{num(l)}</span>
                        {l.title}
                        {done.includes(l.id) ? (
                          <CircleCheck aria-label="已答对" />
                        ) : l === lesson ? (
                          <ChevronRight />
                        ) : null}
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>
      </div>
      <article key={lesson.id} className="bs-content">
        <div className="bs-meta">
          <span>第 {num(lesson)} 讲</span>
          <i />
          {chapters[current].title}
        </div>
        <h1>{lesson.title}</h1>
        <p className="bs-summary">{lesson.summary}</p>
        <Tactics id={lesson.id} />
        <ol className="bs-steps">
          {lesson.actions.map(([name, description], i) => (
            <li key={name}>
              <span>{i + 1}</span>
              <div>
                <h2>{name}</h2>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <section className="bs-drill">
          <h2>
            <Target />
            下一局练习
          </h2>
          <p>{lesson.practice}</p>
        </section>
        <Question lesson={lesson} onCorrect={record} />
        {lesson.id === "gear" && (
          <a className="bs-related" href="#talents">
            查看高分玩家的天赋和装备 <ArrowUpRight />
          </a>
        )}
        <footer className="bs-refs">
          <span>Skill Capped 公开参考</span>
          {lesson.refs.map((key) => (
            <a
              key={key}
              target="_blank"
              rel="noreferrer"
              href={references[key].url}
            >
              {references[key].title}
              <ArrowUpRight />
            </a>
          ))}
          <p>中文讲解、示意图和练习由竞技场研习社编写。</p>
        </footer>
        <nav className="bs-pager" aria-label="切换课程">
          {index > 0 && (
            <a
              href={link(lessons[index - 1])}
              onClick={() => navigate(lessons[index - 1])}
            >
              <ArrowLeft />
              <span>
                上一讲<b>{lessons[index - 1].title}</b>
              </span>
            </a>
          )}
          <a
            href={link(lessons[index + 1] ?? lessons[0])}
            onClick={() => navigate(lessons[index + 1] ?? lessons[0])}
          >
            <span>
              {index < lessons.length - 1 ? "下一讲" : "回到第一讲"}
              <b>{(lessons[index + 1] ?? lessons[0]).title}</b>
            </span>
            <ArrowRight />
          </a>
        </nav>
      </article>
    </section>
  );
}
