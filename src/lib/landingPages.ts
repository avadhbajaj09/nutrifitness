export interface LandingHighlight {
  title: string;
  detail: string;
}

export interface LandingComparisonRow {
  product: string;
  goal: string;
  keySpec: string;
  bestFor: string;
}

export interface LandingFaq {
  q: string;
  a: string;
}

export interface SelectionLandingPage {
  slug: string;
  badge: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  tagline: string;
  intro: string;
  targetKeywords: string[];
  productSlugs: string[];
  highlights: LandingHighlight[];
  comparisonRows: LandingComparisonRow[];
  faqs: LandingFaq[];
  relatedLinks: { label: string; href: string }[];
}

export interface RetargetingLandingPage {
  slug: string;
  audienceTag: string;
  headline: string;
  subheadline: string;
  metaTitle: string;
  metaDescription: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  promoBanner: string;
  productSlugs: string[];
  objectionBusters: { title: string; text: string }[];
  faqs: LandingFaq[];
}

export const SELECTION_LANDING_PAGES: SelectionLandingPage[] = [
  {
    slug: 'whey-isolate-proteines-europe',
    badge: 'Sélection Top Ventes · Protéines',
    h1: 'Meilleures Whey Isolate CFM, Bio & Grass-Fed (Suisse & Europe)',
    metaTitle: 'Acheter Whey Isolate CFM, Bio & Grass-Fed | Livraison Suisse & Europe',
    metaDescription: 'Comparez nos bestsellers protéines : Marvelous ISO Bulk Bio 2kg, Muscles Whey 2kg, Dirty Squads ISO 90X CFM sans lactose & Ghost Whey. Stock CH & UE sans frais de douane.',
    tagline: 'Nos 6 protéines les plus plébiscitées — filtration CFM à froid, lait Grass-Fed et alternatives sans lactose.',
    intro: "Vous cherchez une protéine whey propre, digeste et réellement dosée en acides aminés ? Cette sélection rassemble nos 6 meilleures références en Suisse et en Europe : de la Whey Biologique ISO Bulk 2kg et l'Isolat CFM 90% sans lactose de Dirty Squads jusqu'à la protéine de bœuf hydrolysée El Toro et Ghost 100% Whey. Expédition rapide depuis Genève (Suisse) ou le Portugal (UE) sans frais de douane.",
    targetKeywords: [
      'whey isolate cfm sans lactose',
      'acheter whey proteine europe',
      'whey grass fed 2kg',
      'marvelous iso bulk whey',
      'dirty squads iso 90x'
    ],
    productSlugs: [
      'iso-bulk-whey-biologique',
      'muscles-whey-2kg',
      'iso-90x-cfm-1kg',
      'iso-80x-grass-fed-2kg',
      'el-toro-100-clear-beef-proteine-18kg',
      'ghost-whey-918g'
    ],
    highlights: [
      { title: 'Filtration Douce CFM 90%', detail: 'ISO 90X CFM élimine lactose et lipides tout en préservant les fractions bioactives.' },
      { title: 'Options Bio & Grass-Fed', detail: 'ISO Bulk Biologique et ISO 80X de pâturage pour une traçabilité laitière irréprochable.' },
      { title: 'Alternative 0% Lactose', detail: 'El Toro 100% Beef Protein hydrolysée pour ceux qui évitent totalement les produits laitiers.' },
      { title: '0 Frais de Douane CH & UE', detail: 'Livraison 1–2j en Suisse (Genève) et 2–4j en France, Belgique et Europe (Portugal).' }
    ],
    comparisonRows: [
      { product: 'Marvelous ISO Bulk Whey Bio 2kg', goal: 'Pureté Bio & Sèche', keySpec: 'Whey biologique microfiltrée, sans arôme artificiel', bestFor: 'Athlètes cherchant une whey bio propre en grand format' },
      { product: 'Marvelous Muscles Whey 2kg', goal: 'Muscle & Rapport Qualité/Prix', keySpec: 'Whey concentrée ultra-filtrée riche en BCAA', bestFor: 'Usage quotidien économique avec goût gourmand' },
      { product: 'Dirty Squads ISO 90X CFM 1kg', goal: 'Sèche & Zéro Lactose', keySpec: '90% protéines CFM microfiltrées à froid', bestFor: 'Définition musculaire et estomacs sensibles au lactose' },
      { product: 'Dirty Squads ISO 80X Grass-Fed 2kg', goal: 'Prise de Muscle Qualité', keySpec: 'Lait de vaches nourries à l\'herbe, pot 2kg', bestFor: 'Qualité laitière supérieure pour toute l\'année' },
      { product: 'El Toro 100% Beef Protein 1.8kg', goal: 'Sans Produits Laitiers', keySpec: 'Isolat de bœuf hydrolysé, 0 lactose, 0 graisse', bestFor: 'Intolérants au lactose et digestion ultra-rapide' }
    ],
    faqs: [
      { q: 'Quelle whey choisir pour éviter les ballonnements ?', a: 'Optez pour Dirty Squads ISO 90X CFM (microfiltrée sans lactose) ou El Toro Beef Protein (0% lait). Elles offrent une digestion très légère.' },
      { q: 'Quel est le meilleur format économique pour une cure de 2 mois ?', a: 'Les pots de 2 kg comme Marvelous Muscles Whey 2kg ou Dirty Squads ISO 80X Grass-Fed 2kg offrent environ 65 portions au meilleur coût par shaker.' },
      { q: 'Y a-t-il des frais de douane pour une livraison en France ou en Belgique ?', a: 'Non. Les commandes européennes sont expédiées depuis notre entrepôt en Union Européenne (Portugal), sans passage en douane suisse.' }
    ],
    relatedLinks: [
      { label: 'Toutes les Protéines & Whey', href: '/categorie/proteines/' },
      { label: 'Marque Marvelous Nutrition', href: '/marque/marvelous/' },
      { label: 'Marque Dirty Squads', href: '/marque/dirty-squads/' }
    ]
  },
  {
    slug: 'creatine-monohydrate-creapure',
    badge: 'Sélection Top Ventes · Force & ATP',
    h1: 'Créatine Monohydrate 200 Mesh & Creapure® 99.99% (Suisse & Europe)',
    metaTitle: 'Acheter Créatine Monohydrate & Creapure® 99.99% | Livraison CH & Europe',
    metaDescription: 'Comparez nos meilleures créatines dès 9.90 CHF : Label allemand Creapure® 99.99% (BigMan, Dirty Squads) et Monohydrate 200 Mesh (Applied Nutrition, Marvelous). Livraison rapide CH & UE.',
    tagline: 'Pureté laboratoire garantie — Creapure® fabriquée en Allemagne et poudres micronisées 200 Mesh sans additif.',
    intro: "La créatine monohydrate est le complément de force et de volume musculaire le plus validé scientifiquement. Découvrez notre sélection des 6 meilleures créatines pures du catalogue — incluant le label allemand Creapure® (pureté certifiée 99.99%) et les poudres micronisées 200 Mesh à dissolution instantanée, expédiées sans frais de douane en Suisse et en Europe.",
    targetKeywords: [
      'creatine',
      'creatine monohydrate',
      'creatine creapure',
      'acheter creatine europe',
      'creatine 200 mesh'
    ],
    productSlugs: [
      'marvelous-line-creatine-monohydrate-pure',
      'applied-creatine-monohydrate-250g',
      'dirty-squads-creapure-creatine-pure',
      'creapure-bigman-300g',
      'creatine-poudre-90g',
      'marvelous-creatine-monohydrate-aromatisee'
    ],
    highlights: [
      { title: 'Label Allemand Creapure®', detail: 'Synthétisée par Alzchem en Allemagne avec 99.99% de pureté certifiée sans métaux lourds.' },
      { title: 'Micronisation 200 Mesh', detail: 'Poudre ultra-fine qui se disperse instantanément dans l\'eau ou votre shaker de whey.' },
      { title: 'Dès 9.90 CHF pour Tester', detail: 'Format découverte 90g (BigMan) jusqu\'aux cures complètes de 250g et 300g (60 à 100 jours).' },
      { title: 'Expédition Rapide CH & UE', detail: 'Stock permanent à Genève (1–2j CH) et en Europe (2–4j UE) sans frais de douane.' }
    ],
    comparisonRows: [
      { product: 'Dirty Squads Creapure® 300g', goal: 'Pureté Maximale 99.99%', keySpec: 'Label Creapure® Allemagne, 60–100 doses', bestFor: 'Compétiteurs et sportifs exigeant le label Alzchem' },
      { product: 'BigMan Creapure® 300g', goal: 'Pureté Creapure® & Prix', keySpec: 'Label Creapure® 99.99% sans arôme', bestFor: 'Cure longue de haute pureté au meilleur tarif' },
      { product: 'Applied Nutrition Créatine 250g', goal: 'Force & Dissolution', keySpec: '100% monohydrate micronisée pure UK', bestFor: 'Mélange facile dans la whey ou le pré-workout' },
      { product: 'Marvelous Créatine Pure 300g', goal: 'Puissance ATP Quotidienne', keySpec: 'Monohydrate micronisée 200 Mesh', bestFor: 'Cure complète de 2 à 3 mois sans grumeaux' },
      { product: 'BigMan Créatine 90g', goal: 'Format Découverte / Voyage', keySpec: 'Poudre micronisée 90g dès 9.90 CHF', bestFor: 'Débuter la créatine ou emporter en déplacement' }
    ],
    faqs: [
      { q: 'Quelle différence entre créatine monohydrate standard et Creapure® ?', a: 'Creapure® est une créatine monohydrate brevetée fabriquée en Allemagne avec une pureté certifiée de 99.99% et zéro résidu de synthèse. Les deux augmentent la force et l\'ATP de manière identique.' },
      { q: 'Quelle dose prendre par jour et faut-il une phase de charge ?', a: 'Prenez 3 à 5 g par jour tous les jours (y compris les jours de repos). Aucune phase de charge n\'est nécessaire : les réserves musculaires sont saturées en 3 à 4 semaines.' },
      { q: 'Peut-on mélanger la créatine directement dans son shaker de whey ?', a: 'Oui, c\'est même idéal : l\'association avec les protéines et glucides post-entraînement améliore l\'assimilation musculaire.' }
    ],
    relatedLinks: [
      { label: 'Catégorie Créatine Monohydrate', href: '/categorie/creatine/' },
      { label: 'Guide : Creapure® vs Standard', href: '/blog/creatine-monohydrate-ou-creapure/' },
      { label: 'Marque BigMan Nutrition', href: '/marque/bigman/' }
    ]
  },
  {
    slug: 'pre-workout-abe-ghost-sans-stim',
    badge: 'Sélection Top Ventes · Énergie & Pump',
    h1: 'Pré-Workout ABE, Ghost Legend & Sans Stimulants (Suisse & Europe)',
    metaTitle: 'Acheter Pré-Workout ABE, Ghost & Sans Stim | Livraison Suisse & Europe',
    metaDescription: 'Comparez nos boosters pré-workout N°1 : Applied Nutrition ABE 315g, ABE Energy Drink, Ghost Pre-Workout 645g et Marvelous Infected Sans Caféine. Stock CH & UE sans douane.',
    tagline: 'Focus laser, congestion intense et options 100% sans caféine pour vos séances en soirée.',
    intro: "Que vous cherchiez le coup de fouet légendaire d'Applied Nutrition ABE, la transparence totale de Ghost Pre-Workout ou un booster 100% sans stimulants pour vous entraîner le soir sans sacrifier votre sommeil, retrouvez nos bestsellers pré-workout en stock dédouané pour la Suisse et l'Europe.",
    targetKeywords: [
      'abe pre workout',
      'ghost pre workout',
      'pre workout sans stim',
      'abe energy drink',
      'acheter pre workout europe'
    ],
    productSlugs: [
      'abe-ultimate-pre-workout-315g',
      'ghost-pre-workout-645g',
      'abe-drink',
      'marvelous-infected-pre-workout-sans-stimulant',
      'infected-pre-workout-sans-stim-500g'
    ],
    highlights: [
      { title: 'ABE & Ghost Déjà Dédouanés', detail: 'Import officiel UK & US déjà en stock — zéro taxe douanière post-Brexit ou US.' },
      { title: 'Formules Pump Sans Caféine', detail: 'Marvelous Infected Sans Stim pour des séances intenses après 17h sans insomnie.' },
      { title: 'Poudre & Canettes RTD', detail: 'Pots économiques 30 doses ou canettes ABE Energy Drink 330ml zéro sucre prêtes à boire.' },
      { title: 'Dosages Clairs & Efficaces', detail: 'Citrulline malate, bêta-alanine, nootropiques et caféine dosés avec précision.' }
    ],
    comparisonRows: [
      { product: 'Applied Nutrition ABE 315g', goal: 'Énergie & Intensité Maximale', keySpec: 'Caféine + TeaCrine® + citrulline + bêta-alanine + créatine', bestFor: 'Séances lourdes matin/après-midi nécessitant un gros boost' },
      { product: 'Ghost Pre-Workout 645g', goal: 'Focus, Pump & Goût Iconique', keySpec: 'Étiquette 100% transparente, nootropiques & saveurs cultes', bestFor: 'Athlètes voulant une formule transparente sans crash' },
      { product: 'ABE Energy Drink 330ml', goal: 'Prêt-à-Boire Zéro Sucre', keySpec: '200mg caféine, citrulline, 0 sucre, vitamines B', bestFor: 'Boost rapide avant la salle sans shaker' },
      { product: 'Marvelous Infected Sans Stim', goal: 'Congestion Soir Zéro Caféine', keySpec: '0mg caféine, haute dose citrulline & vasodilatateurs', bestFor: 'Entraînements après 17h ou sensibles à la caféine' }
    ],
    faqs: [
      { q: 'Quel pré-workout choisir si je m\'entraîne à 19h ou 20h ?', a: 'Choisissez impérativement Marvelous Infected Sans Stimulant : il booste la congestion et l\'endurance musculaire sans aucune caféine.' },
      { q: 'ABE ou Ghost Pre-Workout : lequel est le plus fort ?', a: 'ABE est très percutant sur l\'énergie rapide (caféine + TeaCrine® + bêta-alanine), tandis que Ghost offre un excellent équilibre entre focus mental, pump et saveurs exceptionnelles.' },
      { q: 'Y a-t-il des frais de douane sur ABE (UK) ou Ghost (US) ?', a: 'Non, tous nos stocks sont déjà importés et dédouanés en Suisse et en Union Européenne.' }
    ],
    relatedLinks: [
      { label: 'Catégorie Pré-Workout', href: '/categorie/pre-workout-energie/' },
      { label: 'Marque Applied Nutrition', href: '/marque/applied-nutrition/' },
      { label: 'Marque Ghost Lifestyle', href: '/marque/ghost/' }
    ]
  },
  {
    slug: 'snacks-keto-avoine-dietetique',
    badge: 'Sélection Top Ventes · Keto & Diététique',
    h1: 'Snacks Keto Protéinés, Piadina Low-Carb & Farines d\'Avoine (CH & Europe)',
    metaTitle: 'Acheter Snacks Keto Protéinés & Farine d\'Avoine | Pronutrition CH & UE',
    metaDescription: 'Tenez votre diète avec plaisir : Pronutrition Sandwich Keto Bar, Piadina Keto Wrap, Croissant Keto et Farine d\'Avoine Micronisée 1kg. Livraison rapide Suisse & Europe.',
    tagline: 'L\'alimentation sportive italienne Pronutrition : gourmandise low-carb, fibres et zéro sucre ajouté.',
    intro: "Réussir une sèche ou un régime cétogène demande des collations qui coupent réellement la faim sans ruiner vos macros. Retrouvez notre sélection bestsellers Pronutrition — Sandwich Keto Bar, Piadina Keto Wrap, Cornetto Keto et Farine d'Avoine Micronisée 1kg — livrés en 1–4 jours en Suisse et en Europe.",
    targetKeywords: [
      'pronutrition keto',
      'sandwich keto bar',
      'piadina keto wrap',
      'farine avoine micronisee musculation',
      'snack keto proteine europe'
    ],
    productSlugs: [
      'sandwich-keto-bar',
      'piadina-keto-120g',
      'cornetto-croissant-keto-50g',
      'farine-davoine-1kg'
    ],
    highlights: [
      { title: 'Ultra-Faible en Glucides', detail: 'Gamme keto italienne conçue pour maintenir la cétose ou le déficit calorique.' },
      { title: 'Riche en Protéines & Fibres', detail: 'Haute satiété pour remplacer les biscuits et pains industriels.' },
      { title: 'Avoine Micronisée Sans Grumeaux', detail: 'Idéale pour porridges, shakers petit-déjeuner et pancakes protéinés.' },
      { title: 'Expédition Express CH & UE', detail: 'Stock frais expédié rapidement sans frais de douane.' }
    ],
    comparisonRows: [
      { product: 'Pronutrition Sandwich Keto Bar 55g', goal: 'Collation Sucrée Low-Carb', keySpec: 'Biscuit protéiné croquant très faible en glucides', bestFor: 'Pause 16h ou dessert en sèche/keto' },
      { product: 'Pronutrition Piadina Keto 120g', goal: 'Repas Salé Low-Carb', keySpec: 'Wrap protéiné riche en fibres', bestFor: 'Déjeuners et dîners rapides pauvres en glucides' },
      { product: 'Cornetto Croissant Keto 50g', goal: 'Petit-Déjeuner Keto', keySpec: 'Croissant moelleux low-carb prêt à déguster', bestFor: 'Petit-déjeuner plaisir sans pic de glycémie' },
      { product: 'Farine d\'Avoine Micronisée 1kg', goal: 'Énergie & Prise de Masse', keySpec: 'Glucides complexes à dissolution instantanée', bestFor: 'Porridges et pancakes sportifs' }
    ],
    faqs: [
      { q: 'Les snacks Pronutrition Keto conviennent-ils au régime cétogène strict ?', a: 'Oui, les références Sandwich Keto Bar, Piadina Keto et Cornetto Keto sont formulées avec un taux de glucides nets très bas et riches en fibres et protéines.' },
      { q: 'Comment préparer la farine d\'avoine micronisée Pronutrition ?', a: 'Mélangez 50 à 80 g avec de l\'eau ou du lait végétal (froid au shaker ou chaud en porridge), idéalement avec une dosette de whey.' }
    ],
    relatedLinks: [
      { label: 'Marque Pronutrition', href: '/marque/pronutrition/' },
      { label: 'Catégorie Snacks & Diététique', href: '/categorie/snacks-healthy-food/' }
    ]
  },
  {
    slug: 'recuperation-hydratation-sportive',
    badge: 'Sélection Top Ventes · Intra & Récupération',
    h1: 'Hydratation, Cluster Dextrin®, EAA & Glutamine Kyowa® (Suisse & Europe)',
    metaTitle: 'Hydratation Sportive, Cluster Dextrin®, EAA & Glutamine | CH & Europe',
    metaDescription: 'Optimisez votre endurance et récupération : Marvelous Hydralytes, L-Glutamine Kyowa Quality®, Savior Post-Workout, Cluster Dextrin® 1kg & Amino X9 EAA. Livraison CH & UE.',
    tagline: 'Maintenez votre intensité sur les séances longues et accélérez la réparation musculaire.',
    intro: "La performance ne s'arrête pas à la dernière série : une hydratation minérale précise pendant l'effort et des acides aminés purs juste après accélèrent considérablement la récupération. Cette sélection réunit nos bestsellers intra et post-entraînement : Hydralytes, Cluster Dextrin® 1kg, Amino X9 (9 EAA), L-Glutamine Kyowa Quality® et Savior Post-Workout.",
    targetKeywords: [
      'electrolytes sport europe',
      'cluster dextrin 1kg acheter',
      'glutamine kyowa quality',
      'eaa acides amines essentiels',
      'marvelous hydralytes'
    ],
    productSlugs: [
      'marvelous-hydralytes-electrolytes-eau-de-coco',
      'marvelous-glutamine-kyowa-300g',
      'savior-recuperation-950g',
      'dirty-cluster-dex-1kg',
      'dirty-amino-x9-300g',
      'glutamine-bigman-kyowa-300g'
    ],
    highlights: [
      { title: 'Label Japonais Kyowa Quality®', detail: 'L-Glutamine fermentée d\'une pureté pharmaceutique pour muscles et digestion.' },
      { title: 'Cluster Dextrin® Intra-Workout', detail: 'Dextrine cyclique à faible osmolarité : énergie continue sans lourdeur d\'estomac.' },
      { title: 'Hydratation & Eau de Coco', detail: 'Hydralytes recharge instantanément sodium, potassium et magnésium perdus par la sueur.' },
      { title: 'Spectre Complet 9 EAA', detail: 'Amino X9 apporte les 9 acides aminés essentiels pour bloquer le catabolisme.' }
    ],
    comparisonRows: [
      { product: 'Marvelous Hydralytes', goal: 'Hydratation & Anti-Crampes', keySpec: 'Électrolytes complets + poudre d\'eau de coco', bestFor: 'Séances chaudes, crossfit, running et musculation intense' },
      { product: 'Dirty Squads Cluster Dextrin® 1kg', goal: 'Carburant Intra-Workout', keySpec: 'Dextrine cyclique hautement ramifiée (HBCD) pure', bestFor: 'Entraînements >60 min à haute intensité' },
      { product: 'Dirty Squads Amino X9 EAA 300g', goal: 'Anti-Catabolisme', keySpec: '9 acides aminés essentiels + BCAA', bestFor: 'Boisson intra-entraînement couplée à Cluster Dextrin®' },
      { product: 'L-Glutamine Kyowa Quality® 300g', goal: 'Récupération & Intestin', keySpec: 'Label Kyowa Quality® 100% pure', bestFor: 'Récupération musculaire et confort intestinal post-effort' },
      { product: 'Marvelous Savior Post-Workout', goal: 'Récupération Tout-en-Un', keySpec: 'Formule complète post-entraînement 950g', bestFor: 'Recharge rapide complète juste après la séance' }
    ],
    faqs: [
      { q: 'Pourquoi associer Cluster Dextrin® et EAA pendant l\'entraînement ?', a: 'La Cluster Dextrin® fournit une énergie glucidique ultra-digeste tandis que les 9 EAA fournissent les acides aminés essentiels pour limiter la dégradation musculaire.' },
      { q: 'À quoi sert le label Kyowa Quality® sur la L-Glutamine ?', a: 'Kyowa Hakko est le leader japonais des acides aminés par fermentation végétale, garantissant une pureté et une traçabilité pharmaceutiques.' }
    ],
    relatedLinks: [
      { label: 'Catégorie Acides Aminés & BCAA', href: '/categorie/acides-amines-recuperation/' },
      { label: 'Catégorie Hydratation', href: '/categorie/pendant-effort-hydratation/' }
    ]
  },
  {
    slug: 'sommeil-stress-ashwagandha-magnesium',
    badge: 'Sélection Top Engagement · Santé & Sommeil',
    h1: 'Ashwagandha KSM-66®, Magnésium Bisglycinate, Glycine & Berbérine',
    metaTitle: 'Ashwagandha KSM-66®, Magnésium Bisglycinate & Sommeil | Suisse & Europe',
    metaDescription: 'Améliorez sommeil profond, gestion du stress et digestion : Ashwagandha KSM-66®, Magnésium Bisglycinate chélaté, Pure Glycine, Berbérine & Bromélaïne. Livraison CH & UE.',
    tagline: 'Formes chélatées et extraits cliniques standardisés pour récupérer nerveusement et digérer sereinement.',
    intro: "C'est pendant le sommeil profond que vos muscles récupèrent et que vos hormones s'équilibrent. Cette sélection rassemble nos actifs les plus documentés pour le système nerveux, le stress et la digestion : Ashwagandha KSM-66®, Magnésium Bisglycinate chélaté (sans effet laxatif), Pure Glycine 300g, Berbérine pure, Bromélaïne 1000mg et Collagène Peptan®.",
    targetKeywords: [
      'ashwagandha ksm 66 acheter',
      'magnesium bisglycinate chelate',
      'pure glycine sommeil',
      'berberine pure europe',
      'complements sommeil stress suisse'
    ],
    productSlugs: [
      'ashwagandha-ksm-66-600mg',
      'magnesium-bisglycinate-60-tabs',
      'glycine-300g',
      'berberina-60-tabs',
      'bromelaine-60-tabs-1000mg',
      'peptan-collagen-lemon-300g'
    ],
    highlights: [
      { title: 'Ashwagandha KSM-66® Brevetée', detail: 'Extrait racine spectre complet titré à 5% de withanolides contre le stress et le cortisol.' },
      { title: 'Magnésium Bisglycinate Chélaté', detail: 'Haute biodisponibilité et tolérance intestinale parfaite, contrairement à l\'oxyde.' },
      { title: 'Glycine & Peptan® Collagène', detail: 'Synergie prouvée pour la profondeur du sommeil et la réparation des tendons.' },
      { title: 'Digestion & Glycémie', detail: 'Bromélaïne 1000mg et Berbérine pure Pronutrition pour un métabolisme optimal.' }
    ],
    comparisonRows: [
      { product: 'BigMan Ashwagandha KSM-66® 600mg', goal: 'Stress & Équilibre Cortisol', keySpec: 'Extrait breveté KSM-66® 5% withanolides', bestFor: 'Périodes de stress élevé et récupération nerveuse' },
      { product: 'Magnésium Bisglycinate Chélaté', goal: 'Système Nerveux & Crampes', keySpec: 'Forme bisglycinate haute absorption, 0 trouble digestif', bestFor: 'Détente musculaire et qualité du sommeil' },
      { product: 'BigMan Pure Glycine 300g', goal: 'Sommeil Réparateur & Collagène', keySpec: '100% L-Glycine pure en poudre', bestFor: 'Prise 3–5g avant le coucher pour sommeil profond' },
      { product: 'Pronutrition Berbérine Pure', goal: 'Glycémie & Insuline', keySpec: '60 comprimés concentrés', bestFor: 'Gestion des glucides et santé métabolique' },
      { product: 'Pronutrition Bromélaïne 1000mg', goal: 'Confort Digestif', keySpec: 'Enzyme naturelle dosée à 1000mg', bestFor: 'Digestion des repas riches en protéines' }
    ],
    faqs: [
      { q: 'Peut-on prendre Ashwagandha KSM-66®, Magnésium Bisglycinate et Glycine ensemble ?', a: 'Oui, cette combinaison est très appréciée le soir (30 à 60 minutes avant le coucher) car chaque ingrédient agit de manière complémentaire sur la détente nerveuse et le sommeil.' },
      { q: 'Pourquoi préférer le magnésium bisglycinate au magnésium marin ?', a: 'La forme bisglycinate est liée à la glycine, ce qui maximise son absorption intestinale sans provoquer les inconforts digestifs fréquents avec l\'oxyde marin.' }
    ],
    relatedLinks: [
      { label: 'Catégorie Bien-Être & Sommeil', href: '/categorie/bien-etre-sommeil-digestion/' },
      { label: 'Catégorie Vitamines & Minéraux', href: '/categorie/vitamines-mineraux/' }
    ]
  }
];

