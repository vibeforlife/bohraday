/**
 * Curated, app-owned Miqaat profile content.
 *
 * Editorial rule:
 * - Dawat-e-Hadiyah is authoritative for Dawoodi Bohra belief and official religious teaching.
 * - Independent academic scholarship is preferred for independently documented history.
 * - Contemporary community sources document practice, not universal religious obligation.
 * - When a source does not establish a claim, leave that field empty rather than infer it.
 *
 * The calendar API has no stable Miqaat ID. Profile IDs below are app-owned and
 * generated from exact source names; spelling variants are not merged implicitly.
 */
export type MiqaatProfileReference = {
  label: string;
  url: string;
  sourceType: 'primary' | 'academic' | 'community' | 'other';
};

export type MiqaatProfileContent = {
  reviewStatus: 'draft' | 'verified';
  alternativeNames?: string[];
  /** Religious significance as expressed within Dawoodi Bohra tradition. */
  significance?: string;
  /** Claims supported by independent historical scholarship. */
  historicalBackground?: string;
  /** Documented contemporary practice; avoid implying every locality is identical. */
  observance?: string;
  /** Sources are shown with their role so users can assess the evidence themselves. */
  references?: MiqaatProfileReference[];
  relatedProfileIds?: string[];
};

const references = {
  iranicaKarbala: {
    label: 'Encyclopaedia Iranica — Karbala',
    url: 'https://www.iranicaonline.org/articles/karbala/',
    sourceType: 'academic',
  },
  iranicaAshura: {
    label: 'Encyclopaedia Iranica — ʿĀšūrāʾ',
    url: 'https://www.iranicaonline.org/articles/asura/',
    sourceType: 'academic',
  },
  iranicaHusayn: {
    label: 'Encyclopaedia Iranica — Ḥosayn b. ʿAli: Life and significance in Shiʿism',
    url: 'https://www.iranicaonline.org/articles/hosayn-b-ali-i/',
    sourceType: 'academic',
  },
  iranicaAli: {
    label: 'Encyclopaedia Iranica — ʿAli b. Abi Ṭāleb: Life',
    url: 'https://www.iranicaonline.org/articles/ali-b-abi-taleb/ali-b-abi-taleb-i-life/',
    sourceType: 'academic',
  },
  iranicaModernIsmaili: {
    label: 'Encyclopaedia Iranica — Modern Ismaili communities',
    url: 'https://www.iranicaonline.org/articles/ismailism-xvi-modern-ismaili-communities/',
    sourceType: 'academic',
  },
  iranicaHistory: {
    label: 'Encyclopaedia Iranica — Ismaili history',
    url: 'https://www.iranicaonline.org/articles/ismailism/iii-ismaili-history/',
    sourceType: 'academic',
  },
  iranicaJurisprudence: {
    label: 'Encyclopaedia Iranica — Ismaili jurisprudence',
    url: 'https://www.iranicaonline.org/articles/ismailism-xi-ismaili-jurisprudence/',
    sourceType: 'academic',
  },
  iranicaLiterature: {
    label: 'Encyclopaedia Iranica — Ismaili literature in Persian and Arabic',
    url: 'https://www.iranicaonline.org/articles/ismailism-xiii-ismaili-literature-in-persian-and-arabic/',
    sourceType: 'academic',
  },
  iranicaFestivals: {
    label: 'Encyclopaedia Iranica — Shiʿite festivals',
    url: 'https://www.iranicaonline.org/articles/festivals-index/festivals-iii-shiite/',
    sourceType: 'academic',
  },
  dawateLegacy: {
    label: 'Dawat-e-Hadiyah — Legacy and succession of the Imams',
    url: 'https://dawatehadiyah.org/legacy/',
    sourceType: 'primary',
  },
  dawateOffice: {
    label: 'Dawat-e-Hadiyah — Office of al-Dai al-Mutlaq',
    url: 'https://dawatehadiyah.org/al-dai-al-mutlaq/',
    sourceType: 'primary',
  },
  dawateBurhanuddin: {
    label: 'Dawat-e-Hadiyah — Syedna Mohammed Burhanuddin',
    url: 'https://dawatehadiyah.org/al-dai-al-mutlaq/syedna-mohammed-burhanuddin/',
    sourceType: 'primary',
  },
  dawateTaher: {
    label: 'Dawat-e-Hadiyah — Syedna Taher Saifuddin',
    url: 'https://dawatehadiyah.org/al-dai-al-mutlaq/syedna-taher-saifuddin/',
    sourceType: 'primary',
  },
  dawateMufaddal: {
    label: 'Dawat-e-Hadiyah — Syedna Mufaddal Saifuddin',
    url: 'https://dawatehadiyah.org/al-dai-al-mutlaq/syedna-mufaddal-saifuddin/',
    sourceType: 'primary',
  },
  quranAlQadr: {
    label: 'The Qur’an — Surah al-Qadr (97)',
    url: 'https://quran.com/97',
    sourceType: 'other',
  },
  communityAshara: {
    label: 'The Dawoodi Bohras — Ashara Mubaraka',
    url: 'https://www.thedawoodibohras.com/about-the-bohras/ashara-mubaraka/',
    sourceType: 'community',
  },
  communityAsharaGlossary: {
    label: 'The Dawoodi Bohras — Ashara Mubaraka glossary',
    url: 'https://www.thedawoodibohras.com/glossary/ashara-mubaraka/',
    sourceType: 'community',
  },
  communityMilad: {
    label: 'The Dawoodi Bohras Middle East — Dawoodi Bohras celebrate Milad un Nabi',
    url: 'https://me.thedawoodibohras.com/dawoodi-bohras-celebrate-milad-un-nabi/',
    sourceType: 'community',
  },
  communityCalendar: {
    label: 'The Dawoodi Bohras — Eid al-Fitr and Eid al-Adha in the Bohra calendar',
    url: 'https://www.thedawoodibohras.com/the-dawoodi-bohra-calendar/page/2/',
    sourceType: 'community',
  },
  communityMisriCalendar: {
    label: 'The Dawoodi Bohras — The Misri-Hijri calendar',
    url: 'https://www.thedawoodibohras.com/the-misri-hijri-calendar/',
    sourceType: 'community',
  },
  municipalBurhanuddin: {
    label: 'Mumbai Legacy Project — Dr. Syedna Mohammed Burhanuddin',
    url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/D%20Ward/Heritage-Sites/Heritage-17.pdf',
    sourceType: 'other',
  },
} satisfies Record<string, MiqaatProfileReference>;

