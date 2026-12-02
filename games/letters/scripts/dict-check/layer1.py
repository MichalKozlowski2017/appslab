"""
Dictionary check, layer 1 (no models): Morfeusz 2 (SGJP morphology) and wordfreq on the hand-made lists.

    python3.12 -m venv assets-raw/letters/py
    assets-raw/letters/py/bin/pip install morfeusz2 wordfreq
    assets-raw/letters/py/bin/python games/letters/scripts/dict-check/layer1.py [--plurals]

Reports (assets-raw/letters/dict-check/layer1.json and .md), never edits the lists:
- unknown: a word Morfeusz does not know (a typo, or a rare or foreign word worth a look),
- bad-plural: an automatic plural of the builder that is not a plural form (with Morfeusz's form),
- missing-plural: the real plural is not accepted yet,
- tier: the word is rare in texts but tier 3, or common in texts but tier 1 (a hint: frequency is not fame).
Tools: Morfeusz 2 with SGJP (http://morfeusz.sgjp.pl/doc/license/), wordfreq (Apache 2.0, data CC BY-SA 4.0).
"""

import json
import sys
from pathlib import Path

import morfeusz2
from wordfreq import zipf_frequency

GAME = Path(__file__).resolve().parents[2]
OUT = GAME.parent.parent / 'assets-raw' / 'letters' / 'dict-check'
LISTS = {
    'animal': ('animals.json', True),
    'plant': ('plants.json', True),
    'fruitveg': ('fruit-veg.json', True),
    'carbrand': ('car-brands.json', False),
    'job': ('jobs.json', False),
    'sport': ('sports.json', False),
    'dish': ('dishes.json', False),
}
# Brands are proper names: Morfeusz and text frequency say little about them.
NO_MORPHOLOGY = {'carbrand'}
RARE_FOR_TIER_3 = 1.5
COMMON_FOR_TIER_1 = 3.5

morf = morfeusz2.Morfeusz()


def analyses(word: str):
    """Interpretations of one word: (lemma without the homonym mark, tag)."""
    return [(a[2][1].split(':')[0], a[2][2]) for a in morf.analyse(word) if a[0] == 0 and a[1] == 1]


def known(word: str) -> bool:
    found = analyses(word) or analyses(word.lower())
    return any(tag != 'ign' for _, tag in found)


def gender_of(tag: str) -> list[str]:
    return tag.split(':')[3].split('.') if tag.count(':') >= 3 else []


def noun_plural(lemma: str, genders: set[str]) -> str | None:
    """Plural nominative of a noun in the given genders, things before persons ("psy", not "psowie")."""
    forms = [g for g in morf.generate(lemma) if g[2].startswith('subst:pl:nom') and set(gender_of(g[2])) & genders]
    forms.sort(key=lambda g: 'm1' in gender_of(g[2]))
    return forms[0][0] if forms else None


def plural_nominative(phrase: str) -> str | None:
    """
    The plural of a noun phrase ("świnka morska" -> "świnki morskie", "malina moroszka" -> "maliny moroszki"), or
    None when Morfeusz cannot tell. Adjectives agree with the head noun, a second noun in the nominative (apposition)
    takes its own plural, a genitive ("wąż Eskulapa") stays.
    """
    words = phrase.split(' ')
    readings = [analyses(w) for w in words]
    if any(not any(t != 'ign' for _, t in r) for r in readings):
        return None  # a foreign word ("bok choy"): no guess
    nouns = [i for i, r in enumerate(readings) if any(t.startswith('subst:sg:nom') for _, t in r)]
    if not nouns:
        return None
    # The head: the first noun that cannot be an adjective ("czarna wdowa": wdowa, not the noun "czarna").
    head = next((i for i in nouns if not any(t.startswith('adj:sg:nom') for _, t in readings[i])), nouns[0])
    out = []
    head_genders: set[str] = set()
    for i in [head] + [i for i in range(len(words)) if i != head]:
        r = readings[i]
        sg = [(l, t) for l, t in r if t.startswith('subst:sg:nom')]
        adj = next(((l, t) for l, t in r if t.startswith('adj:sg:nom')), None)
        if i == head or (sg and not adj):
            lemma = sg[0][0]
            genders = {g for l, t in sg if l == lemma for g in gender_of(t)}
            genders = genders - {'m1'} or genders  # a thing and a person ("kot", "baran"): the list means the thing
            if i == head:
                head_genders = genders
            form = noun_plural(lemma, genders) or (None if i == head else words[i])
            if form is None:
                return None
        elif adj:
            forms = [g[0] for g in morf.generate(adj[0])
                     if g[2].startswith('adj:pl:nom') and g[2].endswith(':pos') and set(gender_of(g[2])) & head_genders]
            if not forms:
                return None
            form = forms[0]
        else:
            form = words[i]  # a genitive or an indeclinable word: it stays
        out.append((i, form))
    return ' '.join(f for _, f in sorted(out))