export const RETARGETING_LANDING_PAGES: RetargetingLandingPage[] = [
  {
    slug: 'finaliser-commande',
    audienceTag: 'Offre Retour Panier · Suisse & Europe',
    headline: 'Votre sélection NutriFitness vous attend — 0 frais de douane',
    subheadline: 'Expédition le jour même depuis Genève (Suisse 1–2j) ou le Portugal (Europe 2–4j). Livraison offerte dès 75 CHF et paiement sécurisé TWINT / Cartes.',
    metaTitle: 'Finalisez votre commande NutriFitness | Stock Suisse & Europe',
    metaDescription: 'Reprenez votre panier NutriFitness en 1 clic. Livraison express 1–2j en Suisse (offerte dès 75 CHF) et 2–4j en Europe sans frais de douane.',
    primaryCtaLabel: 'Reprendre ma commande maintenant',
    primaryCtaHref: '/commande/',
    secondaryCtaLabel: 'Voir mon panier',
    secondaryCtaHref: '/panier/',
    promoBanner: '⚡ Livraison offerte dès 75 CHF en Suisse · 🇪🇺 0 frais de douane en Europe · ⭐ 4.9/5 (117+ avis vérifiés)',
    productSlugs: [
      'applied-creatine-monohydrate-250g',
      'sandwich-keto-bar',
      'abe-drink',
      'magnesium-bisglycinate-60-tabs'
    ],
    objectionBusters: [
      { title: 'Zéro Frais de Douane Garantis', text: 'Stock à Genève pour la Suisse et au Portugal pour l\'UE : vous payez uniquement le prix affiché, jamais de taxe surprise.' },
      { title: 'Expédition Rapide & Suivie', text: 'Commande validée avant 14h (CH) ou 12h (EU) expédiée le jour même avec numéro de suivi.' },
      { title: 'Paiement Sécurisé & Retours 14j', text: 'TWINT, PostFinance, Visa, Mastercard et Apple Pay avec droit de retour de 14 jours.' }
    ],
    faqs: [
      { q: 'Vais-je payer des frais de douane à la livraison ?', a: 'Non. Les commandes suisses partent de notre stock à Genève et les commandes UE partent directement de notre plateforme au Portugal.' },
      { q: 'Comment bénéficier de la livraison gratuite ?', a: 'En Suisse, la livraison PostPac Priority est automatiquement offerte dès 75 CHF d\'achat (ou Click & Collect gratuit en 2h à Genève).' }
    ]
  },
  {
    slug: 'pack-whey-europe',
    audienceTag: 'Sélection Protéines & Whey · Offre Directe',
    headline: 'Passez à une Whey Pure — CFM Sans Lactose, Bio ou Grass-Fed',
    subheadline: 'Vous avez consulté nos protéines : comparez nos 4 bestsellers en stock immédiat et complétez avec une créatine pure pour maximiser vos résultats.',
    metaTitle: 'Pack Whey Isolate & Protéines Pures | NutriFitness Suisse & Europe',
    metaDescription: 'Commandez nos meilleures Whey Isolate CFM, Bio & Grass-Fed avec livraison rapide Suisse (1-2j) & Europe (2-4j) sans frais de douane.',
    primaryCtaLabel: 'Voir les Whey en stock ci-dessous',
    primaryCtaHref: '#offre-produits',
    secondaryCtaLabel: 'Toute la catégorie Protéines',
    secondaryCtaHref: '/categorie/proteines/',
    promoBanner: '🔥 Bestsellers Protéines en stock immédiat · Livraison offerte dès 75 CHF (CH) · 0 douane UE',
    productSlugs: [
      'iso-bulk-whey-biologique',
      'muscles-whey-2kg',
      'iso-90x-cfm-1kg',
      'iso-80x-grass-fed-2kg',
      'dirty-squads-creapure-creatine-pure',
      'ghost-whey-918g'
    ],
    objectionBusters: [
      { title: 'Digestion Légère Garantie', text: 'Filtration à froid CFM sans lactose (ISO 90X) ou enzymes digestives (Ghost) : fini les ballonnements.' },
      { title: 'Authenticité 100% Contrôlée', text: 'Lots officiels scellés conformes aux normes européennes et suisses OSAV/DFI.' },
      { title: 'Livraison Rapide Suisse & UE', text: '1–2 jours en Suisse (Genève) et 2–4 jours en France, Belgique et Europe (Portugal).' }
    ],
    faqs: [
      { q: 'Quelle whey est la plus vendue chez NutriFitness ?', a: 'Marvelous ISO Bulk Whey Bio 2kg et Muscles Whey 2kg sont nos N°1 pour l\'usage quotidien, suivis de Dirty Squads ISO 90X CFM pour la sèche sans lactose.' },
      { q: 'Puis-je ajouter de la créatine à mon colis sans surcoût ?', a: 'Oui, grouper votre Whey 2kg avec une Créatine 300g vous permet généralement d\'atteindre immédiatement le seuil de livraison offerte.' }
    ]
  },
  {
    slug: 'pack-force-energie',
    audienceTag: 'Sélection Force & Pré-Workout · ABE, Ghost & Creapure®',
    headline: 'Débloquez vos séances : ABE, Ghost Pre-Workout & Creapure®',
    subheadline: 'Déjà importés et dédouanés en Suisse et en Europe. Profitez de nos boosters cultes et créatines 99.99% pures sans attente ni frais d\'import.',
    metaTitle: 'Pack Force & Pré-Workout ABE, Ghost & Creapure® | NutriFitness',
    metaDescription: 'Boosters ABE, Ghost Pre-Workout, Infected Sans Stim et Créatine Creapure® en stock immédiat Suisse & Europe sans frais de douane.',
    primaryCtaLabel: 'Choisir mon booster & ma créatine',
    primaryCtaHref: '#offre-produits',
    secondaryCtaLabel: 'Comparer tous les Pré-Workouts',
    secondaryCtaHref: '/selection/pre-workout-abe-ghost-sans-stim/',
    promoBanner: '⚡ ABE (UK) & Ghost (US) déjà dédouanés · Expédition jour même avant 14h (CH) / 12h (UE)',
    productSlugs: [
      'abe-ultimate-pre-workout-315g',
      'ghost-pre-workout-645g',
      'marvelous-infected-pre-workout-sans-stimulant',
      'dirty-squads-creapure-creatine-pure',
      'applied-creatine-monohydrate-250g',
      'abe-drink'
    ],
    objectionBusters: [
      { title: 'Fini les Taxes Import UK & US', text: 'Applied Nutrition ABE et Ghost Lifestyle sont déjà stockés localement — zéro frais de douane.' },
      { title: 'Option Zéro Caféine Disponible', text: 'Vous vous entraînez le soir ? Marvelous Infected Sans Stim assure congestion et endurance sans insomnie.' },
      { title: 'Pureté Creapure® 99.99%', text: 'Associez votre booster à une créatine allemande Creapure® pour des gains de force prouvés.' }
    ],
    faqs: [
      { q: 'Puis-je combiner pré-workout et créatine le même jour ?', a: 'Oui, prenez votre pré-workout 20 min avant la séance et 3 à 5 g de créatine chaque jour (pendant ou après la séance).' },
      { q: 'Les canettes ABE Energy Drink sont-elles sans sucre ?', a: 'Oui, ABE Energy Drink 330ml contient 0g de sucre, 200mg de caféine et des vitamines B.' }
    ]
  },
  {
    slug: 'bienvenue-10',
    audienceTag: 'Offre Première Commande · Club NutriFitness (-10%)',
    headline: 'Découvrez nos 6 Bestsellers Certifiés — Suisse & Europe',
    subheadline: 'Rejoignez le Club NutriFitness pour profiter de -10% sur votre première commande et découvrez les produits préférés de notre communauté.',
    metaTitle: 'Bestsellers NutriFitness & Offre Bienvenue | Suisse & Europe',
    metaDescription: 'Découvrez les 6 compléments les plus vendus chez NutriFitness : Whey, Créatine, ABE, Ghost, Keto & Ashwagandha. Stock CH & UE sans douane.',
    primaryCtaLabel: 'Découvrir les 6 bestsellers',
    primaryCtaHref: '#offre-produits',
    secondaryCtaLabel: 'Parcourir toute la boutique',
    secondaryCtaHref: '/boutique/',
    promoBanner: '🎁 -10% avec le Club NutriFitness · ⭐ 4.9/5 avis clients · 🇨🇭🇪🇺 Livraison rapide sans douane',
    productSlugs: [
      'iso-bulk-whey-biologique',
      'applied-creatine-monohydrate-250g',
      'abe-ultimate-pre-workout-315g',
      'ghost-pre-workout-645g',
      'sandwich-keto-bar',
      'ashwagandha-ksm-66-600mg'
    ],
    objectionBusters: [
      { title: 'Sélection Certifiée & Testée', text: 'Uniquement des marques européennes et internationales reconnues (Marvelous, Pronutrition, Dirty Squads, BigMan, Applied Nutrition, Ghost).' },
      { title: 'Conseils d\'Experts Basés à Genève', text: 'Boutique physique depuis 2015 au 34 Rue des Pâquis + coaching et guides scientifiques gratuits.' },
      { title: 'Livraison Express Suisse & Europe', text: '1–2 jours en Suisse (Genève) et 2–4 jours dans l\'UE (Portugal) sans frais de douane.' }
    ],
    faqs: [
      { q: 'Quels sont les produits idéaux pour débuter ?', a: 'Une Whey de qualité (ISO Bulk Bio ou ISO 90X CFM) et une Créatine Monohydrate pure (3 à 5g/jour) forment la base la plus efficace et économique.' },
      { q: 'Livrez-vous partout en Europe ?', a: 'Oui, nous expédions en Suisse, France, Belgique, Allemagne, Italie, Espagne, Portugal et dans toute l\'Europe sans frais de douane.' }
    ]
  }
];

export function getSelectionLandingBySlug(slug: string): SelectionLandingPage | undefined {
  return SELECTION_LANDING_PAGES.find((p) => p.slug === slug);
}

export function getRetargetingLandingBySlug(slug: string): RetargetingLandingPage | undefined {
  return RETARGETING_LANDING_PAGES.find((p) => p.slug === slug);
}
