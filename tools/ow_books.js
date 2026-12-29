(function () {
    function el(id) { return document.getElementById(id); }
    function add(parent, tag, value) {
        var node = document.createElement(tag);
        if (value) node.appendChild(document.createTextNode(value));
        parent.appendChild(node);
        return node;
    }
    window.look = function (text) {
        el("q").value = text;
        return queryBook();
    };
    window.queryBook = function () {
        var words = el("q").value.toLowerCase().replace(/^\s+|\s+$/g, "");
        var out = el("result"), msg = el("summary"), allow = el("gm").checked;
        out.innerHTML = "";
        msg.innerHTML = "";
        if (!words) return false;
        var terms = words.split(/\s+/), matches = [], i, j, d, text, pos, item, snippet, sum;
        for (i = 0; i < SEARCH_DOCS.length; i++) {
            d = SEARCH_DOCS[i];
            if (!allow && /^pages\/b0[34]_/.test(d[0])) continue;
            text = (d[1] + " " + d[3]).toLowerCase();
            sum = 0;
            for (j = 0; j < terms.length; j++) {
                pos = text.indexOf(terms[j]);
                if (pos < 0) break;
                if (pos < d[1].length) sum++;
            }
            if (j === terms.length) matches.push([i, sum]);
        }
        matches.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
        msg.appendChild(document.createTextNode("共 " + matches.length + " 项" + (matches.length > 100 ? "，显示前 100 项。可增加检索词缩小范围。" : "")));
        for (i = 0; i < Math.min(100, matches.length); i++) {
            d = SEARCH_DOCS[matches[i][0]];
            item = add(out, "div"); item.className = "snippet";
            add(item, "a", d[2] + " · " + d[1]).href = d[0];
            text = d[3].replace(/\s+/g, " ");
            pos = text.toLowerCase().indexOf(terms[0]);
            snippet = add(item, "p");
            if (pos < 0) {
                snippet.appendChild(document.createTextNode(text.slice(0, 130)));
            } else {
                snippet.appendChild(document.createTextNode((pos > 35 ? "…" : "") + text.slice(Math.max(0, pos - 35), pos)));
                add(snippet, "mark", text.substr(pos, terms[0].length));
                snippet.appendChild(document.createTextNode(text.slice(pos + terms[0].length, pos + 95) + (text.length > pos + 95 ? "…" : "")));
            }
        }
        return false;
    };
}());
