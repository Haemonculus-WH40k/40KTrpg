"""Restore the paragraph and table structure of the older DW reference pages."""
from lxml import etree as ET


def _join_lines(lines):
    """Join hard-wrapped Chinese text while retaining spacing around PR."""
    result = ''
    for line in lines:
        text = line.strip()
        if result and (result.endswith(' PR') or text.startswith('PR ')):
            result += ' '
        result += text
    return result


def _unwrap(first, breaks=()):
    """Keep the leading <strong> labels and consume only plain continuations."""
    lines = [(first[-1].tail if len(first) else first.text) or '']
    line = first.getnext()
    while line is not None and line.tag == 'p' and not len(line):
        text = line.text_content()
        if text.startswith(breaks):
            break
        lines.append(text)
        line.drop_tree()
        line = first.getnext()
    if len(first):
        first[-1].tail = _join_lines(lines)
    else:
        first.text = _join_lines(lines)


def _restore_pr_table(header, bands):
    # The original flattened table has two plain headings followed by
    # alternating bold PR bands and one or more plain lines of results.
    table = ET.Element('table')
    head = ET.SubElement(ET.SubElement(table, 'thead'), 'tr')
    body = ET.SubElement(table, 'tbody')
    header.addprevious(table)
    cursor = header
    for label in ('PR', '结果'):
        assert cursor.text_content().strip() == label
        ET.SubElement(head, 'th').text = label
        cursor = cursor.getnext()
    for band in bands:
        assert cursor.text_content().strip() == band
        row = ET.SubElement(body, 'tr')
        ET.SubElement(row, 'td').text = band
        cursor = cursor.getnext()
        lines = []
        while cursor is not None and cursor.tag == 'p' and not len(cursor):
            lines.append(cursor.text_content())
            cursor = cursor.getnext()
        assert lines
        ET.SubElement(row, 'td').text = _join_lines(lines)
    assert cursor is not None and cursor.tag == 'h3'
    while table.getnext() is not cursor:
        table.getnext().drop_tree()


def fix_legacy_flow(file, doc):
    """Run after legacy_groups has promoted section headings in the old body."""
    if file == 'topic024-h0015.html':
        # Stray list separator between the last complete sentence and navigation.
        for mark in doc.xpath('./p[last()][normalize-space(.)="、"]'):
            mark.drop_tree()
    elif file == 'topic032.html':
        for p in doc.xpath('./p[starts-with(., "在一个任务开始前") or starts-with(., "效果：")]'):
            _unwrap(p, ('小队模式',))
    elif file == 'topic035.html':
        headers = doc.xpath('./p[normalize-space(.)="PR"]')
        assert len(headers) == 2
        _restore_pr_table(headers[0], ('1-3', '4-6', '7-8', '9+'))
        _restore_pr_table(headers[1], ('1-3', '4-5', '6-7', '8+'))
        # Preserve paragraph breaks within the two longer divination entries.
        starts = ('改进掩体', '描述：', '在这之后，', '关于所有类型的占卜', '灵能者只能在一个对象')
        for p in doc.xpath('./p'):
            if p.text_content().startswith(starts):
                _unwrap(p, starts)
