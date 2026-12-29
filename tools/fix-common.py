#!/usr/bin/env python3
"""Единый прогон общих правок по всем HTML-страницам.

Зачем: раньше шапка/подвал/модалки были скопированы на 459 страниц,
и любая общая правка требовала править 459 файлов вручную.
Этот скрипт делает общие правки в одном месте:

1. Убирает ручное версионирование CSS (?v=3) — кэш теперь в .htaccess.
2. Заменяет инлайн-стили style="" на классы из assets/css/style.css.
3. Убирает eager-подключение catalog-data.js (641 КБ) и works-data.js
   со всех страниц, кроме catalog/ и raboty/ — там данные грузятся
   лениво из assets/js/app.js (ensureCatalog/ensureWorks).

Запуск:  python3 tools/fix-common.py
Идемпотентен: повторный запуск ничего не меняет.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# style="" -> классы в style.css (раздел «Утилиты вместо инлайн-стилей»)
STYLE_TO_CLASS = {
    "font-weight:700;margin-top:16px": "quiz-q",
    "color:var(--muted);font-size:14px": "form-note",
    "font-size:13.5px;max-width:34ch": "footer-desc",
    "font-size:13px;color:var(--gold);font-weight:700": "quick-meta",
    "font-size:34px;margin-bottom:8px": "modal-title",
    "margin-top:18px;font-size:13px;color:var(--muted)": "modal-note",
    "margin-top:6px": "mt-6",
    "font-size:34px;margin-bottom:20px": "compare-title",
    "display:grid;grid-template-columns:repeat(3,1fr);gap:16px": "compare-grid",
    "margin-bottom:20px": "mb-20",
    "font-size:13px;color:var(--muted)": "model-note",
    "color:var(--gold-light)": "eyebrow--light",
    "text-align:center;margin-top:30px": "center-cta",
    "text-align:center;margin-top:34px": "center-cta--lg",
    "padding:14px 18px;border-bottom:1px solid #ded7ca": "spec-cell",
    "padding:14px 18px;border-bottom:1px solid #ded7ca;text-align:right;font-weight:700": "spec-cell spec-cell--right",
    "margin-top:28px;display:flex;gap:12px;flex-wrap:wrap": "actions-row mt-28",
    "margin-top:26px;display:flex;gap:12px;flex-wrap:wrap": "actions-row mt-26",
    "font-size:clamp(24px,2.4vw,34px);margin:0": "catalog-bar__title",
    "border:0;background:none": "link-arrow--reset",
    "color:var(--muted);margin:10px 0 18px": "empty-note",
    "width:100%;border-collapse:collapse;background:#fffefa;border:1px solid #ded7ca": "price-table",
    "color:var(--muted)": "muted",
    "margin-top:26px": "mt-26",
}

# Страницы, где данные нужны сразу (остальным — ленивая загрузка в app.js)
KEEP_CATALOG_DATA = {"catalog/index.html"}
KEEP_WORKS_DATA = {"raboty/index.html"}


def fix_html(path: pathlib.Path) -> tuple[bool, list[str]]:
    text = path.read_text(encoding="utf-8")
    orig = text
    notes = []
    rel = str(path.relative_to(ROOT))

    # 1. ?v=3 у CSS
    text, n = re.subn(r"(style\.css)\?v=\d+", r"\1", text)
    if n:
        notes.append(f"css ?v=: {n}")

    # 2. Инлайн-стили -> классы (по тегам, чтобы не плодить class="")
    unknown = set()
    inline_count = 0

    def cls_for(style: str) -> str:
        style = style.strip()
        if style not in STYLE_TO_CLASS:
            unknown.add(style)
            return style
        return STYLE_TO_CLASS[style]

    def fix_tag(m: re.Match) -> str:
        nonlocal inline_count
        tag = m.group(0)
        sm = re.search(r'\sstyle="([^"]*)"', tag)
        if not sm:
            return tag
        inline_count += 1
        new_cls = cls_for(sm.group(1))
        tag = tag[: sm.start()] + tag[sm.end() :]
        cm = re.search(r'class="([^"]*)"', tag)
        if cm:
            tag = tag[: cm.start()] + f'class="{cm.group(1)} {new_cls}"' + tag[cm.end() :]
        else:
            # вставляем class сразу после имени тега
            tag = re.sub(r"^(<\s*[a-zA-Z][^\s/>]*)", rf'\1 class="{new_cls}"', tag, count=1)
        return tag

    text = re.sub(r"<[^>]+>", fix_tag, text)
    if inline_count:
        notes.append(f"inline->class: {inline_count}")
    if unknown:
        notes.append(f"UNKNOWN style (не заменён): {sorted(unknown)}")

    # 2b. Ремонт дублей class="" (следы старого прогона): class="A" ... class="B" -> class="A B"
    def merge_dup_class(m: re.Match) -> str:
        return f'class="{m.group(1)} {m.group(3)}"{m.group(2)}'

    text, ndup = re.subn(
        r'class="([^"]*)"((?:(?!class=")[^>])*)class="([^"]*)"',
        merge_dup_class,
        text,
    )
    if ndup:
        notes.append(f"dup class merged: {ndup}")

    # 3. Script-теги данных
    lines = text.splitlines(keepends=True)
    out = []
    removed = []
    for line in lines:
        if "catalog-data.js" in line and rel not in KEEP_CATALOG_DATA:
            removed.append("catalog-data.js")
            continue
        if "works-data.js" in line and rel not in KEEP_WORKS_DATA:
            removed.append("works-data.js")
            continue
        out.append(line)
    text = "".join(out)
    if removed:
        notes.append(f"script removed: {', '.join(sorted(set(removed)))}")

    if text != orig:
        path.write_text(text, encoding="utf-8")
        return True, notes
    return False, notes


def main() -> int:
    pages = sorted(ROOT.rglob("*.html"))
    pages = [p for p in pages if ".git" not in p.parts]
    changed = 0
    for p in pages:
        ok, notes = fix_html(p)
        if ok:
            changed += 1
            print(f"{p.relative_to(ROOT)}: {'; '.join(notes)}")
    print(f"\nГотово: изменено файлов: {changed} из {len(pages)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
