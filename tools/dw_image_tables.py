"""Transcribe the remaining 12 English rule grids from the v2.0 Deathwatch CHM."""
from pathlib import Path

from lxml import html
from lxml.etree import SubElement


def names(caption, entries):
    return caption, ("1d10 Result", "Name"), list(enumerate(entries.split(), 1))


def powers(caption, entries):
    return caption, ("Power", "XP Cost", "Prerequisites"), entries


def requisition(caption, entries):
    return caption, ("Asset", "Requisition Cost", "Renown"), entries


# Keys are the actual CHM image paths. Page references below are one-based PDF
# page indices, including the front cover. Each image is checked against its book.
TABLES = {
    # First Founding p. 100 supplies the missing column labels. Only this weapon
    # is in the Chinese chapter, so identify the excerpt rather than adding rows.
    "topic008.media/image-0001.png": (
        "Table 4-2: Melee Weapons · Duelling Tulwar",
        ("Name", "Class", "Dmg", "Pen", "Special", "Wt", "Req", "Renown"),
        [("Duelling Tulwar", "Melee", "1d10+2 R", 0, "Balanced, Primitive", 2, 5, "—")],
    ),
    # Honour the Chapter pp. 71, 74, 79, 82, 47, 49, 66 respectively.
    "topic012.media/image-0001.png": names(
        "Table 1–26: Howling Griffons Names",
        "Torleno Holmand Lucena Tibero Jilantis Armanos Regenus Tenparo Darianus Palatis",
    ),
    "topic012.media/image-0002.png": powers("Table 1–28: Howling Griffons Psychic Powers", [
        ("Blood Oath", 500, "–"),
        ("Griffon’s Howl", 1500, "–"),
        ("Periclitor’s Bane", 1500, "WP 40+"),
    ]),
    "topic013.media/image-0001.png": names(
        "Table 1–30: Novamarines Names",
        "Tarlock Baeror Hadarr Karnek Ulroar Waenor Kaidan Dranar Kabroc Besner",
    ),
    "topic013.media/image-0002.png": powers("Table 1–32: Novamarines Psychic Powers", [
        ("Ancestral Strength", 1500, "WP 40+"),
        ("Sky-sight", 1000, "–"),
        ("Vulnerability", 1500, "WP 40+"),
    ]),
    "topic014.media/image-0001.png": names(
        "Table 1–14: Marines Errant Names",
        "Tulius Falinae Euranius Cladus Nacran Ludnae Persnus Haeron Odyerus Ferrae",
    ),
    "topic014.media/image-0002.png": powers("Table 1–16: Marines Errant Psychic Powers", [
        ("Darkness Gate", 1500, "Per 40+"),
        ("Shadows in the Stars", 1000, "—"),
        ("Void Hammer", 2000, "WP 40+"),
    ]),
    "topic017.media/image-0001.png": powers("Table 1–24: Crimson Fists Psychic Powers", [
        ("Bloody Fist", 1500, "WP 45+"),
        ("Enduring Duty", 1000, "–"),
        ("Hammer of Man", 1500, "WP 35+"),
    ]),
    # Rites of Battle pp. 214, 217, 220, 222.
    "topic022.media/image-0001.png": requisition("Table 5–3: Imperial Navy Assets", [
        ("Aquila Lander", 10, "—"),
        ("Close Air Support", 20, "Respected"),
        ("High Altitude Bombing Run", 30, "Respected"),
        ("Lance Strike", 80, "Distinguished"),
        ("Naval Tactical Liaison", 20, "Distinguished"),
        ("Orbital Insertion/Extraction", 15, "—"),
        ("Orbital Surveillance", 15, "—"),
        ("Torpedo Strike", 50, "Distinguished"),
        ("Void Rapid Relocation", 50, "Distinguished"),
        ("Vox Transmission Net", 15, "—"),
    ]),
    "topic022.media/image-0002.png": requisition("Table 5–4: Imperial Guard Assets", [
        ("Close Artillery Support", 40, "—"),
        ("Commissar Cohort", 30, "Distinguished"),
        ("Heavy Weapons Company", 40, "—"),
        ("Imperial Guard Armour Support", 60, "Distinguished"),
        ("Imperial Guard Armoured Transport", 30, "—"),
        ("Imperial Guard Sappers", 30, "Respected"),
        ("Imperial Guard Scout Section", 20, "Respected"),
        ("Reserve Company", 15, "—"),
        ("Sanctioned Psykers", 20, "Respected"),
        ("Superheavy Armour Support", 80, "Famed"),
    ]),
    "topic022.media/image-0003.png": requisition("Table 5–5: Inquisitorial Assets", [
        ("Anything and Everything", "Varies (see entry)", "Varies (see entry)"),
        ("Arcane Weaponry", 15, "Respected"),
        ("Effective Interrogation", 10, "—"),
        ("Eyes and Ears", 20, "—"),
        ("Inquisitorial Involvement", 40, "Distinguished"),
        ("‘In the Name of the God-Emperor...’", 50, "Famed"),
        ("Mind Cleansing", 20, "Respected"),
        ("Primaris Psyker", 40, "Respected"),
        ("Sequestered Temple Assassin", 80, "Famed"),
        ("Thorne Agent Cell", 60, "—"),  # Table spells it Thorne, prose spells it Throne.
    ]),
    "topic022.media/image-0004.png": requisition("Table 5–6: Adeptus Astartes Assets", [
        ("Assault Strike Force", 50, "—"),
        ("Astartes Armour Support", 60, "Distinguished"),
        ("Astartes Armoured Transport", 40, "—"),
        ("Astartes Siege Breakers", 40, "Respected"),
        ("Lore of the Librarium", 30, "Distinguished"),
        ("Sniper Scouts", 40, "Respected"),
        ("Tactical Fire Support", 50, "—"),
        ("Thunderhawk Gunship", 80, "Famed"),
        ("Whirlwind Barrage", 50, "Respected"),
    ]),
}


def restore_tables(file, doc, assets, old):
    """Replace only the named grids, preserving siblings, inline text and IDs."""
    prefix = Path(file).stem + ".media/"
    for image in doc.xpath(".//img[@src]"):
        src = image.get("src")
        if src not in TABLES or not src.startswith(prefix):
            continue
        name = src.replace(".media/", "-")
        assets[name] = old / src
        caption, headers, rows = TABLES[src]
        table = html.Element("table", lang="en")
        SubElement(table, "caption").text = caption
        head = SubElement(SubElement(table, "thead"), "tr")
        for label in headers:
            SubElement(head, "th", scope="col").text = label
        body = SubElement(table, "tbody")
        for values in rows:
            if len(values) != len(headers):
                raise ValueError((src, values))
            row = SubElement(body, "tr")
            for value in values:
                SubElement(row, "td").text = str(value)
        proof = html.Element("p", {"class": "proof"})
        SubElement(proof, "a", href=name).text = "查看原表图"
        parent = image.getparent()
        if parent.tag == "p":
            parent.tag = "div"  # Tables cannot nest in paragraphs.
        proof.tail = image.tail
        parent.replace(image, table)
        table.addnext(proof)
