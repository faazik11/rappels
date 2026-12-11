"""Construit les données du Coran (mise en page de Médine, KFGQPC V4, 604 pages)
à partir des deux exports ouverts du Quranic Universal Library (QUL) :
  - les mots du script QPC V4 (glyphes de police par page)
  - la mise en page 15 lignes (base SQLite).
Usage : python3 build_quran.py words.json.zip layout.db.zip sortie/
"""
import json, os, sqlite3, sys, tempfile, zipfile

def unzip_one(path, exts):
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if n.lower().endswith(exts)]
        print("zip", path, "->", z.namelist()[:5])
        return z.read(names[0])

def pick(r, *names):
    for n in names:
        if n in r and r[n] not in (None, ""):
            return r[n]
    return None

words_raw = json.loads(unzip_one(sys.argv[1], (".json",)))
rows = list(words_raw.values()) if isinstance(words_raw, dict) else words_raw
print("mots:", len(rows), "exemple:", json.dumps(rows[0], ensure_ascii=False)[:300])
words = {}
for r in rows:
    wid = int(pick(r, "id", "word_index", "word_number_all", "word_id"))
    s, a, p = pick(r, "surah", "surah_number", "chapter_id"), pick(r, "ayah", "ayah_number", "verse_number"), pick(r, "word", "position", "word_number", "word_position")
    loc = r.get("location")
    if isinstance(loc, str) and loc.count(":") == 2:
        ls, la, lp = map(int, loc.split(":"))
        s, a, p = s or ls, a or la, p or lp
    text = "".join(str(pick(r, "text", "code_v4", "code_v2", "qpc_v4")).split())
    words[wid] = [text, int(s), int(a), int(p)]
last = {}
for t, s, a, p in words.values():
    last[(s, a)] = max(last.get((s, a), 0), p)

db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
db.write(unzip_one(sys.argv[2], (".db", ".sqlite", ".sqlite3"))); db.close()
con = sqlite3.connect(db.name); con.row_factory = sqlite3.Row
print("tables:", [x[0] for x in con.execute("select name from sqlite_master where type='table'")])
lay = [dict(x) for x in con.execute("select * from pages order by page_number, line_number")]
print("lignes:", len(lay), "exemple:", lay[:3])

out = sys.argv[3]; os.makedirs(os.path.join(out, "p"), exist_ok=True)
pages = {}
surah_page, ayah_count = {}, {}
for r in lay:
    pg, ln, ty = int(r["page_number"]), int(r["line_number"]), r["line_type"]
    centered = 1 if (str(r.get("is_centered")) in ("1", "True", "true") or ty != "ayah" or pg <= 2) else 0
    line = {"c": centered}
    if ty == "surah_name":
        line["t"] = "s"; line["s"] = int(r["surah_number"])
        surah_page.setdefault(line["s"], pg)
    elif ty == "basmallah":
        line["t"] = "b"
    elif ty == "ayah":
        line["t"] = "a"; ws = []
        for wid in range(int(r["first_word_id"]), int(r["last_word_id"]) + 1):
            t, s, a, p = words[wid]
            surah_page.setdefault(s, pg)
            ayah_count[s] = max(ayah_count.get(s, 0), a)
            ws.append([t, s, a, 1 if p == last[(s, a)] else 0])
        line["w"] = ws
    else:
        raise SystemExit("type de ligne inconnu: %r" % ty)
    pages.setdefault(pg, []).append(line)

assert len(pages) == 604, len(pages)
for pg, lines in pages.items():
    with open(os.path.join(out, "p", "%d.json" % pg), "w") as f:
        json.dump({"l": lines}, f, ensure_ascii=False, separators=(",", ":"))
surahs = [{"n": n, "p": surah_page[n], "a": ayah_count[n]} for n in range(1, 115)]
with open(os.path.join(out, "index.json"), "w") as f:
    json.dump({"pages": 604, "surahs": surahs}, f, separators=(",", ":"))
print("ok:", len(pages), "pages,", len(surahs), "sourates; débuts:", [(x["n"], x["p"]) for x in surahs[:5]], surahs[-1])
