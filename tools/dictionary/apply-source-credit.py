# Replaces the "not yet reviewed" labels with a plain source credit. Every edit must match exactly once.
import re, sys
MID = chr(0xB7)
def edit(path, old, new, count=1):
    s = open(path, encoding="utf8").read()
    n = s.count(old)
    if n != count:
        sys.exit("FAIL %s: expected %d match, found %d for: %s" % (path, count, n, old[:70]))
    open(path, "w", encoding="utf8").write(s.replace(old, new))
    print("ok", path)

# 1. French card
edit("features/dictionary-card.mjs",
  r"""'<span class="fi-tag">' + (item.importedStatus === "curated-draft" ? "Brouillon \u00b7 \u00e0 faire relire par un francophone" : "Entr\u00e9e import\u00e9e \u00b7 pas encore relue") + '</span><p style="font-size:.85em">Sources : <a href="https://en.wiktionary.org/wiki/' + encodeURIComponent(String(item.word || d.word)) + '?action=history" """,
  r"""'<p style="font-size:.85em">Sources : <a href="https://en.wiktionary.org/wiki/' + encodeURIComponent(String(item.word || d.word)) + '" """)
edit("features/dictionary-card.mjs",
  r"""'?action=history" target="_blank" rel="noopener noreferrer">Wiktionnaire</a> (CC BY-SA 3.0)</p></section>'""",
  r"""'" target="_blank" rel="noopener noreferrer">Wiktionnaire</a> (CC BY-SA 3.0) \u00b7 <a href="https://fr.wiktionary.org/wiki/' + encodeURIComponent(String(item.word || d.word)) + '?action=history" target="_blank" rel="noopener noreferrer">auteurs</a></p></section>'""")

# 2. Detail views (English and French)
p = "features/dictionary-rich-view.mjs"
lines = open(p, encoding="utf8").read().split("\n")
en_new = r"""    toggle + '<span class="fi-tag">Source: <a href="https://en.wiktionary.org/wiki/' + encodeURIComponent(word) + '" target="_blank" rel="noopener noreferrer">Wiktionary</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>) \u00b7 <a href="https://en.wiktionary.org/wiki/' + encodeURIComponent(word) + '?action=history" target="_blank" rel="noopener noreferrer">authors</a> \u00b7 shared under the same licence</span></div>';"""
fr_new = r"""    toggle + '<span class="fi-tag">Source : <a href="https://fr.wiktionary.org/wiki/' + encodeURIComponent(word) + '" target="_blank" rel="noopener noreferrer">Wiktionnaire</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/deed.fr" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>) \u00b7 <a href="https://fr.wiktionary.org/wiki/' + encodeURIComponent(word) + '?action=history" target="_blank" rel="noopener noreferrer">auteurs</a> \u00b7 partag\u00e9 sous la m\u00eame licence</span></div>';"""
hits = [i for i, l in enumerate(lines) if l.startswith("""    toggle + '<span class="fi-tag">Source""")]
if len(hits) != 2: sys.exit("FAIL rich view: expected 2 source lines, found %d" % len(hits))
for i in hits:
    if "not yet reviewed" in lines[i]: lines[i] = en_new
    elif "pas encore relu" in lines[i]: lines[i] = fr_new
    else: sys.exit("FAIL rich view: unknown source line")
open(p, "w", encoding="utf8").write("\n".join(lines)); print("ok", p)

# 3. English fallback card (legacy renderer)
edit("features/french-intelligence-compat.mjs",
  '(item.importedStatus==="curated-draft"?"Curated draft ' + MID + ' needs French-speaker review":"Imported entry ' + MID + ' not yet reviewed")',
  '"Imported from Wiktionary (CC BY-SA 4.0)"')

# 4. Credits text
edit("index.html", ", and marked as imported and not yet reviewed.", ", and marked as imported.")

# 5. Tests now check the source credit instead of a review label
old_re = r"/(?:Brouillon \u00b7 \u00e0 faire relire par un francophone|Curated draft " + MID + " needs French-speaker review)/"
edit("scripts/check-dictionary-stage-a.mjs", "assert.match(html," + old_re + ',word+" displays review status");',
     r'assert.match(html,/Imported from Wiktionary \(CC BY-SA 4\.0\)/,word+" displays source credit");')
edit("scripts/check-dictionary-stage-a.mjs", "assert.match(html," + old_re + ',word+" renders only the generic curated-draft notice");',
     r'assert.match(html,/Imported from Wiktionary \(CC BY-SA 4\.0\)/,word+" renders only the generic source credit");')
edit("scripts/check-dictionary-stage-a.browser.mjs",
     r'''if(status==="curated-draft")assert.match(text,/(?:Brouillon \u00b7 \u00e0 faire relire par un francophone|Curated draft ''' + MID + r''' needs French-speaker review)/);''' + "\n"
     r'''      else assert.match(text,/(?:Entr\u00e9e import\u00e9e \u00b7 pas encore relue|Imported entry ''' + MID + r''' not yet reviewed)/);''',
     r'''assert.match(text,/Sources? ?:/);assert.doesNotMatch(text,/pas encore relu|not yet reviewed|francophone|needs French-speaker/i,profile.name+" shows no review label for "+word+" ("+status+")");''')

# 6. Cache version
edit("sw.js", 'const V="fa-v43"', 'const V="fa-v44"')
print("ALL EDITS APPLIED")