const asharaProfile: MiqaatProfileContent = {
  reviewStatus: 'verified',
  significance:
    'The Dawoodi Bohra community describes Ashara Mubaraka as the Blessed Ten: the first ten days of Muharram dedicated to remembering the tragedy of Karbala and Imam Husain, his family and companions. The community’s own account frames the remembrance around faith, justice, truth and humanity. This is presented as the community’s religious understanding, not as a claim that all Muslim communities observe Muharram in the same way.',
  historicalBackground:
    'Independent scholarship places the Battle of Karbala on 10 Muharram 61 AH (10 October 680 CE). Imam Husain and members of his party were killed; surviving women and children were taken captive. The historical sources differ in some narrative details, so this profile avoids treating every later devotional detail or traditional headcount as independently established fact.',
  observance:
    'The Dawoodi Bohra community’s published description says that Ashara Mubaraka gatherings take place during the first ten days of Muharram. It describes daily morning and evening congregations, sermons and elegies, with the observance reaching its culmination on 10 Muharram. Local arrangements and the delivery of sermons may vary by place.',
  references: [
    references.iranicaKarbala,
    references.iranicaAshura,
    references.communityAshara,
    references.communityAsharaGlossary,
  ],
};

const vaazProfile: MiqaatProfileContent = {
  ...asharaProfile,
  observance:
    'The calendar source labels this entry as one of the Ashara Mubaraka vaaz (sermon) days. The Dawoodi Bohra community describes Ashara as a ten-day period of sermons, reflection and remembrance. The individual sermon’s subject is not identified in the calendar data supplied for this profile, so no specific sermon topic is inferred.',
};

