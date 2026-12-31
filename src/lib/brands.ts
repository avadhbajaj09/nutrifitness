export interface BrandFaq {
  q: string;
  a: string;
}

export interface BrandHighlight {
  title: string;
  detail: string;
}

export interface BrandComparisonRow {
  product: string;
  goal: string;
  keySpec: string;
  bestFor: string;
}

export interface BrandBuyingTip {
  title: string;
  text: string;
}

export interface BrandInfo {
  name: string;
  displayName: string;
  slug: string;
  count: number;
  logo: string;
  featured?: boolean;
  indexable: boolean;
  isFlagshipLanding?: boolean;
  originCountry?: string;
  tagline?: string;
  targetKeywords?: string[];
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  highlights?: BrandHighlight[];
  comparisonRows?: BrandComparisonRow[];
  buyingTips?: BrandBuyingTip[];
  relevantCategories: { name: string; href: string }[];
  relevantGuides: { title: string; href: string }[];
  faqs: BrandFaq[];
}

export const ALL_BRANDS: BrandInfo[] = [
  {
    name: 'Marvelous',
    displayName: 'Marvelous Nutrition',
    slug: 'marvelous',
    count: 25,
    logo: '/images/brands/logo-marvelous-nutrition.png',
    featured: true,
    indexable: true,
    isFlagshipLanding: true,
    originCountry: 'Portugal (UE)',
    tagline: 'Formules européennes haute pureté — Whey Isolate, El Toro Beef Protein, Créatine 200 Mesh & Kyowa Quality®.',
    targetKeywords: [
      'marvelous nutrition',
      'marvelous protein',
      'marvelous creatine',
      'marvelous whey protein',
      'marvelous pre workout',
      'acheter marvelous nutrition europe'
    ],
    h1: 'Marvelous Nutrition : Whey, Créatine & Pré-Workout (Suisse & Europe)',
    metaTitle: 'Acheter Marvelous Nutrition | Whey, Créatine & Pré-Workout (CH & Europe)',
    metaDescription: 'Commandez Marvelous Nutrition au meilleur prix en Suisse et en Europe : Whey Isolate, El Toro Beef Protein, Créatine 200 Mesh & Glutamine Kyowa. Expédition rapide CH & UE sans douane.',
    intro: "Marvelous Nutrition est l'une des marques européennes phares distribuées par NutriFitness, reconnue pour ses formules pures, transparentes et hautement dosées destinées aux athlètes de force, bodybuilding et fitness. Notre catalogue rassemble plus de 25 références phares : ISO Bulk Whey Biologique, Muscles Whey Concentrée 2kg, El Toro 100% Beef Protein sans lactose, Créatine Monohydrate 200 Mesh, L-Glutamine Kyowa Quality® et pré-workouts Infected (avec ou sans stimulants). Grâce à notre double logistique — stock physique à Genève pour la Suisse et expédition directe depuis le Portugal pour l'Union Européenne — vous recevez vos produits Marvelous en 1 à 4 jours sans aucun frais de douane.",
    highlights: [
      {
        title: 'Fabrication Européenne & Traçabilité',
        detail: 'Formules élaborées au Portugal selon les normes UE et conformes OSAV/DFI pour la Suisse.'
      },
      {
        title: 'Matières Premières Brevetées',
        detail: 'L-Glutamine Kyowa Quality®, créatine micronisée 200 Mesh et whey microfiltrée sans charges inutiles.'
      },
      {
        title: 'Stock Suisse & Europe Sans Douane',
        detail: 'Expédié de Genève (1–2j CH) ou du Portugal (2–4j France, Belgique & UE) sans taxes surprises.'
      },
      {
        title: 'Catalogue Complet (25+ Références)',
        detail: 'Protéines whey & bœuf, créatines, pré-workouts sans stim, électrolytes Hydralytes et vitamines D3/K2.'
      }
    ],
    comparisonRows: [
      {
        product: 'ISO Bulk Whey Biologique 2kg',
        goal: 'Sèche & Muscle Sec',
        keySpec: 'Whey Bio microfiltrée, sans arôme artificiel',
        bestFor: 'Athlètes exigeants recherchant une pureté maximale'
      },
      {
        product: 'Muscles Whey Concentrée 2kg',
        goal: 'Prise de Masse & Récupération',
        keySpec: 'Ultra-filtrée, riche en BCAA naturels, format 2kg économique',
        bestFor: 'Usage quotidien au meilleur rapport qualité/prix'
      },
      {
        product: 'El Toro 100% Beef Protein 1.8kg',
        goal: 'Alternative Sans Lactose',
        keySpec: 'Isolat de protéine de bœuf hydrolysée, 0 lactose, 0 graisse',
        bestFor: 'Intolérants aux produits laitiers & digestion sensible'
      },
      {
        product: 'Créatine Monohydrate 200 Mesh 300g',
        goal: 'Force & Explosivité',
        keySpec: 'Poudre micronisée ultra-fine, dissolution instantanée',
        bestFor: 'Progression en force, puissance ATP et volume musculaire'
      },
      {
        product: 'Infected Pre-Workout Sans Stimulant',
        goal: 'Congestion & Focus Soir',
        keySpec: 'Zéro caféine, haute dose citrulline & pump',
        bestFor: 'Séances après 17h sans perturber le sommeil'
      }
    ],
    buyingTips: [
      {
        title: 'Quelle protéine Marvelous choisir ?',
        text: "Choisissez Muscles Whey 2kg pour un usage quotidien économique, ISO Bulk Bio si vous voulez zéro arôme artificiel, ou El Toro Beef Protein si vous digérez mal le lactose."
      },
      {
        title: 'Le stack performance Marvelous',
        text: "Associez Créatine Monohydrate 200 Mesh (5g/jour) + L-Glutamine Kyowa Quality® après l'entraînement et Hydralytes pendant les séances intenses pour maximiser force et récupération."
      }
    ],
    relevantCategories: [
      { name: 'Protéines & Whey', href: '/categorie/proteines/' },
      { name: 'Créatine Monohydrate', href: '/categorie/creatine/' },
      { name: 'Pré-Workout & Énergie', href: '/categorie/pre-workout-energie/' },
      { name: 'Vitamines & Minéraux', href: '/categorie/vitamines-mineraux/' }
    ],
    relevantGuides: [
      { title: 'Whey isolate ou concentrée : laquelle choisir ?', href: '/blog/whey-isolate-ou-concentree/' },
      { title: 'Créatine : quand et comment la prendre ?', href: '/blog/creatine-quand-comment-la-prendre/' },
      { title: 'Pré-workout : comment bien le choisir ?', href: '/blog/pre-workout-comment-choisir/' }
    ],
    faqs: [
      {
        q: 'Où acheter Marvelous Nutrition en Europe et en Suisse sans frais de douane ?',
        a: 'Chez NutriFitness.ch : vos commandes destinées à la Suisse sont expédiées depuis notre stock à Genève (1–2 jours), et vos commandes pour la France, la Belgique et l\'Union Européenne sont expédiées directement depuis notre entrepôt au Portugal (2–4 jours) sans aucun frais de douane.'
      },
      {
        q: 'Les compléments Marvelous Nutrition sont-ils conformes aux normes européennes et suisses ?',
        a: 'Oui, chaque lot Marvelous est fabriqué en Europe selon les normes sanitaires UE et contrôlé conforme aux exigences suisses de l\'OSAV et du DFI.'
      },
      {
        q: 'Quelle est la différence entre Marvelous Muscles Whey et El Toro Beef Protein ?',
        a: 'Muscles Whey est une whey concentrée laitière très crémeuse idéale pour la majorité des sportifs, tandis qu\'El Toro est un isolat de protéine de bœuf hydrolysée garanti sans lactose et sans matières grasses.'
      },
      {
        q: 'Peut-on retirer les produits Marvelous en Click & Collect à Genève ?',
        a: 'Oui, le Click & Collect est 100% gratuit à notre boutique du 34 Rue des Pâquis à Genève, avec préparation sous 2 heures ouvrées.'
      }
    ]
  },
  {
    name: 'Pronutrition.it',
    displayName: 'Pronutrition',
    slug: 'pronutrition',
    count: 24,
    logo: '/images/brands/logo-pronutrition.png',
    featured: true,
    indexable: true,
    isFlagshipLanding: true,
    originCountry: 'Italie (UE)',
    tagline: 'Spécialiste italien de la nutrition fonctionnelle : Snacks Keto, Farines d\'Avoine micronisées, Berbérine & Micronutrition.',
    targetKeywords: [
      'pronutrition',
      'pronutrition keto',
      'pronutrition sandwich keto bar',
      'farine avoine pronutrition',
      'acheter pronutrition europe'
    ],
    h1: 'Pronutrition : Snacks Keto, Farines d\'Avoine & Santé (Suisse & Europe)',
    metaTitle: 'Acheter Pronutrition | Snacks Keto, Avoine & Micronutrition (CH & Europe)',
    metaDescription: 'Toute la gamme Pronutrition.it en Suisse et en Europe : Sandwich Keto Bar, Piadina Keto, Farine d\'avoine micronisée, Berbérine & Bromélaïne. Expédition rapide CH & UE sans douane.',
    intro: "Pronutrition est la marque italienne de référence en nutrition sportive gourmande et diététique fonctionnelle, distribuée en Suisse et en Europe par NutriFitness. Plébiscitée pour ses collations low-carb et cétogènes (Sandwich Keto Bar, Piadina Keto Wrap), ses farines d'avoine micronisées aux saveurs italiennes authentiques et sa gamme santé haute précision (Berbérine pure, Bromélaïne 1000mg, Fer Liposomal, Magnésium Bisglycinate), Pronutrition permet de tenir sa diète sans jamais sacrifier le goût. Plus de 24 références sont disponibles immédiatement avec livraison rapide en Suisse (1–2j) et en Europe sans frais de douane.",
    highlights: [
      {
        title: 'Leader Italien du Keto & Low-Carb',
        detail: 'Barres sandwich, piadinas et préparations pancakes riches en protéines et pauvres en glucides.'
      },
      {
        title: 'Micronutrition Clinique Ciblée',
        detail: 'Berbérine pure (glycémie), Bromélaïne 1000mg (digestion), Fer Liposomal micro-encapsulé.'
      },
      {
        title: 'Dissolution & Goût Authentique',
        detail: 'Farines d\'avoine micronisées sans grumeaux et sachets d\'électrolytes Frutilù zéro sucre.'
      },
      {
        title: 'Livraison Rapide Suisse & Europe',
        detail: 'Expédition prioritaire en 1–2j en Suisse (Genève) et livraison directe UE sans frais de douane.'
      }
    ],
    comparisonRows: [
      {
        product: 'Sandwich Keto Bar 55g',
        goal: 'Collation Keto & Sèche',
        keySpec: 'Biscuit protéiné très faible en glucides et sucres',
        bestFor: 'Coupe-faim gourmand en régime cétogène ou déficit calorique'
      },
      {
        product: 'Piadina Keto Wrap Protéiné 120g',
        goal: 'Repas Low-Carb Rapide',
        keySpec: 'Pain plat riche en fibres et protéines',
        bestFor: 'Déjeuners et dîners sportifs contrôlés en glucides'
      },
      {
        product: 'Farine d\'Avoine Micronisée 1kg',
        goal: 'Énergie Durable & Masse',
        keySpec: 'Glucides complexes à IG modéré, dissolution instantanée',
        bestFor: 'Porridges, pancakes protéinés et shakers petit-déjeuner'
      },
      {
        product: 'Berbérine Pure 60 Comprimés',
        goal: 'Glycémie & Métabolisme',
        keySpec: 'Extrait standardisé haute concentration',
        bestFor: 'Optimisation de la sensibilité à l\'insuline et recomposition'
      },
      {
        product: 'Bromélaïne Pure 1000mg 60 Tabs',
        goal: 'Digestion & Récupération',
        keySpec: 'Enzyme naturelle d\'ananas dosée à 1000mg',
        bestFor: 'Confort digestif des repas riches en protéines'
      }
    ],
    buyingTips: [
      {
        title: 'Réussir sa diète keto ou sèche sans frustration',
        text: "Combinez les Piadina Keto pour vos repas salés et les Sandwich Keto Bar pour vos collations de 16h : vous gardez un apport protéique élevé avec un minimum de glucides nets."
      },
      {
        title: 'Optimiser la digestion et la glycémie',
        text: "La Berbérine Pronutrition se prend idéalement avant vos repas riches en glucides, tandis que la Bromélaïne 1000mg soutient la digestion des apports protéiques élevés."
      }
    ],
    relevantCategories: [
      { name: 'Snacks & Diététique', href: '/categorie/snacks-healthy-food/' },
      { name: 'Vitamines & Minéraux', href: '/categorie/vitamines-mineraux/' },
      { name: 'Gainers & Masse', href: '/categorie/gainers-prise-de-masse/' },
      { name: 'Pendant l\'Effort & Hydratation', href: '/categorie/pendant-effort-hydratation/' }
    ],
    relevantGuides: [
      { title: 'Petit-déjeuner et collations riches en protéines', href: '/blog/petit-dejeuner-collation-riche-en-proteines/' },
      { title: 'Barres et snacks protéinés : comment bien choisir ?', href: '/blog/barres-snacks-proteines-comment-choisir/' },
      { title: 'Caféine en gélules : dose et précautions', href: '/blog/cafeine-gelules-dose-precautions/' }
    ],
    faqs: [
      {
        q: 'Pourquoi les produits Pronutrition sont-ils réputés pour le régime cétogène (keto) ?',
        a: 'Pronutrition a développé une gamme complète certifiée low-carb (Sandwich Keto Bar, Piadina Keto, croissants faibles en glucides) qui offre la texture de vrais aliments tout en maintenant la cétose.'
      },
      {
        q: 'Comment utiliser la farine d\'avoine micronisée Pronutrition ?',
        a: 'Finement moulue, elle se mélange directement à froid dans un shaker avec votre whey, ou à chaud en 2 minutes pour préparer un porridge onctueux ou des pancakes protéinés.'
      },
      {
        q: 'Livrez-vous Pronutrition en France, en Belgique et partout en Suisse ?',
        a: 'Oui, NutriFitness expédie Pronutrition en 1–2 jours ouvrables en Suisse depuis Genève et dans toute l\'Europe sans frais de douane cachés.'
      }
    ]
  },
  {
    name: 'Bigman',
    displayName: 'BigMan Nutrition',
    slug: 'bigman',
    count: 14,
    logo: '/images/brands/logo-bigman-nutrition.png',
    featured: true,
    indexable: true,
    isFlagshipLanding: true,
    originCountry: 'Espagne (UE)',
    tagline: 'Nutrition sportive espagnole certifiée : Creapure®, Ashwagandha KSM-66®, Collagène Peptan® & Ultimate Whey.',
    targetKeywords: [
      'bigman nutrition',
      'bigman creapure',
      'bigman ultimate whey',
      'bigman ashwagandha ksm 66',
      'acheter bigman nutrition europe'
    ],
    h1: 'BigMan Nutrition : Whey, Creapure®, KSM-66® & EAA (Suisse & Europe)',
    metaTitle: 'Acheter BigMan Nutrition | Ultimate Whey, Creapure® & KSM-66® (CH & UE)',
    metaDescription: 'Découvrez BigMan Nutrition en Suisse et en Europe chez NutriFitness : Créatine Creapure®, Ultimate Whey 2kg, Ashwagandha KSM-66®, Peptan® Collagène & Glycine. Livraison CH & UE sans douane.',
    intro: "BigMan Nutrition est une marque espagnole majeure en Europe, reconnue pour associer des matières premières brevetées de rang mondial (Creapure®, Ashwagandha KSM-66®, Peptan® Collagène) à des tarifs ultra-compétitifs. Chez NutriFitness, nous stockons 14 incontournables de la marque : Ultimate Whey 2kg, Créatine Creapure® 99.99%, Glycine pure, EAA 9 acides aminés essentiels, Farine de riz précuite et Furiux Mass Gainer 3kg. Commandez en ligne pour une expédition rapide en Suisse (1–2j depuis Genève) ou en Europe sans frais de douane.",
    highlights: [
      {
        title: 'Labels Brevetés Reconnus',
        detail: 'Creapure® (Allemagne), Ashwagandha KSM-66® (5% withanolides) et Peptides de Collagène Peptan®.'
      },
      {
        title: 'Excellent Rapport Qualité / Prix',
        detail: 'Formats généreux (Ultimate Whey 2kg, Furiux Gainer 3kg, Farine de riz 1.5kg) conçus pour durer.'
      },
      {
        title: 'Gamme Santé & Récupération Complète',
        detail: 'Pure Glycine (sommeil & collagène), L-Carnitine 3000mg shots, EAA et Aukan Pre-Workout.'
      },
      {
        title: 'Expédition Express CH & UE',
        detail: 'Stock disponible immédiatement à Genève (Suisse) et en Europe sans frais d\'importation.'
      }
    ],
    comparisonRows: [
      {
        product: 'BigMan Creapure® Monohydrate 300g',
        goal: 'Force & Pureté 99.99%',
        keySpec: 'Label allemand Alzchem Creapure® certifié',
        bestFor: 'Athlètes voulant la créatine la plus pure du marché'
      },
      {
        product: 'Ultimate Whey Protein 2kg',
        goal: 'Construction Musculaire',
        keySpec: 'Concentré de whey crémeux riche en BCAA, format 2kg',
        bestFor: 'Apport protéique quotidien au meilleur prix au kilo'
      },
      {
        product: 'Ashwagandha KSM-66® 600mg',
        goal: 'Stress, Cortisol & Sommeil',
        keySpec: 'Extrait breveté spectre complet standardisé 5% withanolides',
        bestFor: 'Récupération nerveuse et gestion du stress quotidien'
      },
      {
        product: 'Peptan® Collagène Hydrolysé 300g',
        goal: 'Articulations, Tendons & Peau',
        keySpec: 'Peptides bioactifs Peptan® haute assimilation, goût citron',
        bestFor: 'Prévention articulaire en musculation, running et crossfit'
      },
      {
        product: 'Pure Glycine Poudre 300g',
        goal: 'Sommeil Profond & Collagène',
        keySpec: '100% L-Glycine pure sans additifs',
        bestFor: 'Amélioration de la qualité du sommeil (3–5g le soir)'
      }
    ],
    buyingTips: [
      {
        title: 'Pourquoi choisir BigMan pour vos basiques ?',
        text: "BigMan utilise les mêmes ingrédients brevetés (Creapure®, KSM-66®, Peptan®) que les marques premium tout en maintenant un prix par portion particulièrement avantageux."
      },
      {
        title: 'Protocole récupération nocturne BigMan',
        text: "Associez Ashwagandha KSM-66® + 3 à 5g de Pure Glycine 30 minutes avant le coucher pour abaisser le cortisol et soutenir la régénération tendineuse et musculaire."
      }
    ],
    relevantCategories: [
      { name: 'Protéines & Whey', href: '/categorie/proteines/' },
      { name: 'Créatine Monohydrate', href: '/categorie/creatine/' },
      { name: 'Acides Aminés & BCAA', href: '/categorie/acides-amines-recuperation/' },
      { name: 'Bien-Être & Sommeil', href: '/categorie/bien-etre-sommeil-digestion/' }
    ],
    relevantGuides: [
      { title: 'Créatine monohydrate ou Creapure® : quelle différence ?', href: '/blog/creatine-monohydrate-ou-creapure/' },
      { title: 'BCAA ou EAA : quelle différence et que choisir ?', href: '/blog/bcaa-ou-eaa-difference/' },
      { title: 'Gainer : pour qui et comment bien le choisir ?', href: '/blog/gainer-pour-qui-comment-choisir/' }
    ],
    faqs: [
      {
        q: 'Quelle est la particularité de la créatine Creapure® de BigMan Nutrition ?',
        a: 'Elle est fabriquée en Allemagne par Alzchem Trostberg avec une pureté certifiée de 99.99%, garantissant l\'absence de métaux lourds et de résidus de synthèse.'
      },
      {
        q: 'L\'Ashwagandha BigMan utilise-t-elle le vrai label KSM-66® ?',
        a: 'Oui, chaque gélule contient de l\'extrait breveté KSM-66® issu uniquement de racines d\'ashwagandha, standardisé à 5% de withanolides.'
      },
      {
        q: 'Quels sont les délais de livraison pour BigMan Nutrition en Suisse et en Europe ?',
        a: 'Les commandes suisses validées avant 14h sont expédiées le jour même depuis Genève (1–2 jours). Les commandes vers la France, la Belgique et l\'UE sont livrées en 2–4 jours ouvrables sans frais de douane.'
      }
    ]
  },
  {
    name: 'Dirty Squads',
    displayName: 'Dirty Squads',
    slug: 'dirty-squads',
    count: 16,
    logo: '/images/brands/logo-dirty-squads.png',
    featured: true,
    indexable: true,
    isFlagshipLanding: true,
    originCountry: 'Europe (UE)',
    tagline: 'Nutrition hardcore & bodybuilding de précision : ISO 90X CFM, ISO 80X Grass-Fed, Cluster Dextrin® & Creapure®.',
    targetKeywords: [
      'dirty squads',
      'dirty squads iso 90x cfm',
      'dirty squads iso 80x grass fed',
      'dirty squads cluster dextrin',
      'dirty whey'
    ],
    h1: 'Dirty Squads : ISO 90X CFM, Cluster Dextrin® & Creapure® (Suisse & Europe)',
    metaTitle: 'Acheter Dirty Squads | ISO 90X CFM, Grass-Fed & Cluster Dextrin® (CH & UE)',
    metaDescription: 'Commandez Dirty Squads en Suisse et en Europe : Isolat ISO 90X CFM 90% sans lactose, Whey Grass-Fed ISO 80X 2kg, Cluster Dextrin® 1kg, Amino X9 EAA & Creapure®. Livraison rapide sans douane.',
    intro: "Dirty Squads s'adresse aux athlètes de musculation, crossfit et sports de force qui refusent les compromis sur la qualité des matières premières. La marque se démarque par ses formulations ultra-techniques : l'isolat de whey ISO 90X CFM microfiltré à froid (90% de protéines, sans lactose), la whey de pâturage ISO 80X Grass-Fed 2kg, la dextrine cyclique pure Cluster Dextrin® 1kg pour les séances longues, la matrice 9 EAA Amino X9 et la créatine allemande Creapure®. Nos 16 références Dirty Squads sont expédiées rapidement en Suisse (Genève) et dans toute l'Europe sans frais de douane.",
    highlights: [
      {
        title: 'Filtration à Froid CFM & Grass-Fed',
        detail: 'ISO 90X CFM (90% de protéines sans lactose) et ISO 80X issue de lait de vaches nourries à l\'herbe.'
      },
      {
        title: 'Intra-Workout Haute Performance',
        detail: 'Cluster Dextrin® 1kg (vidange gastrique ultra-rapide) + Amino X9 (9 acides aminés essentiels).'
      },
      {
        title: 'Pureté Creapure® 99.99%',
        detail: 'Créatine monohydrate labellisée allemande et formules sèches Fat Burn Thermo dosées avec précision.'
      },
      {
        title: 'Double Stock Suisse & UE',
        detail: 'Livraison 1–2j en Suisse (Genève) et expédition directe UE (2–4j) zéro frais de douane.'
      }
    ],
    comparisonRows: [
      {
        product: 'ISO 90X CFM Isolat de Whey 1kg',
        goal: 'Sèche & Digestion Zéro Lactose',
        keySpec: '90% protéines microfiltrées à froid CFM, sans lactose',
        bestFor: 'Définition musculaire, assimilation rapide et estomacs sensibles'
      },
      {
        product: 'ISO 80X Whey Grass-Fed 2kg',
        goal: 'Prise de Muscle Qualité',
        keySpec: 'Protéine de lactosérum de pâturage (Grass-Fed), format 2kg',
        bestFor: 'Athlètes privilégiant un lait de pâturage riche en acides aminés'
      },
      {
        product: 'Cluster Dextrin® Pure 1kg',
        goal: 'Énergie Intra-Workout',
        keySpec: 'Dextrine cyclique hautement ramifiée (HBCD), faible osmolarité',
        bestFor: 'Séances intenses >60 min sans aucun ballonnement gastrique'
      },
      {
        product: 'Amino X9 EAA + BCAA 300g',
        goal: 'Anti-Catabolisme & Récupération',
        keySpec: 'Spectre complet des 9 acides aminés essentiels',
        bestFor: 'Boisson intra-entraînement couplée à la Cluster Dextrin®'
      },
      {
        product: 'Creapure® Créatine Pure 300g',
        goal: 'Force Maximale & ATP',
        keySpec: 'Label Creapure® Allemagne, pureté 99.99%',
        bestFor: 'Gains de force durables et saturation musculaire propre'
      }
    ],
    buyingTips: [
      {
        title: 'ISO 90X CFM vs ISO 80X Grass-Fed',
        text: "Prenez ISO 90X CFM en sèche ou si vous êtes sensible au lactose (90% de protéines pures). Prenez ISO 80X Grass-Fed 2kg si vous cherchez un format économique de très haute qualité laitière pour l'année."
      },
      {
        title: 'Le duo intra-workout des compétiteurs',
        text: "Mélangez 25 à 50g de Cluster Dextrin® avec 1 dose d'Amino X9 EAA dans 750 ml d'eau pendant vos grosses séances (jambes, dos) pour maintenir votre explosivité du début à la fin."
      }
    ],
    relevantCategories: [
      { name: 'Protéines & Whey', href: '/categorie/proteines/' },
      { name: 'Pendant l\'Effort & Hydratation', href: '/categorie/pendant-effort-hydratation/' },
      { name: 'Créatine Monohydrate', href: '/categorie/creatine/' },
      { name: 'Acides Aminés & BCAA', href: '/categorie/acides-amines-recuperation/' }
    ],
    relevantGuides: [
      { title: 'Comment bien choisir sa whey : étiquette et prix', href: '/blog/comment-choisir-sa-whey-etiquette-prix/' },
      { title: 'Électrolytes et hydratation pendant l\'effort', href: '/blog/electrolytes-hydratation-effort/' },
      { title: 'Glutamine, bêta-alanine, citrulline : à quoi servent-elles ?', href: '/blog/glutamine-beta-alanine-citrulline/' }
    ],
    faqs: [
      {
        q: 'Qu\'est-ce que la technologie CFM dans l\'ISO 90X Dirty Squads ?',
        a: 'La microfiltration à flux croisé (CFM) filtre le lactosérum à basse température par procédé mécanique doux, éliminant lactose et lipides tout en préservant les fractions bioactives natives de la protéine.'
      },
      {
        q: 'À quoi sert la Cluster Dextrin® Dirty Squads pendant l\'entraînement ?',
        a: 'C\'est un glucide technique à très faible osmolarité qui quitte l\'estomac rapidement pour fournir une énergie stable aux muscles sans pic brutal d\'insuline ni inconfort digestif.'
      },
      {
        q: 'Les produits Dirty Squads sont-ils livrés en France et en Europe sans frais de douane ?',
        a: 'Oui. Nos commandes suisses partent de Genève (1–2j) et nos commandes pour la France, la Belgique et l\'UE sont expédiées depuis notre plateforme européenne sans frais de douane.'
      }
    ]
  },
  {
    name: 'Applied Nutrition',
    displayName: 'Applied Nutrition',
    slug: 'applied-nutrition',
    count: 3,
    logo: '/images/brands/logo-applied-nutrition.png',
    featured: true,
    indexable: true,
    isFlagshipLanding: true,
    originCountry: 'Royaume-Uni (UK)',
    tagline: 'La référence britannique des athlètes d\'élite : Pre-Workout ABE (All Black Everything), ABE Energy Drink & Créatine Pure.',
    targetKeywords: [
      'applied nutrition',
      'abe pre workout',
      'abe energy drink',
      'pre workout abe',
      'applied nutrition creatine',
      'acheter applied nutrition europe'
    ],
    h1: 'Applied Nutrition : ABE Pre-Workout, ABE Drink & Créatine (Suisse & Europe)',
    metaTitle: 'Acheter Applied Nutrition ABE Pre-Workout & Créatine | Livraison CH & Europe',
    metaDescription: 'Commandez Applied Nutrition en Suisse et en Europe : booster ABE Ultimate Pre-Workout 315g, canettes ABE Energy Drink zéro sucre et Créatine Monohydrate Pure 250g. Expédition rapide CH & UE sans douane.',
    intro: "Née au Royaume-Uni et distribuée dans plus de 65 pays, Applied Nutrition est devenue une icône européenne grâce à son pré-workout légendaire ABE (All Black Everything) et ses standards de fabrication certifiés (ISO 22000, BRC, GMP). Chez NutriFitness, nous proposons les bestsellers les plus recherchés de la marque — ABE Ultimate Pre-Workout 315g, ABE Energy Drink canette 330ml zéro sucre et Créatine Monohydrate Pure 250g — en stock vérifié avec expédition rapide en Suisse (1–2 jours) et dans toute l'Europe sans frais de douane.",
    highlights: [
      {
        title: 'ABE : Le Pre-Workout N°1 au UK',
        detail: 'Synergie puissante de citrulline malate, bêta-alanine, créatine, caféine et vitamines B3/B12.'
      },
      {
        title: 'Contrôle Qualité Certifié',
        detail: 'Production britannique sous normes ISO 22000 / GMP avec traçabilité stricte des lots.'
      },
      {
        title: 'Format Poudre & Prêt-à-Boire (RTD)',
        detail: 'Choisissez ABE 315g pour 30 séances intenses ou ABE Energy Drink 330ml zéro sucre à emporter.'
      },
      {
        title: 'Stock Immédiat Sans Frais de Douane',
        detail: 'Fini les taxes d\'importation UK : expédition directe depuis Genève (CH) ou l\'UE.'
      }
    ],
    comparisonRows: [
      {
        product: 'ABE Ultimate Pre-Workout 315g',
        goal: 'Énergie, Focus & Congestion',
        keySpec: '30 doses : citrulline, bêta-alanine, créatine, caféine + TeaCrine®',
        bestFor: 'Séances de force et musculation à haute intensité'
      },
      {
        product: 'ABE Energy Drink Canette 330ml',
        goal: 'Boost Prêt-à-Boire Zéro Sucre',
        keySpec: '200mg caféine, citrulline, bêta-alanine, 0 sucre, vitamines B',
        bestFor: 'Énergie immédiate avant la salle ou en déplacement'
      },
      {
        product: 'Applied Nutrition Créatine Pure 250g',
        goal: 'Force & Puissance Musculaire',
        keySpec: '100% créatine monohydrate micronisée sans arôme (50 doses)',
        bestFor: 'Cure quotidienne pure facile à mélanger à la whey ou à ABE'
      }
    ],
    buyingTips: [
      {
        title: 'Bien doser ABE Ultimate Pre-Workout',
        text: "Si vous débutez avec ABE, commencez par une demi-dosette (5g) 15 à 20 minutes avant votre séance pour évaluer votre tolérance à la caféine et aux picotements bénins de la bêta-alanine."
      },
      {
        title: 'Évitez les frais de douane post-Brexit',
        text: "Commander Applied Nutrition directement depuis le Royaume-Uni expose aux frais de dédouanement. Chez NutriFitness, les lots sont déjà dédouanés en Suisse et en UE."
      }
    ],
    relevantCategories: [
      { name: 'Pré-Workout & Énergie', href: '/categorie/pre-workout-energie/' },
      { name: 'Créatine Monohydrate', href: '/categorie/creatine/' },
      { name: 'Vitamines & Minéraux', href: '/categorie/vitamines-mineraux/' }
    ],
    relevantGuides: [
      { title: 'Pré-workout : comment bien le choisir ?', href: '/blog/pre-workout-comment-choisir/' },
      { title: 'Zinc, magnésium, ZMA : comprendre avant d\'acheter', href: '/blog/zinc-magnesium-zma-comprendre/' },
      { title: 'Créatine : faut-il faire une phase de charge ?', href: '/blog/creatine-phase-de-charge/' }
    ],
    faqs: [
      {
        q: 'Pourquoi le pré-workout ABE d\'Applied Nutrition est-il aussi populaire en Europe ?',
        a: 'ABE combine les ingrédients les plus étudiés (citrulline malate, bêta-alanine, créatine, caféine et vitamines B) dans une formule lisible et efficace, avec des saveurs très appréciées.'
      },
      {
        q: 'Quelle est la différence entre ABE en poudre 315g et ABE Energy Drink 330ml ?',
        a: 'La poudre 315g offre 30 portions complètes et modulables au meilleur coût par séance ; la canette 330ml zéro sucre est une version prête à boire pratique avant l\'entraînement ou en journée.'
      },
      {
        q: 'Y a-t-il des frais de douane UK si je commande Applied Nutrition chez NutriFitness ?',
        a: 'Non. Tous nos produits Applied Nutrition sont déjà importés et dédouanés dans nos stocks en Suisse (Genève) et en Europe.'
      }
    ]
  },
  {
    name: 'NutriFitness',
    displayName: 'NutriFitness Lab',
    slug: 'nutrifitness',
    count: 2,
    logo: '/images/brands/logo-nutrifitness-lab.png',
    featured: true,
    indexable: true,
    h1: 'NutriFitness Lab en Suisse | NutriFitness',
    metaTitle: 'NutriFitness Lab Genève : Gallon 2.2L & Gourde Sport Officiels',
    metaDescription: 'Découvrez les accessoires officiels NutriFitness Lab : gourde sport ergonomique 600ml et gallon d\'hydratation 2.2L sans BPA. Retrait à Genève & envoi 1-2 jours.',
    intro: "NutriFitness Lab est notre propre marque officielle d'équipements sportifs, conçue à Genève pour accompagner au quotidien les passionnés de musculation et de fitness. Retrouvez notre gourde ergonomique 600 ml avec paille sans BPA et notre gallon d'hydratation grand format 2.2 litres directement au 34 Rue des Pâquis à Genève ou commandez-les en ligne avec livraison suisse express en 1 à 2 jours.",
    relevantCategories: [
      { name: 'Accessoires & Shakers', href: '/categorie/accessoires/' }
    ],
    relevantGuides: [
      { title: 'Premiers compléments : le guide du débutant en Suisse', href: '/blog/premiers-complements-guide-debutant-suisse/' },
      { title: 'Combien de protéines par jour pour un sportif ?', href: '/blog/combien-de-proteines-par-jour-sportif/' }
    ],
    faqs: [
      {
        q: 'Les shakers NutriFitness sont-ils garantis sans BPA ?',
        a: 'Oui, tous nos shakers et gourdes sont fabriqués avec des matériaux certifiés sans bisphénol A (BPA) ni phtalates pour préserver votre santé au quotidien.'
      },
      {
        q: 'Qu\'est-ce que « Le Guide Ultime des Compléments Alimentaires » ?',
        a: 'C\'est un manuel pratique de 66 pages rédigé par Marco Scarpantoni regroupant les protocoles de supplémentation scientifiquement validés selon vos objectifs réels.'
      },
      {
        q: 'Peut-on acheter les accessoires NutriFitness en boutique ?',
        a: 'Oui, tous nos accessoires sont disponibles immédiatement au magasin du 34 Rue des Pâquis à Genève.'
      }
    ]
  },
  {
    name: 'Bodyattack',
    displayName: 'Body Attack',
    slug: 'bodyattack',
    count: 2,
    logo: '/images/brands/logo-body-attack.png',
    featured: true,
    indexable: true,
    h1: 'Body Attack : Nutrition Sportive Allemande (Suisse & Europe)',
    metaTitle: 'Body Attack Suisse & Europe : Zinc Bisglycinate & Nutrition Saine',
    metaDescription: 'Achetez la marque allemande Body Attack en Suisse et en Europe chez NutriFitness. Qualité ISO/IFS allemande, Zinc Bisglycinate & beurre de cacahuète pur. Stock CH & UE.',
    intro: "Marque historique de la nutrition sportive allemande, Body Attack est reconnue pour sa maîtrise des procédés de fabrication ISO/IFS et la qualité irréprochable de ses ingrédients. Chez NutriFitness, nous sélectionnons leurs références les plus fiables pour nos clients en Suisse et en Europe, livrées rapidement sans frais de douane.",
    relevantCategories: [
      { name: 'Snacks & Diététique', href: '/categorie/snacks-healthy-food/' },
      { name: 'Vitamines & Minéraux', href: '/categorie/vitamines-mineraux/' },
      { name: 'Protéines & Whey', href: '/categorie/proteines/' }
    ],
    relevantGuides: [
      { title: 'Petit-déjeuner et collations riches en protéines', href: '/blog/petit-dejeuner-collation-riche-en-proteines/' },
      { title: 'Barres et snacks protéinés : comment bien choisir ?', href: '/blog/barres-snacks-proteines-comment-choisir/' }
    ],
    faqs: [
      {
        q: 'Quelle est la provenance des produits Body Attack ?',
        a: 'Body Attack est un fabricant allemand réputé appliquant les normes de fabrication ISO et IFS parmi les plus exigeantes d\'Europe.'
      },
      {
        q: 'Comment commander Body Attack en Suisse ou en Europe ?',
        a: 'Commandez sur nutrifitness.ch pour une expédition rapide en 1–2 jours en Suisse ou une livraison européenne sans frais de douane, ou optez pour le Click & Collect 2h à Genève.'
      }
    ]
  },
  {
    name: 'Optimum Nutrition',
    displayName: 'Optimum Nutrition (ON)',
    slug: 'optimum-nutrition',
    count: 1,
    logo: '/images/brands/logo-optimum-nutrition.png',
    featured: true,
    indexable: true,
    h1: 'Optimum Nutrition : Gold Standard 100% Whey (Suisse & Europe)',
    metaTitle: 'Acheter Optimum Nutrition Gold Standard 100% Whey | Suisse & Europe',
    metaDescription: 'Achetez Optimum Nutrition Gold Standard 100% Whey authentique en Suisse et en Europe chez NutriFitness. 24g de protéines & 5.5g BCAA par dose. Stock vérifié, livraison rapide.',
    intro: "Véritable pionnier mondial de la nutrition pour sportifs, Optimum Nutrition (ON) est le créateur de la célèbre Gold Standard 100% Whey, la protéine la plus vendue et récompensée au monde. Reconnue pour sa miscibilité instantanée, son profil riche en BCAA naturels (5.5g/dose) et sa digestibilité irréprochable, elle est disponible authentique et dédouanée chez NutriFitness pour la Suisse et l'Europe.",
    relevantCategories: [
      { name: 'Protéines & Whey', href: '/categorie/proteines/' }
    ],
    relevantGuides: [
      { title: 'Whey isolate ou concentrée : laquelle choisir ?', href: '/blog/whey-isolate-ou-concentree/' },
      { title: 'Comment bien choisir sa whey : étiquette et prix', href: '/blog/comment-choisir-sa-whey-etiquette-prix/' }
    ],
    faqs: [
      {
        q: 'Pourquoi la Gold Standard 100% Whey est-elle une référence ?',
        a: 'Elle combine whey isolate comme ingrédient principal avec du concentré de whey ultrafiltré, offrant 24g de protéines et 5.5g de BCAA naturels par portion.'
      },
      {
        q: 'Le produit vendu est-il authentique ?',
        a: 'Oui, NutriFitness s\'approvisionne exclusivement auprès du réseau de distribution officiel avec scellé d\'origine intact.'
      },
      {
        q: 'Quel est le mode d\'emploi recommandé pour la whey ON ?',
        a: 'Mélangez une dosette rase (environ 30g) dans 200 à 250 ml d\'eau fraîche immédiatement après votre séance ou en collation matinale.'
      }
    ]
  },
  {
    name: 'Ghost',
    displayName: 'Ghost Lifestyle',
    slug: 'ghost',
    count: 1,
    logo: '/images/brands/logo-ghost-lifestyle.png',
    featured: true,
    indexable: true,
    isFlagshipLanding: true,
    originCountry: 'États-Unis (Import Officiel UE/CH)',
    tagline: 'La marque culte 100% transparente : Ghost Legend Pre-Workout & Ghost 100% Whey aux saveurs iconiques.',
    targetKeywords: [
      'ghost pre workout',
      'ghost whey',
      'ghost protein',
      'ghost legend pre workout',
      'ghost supplements europe',
      'acheter ghost lifestyle suisse europe'
    ],
    h1: 'Ghost Lifestyle : Ghost Whey & Pre-Workout Legend (Suisse & Europe)',
    metaTitle: 'Acheter Ghost Lifestyle | Ghost Whey & Pre-Workout (Suisse & Europe)',
    metaDescription: 'Commandez Ghost Lifestyle authentique en Suisse et en Europe : Ghost 100% Whey Cereal Milk & Ghost Pre-Workout 645g. Étiquette 100% transparente, stock dédouané CH & UE.',
    intro: "Ghost Lifestyle a bouleversé la nutrition sportive mondiale grâce à deux engagements forts : des étiquettes 100% transparentes (aucun mélange propriétaire caché — chaque milligramme d'actif est affiché) et des saveurs légendaires comme Cereal Milk. Chez NutriFitness, vous accédez aux références cultes Ghost Whey Protein et Ghost Pre-Workout déjà importées et dédouanées, avec expédition rapide en Suisse (1–2j) et en Europe sans frais de douane ni attente d'import US.",
    highlights: [
      {
        title: 'Étiquette 100% Transparente',
        detail: 'Dosage exact de chaque protéine (isolat, concentré, hydrolysat) et de chaque actif pré-workout.'
      },
      {
        title: 'Saveurs Iconiques & Plaisir',
        detail: 'Arômes signature (Cereal Milk, collaborations exclusives) sans sacrifier les macros.'
      },
      {
        title: 'Enzymes Digestives Incluses',
        detail: 'Ghost Whey intègre des enzymes digestives pour une assimilation fluide sans lourdeur.'
      },
      {
        title: 'Déjà Dédouané en Suisse & UE',
        detail: 'Évitez les frais de port US et la douane : expédition rapide depuis nos stocks européens et suisses.'
      }
    ],
    comparisonRows: [
      {
        product: 'Ghost 100% Whey Protein 918g',
        goal: 'Récupération & Plaisir Quotidien',
        keySpec: '25g de protéines/dose (Isolat + Concentré + Hydrolysat) + enzymes',
        bestFor: 'Sportifs exigeants sur le goût et la transparence totale de l\'étiquette'
      },
      {
        product: 'Ghost Pre-Workout 645g',
        goal: 'Énergie, Pump & Focus Mental',
        keySpec: 'Formule transparente haute dose citrulline, bêta-alanine & nootropiques',
        bestFor: 'Entraînements intenses nécessitant un boost net sans crash'
      }
    ],
    buyingTips: [
      {
        title: 'Comment vérifier l\'authenticité de votre pot Ghost ?',
        text: "Ghost Lifestyle fait l'objet de ruptures fréquentes en Europe. En achetant chez NutriFitness, vous recevez des pots officiels scellés, déjà contrôlés et conformes aux normes européennes et suisses."
      },
      {
        title: 'Tirer le meilleur de Ghost 100% Whey',
        text: "Sa texture onctueuse se prête aussi bien au shaker post-séance (200 ml d'eau fraîche) qu'aux porridges d'avoine ou recettes de pancakes protéinés."
      }
    ],
    relevantCategories: [
      { name: 'Protéines & Whey', href: '/categorie/proteines/' },
      { name: 'Pré-Workout & Énergie', href: '/categorie/pre-workout-energie/' }
    ],
    relevantGuides: [
      { title: 'Comment bien choisir sa whey : étiquette et prix', href: '/blog/comment-choisir-sa-whey-etiquette-prix/' },
      { title: 'Whey isolate ou concentrée : laquelle choisir ?', href: '/blog/whey-isolate-ou-concentree/' },
      { title: 'Pré-workout : comment bien le choisir ?', href: '/blog/pre-workout-comment-choisir/' }
    ],
    faqs: [
      {
        q: 'Que signifie « étiquette 100% transparente » chez Ghost Lifestyle ?',
        a: 'Ghost divulgue la quantité exacte de chaque source de protéine (isolat, concentré, hydrolysat) et de chaque ingrédient actif de ses pré-workouts, sans jamais masquer les dosages derrière un complexe propriétaire.'
      },
      {
        q: 'Où acheter Ghost Whey et Ghost Pre-Workout en Europe sans frais de douane US ?',
        a: 'Sur NutriFitness.ch : nos références Ghost sont déjà importées et stockées localement pour une livraison rapide en Suisse (1–2 jours) et en Europe sans taxe d\'importation américaine.'
      },
      {
        q: 'Ghost 100% Whey contient-elle des enzymes digestives ?',
        a: 'Oui, Ghost ajoute un complexe d\'enzymes digestives (protéases, bromélaïne) pour favoriser une digestion légère et une assimilation optimale.'
      }
    ]
  },
  // Single-product niche specialty brands (set to noindex per guidelines to prevent thin pages)
  {
    name: 'Bio Pour Tous',
    displayName: 'Bio Pour Tous',
    slug: 'bio-pour-tous',
    count: 1,
    logo: '/images/brands/logo-bio-pour-tous.png',
    indexable: false,
    h1: 'Bio Pour Tous en Suisse | NutriFitness',
    metaTitle: 'Bio Pour Tous en Suisse | NutriFitness Genève',
    metaDescription: 'Découvrez Bio Pour Tous chez NutriFitness Genève. Produits de nutrition biologique distribués à Genève.',
    intro: "Bio Pour Tous offre des produits d'alimentation saine et biologique de haute qualité, distribués à Genève par NutriFitness. Disponibles en boutique aux Pâquis ou livrés en 1 à 2 jours en Suisse.",
    relevantCategories: [{ name: 'Snacks & Diététique', href: '/categorie/snacks-healthy-food/' }],
    relevantGuides: [{ title: 'Petit-déjeuner et collations riches en protéines', href: '/blog/petit-dejeuner-collation-riche-en-proteines/' }],
    faqs: [
      { q: 'Où acheter Bio Pour Tous en Suisse ?', a: 'Chez NutriFitness au 34 Rue des Pâquis à Genève.' }
    ]
  },
  {
    name: 'Powerfood',
    displayName: 'Powerfood One',
    slug: 'powerfood',
    count: 1,
    logo: '/images/brands/logo-powerfood-one.png',
    indexable: false,
    h1: 'Powerfood One en Suisse | NutriFitness',
    metaTitle: 'Powerfood One en Suisse | NutriFitness Genève',
    metaDescription: 'Powerfood One chez NutriFitness Genève. Nutrition sportive distribuée à Genève.',
    intro: "Powerfood One propose des compléments pour la nutrition sportive quotidienne, distribués à Genève par NutriFitness au 34 Rue des Pâquis.",
    relevantCategories: [{ name: 'Protéines & Whey', href: '/categorie/proteines/' }],
    relevantGuides: [{ title: 'Premiers compléments : le guide du débutant en Suisse', href: '/blog/premiers-complements-guide-debutant-suisse/' }],
    faqs: [
      { q: 'Où trouver Powerfood One à Genève ?', a: 'Directement dans notre magasin au 34 Rue des Pâquis.' }
    ]
  },
  {
    name: 'Shilajit',
    displayName: 'Shilajit Pur Himalaya',
    slug: 'shilajit',
    count: 1,
    logo: '/images/brands/logo-shilajit-pur.png',
    indexable: false,
    h1: 'Shilajit Pur Himalaya en Suisse | NutriFitness',
    metaTitle: 'Shilajit Pur Himalaya en Suisse | NutriFitness Genève',
    metaDescription: 'Résine pure de Shilajit de l\'Himalaya titrée en acide fulvique chez NutriFitness Genève.',
    intro: "Shilajit Pur Himalaya propose une résine naturelle de haute altitude riche en acide fulvique et en oligo-éléments, distribuée à Genève par NutriFitness selon les normes suisses en vigueur.",
    relevantCategories: [{ name: 'Bien-Être & Sommeil', href: '/categorie/bien-etre-sommeil-digestion/' }],
    relevantGuides: [{ title: 'Premiers compléments : le guide du débutant en Suisse', href: '/blog/premiers-complements-guide-debutant-suisse/' }],
    faqs: [
      { q: 'Comment consommer le Shilajit pur ?', a: 'Diluez une pointe de résine (taille d\'un grain de riz) dans de l\'eau tiède le matin.' }
    ]
  },
  {
    name: 'Beebad',
    displayName: 'Beebad Energy',
    slug: 'beebad',
    count: 1,
    logo: '/images/brands/logo-beebad.png',
    indexable: false,
    h1: 'Beebad Energy en Suisse | NutriFitness',
    metaTitle: 'Beebad Energy en Suisse | NutriFitness Genève',
    metaDescription: 'Boisson énergisante naturelle au miel Beebad chez NutriFitness Genève. Sans sucres raffinés.',
    intro: "Beebad conçoit des boissons énergisantes naturelles édulcorées au miel biologique et enrichies en gelée royale et propolis, distribuées à Genève par NutriFitness.",
    relevantCategories: [{ name: 'Pré-Workout & Énergie', href: '/categorie/pre-workout-energie/' }],
    relevantGuides: [{ title: 'Électrolytes et hydratation pendant l\'effort', href: '/blog/electrolytes-hydratation-effort/' }],
    faqs: [
      { q: 'Qu\'est-ce que Beebad ?', a: 'Une boisson énergisante naturelle sans sucres raffinés au miel et vitamines B.' }
    ]
  },
  {
    name: 'More',
    displayName: 'More Nutrition',
    slug: 'more',
    count: 1,
    logo: '/images/brands/logo-more-nutrition.png',
    indexable: false,
    h1: 'More Nutrition en Suisse | NutriFitness',
    metaTitle: 'More Nutrition en Suisse | NutriFitness Genève',
    metaDescription: 'More Nutrition chez NutriFitness Genève. Sprays de cuisson zéro calorie et compléments diététiques.',
    intro: "More Nutrition formule des produits innovants pour la gestion calorique quotidienne comme les sprays de cuisson sans calories, distribués à Genève par NutriFitness.",
    relevantCategories: [{ name: 'Perte de Poids & Définition', href: '/categorie/perte-de-poids/' }],
    relevantGuides: [{ title: 'Perdre du poids : que peuvent (vraiment) faire les compléments ?', href: '/blog/perte-de-poids-complements-ce-que-disent-les-preuves/' }],
    faqs: [
      { q: 'Comment utiliser le spray More Nutrition ?', a: 'Vaporisez une brève pression dans la poêle pour cuire vos aliments sans excédent de matière grasse.' }
    ]
  },
  {
    name: 'Bioyos',
    displayName: 'Bioyos',
    slug: 'bioyos',
    count: 1,
    logo: '/images/brands/logo-bioyos.png',
    indexable: false,
    h1: 'Bioyos en Suisse | NutriFitness',
    metaTitle: 'Bioyos en Suisse | NutriFitness Genève',
    metaDescription: 'Compléments Bioyos chez NutriFitness Genève. Vitalité et micronutrition à Genève.',
    intro: "Bioyos propose des solutions de micronutrition naturelle pour soutenir la vitalité quotidienne, distribuées à Genève par NutriFitness au 34 Rue des Pâquis.",
    relevantCategories: [{ name: 'Vitamines & Minéraux', href: '/categorie/vitamines-mineraux/' }],
    relevantGuides: [{ title: 'Premiers compléments : le guide du débutant en Suisse', href: '/blog/premiers-complements-guide-debutant-suisse/' }],
    faqs: [
      { q: 'Où trouver Bioyos à Genève ?', a: 'À la boutique NutriFitness au 34 Rue des Pâquis.' }
    ]
  },
  {
    name: 'Eurovo',
    displayName: 'Eurovo Pro',
    slug: 'eurovo',
    count: 1,
    logo: '/images/brands/logo-eurovo.png',
    indexable: false,
    h1: 'Eurovo Pro en Suisse | NutriFitness',
    metaTitle: 'Eurovo Pro en Suisse | NutriFitness Genève',
    metaDescription: 'Blanc d\'œuf liquide pasteurisé Eurovo Pro chez NutriFitness Genève. Protéines pures pour sportifs.',
    intro: "Eurovo Pro est le spécialiste du blanc d'œuf liquide pasteurisé 100% pur pour sportifs, distribué à Genève par NutriFitness pour des préparations hyperprotéinées sans graisses ni cholestérol.",
    relevantCategories: [{ name: 'Protéines & Whey', href: '/categorie/proteines/' }],
    relevantGuides: [{ title: 'Petit-déjeuner et collations riches en protéines', href: '/blog/petit-dejeuner-collation-riche-en-proteines/' }],
    faqs: [
      { q: 'Le blanc d\'œuf liquide Eurovo se conserve-t-il facilement ?', a: 'Oui, la bouteille se conserve à température ambiante avant ouverture et au frais après ouverture.' }
    ]
  },
  {
    name: 'UFOLABZ',
    displayName: 'UFO LABZ',
    slug: 'ufolabz',
    count: 1,
    logo: '/images/brands/logo-ufolabz.svg',
    indexable: true,
    h1: 'UFO LABZ en Suisse | NutriFitness Genève',
    metaTitle: 'UFO LABZ en Suisse | NutriFitness Genève',
    metaDescription: 'Découvrez UFO LABZ (Amino Fuel EAA) chez NutriFitness Genève. 9 acides aminés essentiels en stock direct Suisse et Europe.',
    intro: "UFO LABZ conçoit des formules d'acides aminés essentiels (EAA + BCAA) aux saveurs fruitées et rafraîchissantes pour l'entraînement et la récupération musculaire, distribuées en Suisse par NutriFitness.",
    relevantCategories: [
      { name: 'Acides Aminés & BCAA', href: '/categorie/acides-amines-recuperation/' },
      { name: 'Pendant l\'Effort & Hydratation', href: '/categorie/pendant-effort-hydratation/' }
    ],
    relevantGuides: [{ title: 'Premiers compléments : le guide du débutant en Suisse', href: '/blog/premiers-complements-guide-debutant-suisse/' }],
    faqs: [
      { q: 'Où acheter les produits UFO LABZ en Suisse ?', a: 'Chez NutriFitness au 34 Rue des Pâquis à Genève ou en ligne sur nutrifitness.ch avec livraison express PostPac Priority 1-2 jours.' }
    ]
  }
];

export function getBrandBySlug(slug: string): BrandInfo | undefined {
  return ALL_BRANDS.find(b => b.slug === slug);
}

export function getIndexableBrands(): BrandInfo[] {
  return ALL_BRANDS.filter(b => b.indexable);
}
