"""Spoken Hindi for numerals (Indian system): 1200 -> 'एक हज़ार दो सौ', 160000 -> 'एक लाख साठ हज़ार'.
Used by voices whose model has no digit symbols (Indic-TTS); captions keep the numerals."""

import re

W = (
    "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस "
    "छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस "
    "चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ "
    "तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी "
    "इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे "
    "अट्ठानवे निन्यानवे"
).split()
assert len(W) == 100


def say(n: int) -> str:
    if n < 100:
        return W[n]
    out = []
    for unit, name in ((10**7, "करोड़"), (10**5, "लाख"), (1000, "हज़ार"), (100, "सौ")):
        if n >= unit:
            out.append(f"{say(n // unit)} {name}")
            n %= unit
    if n:
        out.append(W[n])
    return " ".join(out)


def speak_numbers(text: str) -> str:
    """digits (with Indian or Western commas, optional decimals dropped) -> Hindi words; '5-5' -> 'पाँच-पाँच'"""

    def rep(m):
        s = m.group(0).replace(",", "")
        return say(int(s.split(".")[0]))

    return re.sub(r"\d[\d,]*(?:\.\d+)?", rep, text.translate(str.maketrans("०१२३४५६७८९", "0123456789")))


if __name__ == "__main__":
    for n in (0, 7, 40, 99, 100, 140, 1200, 1500, 30000, 48000, 160000, 210000, 12500000):
        print(n, say(n))
