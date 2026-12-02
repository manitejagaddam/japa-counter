export interface MantraPreset {
  id: string;
  name: string;
  mantraText: string;
  transliteration: string;
  meaning: string;
  color: string;
  icon: string;
  defaultBeads: number;
}

export const MANTRA_LIBRARY: MantraPreset[] = [
  {
    id: 'om-namah-shivaya',
    name: 'Om Namah Shivaya',
    mantraText: 'ॐ नमः शिवाय',
    transliteration: 'Om Namah Shivaya',
    meaning: 'I bow to Shiva, the auspicious inner Self and supreme reality.',
    color: '#4B5BA6',
    icon: 'om',
    defaultBeads: 108,
  },
  {
    id: 'hare-krishna',
    name: 'Hare Krishna Maha Mantra',
    mantraText: 'हरे कृष्ण हरे कृष्ण\nकृष्ण कृष्ण हरे हरे\nहरे राम हरे राम\nराम राम हरे हरे',
    transliteration:
      'Hare Krishna Hare Krishna\nKrishna Krishna Hare Hare\nHare Rama Hare Rama\nRama Rama Hare Hare',
    meaning: 'O Divine Energy and Lord of Love, please engage me in serene devotion.',
    color: '#C26D27',
    icon: 'mala',
    defaultBeads: 108,
  },
  {
    id: 'gayatri-mantra',
    name: 'Gayatri Mantra',
    mantraText: 'ॐ भूर्भुवः स्वः\nतत्सवितुर्वरेण्यं\nभर्गो देवस्य धीमहि\nधियो यो नः प्रचोदयात्',
    transliteration:
      'Om Bhur Bhuvah Svah\nTat Savitur Varenyam\nBhargo Devasya Dhimahi\nDhiyo Yo Nah Prachodayat',
    meaning: 'We meditate on the radiant light of the Divine Creator; may it illuminate our intellect.',
    color: '#9E6B1E',
    icon: 'sun',
    defaultBeads: 108,
  },
  {
    id: 'om-namo-narayanaya',
    name: 'Om Namo Narayanaya',
    mantraText: 'ॐ नमो नारायणाय',
    transliteration: 'Om Namo Narayanaya',
    meaning: 'I offer my salutations to Narayana, the refuge and essence of all beings.',
    color: '#21768A',
    icon: 'lotus',
    defaultBeads: 108,
  },
  {
    id: 'om-namo-bhagavate-vasudevaya',
    name: 'Om Namo Bhagavate Vasudevaya',
    mantraText: 'ॐ नमो भगवते वासुदेवाय',
    transliteration: 'Om Namo Bhagavate Vasudevaya',
    meaning: 'Salutations to Lord Vasudeva, who dwells within all beings.',
    color: '#2E7D52',
    icon: 'diya',
    defaultBeads: 108,
  },
  {
    id: 'ram-tarak',
    name: 'Sri Rama Jaya Rama',
    mantraText: 'श्री राम जय राम\nजय जय राम',
    transliteration: 'Sri Rama Jaya Rama\nJaya Jaya Rama',
    meaning: 'Victory to Sri Rama, the embodiment of dharma, peace, and compassion.',
    color: '#B83B2A',
    icon: 'temple',
    defaultBeads: 108,
  },
  {
    id: 'om-mani-padme-hum',
    name: 'Om Mani Padme Hum',
    mantraText: 'ॐ मणि पद्मे हूँ',
    transliteration: 'Om Mani Padme Hum',
    meaning: 'Praise to the jewel in the lotus — the union of wisdom and compassion.',
    color: '#C2597E',
    icon: 'lotus',
    defaultBeads: 108,
  },
  {
    id: 'waheguru',
    name: 'Waheguru Simran',
    mantraText: 'वाहेगुरु\nਵਾਹਿਗੁਰੂ',
    transliteration: 'Waheguru',
    meaning: 'Praise to the Wondrous Enlightener who dispels darkness and brings light.',
    color: '#7A543E',
    icon: 'sparkles',
    defaultBeads: 108,
  },
  {
    id: 'ganesha-mantra',
    name: 'Om Gam Ganapataye Namah',
    mantraText: 'ॐ गं गणपतये नमः',
    transliteration: 'Om Gam Ganapataye Namah',
    meaning: 'Salutations to Ganesha, remover of obstacles and lord of auspicious beginnings.',
    color: '#C26D27',
    icon: 'diya',
    defaultBeads: 108,
  },
  {
    id: 'mahamrityunjaya',
    name: 'Mahamrityunjaya Mantra',
    mantraText: 'ॐ त्र्यम्बकं यजामहे\nसुगन्धिं पुष्टिवर्धनम्\nउर्वारुकमिव बन्धनान्\nमृत्योर्मुक्षीय मामृतात्',
    transliteration:
      'Om Tryambakam Yajamahe\nSugandhim Pushtivardhanam\nUrvarukamiva Bandhanan\nMrityor Mukshiya Maamritat',
    meaning: 'We worship the three-eyed Lord who nourishes all; may we be liberated into immortality.',
    color: '#4B5BA6',
    icon: 'moon',
    defaultBeads: 108,
  },
];
