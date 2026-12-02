import { LanguageCode } from '@/types/japa';

export interface MantraPreset {
  id: string;
  category: 'mantra' | 'shloka';
  names: Partial<Record<LanguageCode, string>> & { en: string; hi: string; te: string };
  scripts: Partial<Record<LanguageCode, string>> & { en: string; hi: string; te: string };
  transliteration: string;
  meanings: Partial<Record<LanguageCode, string>> & { en: string; hi: string; te: string };
  color: string;
  icon: string;
  defaultBeads: number;
}

export function getLocalizedPreset(
  preset: MantraPreset,
  lang: LanguageCode
): {
  name: string;
  mantraText: string;
  transliteration: string;
  meaning: string;
} {
  return {
    name: preset.names[lang] ?? preset.names.en,
    mantraText: preset.scripts[lang] ?? preset.scripts.hi ?? preset.scripts.en,
    transliteration: preset.transliteration,
    meaning: preset.meanings[lang] ?? preset.meanings.en,
  };
}

export const MANTRA_LIBRARY: MantraPreset[] = [
  {
    id: 'om-namah-shivaya',
    category: 'mantra',
    names: {
      en: 'Om Namah Shivaya',
      hi: 'ॐ नमः शिवाय',
      te: 'ఓం నమః శివాయ',
      ta: 'ஓம் நம சிவாய',
      kn: 'ಓಂ ನಮಃ ಶಿವಾಯ',
      ml: 'ഓം നമഃ ശിവായ',
      bn: 'ওঁ নমঃ শিবায়',
      gu: 'ૐ નમઃ શિવાય',
      or: 'ଓଁ ନମଃ ଶିବାୟ',
    },
    scripts: {
      hi: 'ॐ नमः शिवाय',
      te: 'ఓం నమః శివాయ',
      ta: 'ஓம் நம சிவாய',
      kn: 'ಓಂ ನಮಃ ಶಿವಾಯ',
      ml: 'ഓം നമഃ ശിവായ',
      bn: 'ওঁ নমঃ শিবায়',
      gu: 'ૐ નમઃ શિવાય',
      or: 'ଓଁ ନମଃ ଶିବାୟ',
      en: 'Om Namah Shivaya',
    },
    transliteration: 'Om Namah Shivaya',
    meanings: {
      en: 'I bow to Shiva, the auspicious inner Self and supreme reality.',
      hi: 'मैं कल्याणकारी शिव, परम सत्य और अंतरात्मा को नमन करता हूँ।',
      te: 'మంగళకరమైన పరమశివునికి మరియు అంతరాత్మకు నమస్కరిస్తున్నాను.',
    },
    color: '#4B5BA6',
    icon: 'om',
    defaultBeads: 108,
  },
  {
    id: 'hare-krishna',
    category: 'mantra',
    names: {
      en: 'Hare Krishna Maha Mantra',
      hi: 'हरे कृष्ण महामंत्र',
      te: 'హరే కృష్ణ మహామంత్రం',
      ta: 'ஹரே கிருஷ்ண மஹா மந்திரம்',
      kn: 'ಹರೇ ಕೃಷ್ಣ ಮಹಾಮಂತ್ರ',
      ml: 'ഹരേ കൃഷ്ണ മഹാമന്ത്രം',
      bn: 'হরে কৃষ্ণ মহামন্ত্র',
      gu: 'હરે કૃષ્ણ મહામંત્ર',
      or: 'ହରେ କୃଷ୍ଣ ମହାମନ୍ତ୍ର',
    },
    scripts: {
      hi: 'हरे कृष्ण हरे कृष्ण\nकृष्ण कृष्ण हरे हरे\nहरे राम हरे राम\nराम राम हरे हरे',
      te: 'హరే కృష్ణ హరే కృష్ణ\nకృష్ణ కృష్ణ హరే హరే\nహరే రామ హరే రామ\nరామ రామ హరే హరే',
      ta: 'ஹரே கிருஷ்ண ஹரே கிருஷ்ண\nகிருஷ்ண கிருஷ்ண ஹரே ஹரே\nஹரே ராம ஹரே ராம\nராம ராம ஹரே ஹரே',
      kn: 'ಹರೇ ಕೃಷ್ಣ ಹರೇ ಕೃಷ್ಣ\nಕೃಷ್ಣ ಕೃಷ್ಣ ಹರೇ ಹರೇ\nಹರೇ ರಾಮ ಹರೇ ರಾಮ\nರಾಮ ರಾಮ ಹರೇ ಹರೇ',
      ml: 'ഹരേ കൃഷ്ണ ഹരേ കൃഷ്ണ\nകൃഷ്ണ കൃഷ്ണ ഹരേ ഹരേ\nഹരേ രാമ ഹരേ രാമ\nരാമ രാമ ഹരേ ഹരേ',
      bn: 'হরে কৃষ্ণ হরে কৃষ্ণ\nকৃষ্ণ কৃষ্ণ হরে হরে\nহরে রাম হরে রাম\nরাম রাম হরে হরে',
      gu: 'હરે કૃષ્ણ હરે કૃષ્ણ\nકૃષ્ણ કૃષ્ણ હરે હરે\nહરે રામ હરે રામ\nરામ રામ હરે હરે',
      or: 'ହରେ କୃଷ୍ଣ ହରେ କୃଷ୍ଣ\nକୃଷ୍ଣ କୃଷ୍ଣ ହରେ ହରେ\nହରେ ରାମ ହରେ ରାମ\nରାମ ରାମ ହରେ ହରେ',
      en: 'Hare Krishna Hare Krishna\nKrishna Krishna Hare Hare\nHare Rama Hare Rama\nRama Rama Hare Hare',
    },
    transliteration:
      'Hare Krishna Hare Krishna\nKrishna Krishna Hare Hare\nHare Rama Hare Rama\nRama Rama Hare Hare',
    meanings: {
      en: 'O Divine Energy and Lord of Love, please engage me in serene devotion.',
      hi: 'हे दिव्य शक्ति और प्रेम के स्वामी श्री कृष्ण व श्री राम, मुझे शांत भक्ति में लगाएँ।',
      te: 'ఓ దివ్య శక్తి, ప్రేమమూర్తి అయిన శ్రీకృష్ణ, శ్రీరామ, నన్ను శాంత భక్తిలో నిలపండి.',
    },
    color: '#C26D27',
    icon: 'mala',
    defaultBeads: 108,
  },
  {
    id: 'gayatri-mantra',
    category: 'mantra',
    names: {
      en: 'Gayatri Mantra',
      hi: 'गायत्री मंत्र',
      te: 'గాయత్రీ మంత్రం',
      ta: 'காயத்ரி மந்திரம்',
      kn: 'ಗಾಯತ್ರಿ ಮಂತ್ರ',
      ml: 'ഗായത്രീ മന്ത്രം',
      bn: 'গায়ত্রী মন্ত্র',
      gu: 'ગાયત્રી મંત્ર',
      or: 'ଗାୟତ୍ରୀ ମନ୍ତ୍ର',
    },
    scripts: {
      hi: 'ॐ भूर्भुवः स्वः\nतत्सवितुर्वरेण्यं\nभर्गो देवस्य धीमहि\nधियो यो नः प्रचोदयात्',
      te: 'ఓం భూర్భువః స్వః\nతత్సవితుర్వరేణ్యం\nభర్గో దేవస్య ధీమహి\nధియో యో నః ప్రచోదయాత్',
      ta: 'ஓம் பூர் புவஸ் ஸுவ:\nதத்ஸவிதுர் வரேண்யம்\nபர்கோ தேவஸ்ய தீமஹி\nதியோ யோ ந: ப்ரசோதயாத்',
      kn: 'ಓಂ ಭೂರ್ಭುವಃ ಸ್ವಃ\nತತ್ಸವಿತುರ್ವರೇಣ್ಯಂ\nಭರ್ಗೋ ದೇವಸ್ಯ ಧೀಮಹಿ\nಧಿಯೋ ಯೋ ನಃ ಪ್ರಚೋದಯಾತ್',
      ml: 'ഓം ഭൂർഭുവഃ സ്വഃ\nതത്സവിതുർവരേണ്യം\nഭർഗോ ദേവസ്യ ധീമഹി\nധിയോ യോ നഃ പ്രചോദയാത്',
      bn: 'ওঁ ভূর্ভুবঃ স্বঃ\nতৎসবিতুর্বরেণ্যং\nভর্গো দেবস্য ধীমহি\nধিয়ো যো নঃ প্রচোদয়াৎ',
      gu: 'ૐ ભૂર્ભુવઃ સ્વઃ\nતત્સવિતુર્વરેણ્યં\nભર્ગો દેવસ્ય ધીમહિ\nધિયો યો નઃ પ્રચોદયાત્',
      or: 'ଓଁ ଭୂର୍ଭୁବଃ ସ୍ୱଃ\nତତ୍ସବିତୁର୍ବରେଣ୍ୟଂ\nଭର୍ଗୋ ଦେବସ୍ୟ ଧୀମହି\nଧିୟୋ ଯୋ ନଃ ପ୍ରଚୋଦୟାତ୍',
      en: 'Om Bhur Bhuvah Svah\nTat Savitur Varenyam\nBhargo Devasya Dhimahi\nDhiyo Yo Nah Prachodayat',
    },
    transliteration:
      'Om Bhur Bhuvah Svah\nTat Savitur Varenyam\nBhargo Devasya Dhimahi\nDhiyo Yo Nah Prachodayat',
    meanings: {
      en: 'We meditate on the radiant light of the Divine Creator; may it illuminate our intellect.',
      hi: 'हम सृष्टि के तेजस्वी सविता देव का ध्यान करते हैं; वे हमारी बुद्धि को सन्मार्ग पर प्रेरित करें।',
      te: 'సృష్టికర్తయైన సూర్య భగవానుని దివ్య తేజస్సును ధ్యానిస్తున్నాము; అది మా బుద్ధిని ప్రకాశింపజేయుగాక.',
    },
    color: '#9E6B1E',
    icon: 'sun',
    defaultBeads: 108,
  },
  {
    id: 'om-namo-venkatesaya',
    category: 'mantra',
    names: {
      en: 'Om Namo Venkatesaya',
      hi: 'ॐ नमो वेंकटेशाय',
      te: 'ఓం నమో వేంకటేశాయ',
      ta: 'ஓம் நமோ வேங்கடேசாய',
      kn: 'ಓಂ ನಮೋ ವೇಂಕಟೇಶಾಯ',
      ml: 'ഓം നമോ വെങ്കിടേശായ',
    },
    scripts: {
      hi: 'ॐ नमो वेंकटेशाय',
      te: 'ఓం నమో వేంకటేశాయ',
      ta: 'ஓம் நமோ வேங்கடேசாய',
      kn: 'ಓಂ ನಮೋ ವೇಂಕಟೇಶಾಯ',
      ml: 'ഓം നമോ വെങ്കിടേശായ',
      en: 'Om Namo Venkatesaya',
    },
    transliteration: 'Om Namo Venkatesaya',
    meanings: {
      en: 'I offer my humble salutations to Lord Venkateswara, remover of sorrows.',
      hi: 'संकटों को हरने वाले भगवान श्री वेंकटेश्वर को मेरा सादर नमन।',
      te: 'కష్టాలను తొలగించే శ్రీ వేంకటేశ్వర స్వామికి నా నమస్కారములు.',
    },
    color: '#9E6B1E',
    icon: 'temple',
    defaultBeads: 108,
  },
  {
    id: 'om-namo-narayanaya',
    category: 'mantra',
    names: {
      en: 'Om Namo Narayanaya',
      hi: 'ॐ नमो नारायणाय',
      te: 'ఓం నమో నారాయణాయ',
    },
    scripts: {
      hi: 'ॐ नमो नारायणाय',
      te: 'ఓం నమో నారాయణాయ',
      en: 'Om Namo Narayanaya',
    },
    transliteration: 'Om Namo Narayanaya',
    meanings: {
      en: 'I offer my salutations to Narayana, the refuge and essence of all beings.',
      hi: 'समस्त प्राणियों के आश्रय भगवान नारायण को मेरा नमन।',
      te: 'సమస్త జీవులకు ఆశ్రయమైన శ్రీమన్నారాయణునికి నమస్కరిస్తున్నాను.',
    },
    color: '#21768A',
    icon: 'lotus',
    defaultBeads: 108,
  },
  {
    id: 'om-namo-bhagavate-vasudevaya',
    category: 'mantra',
    names: {
      en: 'Om Namo Bhagavate Vasudevaya',
      hi: 'ॐ नमो भगवते वासुदेवाय',
      te: 'ఓం నమో భగవతే వాసుదేవాయ',
    },
    scripts: {
      hi: 'ॐ नमो भगवते वासुदेवाय',
      te: 'ఓం నమో భగవతే వాసుదేవాయ',
      en: 'Om Namo Bhagavate Vasudevaya',
    },
    transliteration: 'Om Namo Bhagavate Vasudevaya',
    meanings: {
      en: 'Salutations to Lord Vasudeva, who dwells within all beings.',
      hi: 'सब प्राणियों में वास करने वाले भगवान वासुदेव को नमन।',
      te: 'సకల జీవులలో నివసించే భగవాన్ వాసుదేవునికి నమస్కారం.',
    },
    color: '#2E7D52',
    icon: 'diya',
    defaultBeads: 108,
  },
  {
    id: 'ram-tarak',
    category: 'mantra',
    names: {
      en: 'Sri Rama Jaya Rama',
      hi: 'श्री राम जय राम',
      te: 'శ్రీ రామ జయ రామ',
    },
    scripts: {
      hi: 'श्री राम जय राम\nजय जय राम',
      te: 'శ్రీ రామ జయ రామ\nజయ జయ రామ',
      en: 'Sri Rama Jaya Rama\nJaya Jaya Rama',
    },
    transliteration: 'Sri Rama Jaya Rama\nJaya Jaya Rama',
    meanings: {
      en: 'Victory to Sri Rama, the embodiment of dharma, peace, and compassion.',
      hi: 'धर्म, शांति और करुणा के स्वरूप श्री राम की जय हो।',
      te: 'ధర్మం, శాంతి మరియు కరుణ స్వరూపుడైన శ్రీరామునికి జయము.',
    },
    color: '#B83B2A',
    icon: 'temple',
    defaultBeads: 108,
  },
  {
    id: 'ganesha-mantra',
    category: 'mantra',
    names: {
      en: 'Om Gam Ganapataye Namah',
      hi: 'ॐ गं गणपतये नमः',
      te: 'ఓం గం గణపతయే నమః',
    },
    scripts: {
      hi: 'ॐ गं गणपतये नमः',
      te: 'ఓం గం గణపతయే నమః',
      en: 'Om Gam Ganapataye Namah',
    },
    transliteration: 'Om Gam Ganapataye Namah',
    meanings: {
      en: 'Salutations to Ganesha, remover of obstacles and lord of auspicious beginnings.',
      hi: 'विघ्नहर्ता और शुभ आरंभ के स्वामी श्री गणेश को नमन।',
      te: 'విఘ్నాలను తొలగించి శుభాలను ప్రసాదించే శ్రీ గణపతికి నమస్కారం.',
    },
    color: '#C26D27',
    icon: 'diya',
    defaultBeads: 108,
  },
  {
    id: 'mahamrityunjaya',
    category: 'mantra',
    names: {
      en: 'Mahamrityunjaya Mantra',
      hi: 'महामृत्युंजय मंत्र',
      te: 'మహామృత్యుంజయ మంత్రం',
    },
    scripts: {
      hi: 'ॐ त्र्यम्बकं यजामहे\nसुगन्धिं पुष्टिवर्धनम्\nउर्वारुकमिव बन्धनान्\nमृत्योर्मुक्षीय मामृतात्',
      te: 'ఓం త్ర్యంబకం యజామహే\nసుగంధిం పుష్టివర్ధనమ్\nఉర్వారుకమివ బంధనాత్\nమృత్యోర్ముక్షీయ మామృతాత్',
      en: 'Om Tryambakam Yajamahe\nSugandhim Pushtivardhanam\nUrvarukamiva Bandhanan\nMrityor Mukshiya Maamritat',
    },
    transliteration:
      'Om Tryambakam Yajamahe\nSugandhim Pushtivardhanam\nUrvarukamiva Bandhanan\nMrityor Mukshiya Maamritat',
    meanings: {
      en: 'We worship the three-eyed Lord who nourishes all; may we be liberated into immortality.',
      hi: 'हम त्रिनेत्र शिव का पूजन करते हैं जो सबको पुष्ट करते हैं; वे हमें भय और मृत्यु के बंधन से मुक्त करें।',
      te: 'సమస్తాన్ని పోషించే త్రినేత్రుడైన శివుని పూజిస్తున్నాము; ఆయన మమ్ములను అమృతత్వం వైపు నడిపించుగాక.',
    },
    color: '#4B5BA6',
    icon: 'moon',
    defaultBeads: 108,
  },
  {
    id: 'vakratunda-shloka',
    category: 'shloka',
    names: {
      en: 'Vakratunda Mahakaya (Ganesha Shloka)',
      hi: 'वक्रतुण्ड महाकाय श्लोक',
      te: 'వక్రతుండ మహాకాయ శ్లోకం',
    },
    scripts: {
      hi: 'वक्रतुण्ड महाकाय\nसूर्यकोटि समप्रभ\nनिर्विघ्नं कुरु मे देव\nसर्वकार्येषु सर्वदा',
      te: 'వక్రతుండ మహాకాయ\nసూర్యకోటి సమప్రభ\nనిర్విఘ్నం కురు మే దేవ\nసర్వకార్యేషు సర్వదా',
      en: 'Vakratunda Mahakaya\nSuryakoti Samaprabha\nNirvighnam Kuru Me Deva\nSarvakaryeshu Sarvada',
    },
    transliteration:
      'Vakratunda Mahakaya\nSuryakoti Samaprabha\nNirvighnam Kuru Me Deva\nSarvakaryeshu Sarvada',
    meanings: {
      en: 'O Lord with the curved trunk and brilliance of a million suns, remove all obstacles from my endeavors.',
      hi: 'हे वक्रतुण्ड महाकाय और करोड़ों सूर्यों के समान तेजस्वी देव, मेरे सभी कार्य सदा निर्विघ्न पूर्ण करें।',
      te: 'కోటి సూర్యుల తేజస్సు గల ఓ గణపతి దేవా, నా సమస్త కార్యములు ఎల్లప్పుడూ నిర్విఘ్నంగా జరిగేలా అనుగ్రహించు.',
    },
    color: '#C26D27',
    icon: 'diya',
    defaultBeads: 27,
  },
  {
    id: 'guru-brahma-shloka',
    category: 'shloka',
    names: {
      en: 'Guru Brahma Guru Vishnu',
      hi: 'गुरु ब्रह्मा गुरु विष्णु श्लोक',
      te: 'గురుర్బ్రహ్మ గురుర్విష్ణు శ్లోకం',
    },
    scripts: {
      hi: 'गुरुर्ब्रह्मा गुरुर्विष्णुः\nगुरुर्देवो महेश्वरः\nगुरुः साक्षात् परं ब्रह्म\nतस्मै श्री गुरवे नमः',
      te: 'గురుర్బ్రహ్మా గురుర్విష్ణుః\nగురుర్దేవో మహేశ్వరః\nగురుః సాక్షాత్ పరం బ్రహ్మ\nతస్మై శ్రీ గురవే నమః',
      en: 'Gurur Brahma Gurur Vishnuh\nGurur Devo Maheshvarah\nGuruh Sakshat Param Brahma\nTasmai Shri Gurave Namah',
    },
    transliteration:
      'Gurur Brahma Gurur Vishnuh\nGurur Devo Maheshvarah\nGuruh Sakshat Param Brahma\nTasmai Shri Gurave Namah',
    meanings: {
      en: 'The Guru is Brahma, Vishnu, and Maheshvara; the Guru is the Supreme Absolute itself — salutations to that Guru.',
      hi: 'गुरु ही ब्रह्मा, विष्णु और महेश हैं; गुरु साक्षात् परब्रह्म हैं, ऐसे श्री गुरु को मेरा नमन।',
      te: 'గురువే బ్రహ్మ, విష్ణువు, మహేశ్వరుడు మరియు సాక్షాత్తు పరబ్రహ్మ స్వరూపం — ఆ శ్రీ గురుదేవునికి నమస్కారం.',
    },
    color: '#9E6B1E',
    icon: 'sparkles',
    defaultBeads: 27,
  },
  {
    id: 'asato-ma-shloka',
    category: 'shloka',
    names: {
      en: 'Asato Ma Sadgamaya (Peace Shloka)',
      hi: 'असतो मा सद्गमय श्लोक',
      te: 'అసతో మా సద్గమయ శ్లోకం',
    },
    scripts: {
      hi: 'ॐ असतो मा सद्गमय\nतमसो मा ज्योतिर्गमय\nमृत्योर्मा अमृतं गमय\nॐ शान्तिः शान्तिः शान्तिः',
      te: 'ఓం అసతో మా సద్గమయ\nతమసో మా జ్యోతిర్గమయ\nమృత్యోర్మా అమృతం గమయ\nఓం శాంతిః శాంతిః శాంతిః',
      en: 'Om Asato Ma Sadgamaya\nTamaso Ma Jyotirgamaya\nMrityorma Amritam Gamaya\nOm Shantih Shantih Shantih',
    },
    transliteration:
      'Om Asato Ma Sadgamaya\nTamaso Ma Jyotirgamaya\nMrityorma Amritam Gamaya\nOm Shantih Shantih Shantih',
    meanings: {
      en: 'Lead us from untruth to truth, from darkness to light, from death to immortality. Om Peace, Peace, Peace.',
      hi: 'हमें असत्य से सत्य की ओर, अंधकार से प्रकाश की ओर और मृत्यु से अमरता की ओर ले चलें।',
      te: 'అసత్యం నుండి సత్యం వైపు, చీకటి నుండి వెలుగు వైపు, మరణం నుండి అమృతత్వం వైపు మమ్ములను నడిపించు.',
    },
    color: '#21768A',
    icon: 'sun',
    defaultBeads: 54,
  },
  {
    id: 'sarve-bhavantu-shloka',
    category: 'shloka',
    names: {
      en: 'Sarve Bhavantu Sukhinah',
      hi: 'सर्वे भवन्तु सुखिनः श्लोक',
      te: 'సర్వే భవంతు సుఖినః శ్లోకం',
    },
    scripts: {
      hi: 'सर्वे भवन्तु सुखिनः\nसर्वे सन्तु निरामयाः\nसर्वे भद्राणि पश्यन्तु\nमा कश्चिद्दुःखभाग्भवेत्',
      te: 'సర్వే భవంతు సుఖినః\nసర్వే సంతు నిరామయాః\nసర్వే భద్రాణి పశ్యంతు\nమా కశ్చిద్దుఃఖభాగ్భవేత్',
      en: 'Sarve Bhavantu Sukhinah\nSarve Santu Niramayah\nSarve Bhadrani Pashyantu\nMa Kashcid Duhkhabhag Bhavet',
    },
    transliteration:
      'Sarve Bhavantu Sukhinah\nSarve Santu Niramayah\nSarve Bhadrani Pashyantu\nMa Kashcid Duhkhabhag Bhavet',
    meanings: {
      en: 'May all beings be happy, may all be free from illness, may all behold auspiciousness, and may none suffer.',
      hi: 'सभी सुखी हों, सभी निरोग रहें, सभी का मंगल हो और कोई भी दुःखी न हो।',
      te: 'అందరూ సుఖంగా ఉండాలి, అందరూ ఆరోగ్యంగా ఉండాలి, అందరూ శుభాలనే చూడాలి, ఎవరికీ దుఃఖం కలగకూడదు.',
    },
    color: '#2E7D52',
    icon: 'lotus',
    defaultBeads: 27,
  },
  {
    id: 'hanuman-shloka',
    category: 'shloka',
    names: {
      en: 'Manojavam Marutatulyavegam (Hanuman)',
      hi: 'मनोजवं मारुततुल्यवेगं (हनुमान श्लोक)',
      te: 'మనోజవం మారుతతుల్యవేగం (హనుమాన్ శ్లోకం)',
    },
    scripts: {
      hi: 'मनोजवं मारुततुल्यवेगं\nजितेन्द्रियं बुद्धिमतां वरिष्ठम्\nवातात्मजं वानरयूथमुख्यं\nश्रीरामदूतं शरणं प्रपद्ये',
      te: 'మనోజవం మారుతతుల్యవేగం\nజితేంద్రియం బుద్ధిమతాం వరిష్ఠమ్\nవాతాత్మజం వానరయూథముఖ్యం\nశ్రీరామదూతం శరణం ప్రపద్యే',
      en: 'Manojavam Marutatulyavegam\nJitendriyam Buddhimatam Varishtham\nVatatmajam Vanarayuthamukhyam\nShriramadutam Sharanam Prapadye',
    },
    transliteration:
      'Manojavam Marutatulyavegam\nJitendriyam Buddhimatam Varishtham\nVatatmajam Vanarayuthamukhyam\nShriramadutam Sharanam Prapadye',
    meanings: {
      en: 'I take refuge in Sri Rama’s messenger Hanuman, swift as thought and wind, master of senses and foremost among the wise.',
      hi: 'मन के समान वेगवान, जितेन्द्रिय, बुद्धिमानों में श्रेष्ठ श्रीरामदूत हनुमान जी की मैं शरण लेता हूँ।',
      te: 'మనస్సు వలె వేగము గలవాడు, జితేంద్రియుడు, బుద్ధిమంతులలో శ్రేష్ఠుడైన శ్రీరామదూత హనుమంతుని శరణు వేడుచున్నాను.',
    },
    color: '#B83B2A',
    icon: 'temple',
    defaultBeads: 108,
  },
  {
    id: 'ya-devi-shloka',
    category: 'shloka',
    names: {
      en: 'Ya Devi Sarvabhuteshu (Devi Shloka)',
      hi: 'या देवी सर्वभूतेषु (देवी श्लोक)',
      te: 'యా దేవీ సర్వభూతేషు (దేవీ శ్లోకం)',
    },
    scripts: {
      hi: 'या देवी सर्वभूतेषु\nशान्तिरूपेण संस्थिता\nनमस्तस्यै नमस्तस्यै\nनमस्तस्यै नमो नमः',
      te: 'యా దేవీ సర్వభూతేషు\nశాంతిరూపేణ సంస్థితా\nనమస్తస్యై నమస్తస్యై\nనమస్తస్యై నమో నమః',
      en: 'Ya Devi Sarvabhuteshu\nShantirupena Samsthita\nNamastasyai Namastasyai\nNamastasyai Namo Namah',
    },
    transliteration:
      'Ya Devi Sarvabhuteshu\nShantirupena Samsthita\nNamastasyai Namastasyai\nNamastasyai Namo Namah',
    meanings: {
      en: 'Salutations again and again to the Divine Mother who abides in all beings in the form of Peace.',
      hi: 'जो देवी सभी प्राणियों में शांति रूप से विराजमान हैं, उन्हें बारंबार प्रणाम।',
      te: 'సకల ప్రాణులలో శాంతి స్వరూపిణిగా నివసించే ఆ జగన్మాతకు మాటిమాటికీ నమస్కారములు.',
    },
    color: '#C2597E',
    icon: 'lotus',
    defaultBeads: 108,
  },
  {
    id: 'navarna-mantra',
    category: 'mantra',
    names: {
      en: 'Om Aim Hreem Kleem (Navarna Mantra)',
      hi: 'नवार्ण मंत्र (दुर्गा मंत्र)',
      te: 'నవార్ణ మంత్రం (దుర్గా దేవి)',
    },
    scripts: {
      hi: 'ॐ ऐं ह्रीं क्लीं\nचामुण्डायै विच्चे',
      te: 'ఓం ఐం హ్రీం క్లీం\nచాముండాయై విచ్చే',
      en: 'Om Aim Hreem Kleem\nChamundaye Vichche',
    },
    transliteration: 'Om Aim Hreem Kleem\nChamundaye Vichche',
    meanings: {
      en: 'Sacred nine-syllable Devi mantra invoking wisdom, grace, and inner strength.',
      hi: 'ज्ञान, करुणा और आत्मबल जागृत करने वाला पवित्र नवार्ण देवी मंत्र।',
      te: 'జ్ఞానం, అనుగ్రహం మరియు అంతర్గత శక్తిని ప్రసాదించే పవిత్ర నవార్ణ దేవీ మంత్రం.',
    },
    color: '#B83B2A',
    icon: 'diya',
    defaultBeads: 108,
  },
  {
    id: 'sahana-vavatu-shloka',
    category: 'shloka',
    names: {
      en: 'Om Sahana Vavatu (Shanti Shloka)',
      hi: 'ॐ सह नाववतु (शांति श्लोक)',
      te: 'ఓం సహ నావవతు (శాంతి శ్లోకం)',
    },
    scripts: {
      hi: 'ॐ सह नाववतु\nसह नौ भुनक्तु\nसह वीर्यं करवावहै\nतेजस्वि नावधीतमस्तु\nमा विद्विषावहै\nॐ शान्तिः शान्तिः शान्तिः',
      te: 'ఓం సహ నావవతు\nసహ నౌ భునక్తు\nసహ వీర్యం కరవావహై\nతేజస్వి నావధీతమస్తు\nమా విద్విషావహై\nఓం శాంతిః శాంతిః శాంతిః',
      en: 'Om Sahana Vavatu\nSahanau Bhunaktu\nSaha Viryam Karavavahai\nTejasvi Navadhitamastu\nMa Vidvishavahai\nOm Shantih Shantih Shantih',
    },
    transliteration:
      'Om Sahana Vavatu\nSahanau Bhunaktu\nSaha Viryam Karavavahai\nTejasvi Navadhitamastu\nMa Vidvishavahai\nOm Shantih Shantih Shantih',
    meanings: {
      en: 'May the Divine protect and nourish us together; may we grow in strength and harmony without ill will.',
      hi: 'ईश्वर हम दोनों की रक्षा और पोषण करें; हमारा अध्ययन तेजस्वी हो और हम परस्पर द्वेष न करें।',
      te: 'పరమాత్మ మనందరినీ రక్షించి పోషించుగాక; మనం కలిసి శక్తితో విజ్ఞానాన్ని పొంది ద్వేషం లేకుండా శాంతితో జీవించాలి.',
    },
    color: '#21768A',
    icon: 'sparkles',
    defaultBeads: 27,
  },
  {
    id: 'tvameva-mata-shloka',
    category: 'shloka',
    names: {
      en: 'Tvameva Mata Cha Pita Tvameva',
      hi: 'त्वमेव माता च पिता त्वमेव श्लोक',
      te: 'త్వమేవ మాతా చ పితా త్వమేవ శ్లోకం',
    },
    scripts: {
      hi: 'त्वमेव माता च पिता त्वमेव\nत्वमेव बन्धुश्च सखा त्वमेव\nत्वमेव विद्या द्रविणं त्वमेव\nत्वमेव सर्वं मम देव देव',
      te: 'త్వమేవ మాతా చ పితా త్వమేవ\nత్వమేవ బంధుశ్చ సఖా త్వమేవ\nత్వమేవ విద్యా ద్రవిణం త్వమేవ\nత్వమేవ సర్వం మమ దేవ దేవ',
      en: 'Tvameva Mata Cha Pita Tvameva\nTvameva Bandhushcha Sakha Tvameva\nTvameva Vidya Dravinam Tvameva\nTvameva Sarvam Mama Deva Deva',
    },
    transliteration:
      'Tvameva Mata Cha Pita Tvameva\nTvameva Bandhushcha Sakha Tvameva\nTvameva Vidya Dravinam Tvameva\nTvameva Sarvam Mama Deva Deva',
    meanings: {
      en: 'You alone are my mother, father, kin, friend, wisdom, and treasure — O Lord of Lords, You are my all.',
      hi: 'हे देवाधिदेव, आप ही मेरी माता, पिता, बंधु, सखा, विद्या, धन और सर्वस्व हैं।',
      te: 'ఓ దేవదేవా, నీవే నా తల్లివి, తండ్రివి, బంధువువి, మిత్రుడవు, విద్యవు, సంపదవు — నాకు సర్వస్వం నీవే.',
    },
    color: '#7A543E',
    icon: 'om',
    defaultBeads: 54,
  },
  {
    id: 'om-mani-padme-hum',
    category: 'mantra',
    names: {
      en: 'Om Mani Padme Hum',
      hi: 'ॐ मणि पद्मे हूँ',
      te: 'ఓం మణి పద్మే హూం',
    },
    scripts: {
      hi: 'ॐ मणि पद्मे हूँ',
      te: 'ఓం మణి పద్మే హూం',
      en: 'Om Mani Padme Hum',
    },
    transliteration: 'Om Mani Padme Hum',
    meanings: {
      en: 'Praise to the jewel in the lotus — the union of wisdom and compassion.',
      hi: 'कमल में स्थित रत्न — प्रज्ञा और करुणा के मिलन को नमन।',
      te: 'పద్మంలోని మణికి — ప్రజ్ఞ మరియు కరుణల కలయికకు నమస్కారం.',
    },
    color: '#C2597E',
    icon: 'lotus',
    defaultBeads: 108,
  },
  {
    id: 'waheguru',
    category: 'mantra',
    names: {
      en: 'Waheguru Simran',
      hi: 'वाहेगुरु सिमरन',
      te: 'వాహెగురు సిమ్రన్',
    },
    scripts: {
      hi: 'वाहेगुरु\nਵਾਹਿਗੁਰੂ',
      te: 'వాహెగురు\nਵਾਹਿਗੁਰੂ',
      en: 'Waheguru',
    },
    transliteration: 'Waheguru',
    meanings: {
      en: 'Praise to the Wondrous Enlightener who dispels darkness and brings light.',
      hi: 'अज्ञान रूपी अंधकार को दूर कर प्रकाश देने वाले अद्भुत गुरु को नमन।',
      te: 'అజ్ఞానమనే చీకటిని తొలగించి వెలుగును ప్రసాదించే అద్భుత గురువుకు వందనం.',
    },
    color: '#7A543E',
    icon: 'sparkles',
    defaultBeads: 108,
  },
];
