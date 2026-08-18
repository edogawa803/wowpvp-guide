# -*- coding: utf-8 -*-
"""批量反查第二批【】词条的 12.1 spell ID。
复用 resolve-missing-spells.py 的 find/score_candidate/phase1。
外层按词条并行（4 线程），结果增量写入 data/spell-ids-resolved.json。"""
import importlib.util, json, os, threading, time
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location(
    "rms", os.path.join(ROOT, "scripts", "resolve-missing-spells.py"))
rms = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rms)

_lock = threading.Lock()
out_path = os.path.join(ROOT, "data", "spell-ids-resolved.json")


def resolve_term(name, q):
    """反查单个词条。返回 (name, entry)。"""
    try:
        rows = rms.find("spellname", "Name_lang", q)
    except Exception as e:
        return name, {"id": None, "candidates": [], "error": str(e)}
    cands = [r["ID"] for r in rows if r.get("Name_lang") == q]
    if not cands:
        return name, {"id": None, "candidates": [], "query": q}
    p1 = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        for r in ex.map(rms.phase1, cands[:60]):
            p1.append(r)
    finalists = [c for c in p1 if c["class_scaling"]]
    if not finalists:
        finalists = sorted(p1, key=lambda c: (-c["n_eff"], -c["id"]))[:5]
    scored = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = {ex.submit(rms.score_candidate, c["id"]): c["id"] for c in finalists[:8]}
        for fut in as_completed(futs):
            try:
                s, info = fut.result()
                scored.append({"id": futs[fut], "score": s, **info})
            except Exception:
                pass
    scored.sort(key=lambda c: (-c["score"], -c["id"]))
    if scored:
        return name, {"id": scored[0]["id"], "candidates": scored[:5], "query": q}
    return name, {"id": None, "candidates": [], "query": q}


def main():
    cfg = json.load(open(os.path.join(ROOT, ".tmp_batch2.json"), encoding="utf-8"))
    targets = {t: t for t in cfg["resolve"]}          # 词条 -> 查询名
    for k, v in cfg["alias"].items():                 # 别名 -> 官方名
        targets.setdefault(v, v)                      # 官方名本身也缺，需解析
    result = {}
    if os.path.exists(out_path):
        result = json.load(open(out_path, encoding="utf-8"))
    todo = [(k, q) for k, q in targets.items()
            if not (k in result and result[k].get("id"))]
    print(f"待解析 {len(todo)} / 总 {len(targets)}", flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(resolve_term, k, q): k for k, q in todo}
        for fut in as_completed(futs):
            k, entry = fut.result()
            with _lock:
                result[k] = entry
                json.dump(result, open(out_path, "w", encoding="utf-8"),
                          ensure_ascii=False, indent=1)
            done += 1
            print(f"[{done}/{len(todo)}] {k}: id={entry.get('id')} "
                  f"{(entry.get('candidates') or [{}])[0].get('desc','')[:40]}", flush=True)


if __name__ == "__main__":
    main()