const content: Record<string, MiqaatProfileContent> = {
  Ashura: {
    reviewStatus: 'verified',
    alternativeNames: ['Yawme Ashura', 'Yawm Ashura'],
    significance:
      'For Dawoodi Bohras, Ashura is the 10th of Muharram and the culmination of the community’s remembrance of Imam Husain and the tragedy of Karbala. The community’s published account connects this remembrance with faith, justice, truth and human dignity.',
    historicalBackground:
      'Encyclopaedia Iranica dates the Battle of Karbala to 10 Muharram 61 AH, corresponding to 10 October 680 CE. It records that Husain and his followers were killed and that surviving members of his family were taken captive. The article discusses differences and uncertainties in the historical narratives; this profile therefore avoids presenting every later account as settled fact.',
    observance:
      'The Dawoodi Bohra community describes Ashura as the final day of Ashara Mubaraka. Its published account describes congregational remembrance, sermons and elegies during the preceding days, and a culmination on 10 Muharram. It also describes abstaining from food and water on Ashura as part of its community observance. This is an account of Dawoodi Bohra practice, not a claim about every Muslim community.',
    references: [
      references.iranicaKarbala,
      references.iranicaAshura,
      references.communityAshara,
    ],
  },
  'Imam Husain AS': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah’s account of the Imamate identifies Imam Husain as a successor to Imam Hasan and places the line of Imams through his descendants at the centre of Dawoodi Bohra belief. The Dawoodi Bohra community’s Ashara material identifies his martyrdom at Karbala as a central subject of remembrance.',
    historicalBackground:
      'Independent scholarship identifies Husain ibn Ali as the grandson of the Prophet Muhammad and dates his death at Karbala to 10 Muharram 61 AH (10 October 680 CE). The sources describe the killing of Husain and members of his party, followed by the captivity of surviving family members. Details of some individual episodes are disputed or derive from later devotional narratives.',
    observance:
      'The supplied calendar catalogue classifies this exact entry as “Chelum”. That category is preserved as source-calendar terminology. The sources reviewed for this profile do not establish the precise local form of the observance attached to this entry, so no specific Chehlum/Arbaʿin ritual or timing is asserted here.',
    references: [
      references.dawateLegacy,
      references.iranicaHusayn,
      references.iranicaKarbala,
      references.communityAshara,
    ],
  },
  'Amir al-Mumineen Ali ibn Abi Talib SA (Kufa)': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah’s account of the Imamate describes Imam Hasan as the son of Ali ibn Abi Talib and Sayyida Fatima, and identifies the succession of Imams as foundational to Dawoodi Bohra belief. The calendar catalogue classifies this particular entry as “Shahadat”; that source label is not, by itself, a full statement of the community’s theology.',
    historicalBackground:
      'Encyclopaedia Iranica records that Ali was attacked with a poisoned sword while praying in a mosque at Kufa and died two days later, on 19 or 21 Ramadan 40 AH (27 January 661 CE). The article explicitly notes uncertainty over the precise day. The calendar entry’s association with Kufa is consistent with this historical account.',
    observance:
      'The supplied calendar source lists this entry under the category “Shahadat”. The sources reviewed here do not establish the details of a specific contemporary Dawoodi Bohra programme for this date; local arrangements should be confirmed through Jamaat announcements.',
    references: [
      references.dawateLegacy,
      references.iranicaAli,
    ],
  },
  'Eid Milad un Nabi': {
    reviewStatus: 'verified',
    significance:
      'The Dawoodi Bohra community describes Milad un Nabi as the commemoration of the birth of Prophet Muhammad and an occasion to reflect on his life and teachings. Its published account emphasizes reverence for the Prophet and drawing guidance from his example.',
    historicalBackground:
      'The calendar catalogue records this occasion under the name “Eid Milad un Nabi” and the category “Milad”. The sources reviewed for this profile support the community’s commemoration but do not establish a single independently agreed historical birth date. No precise birth year or date is asserted here.',
    observance:
      'A published Dawoodi Bohra community report describes gatherings in masjids and community centres, listening to sermons, and sharing food such as the traditional sweet dish kalamra. This is a documented example of contemporary community practice; it should not be assumed that every Jamaat follows identical arrangements.',
    references: [
      references.communityMilad,
    ],
  },
  'Laylat al-Qadr (23rd Raat)': {
    reviewStatus: 'verified',
    significance:
      'Laylat al-Qadr is widely understood in Islamic tradition as the Night of Decree. Encyclopaedia Iranica describes it as a sacred night in the latter part of Ramadan. The calendar record explicitly names this entry “23rd Raat”; that is the designation used by this calendar source and should not be generalized into a claim that all Muslim traditions identify one universally agreed night.',
    historicalBackground:
      'The Qur’an devotes Surah 97 (al-Qadr) to the Night of Decree. Encyclopaedia Iranica’s survey of Shiʿite festivals describes Laylat al-Qadr as occurring in the latter part of Ramadan and notes several nights of heightened devotion in some Shiʿite settings. This source does not establish that all communities agree on one fixed night.',
    observance:
      'The Dawoodi Bohra Misri-Hijri calendar source identifies Laylat al-Qadr with the 23rd night of Ramadan. The calendar API also uses “23rd Raat” in this event’s exact name. The sources reviewed do not provide enough detail to describe a uniform set of current local prayers or programmes, so those are not specified here.',
    references: [
      references.quranAlQadr,
      references.iranicaFestivals,
      references.communityMisriCalendar,
    ],
  },
  'Takbira (Fajr, Zohar)': {
    reviewStatus: 'verified',
    significance:
      'The supplied calendar catalogue classifies this exact entry as “Eid ul Fitr”. The Dawoodi Bohra calendar describes Eid al-Fitr as the celebration marking the end of Ramadan. The word “Takbira” is retained as the calendar’s event label; this profile does not assume it is a complete name for the festival.',
    historicalBackground:
      'Eid al-Fitr is the Islamic festival marking the end of Ramadan. The community calendar source describes it as a sacred celebration for Dawoodi Bohras and notes that its date follows the Hijri calendar. This profile does not make claims about the earliest historical development of the festival.',
    observance:
      'The Dawoodi Bohra community calendar describes members gathering for early morning fajr prayers, followed by special Eid prayers and supplications. It also describes a ceremonial breaking of the fast after sunrise with kharak (dried dates with a mixed dry-fruit paste), greetings and visits to family and friends. This is a documented community description; local arrangements may vary.',
    references: [
      references.communityCalendar,
    ],
  },
  'Takbira and Washeq': {
    reviewStatus: 'verified',
    significance:
      'The supplied calendar catalogue classifies this exact entry as “Yawm ul-Arafa”. The Dawoodi Bohra calendar describes the Day of Arafat as a significant day connected with the Hajj pilgrimage, marked by fasting and extensive prayer.',
    historicalBackground:
      'The community calendar source places the Day of Arafat within the first ten days of Dhu al-Hijjah and describes the day as the occasion when pilgrims gather at Mount Arafat during Hajj. This profile does not add further historical claims beyond that source.',
    observance:
      'The Dawoodi Bohra calendar states that the Day of Arafat is significant to community members whether or not they have travelled for Hajj, and describes fasting and extensive prayers. The calendar API’s exact label “Takbira and Washeq” is preserved; the source material reviewed does not explain those two terms in sufficient detail to define them here.',
    references: [
      references.communityCalendar,
    ],
  },
  'Dai al-Hayy al-Muqaddas Syedna Mohammed Burhanuddin RA': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah identifies Syedna Mohammed Burhanuddin as the 52nd incumbent of the office of al-Dai al-Mutlaq and describes his leadership as beginning in 1965. This profile reports the institution’s own account of its religious leadership.',
    historicalBackground:
      'A Mumbai Municipal Corporation heritage profile records that Syedna Mohammed Burhanuddin was born in Surat on 6 March 1915, became the 52nd Dai al-Mutlaq in 1965, and died in 2014. The municipal profile also notes his work in education, healthcare and community development. The Dawat-e-Hadiyah biography provides the community institution’s own account of his leadership.',
    observance:
      'The calendar catalogue classifies this exact entry as “Milad”. That source classification is retained. The sources reviewed here do not establish a single uniform contemporary programme for this anniversary, so no specific local ritual is claimed.',
    references: [
      references.dawateBurhanuddin,
      references.municipalBurhanuddin,
    ],
  },
  'Syedna Mohammed Burhanuddin RA [52nd Dai] (Mumbai)': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah identifies Syedna Mohammed Burhanuddin as the 52nd al-Dai al-Mutlaq. This profile distinguishes the community’s religious account of his leadership from the independently documented biographical details below.',
    historicalBackground:
      'The Mumbai Municipal Corporation’s heritage profile records his birth in Surat in 1915, his assumption of the office of Dai al-Mutlaq in 1965, and his death in 2014. Dawat-e-Hadiyah’s institutional biography describes his half-century leadership and initiatives in education, welfare and community administration.',
    observance:
      'The supplied calendar catalogue classifies this exact entry as “Urus” and includes “Mumbai” in the source name. This confirms how the calendar source labels the occasion; it does not independently establish the precise local observance or programme. Jamaat announcements remain the appropriate source for current arrangements.',
    references: [
      references.dawateBurhanuddin,
      references.municipalBurhanuddin,
    ],
  },
  'Syedna Taher Saifuddin AQ [51st Dai]': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah identifies Syedna Taher Saifuddin as the 51st al-Dai al-Mutlaq and as the predecessor of Syedna Mohammed Burhanuddin. This is the institution’s own account of its leadership succession.',
    historicalBackground:
      'Dawat-e-Hadiyah records that Syedna Taher Saifuddin assumed the office in 1915 and transferred the community’s administrative headquarters from Surat to Mumbai in 1920. Encyclopaedia Iranica independently describes the development of the Dawoodi Bohra community and the relocation of its headquarters to Mumbai in the twentieth century.',
    observance:
      'The supplied calendar catalogue classifies this exact entry as “Milad”. The sources reviewed support his institutional role and historical leadership but do not provide enough evidence to describe a uniform contemporary birthday programme.',
    references: [
      references.dawateTaher,
      references.iranicaModernIsmaili,
    ],
  },
  'al-Dai al-Asr Syedna Aali Qadr Mufaddal Saifuddin (TUS) [53rd Dai]': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah identifies Syedna Mufaddal Saifuddin as the 53rd al-Dai al-Mutlaq and head of the Dawat-e-Hadiyah. This is the institution’s own account of its current religious leadership.',
    historicalBackground:
      'Dawat-e-Hadiyah records that Syedna Mufaddal Saifuddin was born in Surat in 1946 and was educated at Aljamea-tus-Saifiyah, with further study under scholars from Al-Azhar and Cairo University. The same institutional source identifies him as the 53rd incumbent of the office.',
    observance:
      'The supplied calendar catalogue classifies this exact entry as “Milad”. The sources reviewed establish the community’s leadership biography but do not document a single uniform programme for this anniversary. Current local arrangements should be checked with the relevant Jamaat.',
    references: [
      references.dawateMufaddal,
    ],
  },
  'Syedna Qadi Numan bin Mohammed AQ': {
    reviewStatus: 'verified',
    historicalBackground:
      'Encyclopaedia Iranica identifies Qadi al-Nuʿman as an Ismaʿili Shiʿite jurist from Qayrawan who entered Fatimid service and served the first four Fatimid caliphs in several capacities for more than half a century, from 312 AH/924 CE until his death in 363 AH/974 CE. His legal works became foundational in Ismaʿili jurisprudence. The calendar catalogue’s name and “Urus” category are retained as source data; this profile does not infer details beyond the academic record.',
    observance:
      'The calendar catalogue classifies this entry as “Urus”. The sources reviewed establish Qadi al-Nuʿman’s historical and scholarly role but do not document the contemporary Dawoodi Bohra observance associated with this exact anniversary.',
    references: [
      references.iranicaJurisprudence,
      references.iranicaLiterature,
    ],
  },
  'Syedna Ali bin Mohammed al-Sulayhi AQ (Yemen)': {
    reviewStatus: 'verified',
    historicalBackground:
      'Encyclopaedia Iranica records that ʿAli al-Ṣulayhi rose in Haraz in 439 AH/1047 CE, founding the Sulayhid dynasty in Yemen, which ruled parts of Yemen as Fatimid vassals until 532 AH/1138 CE. The source records his death in 459 AH/1067 CE. This profile reports the scholarly historical account without adding an unverified local biography or devotional narrative.',
    observance:
      'The calendar catalogue classifies this exact entry as “Urus” and includes Yemen in the source name. The sources reviewed do not establish the present-day form of this commemoration.',
    references: [
      references.iranicaHistory,
      references.iranicaLiterature,
    ],
  },
  'Syedna Zoeb Bin Musa AQ [1st Dai] (Haus)': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah’s account of the office of al-Dai al-Mutlaq identifies Syedna Zoeb bin Musa as the first incumbent of the office, appointed by al-Hurra al-Malika in Yemen. This is the institution’s own religious-historical account.',
    historicalBackground:
      'Independent scholarship describes the emergence of the Tayyibi daʿwa in Yemen after the Fatimid succession crisis of 1130 and identifies the establishment of the office of al-Dai al-Mutlaq in the early Tayyibi community. Encyclopaedia Iranica’s account places the beginning of the independent Tayyibi daʿwa in the early 12th century.',
    observance:
      'The calendar catalogue classifies this exact entry as “Urus” and includes Haus in the source name. The sources reviewed do not independently establish the local shrine history or contemporary observance at that place.',
    references: [
      references.dawateOffice,
      references.iranicaHistory,
    ],
  },
  'Syedna Yusuf Najmuddin RA [24th Dai] (Taibah)': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah identifies the 24th Dai, Syedna Yusuf Najmuddin, as the first incumbent of the office of al-Dai al-Mutlaq in India. This is the institution’s own account of its succession and leadership history.',
    historicalBackground:
      'Encyclopaedia Iranica’s account of Ismaʿili history records that the 24th Dai, Yusuf Najmuddin, was the first incumbent of the office in India. Its account of Ismaʿili literature notes that the Tayyibi daʿwa headquarters moved from Yemen to Gujarat in 1567 following the death of the first Indian Dai in Taibah. The historical source supports the broad chronology; it does not verify every detail embedded in the calendar entry’s place-name.',
    observance:
      'The calendar catalogue classifies this exact entry as “Urus” and includes Taibah in the source name. No specific contemporary local programme is asserted without a source describing it.',
    references: [
      references.dawateOffice,
      references.iranicaHistory,
      references.iranicaLiterature,
    ],
  },
  'Maulatina Hurratul Malika (RA) (Sana’a)': {
    reviewStatus: 'verified',
    significance:
      'Dawat-e-Hadiyah’s account of the office of al-Dai al-Mutlaq describes al-Hurra al-Malika as the Sulayhi queen of Yemen, commissioned in the Dawoodi Bohra religious account to establish the Dawat in Yemen, Hind and Sind on behalf of Imam al-Tayyib and to institute the office of al-Dai al-Mutlaq during the Imam’s seclusion. This is explicitly the community’s religious-historical account.',
    historicalBackground:
      'Independent scholarship identifies al-Sayyida al-Hurra as the consort of the Sulayhid ruler Ahmad al-Mukarram and a major authority in Yemen’s Ismaili daʿwa. Farhad Daftary’s Encyclopaedia Iranica account says she became the hujja of Yemen and played a leading role in the Tayyibi community’s emergence. The scholarly account and the Dawoodi Bohra institutional account overlap, but they are not identical in framing.',
    observance:
      'The calendar catalogue lists this exact name as an “Urus” and includes Sana’a in the source name. The sources reviewed do not establish the present-day local form of this commemoration, so no specific ritual or programme is asserted.',
    references: [
      references.dawateOffice,
      references.iranicaHistory,
    ],
  },
};

// The calendar contains eight distinct Vaaz labels in its sampled records.
// Each is a separate exact-name profile, but the supported contextual account
// is shared because the source does not provide individual sermon topics.
for (let day = 1; day <= 8; day += 1) {
  content[`Vaaz ${day}`] = vaazProfile;
}

/** Exact calendar/profile labels represented in the curated registry. */
export const MIQAAT_PROFILE_NAMES = Object.keys(content);

/** Keyed by the deterministic app-owned profile ID generated below. */
export const MIQAAT_PROFILE_CONTENT: Record<string, MiqaatProfileContent> =
  Object.fromEntries(
    Object.entries(content).map(([name, profile]) => [miqaatProfileId(name), profile]),
  );

/**
 * The source API has no Miqaat ID. This stable app-owned key uses the exact
 * source name; spelling variants intentionally remain separate pending review.
 */
export function miqaatProfileId(name: string): string {
  const normalized = name.normalize('NFKD').toLowerCase().trim();
  const slug = normalized.replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'miqaat';
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${slug}-${(hash >>> 0).toString(36)}`;
}
