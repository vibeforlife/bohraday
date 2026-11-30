import { describe, expect, it } from 'vitest';
import { MIQAAT_PROFILE_CONTENT, miqaatProfileId } from './miqaatProfiles';

describe('miqaatProfileId', () => {
  it('returns the same app-owned ID for repeated exact source names', () => {
    expect(miqaatProfileId('Ashura')).toBe(miqaatProfileId('Ashura'));
  });

  it('keeps different source-name variants separate pending review', () => {
    expect(miqaatProfileId('Moulaya Raj bin Dawood (Ahmedabad)'))
      .not.toBe(miqaatProfileId('Moulaya Raj ibn Dawood (Ahmedabad)'));
  });

  it('produces a URL-safe, non-empty identifier', () => {
    const id = miqaatProfileId('Syedna Dawood Burhanuddin AQ [27th Dai]');
    expect(id).toMatch(/^[a-z0-9-]+$/);
    expect(id.length).toBeGreaterThan(5);
  });
});

describe('curated Miqaat profile content', () => {
  it('provides sourced profiles for core occasions and named historical figures', () => {
    for (const name of [
      'Ashura',
      'Imam Husain AS',
      'Amir al-Mumineen Ali ibn Abi Talib SA (Kufa)',
      'Eid Milad un Nabi',
      'Takbira (Fajr, Zohar)',
      'Takbira and Washeq',
      'Laylat al-Qadr (23rd Raat)',
      'Dai al-Hayy al-Muqaddas Syedna Mohammed Burhanuddin RA',
      'Syedna Mohammed Burhanuddin RA [52nd Dai] (Mumbai)',
      'Syedna Taher Saifuddin AQ [51st Dai]',
      'al-Dai al-Asr Syedna Aali Qadr Mufaddal Saifuddin (TUS) [53rd Dai]',
      'Maulatina Hurratul Malika (RA) (Sana’a)',
      'Syedna Qadi Numan bin Mohammed AQ',
      'Syedna Ali bin Mohammed al-Sulayhi AQ (Yemen)',
      'Syedna Zoeb Bin Musa AQ [1st Dai] (Haus)',
      'Syedna Yusuf Najmuddin RA [24th Dai] (Taibah)',
    ]) {
      const profile = MIQAAT_PROFILE_CONTENT[miqaatProfileId(name)];
      expect(profile, name).toBeDefined();
      expect(profile.reviewStatus, name).toBe('verified');
      expect(profile.references?.length, name).toBeGreaterThan(0);
    }
  });

  it('uses the shared, limited Ashara context for each sampled Vaaz label', () => {
    for (let day = 1; day <= 8; day += 1) {
      const profile = MIQAAT_PROFILE_CONTENT[miqaatProfileId(`Vaaz ${day}`)];
      expect(profile?.reviewStatus).toBe('verified');
      expect(profile?.observance).toContain('individual sermon’s subject is not identified');
    }
  });

  it('uses only traceable HTTPS references and does not expose upstream local paths', () => {
    for (const profile of Object.values(MIQAAT_PROFILE_CONTENT)) {
      for (const reference of profile.references ?? []) {
        expect(reference.url).toMatch(/^https:\/\//);
        expect(reference.url).not.toContain('mumineen.org');
        expect(reference.url).not.toMatch(/^\//);
      }
    }
  });
});