def plural_word(word: str) -> bool:
    """A word of a plural phrase: a known plural noun or adjective, or a word that does not inflect."""
    found = analyses(word.lower())
    if not any(t != 'ign' for _, t in found):
        return False
    inflects = [t for _, t in found if t.startswith(('subst', 'adj'))]
    return not inflects or any(':pl:' in t for t in inflects)


def write_plurals() -> None:
    """data/plurals.json: the plural of every spelling in the lists that take plurals, for scripts/build-dict.ts."""
    plurals = {}
    for category, (file, takes) in LISTS.items():
        if not takes:
            continue
        data = json.loads((GAME / 'data' / file).read_text('utf8'))
        for tier in ('3', '2', '1'):
            for line in data.get(tier, []):
                for spelling in line.split('|'):
                    real = plural_nominative(spelling.lower())
                    if real and real != spelling.lower():
                        plurals[spelling.lower()] = real
    out = {'note': 'Plurals of the hand-made lists from Morfeusz 2 (SGJP), written by scripts/dict-check/layer1.py --plurals.'}
    out.update(dict(sorted(plurals.items())))
    (GAME / 'data' / 'plurals.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', 'utf8')
    print(f'plurals.json: {len(plurals)} plurals')


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    findings = []
    for category, (file, plurals) in LISTS.items():
        data = json.loads((GAME / 'data' / file).read_text('utf8'))
        built = {e['n'].lower(): e for e in json.loads((GAME / 'public' / 'dict' / f'{category}.json').read_text('utf8'))}
        for tier in ('3', '2', '1'):
            for line in data.get(tier, []):
                name, *aliases = line.split('|')
                add = lambda kind, note: findings.append({'category': category, 'tier': int(tier), 'entry': line, 'kind': kind, 'note': note})
                if category not in NO_MORPHOLOGY:
                    for w in {w for s in [name, *aliases] for w in s.split(' ')}:
                        if not known(w):
                            add('unknown', w)
                    freq = zipf_frequency(name, 'pl')
                    if tier == '3' and freq < RARE_FOR_TIER_3:
                        add('tier', f'rare in texts (zipf {freq:.1f}) for tier 3')
                    if tier == '1' and freq >= COMMON_FOR_TIER_1:
                        add('tier', f'common in texts (zipf {freq:.1f}) for tier 1')
                if not plurals:
                    continue
                entry = built.get(name.lower())
                accepted = {s.lower() for s in [name, *aliases, *((entry or {}).get('a') or [])]}
                hand = {s.lower() for s in [name, *aliases]}
                for auto in sorted(accepted - hand):
                    if not all(plural_word(w) for w in auto.split(' ')):
                        add('bad-plural', f'{auto} (Morfeusz: {plural_nominative(name) or "?"})')
                real = plural_nominative(name)
                if real and real.lower() not in accepted:
                    add('missing-plural', real)
        print(f'{category}: done', file=sys.stderr)
    (OUT / 'layer1.json').write_text(json.dumps(findings, ensure_ascii=False, indent=1), 'utf8')
    lines = ['# Dictionary check, layer 1 (Morfeusz 2, wordfreq)', '']
    for kind in ('unknown', 'bad-plural', 'missing-plural', 'tier'):
        rows = [f for f in findings if f['kind'] == kind]
        lines += [f'## {kind} ({len(rows)})', ''] + [f"- {f['category']} [{f['tier']}] {f['entry']}: {f['note']}" for f in rows] + ['']
    (OUT / 'layer1.md').write_text('\n'.join(lines), 'utf8')
    counts = {k: sum(1 for f in findings if f['kind'] == k) for k in ('unknown', 'bad-plural', 'missing-plural', 'tier')}
    print(json.dumps(counts))


# Categories of common nouns, where how often a word is written in Polish tells how soon a player thinks of it.
# Brands are left out: "Seat", "Smart" and "Jaguar" are frequent for other reasons.
FREQ_LISTS = ('animal', 'plant', 'fruitveg', 'job', 'sport', 'dish')


def write_freq() -> None:
    """data/word-freq.json: wordfreq's Zipf value (log10 per billion words) of every spelling in the common-noun lists."""
    out = {'note': 'Zipf frequency (wordfreq, data CC BY-SA 4.0) of the hand-made lists, written by scripts/dict-check/layer1.py --freq.'}
    freq = {}
    for category in FREQ_LISTS:
        data = json.loads((GAME / 'data' / LISTS[category][0]).read_text('utf8'))
        for tier in ('3', '2', '1'):
            for line in data.get(tier, []):
                for spelling in line.split('|'):
                    key = spelling.lower()
                    freq[key] = round(zipf_frequency(key, 'pl'), 2)
                    plural = plural_nominative(key) if LISTS[category][1] else None
                    if plural and plural != key:
                        freq[plural] = round(zipf_frequency(plural, 'pl'), 2)
    out.update(dict(sorted(freq.items())))
    (GAME / 'data' / 'word-freq.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', 'utf8')
    print(f'word-freq.json: {len(freq)} spellings')


if '--plurals' in sys.argv:
    write_plurals()
elif '--freq' in sys.argv:
    write_freq()
else:
    main()
