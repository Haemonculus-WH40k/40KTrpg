"""Check both logical tables and actual cell positions in a v6.3 build.

Run with no arguments for the site, or pass a GBK project / extracted CHM
directory as the first argument. No browser, PDF or previous build is required.
"""
import re
import sys
from pathlib import Path

from lxml import html

from rt_tables import caption, check_grid, compact, rows, text


def check_rolls(table):
    rolls = []
    for tr in table.xpath("tbody/tr"):
        label = compact(text(tr[0])).replace("–", "-")
        bounds = [100 if v == "00" else int(v) for v in label.rstrip("+").split("-")]
        rolls.extend(range(bounds[0], (100 if label.endswith("+") else bounds[-1])+1))
    assert rolls == list(range(1, 101)), caption(table)


def check(folder, encoding):
    pages = {}
    count = lines = images = 0
    for file in sorted(folder.glob("*.html")):
        page = html.fromstring(file.read_text(encoding=encoding))
        images += len(page.xpath("//img"))
        if not page.xpath("//table"):
            continue
        pages[file.stem] = page
        ids = page.xpath("//@id")
        assert len(ids) == len(set(ids)), file
        for t in page.xpath("//table"):
            count += 1
            lines += len(t.xpath(".//tr"))
            check_grid(t, file.name)
            if "core-data-table" in t.classes:
                assert caption(t) and t.get("id"), file
            for tr in t.xpath("tbody/tr"):
                # Genuine optional prerequisites may be empty. A stripped page
                # margin or another table's title is never a valid first cell.
                assert text(tr[0]), (file, caption(t))
                assert not re.match(r"^(图)?表\d+[-–]\d+[:：]", compact(text(tr))), file
                assert len(tr) > 1 or tr[0].tag == "th", (file, text(tr))
            if "rt-native" in t.classes or "rt-armory-native" in t.classes:
                fields = [text(x) for x in t.xpath("thead/tr/th[2]/span")]
                assert fields, file
                for tr in t.xpath("tbody/tr[td]"):
                    assert tr.xpath("td/span/@data-field") == fields, (file, text(tr[0]))

    def get(page, number):
        return pages[f"core-bookmark{page}"].get_element_by_id(f"rt-table-{number}")

    # A CSS-only change or moving the continuation into a second table must fail.
    assert len(pages["core-bookmark7"].xpath("//table")) == 1
    profit = rows(get(7, "1-5"))
    assert profit[0] == ["骰子结果", "利润因子", "舰船点数", "举例"]
    assert [r[0] for r in profit[1:]] == ["1", "2-3", "4-7", "8-9", "10"]
    for i, row in enumerate(profit[1:]):
        assert row[1:3] == [str(60 - 10*i), str(30 + 10*i)] and row[3]
    for number, width in (("5-1", 5), ("5-2", 6)):
        t = get(31, number)
        a, b = t.xpath("thead/tr")
        assert a[0].get("rowspan") == "2" and text(a[0]) == "稀有度"
        assert int(a[1].get("colspan")) == len(b) == width-1
        body = t.xpath("tbody/tr")
        assert len(body) == 11 and all(len(r) == width and all(map(text,r)) for r in body)
    assert rows(get(31, "5-2"))[:2] == [
        ["稀有度","人口规模"], ["一千万+","<一千万","<一百万","<十万","<一万"]]
    for page, number in ((35, "5-5"), (45, "6-2"), (45, "6-3")):
        check_rolls(get(page, number))
    for num in range(11, 27):
        body = get(111, f"9-{num}").xpath("tbody/tr")
        assert len(body) == 10 and [text(r[0]).rstrip("+") for r in body] == list(map(str, range(1,11)))
    for chapter, last in ((6,15), (7,4), (8,14), (9,42), (10,8)):
        prefix = f"rt-table-{chapter}-"
        found = [int(k[len(prefix):]) for s,d in pages.items() if s.startswith("core-")
                 for k in d.xpath("//table/@id") if k.startswith(prefix)]
        assert sorted(found) == list(range(1, last+1)), chapter
    for n in range(14,22):
        assert len(pages[f"core-bookmark{n}"].xpath("//table")) == 9
    for stem, size in (("0018",8), ("0024",15)):
        t, = pages["topic002-tau"+stem].xpath("//table")
        assert len(t.xpath("tbody/tr")) == size
        assert len(t.xpath("thead//th[not(span)]|thead//span")) == 11
    assert count > 300, folder
    print(f"OK · {len(pages)} pages with tables · {count} tables · {lines} rows · {images} images")


if __name__ == "__main__":
    if len(sys.argv)>1:
        check(Path(sys.argv[1]), "gbk")
    else:
        check(Path(__file__).resolve().parents[1]/"roguetrader"/"content", "utf-8")
