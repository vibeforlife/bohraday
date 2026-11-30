# Miqaat data and profile model

## API audit (2026–2035 sample)

A local audit sampled 262 Gregorian dates at 14-day intervals plus the range end. It encountered 125 distinct Hijri months, 2,228 distinct source records, and zero failed requests. This is broad sampled coverage, not a guarantee that every date or source record in the decade has been exhaustively validated.

The sampled records consistently included `name`, `month`, `day`, `hijri_date`, `gregorian_date`, `type`, `location`, `link_type`, `local_link`, `external_link`, and `year`. In this sample, `year` was null for every record and `external_link` was empty for every record. There were 207 exact names, 21 category values including 30 records with a blank category, 1,243 records without a location, and 591 records with a local link.

The API does not provide a Miqaat-specific stable identifier or historical description/significance/observance fields. Location IDs identify locations, not Miqaats. Do not use them as occasion IDs.

## App-owned profile IDs

The UI derives a deterministic app-owned ID from the exact source name. Repeated occurrences with the same exact name therefore resolve to the same profile. Names with spelling or wording variations intentionally remain separate until manually reviewed and mapped. The generated ID is not an upstream API ID.

## Content integrity

The profile UI combines calendar metadata with app-owned, individually researched content. It must keep religious tradition, independent historical scholarship, and contemporary community practice in separate sections. Do not populate significance, historical background, alternative names, or observance claims without individually traceable sources. Do not expose upstream local paths as public-facing links without separately reviewing their destination and appropriateness.

## Known data-quality caution

The audit contains similar but non-identical names (for example, spelling variants) and at least one apparent name/location disagreement in the November 2026 sample. Do not automatically merge variants or treat the location in the API as independently verified.


## Miqaat profile editorial standard

Use a claim-specific source hierarchy rather than a single winner:

1. **Dawoodi Bohra belief and official religious teaching:** Dawat-e-Hadiyah is the authoritative institutional source. Attribute these statements to Dawat-e-Hadiyah; do not present them as independently verified historical facts.
2. **Independently documented history:** Prefer peer-reviewed scholarship and established academic reference works (including Encyclopaedia Iranica), then traceable primary historical material. Where sources disagree, report the disagreement and uncertainty rather than silently choosing a preferred account.
3. **Contemporary community practice:** Use dated, traceable community publications to document reported practice. Do not imply that one locality's practice is universal.
4. **Calendar metadata:** The calendar API establishes only the exact event name, category, date, and any supplied location/link fields. It does not establish biography, significance, or ritual details.

When a claim is supported by both institutional and academic sources, cite both for their distinct roles. Agreement does not automatically constitute independent historical corroboration if one source may rely on the other.

### Current researched profile coverage

The curated profile catalogue currently contains researched material for:
- Ashura and Ashara Mubaraka;
- Imam Husain;
- the calendar's Ali ibn Abi Talib (Kufa) Shahadat entry;
- Milad un Nabi;
- the calendar’s Eid al-Fitr-labelled “Takbira (Fajr, Zohar)” entry and the Arafat-labelled “Takbira and Washeq” entry;
- Laylat al-Qadr (23rd Raat), with the calendar's designation explicitly distinguished from wider Islamic disagreement;
- Syedna Mohammed Burhanuddin (Milad and Urus entries);
- Syedna Taher Saifuddin;
- Syedna Mufaddal Saifuddin;
- Maulatina Hurratul Malika;
- Qadi al-Nuʿman;
- ʿAli al-Ṣulayhi;
- Syedna Zoeb bin Musa;
- Syedna Yusuf Najmuddin.
- the eight exact “Vaaz 1”–“Vaaz 8” labels in the sampled source records, sharing only the general Ashara context. No individual sermon topic is inferred.

This is not exhaustive coverage of the 207 exact names. Other profiles remain unverified until the individual person or occasion can be reliably identified and supported. Similar names, transliteration variants, and name/location disagreements must not be merged automatically.

The `reviewStatus: 'verified'` flag means the text currently shown has been checked against the listed references; it does not mean every traditional narrative detail has independent historical confirmation. Explicit limitations remain in the profile text.

### Exact-name collision requiring special care

The audit includes the exact name “Rozu” across multiple categories (including Ayyam ul Biz, Eid Ghadeer e Khum, and Yawm al-Mabath), and the exact name “Takbira” across more than one category. Because the current app-owned profile ID is derived from the exact name alone, these records resolve to one profile per exact name. Do not add one generic “Rozu” or “Takbira” profile that implies all such occurrences mean the same thing. A future model change may need a compound identity based on exact name plus category, but that would require a separately scoped migration and regression review.

### Source roles used in the current catalogue

- **Dawat-e-Hadiyah:** institutional accounts of the office of al-Dai al-Mutlaq, the Imamate, and named leaders. These are cited as primary institutional sources for Dawoodi Bohra belief and institutional history.
- **Encyclopaedia Iranica:** academic reference entries on Karbala, Ashura, Imam Husain, Ali ibn Abi Talib, Ismaili history, Ismaili jurisprudence, and Shiʿite festivals. These are used for scholarly historical context, with uncertainty retained where the articles note it.
- **The Dawoodi Bohras:** community publications describing Ashara Mubaraka, Milad un Nabi, the Misri-Hijri calendar, Eid al-Fitr, and the Day of Arafat. These document the community's published account and reported practices; they are not substituted for independent historical scholarship.
- **Mumbai Municipal Corporation / Mumbai Legacy Project:** municipal heritage profile for biographical dates and public contributions of Syedna Mohammed Burhanuddin.

The profile code stores direct source URLs and source roles alongside each profile. Source pages should be rechecked periodically for link rot or material changes.
