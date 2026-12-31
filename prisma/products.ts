/**
 * Sample catalogue for the seed. Photos are real clothing photos from Pexels (free for commercial
 * use, https://www.pexels.com/license/); the number is the photo's Pexels id, and the file is
 * public/images/products/<id>.jpg. Names, prices and stock are sample data.
 */
const C = {
  amber: ["Amber", "عنبري", "#D99A3C"],
  beige: ["Beige", "بيج", "#D8C3A5"],
  black: ["Black", "أسود", "#1C1B19"],
  blue: ["Blue", "أزرق", "#6F8FB5"],
  brown: ["Brown", "بني", "#5B4636"],
  burgundy: ["Burgundy", "نبيتي", "#6E1F2B"],
  camel: ["Camel", "جملي", "#B98A5E"],
  charcoal: ["Charcoal", "فحمي", "#45433F"],
  coral: ["Coral", "مرجاني", "#D2504A"],
  cream: ["Cream", "كريمي", "#EFE6D3"],
  denim: ["Denim", "جينز", "#4C6A8F"],
  green: ["Green", "أخضر", "#2E7D4F"],
  grey: ["Grey", "رمادي", "#9A9690"],
  khaki: ["Khaki", "كاكي", "#B9A47A"],
  lightBlue: ["Light blue", "أزرق فاتح", "#A9C4DE"],
  lilac: ["Lilac", "ليلكي", "#B9A8CF"],
  mauve: ["Mauve", "موف", "#B9A2A6"],
  mint: ["Mint", "نعناعي", "#BFD8CC"],
  mustard: ["Mustard", "خردلي", "#D9A02E"],
  navy: ["Navy", "كحلي", "#26324F"],
  olive: ["Olive", "زيتي", "#5B6B4A"],
  pink: ["Pink", "وردي", "#E3A9B0"],
  purple: ["Purple", "بنفسجي", "#5A2A6B"],
  red: ["Red", "أحمر", "#B3202C"],
  rust: ["Rust", "طوبي", "#A65A3A"],
  teal: ["Teal", "تركواز", "#1F6B68"],
  white: ["White", "أبيض", "#F4F1EA"],
  yellow: ["Yellow", "أصفر", "#E3C04A"],
} as const;

/** Material and care lines, [English, Arabic]. */
const M = {
  linen: ["100% linen · Hand wash cold · Iron on medium heat", "100% كتان · غسيل يدوي بماء بارد · كي على حرارة متوسطة"],
  cotton: ["100% cotton · Machine wash 30°", "100% قطن · غسيل بالغسالة 30°"],
  fleece: ["Cotton and polyester fleece · Machine wash 30° inside out", "قطن وبوليستر مبطن · غسيل بالغسالة 30° على الوجه الداخلي"],
  denim: ["100% cotton denim · Machine wash cold inside out", "100% قطن جينز · غسيل بماء بارد على الوجه الداخلي"],
  viscose: ["Viscose blend · Hand wash cold", "خليط فسكوز · غسيل يدوي بماء بارد"],
  satin: ["Polyester satin · Hand wash cold · Cool iron", "ساتان بوليستر · غسيل يدوي بماء بارد · كي على حرارة منخفضة"],
  chiffon: ["Polyester chiffon · Hand wash cold", "شيفون بوليستر · غسيل يدوي بماء بارد"],
  knit: ["Acrylic and wool blend · Hand wash cold, dry flat", "خليط أكريليك وصوف · غسيل يدوي وتجفيف على سطح مستوٍ"],
  tailored: ["Polyester and viscose blend · Dry clean only", "خليط بوليستر وفسكوز · تنظيف جاف فقط"],
  wool: ["Wool blend · Dry clean only", "خليط صوف · تنظيف جاف فقط"],
  padded: ["Polyester shell and filling · Machine wash cold", "خارجي وحشو بوليستر · غسيل بالغسالة بماء بارد"],
  leather: ["Faux leather · Wipe clean with a damp cloth", "جلد صناعي · يمسح بقطعة قماش مبللة"],
} as const;

export type SeedColour = { en: string; ar: string; hex: string; code: string; images: string[] };
export type SeedProduct = {
  slug: string;
  category: string; // "women/dresses"
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  materialCareEn: string;
  materialCareAr: string;
  price: number; // EGP
  compareAt?: number; // EGP
  productType: string;
  isFinalSale?: boolean;
  skuPrefix: string;
  colours: SeedColour[];
  sizes: string[];
  /** stock per size, applied to every colour; 0 = sold out */
  stock: number[];
};

const ADULT = ["XS", "S", "M", "L", "XL"];
const MEN = ["S", "M", "L", "XL", "XXL"];
const KIDS = ["4Y", "6Y", "8Y", "10Y"];
const BABY = ["3M", "6M", "9M", "12M"];

/** Everyday stock levels, taken in turn so sizes sell out here and there like in a real shop. */
const STOCKS = [[3, 7, 9, 5, 2], [5, 10, 8, 6, 3], [2, 6, 7, 0, 2], [4, 8, 12, 7, 4], [0, 4, 6, 5, 3], [6, 9, 11, 8, 5]];

type Extra = { was?: number; stock?: number[]; finalSale?: boolean };
type Row = [
  slug: string, nameEn: string, nameAr: string, descriptionEn: string, descriptionAr: string,
  material: keyof typeof M, price: number, colours: Partial<Record<keyof typeof C, number[]>>, extra?: Extra,
];

let made = 0;
function group(category: string, productType: string, sizes: string[], prefix: string, rows: Row[]): SeedProduct[] {
  return rows.map(([slug, nameEn, nameAr, descriptionEn, descriptionAr, material, price, colours, extra = {}], i) => ({
    slug, category, nameEn, nameAr, descriptionEn, descriptionAr,
    materialCareEn: M[material][0], materialCareAr: M[material][1],
    price, compareAt: extra.was, productType, isFinalSale: extra.finalSale,
    skuPrefix: `${prefix}-${String(i + 1).padStart(2, "0")}`,
    colours: (Object.entries(colours) as [keyof typeof C, number[]][]).map(([key, photos]) => ({
      en: C[key][0], ar: C[key][1], hex: C[key][2], code: key.toUpperCase(),
      images: photos.map((id) => `/images/products/${id}.jpg`),
    })),
    sizes, stock: (extra.stock ?? STOCKS[made++ % STOCKS.length]).slice(0, sizes.length),
  }));
}

const trousers = group("women/trousers", "women-bottoms", ADULT, "WT", [
  ["tie-waist-linen-trousers", "Tie-waist linen trousers", "بنطلون كتان برباط خصر", "Light linen trousers with a tie waist, side pockets and an ankle-length leg.", "بنطلون من الكتان الخفيف برباط خصر وجيوب جانبية وطول للكاحل.", "linen", 1250, { beige: [17135748], mustard: [39457504], brown: [39457503] }, { was: 1500, stock: [0, 6, 12, 2, 4] }],
  ["wide-cotton-trousers", "Wide cotton trousers", "بنطلون واسع قطن", "Wide, cropped trousers in soft cotton with a drawstring waist.", "بنطلون واسع قصير من القطن الناعم برباط خصر.", "cotton", 950, { mint: [39457558] }, { stock: [3, 7, 9, 5, 2] }],
  ["palm-print-wide-trousers", "Palm-print wide-leg trousers", "بنطلون واسع بطبعة نخيل", "Flowing wide-leg trousers with an elastic waist and an all-over palm print.", "بنطلون واسع منسدل بخصر مطاط وطبعة نخيل.", "viscose", 690, { green: [19995460], red: [39457510], amber: [39457560] }],
  ["floral-wide-trousers", "Floral wide-leg trousers", "بنطلون واسع مورد", "Soft wide-leg trousers in a floral print, easy to dress up or down.", "بنطلون واسع ناعم بطبعة ورود يناسب كل المناسبات.", "viscose", 690, { mint: [39457696], cream: [39457509] }],
  ["textured-wide-trousers", "Textured wide-leg trousers", "بنطلون واسع بنقشة بارزة", "Black wide-leg trousers with a tonal geometric pattern and an elastic waist.", "بنطلون أسود واسع بنقشة هندسية وخصر مطاط.", "viscose", 750, { black: [39457561] }],
  ["cotton-joggers", "Cotton joggers", "بنطلون رياضي قطن", "Relaxed joggers in soft cotton fleece with pockets and ribbed cuffs.", "بنطلون رياضي مريح من القطن المبطن بجيوب وأساور مضلعة.", "fleece", 550, { cream: [39457734], grey: [39457507], red: [39457736], purple: [39457744] }],
  ["cargo-trousers", "Cuffed cargo trousers", "بنطلون كارجو بأساور", "Cotton cargo trousers with a drawstring waist, side pockets and elastic cuffs.", "بنطلون كارجو قطن برباط خصر وجيوب جانبية وأساور مطاط.", "cotton", 790, { lilac: [39457564], pink: [39457565] }, { was: 950 }],
  ["utility-joggers", "Utility cargo joggers", "بنطلون كارجو رياضي", "Loose white joggers with roomy cargo pockets.", "بنطلون رياضي أبيض واسع بجيوب كارجو كبيرة.", "cotton", 720, { white: [39457505] }],
  ["chambray-wide-trousers", "Wide chambray trousers", "بنطلون شامبراي واسع", "Lightweight denim-look trousers with a tie waist and a wide leg.", "بنطلون خفيف بشكل الجينز برباط خصر ورجل واسعة.", "cotton", 820, { lightBlue: [39457728], navy: [39457729] }],
  ["pinstripe-wide-trousers", "Pinstripe wide-leg trousers", "بنطلون واسع مقلم", "White wide-leg trousers with fine dark stripes.", "بنطلون أبيض واسع بخطوط رفيعة داكنة.", "viscose", 780, { white: [39457702] }],
  ["straight-crepe-trousers", "Straight crepe trousers", "بنطلون كريب مستقيم", "High-waisted straight trousers in smooth crepe.", "بنطلون كريب مستقيم بخصر عالي.", "viscose", 850, { coral: [39457747] }],
  ["barrel-leg-jeans", "Barrel-leg jeans", "جينز واسع", "Dark-wash jeans with a relaxed, curved leg and a cropped hem.", "جينز غامق بقصة مريحة وطول قصير.", "denim", 1050, { denim: [14334580] }],
  ["button-front-midi-skirt", "Button-front long skirt", "جيبة طويلة بأزرار", "A long A-line skirt in a small check with buttons down the front.", "جيبة طويلة كاروهات صغيرة بأزرار أمامية.", "tailored", 890, { grey: [1832322] }],
  ["floral-border-skirt", "Floral border midi skirt", "جيبة ميدي موردة", "A full midi skirt with blue flowers and a patterned border.", "جيبة ميدي واسعة بورود زرقاء وحافة منقوشة.", "cotton", 650, { blue: [39457731] }],
]);

const dresses = group("women/dresses", "women-dresses", ADULT, "WD", [
  ["embroidered-maxi-dress", "Embroidered maxi dress", "فستان طويل مطرز", "A long-sleeved maxi dress with white embroidery on the chest and cuffs.", "فستان طويل بأكمام طويلة وتطريز أبيض على الصدر والأساور.", "viscose", 1450, { teal: [7249224, 7249214] }],
  ["belted-midi-dress", "Belted wrap dress", "فستان ملفوف بحزام", "A wrap-front dress with gathered shoulders, long sleeves and a matching belt.", "فستان ملفوف بكتف مكشكش وأكمام طويلة وحزام من نفس القماش.", "tailored", 1150, { beige: [13193849] }],
  ["satin-wrap-dress", "Satin wrap dress", "فستان ساتان ملفوف", "A softly draped wrap dress with balloon sleeves and a gathered waist.", "فستان ملفوف منسدل بأكمام واسعة وخصر مكشكش.", "satin", 1350, { olive: [5706274] }, { stock: [4, 4, 4, 4, 4] }],
  ["ditsy-floral-dress", "Ditsy floral dress", "فستان بورود صغيرة", "An easy V-neck dress in a small floral print.", "فستان بياقة V وطبعة ورود صغيرة.", "viscose", 850, { yellow: [14452230] }, { was: 1050 }],
  ["long-lace-dress", "Long lace dress", "فستان دانتيل طويل", "A floor-length lace dress with long sleeves and a high neckline.", "فستان دانتيل طويل للأرض بأكمام طويلة وياقة عالية.", "viscose", 1400, { yellow: [7299716] }, { stock: [0, 0, 0, 0, 0] }],
  ["polka-dot-maxi-dress", "Polka-dot maxi dress", "فستان طويل منقط", "A flowing navy maxi dress with white dots and full sleeves.", "فستان كحلي طويل منسدل بنقاط بيضاء وأكمام واسعة.", "viscose", 990, { navy: [8350514, 8350511] }],
  ["embroidered-cuff-abaya", "Embroidered-cuff abaya", "عباية بأكمام مطرزة", "A loose abaya with wide sleeves and detailed embroidery on the cuffs.", "عباية واسعة بأكمام فضفاضة وتطريز على الأساور.", "viscose", 1650, { mauve: [35324626], navy: [35344027] }],
  ["floral-maxi-dress", "Floral long-sleeve dress", "فستان مورد بأكمام طويلة", "A high-neck maxi dress in a fine blue and pink floral print.", "فستان طويل بياقة عالية وطبعة ورود زرقاء ووردية.", "viscose", 1090, { blue: [1319909] }],
  ["draped-satin-dress", "Draped satin dress", "فستان ساتان منسدل", "An occasion dress in shiny satin with a draped neckline and balloon sleeves.", "فستان مناسبات من الساتان اللامع بياقة منسدلة وأكمام واسعة.", "satin", 1750, { pink: [16159326] }],
  ["spotted-chiffon-dress", "Spotted chiffon dress", "فستان شيفون منقط", "A belted chiffon midi dress with flutter sleeves and brushed black spots.", "فستان شيفون ميدي بحزام وأكمام واسعة ونقاط سوداء.", "chiffon", 980, { white: [39457711] }],
  ["lace-satin-evening-dress", "Lace and satin evening dress", "فستان سهرة دانتيل وساتان", "A deep red evening dress that pairs draped satin with beaded lace.", "فستان سهرة أحمر غامق يجمع بين الساتان المنسدل والدانتيل المطرز.", "satin", 2200, { red: [20943864] }],
]);

const tops = group("women/tops", "women-tops", ADULT, "WK", [
  ["knit-cardigan", "Knit cardigan", "كارديجان تريكو", "A chunky, slouchy cardigan in a warm rust yarn.", "كارديجان تريكو سميك وواسع بلون طوبي دافئ.", "knit", 1100, { rust: [8537146] }, { was: 1400, finalSale: true }],
  ["two-tone-cardigan", "Two-tone button cardigan", "كارديجان بلونين", "A fine-knit cardigan with contrast trim and large buttons.", "كارديجان تريكو ناعم بحواف بلون مختلف وأزرار كبيرة.", "knit", 890, { olive: [21777956] }],
  ["cable-knit-jumper", "Cable-knit jumper", "بلوفر تريكو بضفائر", "A soft cream jumper with a classic cable pattern.", "بلوفر كريمي ناعم بنقشة ضفائر كلاسيكية.", "knit", 950, { cream: [9323857] }],
  ["white-cotton-blouse", "Crinkled cotton blouse", "بلوزة قطن مجعدة", "An airy white blouse with a V-neck, chest pockets and long sleeves.", "بلوزة بيضاء خفيفة بياقة V وجيوب وأكمام طويلة.", "cotton", 720, { white: [20129409] }],
  ["oversized-cotton-t-shirt", "Oversized cotton T-shirt", "تيشيرت قطن واسع", "A long, loose T-shirt in heavy cotton with wide sleeves.", "تيشيرت طويل وواسع من القطن الثقيل بأكمام عريضة.", "cotton", 390, { mustard: [39457480], white: [39457678], black: [39457698] }],
  ["soft-roll-neck-jumper", "Soft roll-neck jumper", "بلوفر بياقة عالية", "A relaxed wool-blend jumper with a roll neck and deep ribbed cuffs.", "بلوفر مريح من خليط الصوف بياقة عالية وأساور مضلعة.", "knit", 980, { camel: [6995895] }],
  ["classic-cream-shirt", "Classic long-sleeve shirt", "قميص كلاسيك بأكمام طويلة", "A simple cream shirt with a neat collar, for work or weekends.", "قميص كريمي بسيط بياقة مرتبة للعمل أو الخروج.", "cotton", 690, { cream: [11674381] }],
  ["boxy-hoodie", "Boxy hoodie", "هودي واسع", "A short, boxy hoodie in soft brushed fleece.", "هودي بقصة واسعة من قماش مبطن ناعم.", "fleece", 790, { camel: [6786666] }],
  ["ribbed-roll-neck", "Ribbed roll-neck jumper", "بلوفر مضلع بياقة عالية", "A thick ribbed jumper with a high folded neck.", "بلوفر مضلع سميك بياقة عالية مطوية.", "knit", 920, { grey: [3765547] }],
  ["striped-boat-neck-top", "Striped jersey top", "بلوزة مقلمة", "A loose jersey top in black and white stripes, shown from the back.", "بلوزة جيرسيه واسعة بخطوط سوداء وبيضاء، والصورة من الخلف.", "cotton", 420, { black: [39457727] }],
  ["satin-button-shirt", "Satin button-up shirt", "قميص ساتان بأزرار", "A cream satin shirt with a classic collar and buttoned cuffs.", "قميص ساتان كريمي بياقة كلاسيكية وأساور بأزرار.", "satin", 850, { cream: [1854160] }],
  ["button-knit-cardigan", "Chunky button cardigan", "كارديجان سميك بأزرار", "A cream cardigan in thick yarn with wooden-look buttons.", "كارديجان كريمي من خيط سميك بأزرار بشكل الخشب.", "knit", 1050, { cream: [14641438] }],
  ["eyelet-cotton-blouse", "Eyelet cotton blouse", "بلوزة قطن مخرمة", "A white cotton blouse with delicate eyelet embroidery.", "بلوزة قطن بيضاء بتطريز مخرم رقيق.", "cotton", 680, { white: [9218626] }],
  ["mohair-cable-jumper", "Fluffy cable jumper", "بلوفر وبري بضفائر", "A bright green roll-neck jumper with a fluffy finish.", "بلوفر أخضر زاهي بياقة عالية وملمس وبري.", "knit", 1150, { green: [22855938] }, { was: 1350 }],
]);

const womensCoats = group("women/coats", "women-outerwear", ADULT, "WJ", [
  ["tailored-beige-coat", "Tailored blazer coat", "بالطو بليزر", "A long, softly tailored blazer coat to wear over knitwear and jeans.", "بالطو بليزر طويل بقصة ناعمة يلبس فوق التريكو والجينز.", "wool", 1950, { beige: [14577586] }],
  ["belted-trench-coat", "Belted trench coat", "ترنش كوت بحزام", "A classic short trench with a storm flap and tie belt.", "ترنش كوت كلاسيك قصير بحزام للربط.", "cotton", 1850, { khaki: [5424917] }, { was: 2200 }],
  ["linen-look-blazer", "Relaxed blazer", "بليزر مريح", "A light blazer with a relaxed fit, shown from the back.", "بليزر خفيف بقصة مريحة، والصورة من الخلف.", "tailored", 1390, { beige: [6909817] }],
  ["teddy-coat", "Teddy coat", "بالطو تيدي", "A cosy teddy-fleece coat in warm caramel.", "بالطو تيدي دافئ بلون الكراميل.", "padded", 1690, { camel: [16008693] }],
  ["long-wool-coat", "Long wool-blend coat", "بالطو طويل من خليط الصوف", "A straight, knee-length coat with a clean collarless front.", "بالطو مستقيم طويل من الأمام بدون ياقة.", "wool", 2450, { camel: [10112424] }],
  ["single-button-blazer", "Single-button blazer", "بليزر بزر واحد", "A soft lilac blazer with a longer line and turned-up cuffs.", "بليزر ليلكي طويل بأساور مطوية.", "tailored", 1450, { lilac: [11527808] }],
  ["checked-waistcoat", "Checked waistcoat", "فيست كاروهات", "A double-breasted grey check waistcoat to layer over a shirt.", "فيست رمادي كاروهات بصفين أزرار يلبس فوق القميص.", "tailored", 890, { grey: [5380086] }],
]);

const mensShirts = group("men/shirts", "men-tops", MEN, "MS", [
  ["mens-linen-shirt", "Men’s linen shirt", "قميص كتان رجالي", "A breathable linen shirt with a grandad collar and a short button placket.", "قميص كتان خفيف بياقة صينية وأزرار أمامية.", "linen", 850, { white: [22441291, 22441297] }, { stock: [5, 10, 8, 6, 3] }],
  ["buffalo-check-shirt", "Buffalo check shirt", "قميص كاروهات عريض", "A brushed cotton shirt in a bold teal and black check.", "قميص قطن ناعم بكاروهات عريضة تركواز وأسود.", "cotton", 690, { teal: [9065153] }],
  ["button-pocket-shirt", "Washed pocket shirt", "قميص بجيب", "A light, washed cotton shirt with one chest pocket.", "قميص قطن خفيف مغسول بجيب على الصدر.", "cotton", 720, { lightBlue: [28576622] }],
  ["oxford-shirt", "Oxford shirt", "قميص أكسفورد", "A crisp pale blue Oxford shirt for the office.", "قميص أكسفورد أزرق فاتح أنيق للعمل.", "cotton", 750, { lightBlue: [4530793] }],
  ["camp-collar-shirt", "Camp-collar shirt", "قميص بياقة مفتوحة", "A short-sleeved textured shirt with an open collar and chest pocket.", "قميص بأكمام قصيرة وملمس بارز وياقة مفتوحة وجيب.", "cotton", 650, { beige: [17251247] }],
  ["slim-white-shirt", "Slim white shirt", "قميص أبيض سليم", "A slim, sharp white shirt that works with or without a jacket.", "قميص أبيض بقصة سليم يلبس مع الجاكيت أو بدونه.", "cotton", 690, { white: [8973545] }],
  ["tartan-shirt", "Tartan shirt", "قميص كاروهات تارتان", "A blue and green tartan shirt in soft cotton flannel.", "قميص تارتان أزرق وأخضر من الفلانيل القطني.", "cotton", 720, { navy: [2834009] }, { was: 890 }],
  ["window-check-shirt", "Window check shirt", "قميص مربعات", "A white shirt with a red and navy check and a button-down collar.", "قميص أبيض بمربعات حمراء وكحلية وياقة بأزرار.", "cotton", 690, { white: [769732] }],
]);

const mensTees = group("men/t-shirts", "men-tops", MEN, "MT", [
  ["essential-cotton-t-shirt", "Essential cotton T-shirt", "تيشيرت قطن أساسي", "The everyday crew-neck T-shirt in soft, mid-weight cotton.", "تيشيرت كل يوم بياقة دائرية من القطن الناعم.", "cotton", 320, { white: [18257675, 12039633], black: [8532611, 8532638] }],
  ["organic-cotton-t-shirt", "Smooth cotton T-shirt", "تيشيرت قطن ناعم", "A smooth cotton T-shirt with a neat ribbed neck.", "تيشيرت قطن أملس بياقة مضلعة.", "cotton", 360, { mint: [34156905], black: [34156906] }],
  ["heavyweight-t-shirt", "Heavyweight T-shirt", "تيشيرت قطن ثقيل", "A boxy T-shirt in thick cotton that keeps its shape.", "تيشيرت واسع من القطن السميك يحافظ على شكله.", "cotton", 420, { cream: [20669538] }],
  ["pique-polo-shirt", "Piqué polo shirt", "قميص بولو", "A classic short-sleeved polo in breathable cotton piqué.", "بولو كلاسيك بأكمام قصيرة من القطن.", "cotton", 480, { white: [2096476], charcoal: [15326033] }],
  ["mens-relaxed-t-shirt", "Relaxed-fit T-shirt", "تيشيرت بقصة مريحة", "A black T-shirt with a longer, looser fit.", "تيشيرت أسود بقصة أطول وأوسع.", "cotton", 380, { black: [31482884] }],
]);

const mensKnits = group("men/hoodies", "men-tops", MEN, "MH", [
  ["zip-up-hoodie", "Zip-up hoodie", "هودي بسوستة", "A marl grey hoodie with a full zip and two front pockets.", "هودي رمادي بسوستة كاملة وجيبين.", "fleece", 850, { charcoal: [5825330, 5825334] }],
  ["pullover-hoodie", "Pullover hoodie", "هودي سادة", "A clean white hoodie in heavy fleece, with no logos.", "هودي أبيض سادة من قماش مبطن ثقيل بدون شعارات.", "fleece", 790, { white: [8217419, 8217544] }],
  ["mens-cable-jumper", "Men’s cable-knit jumper", "بلوفر رجالي بضفائر", "A chunky mustard jumper with an all-over cable pattern.", "بلوفر خردلي سميك بنقشة ضفائر.", "knit", 1050, { mustard: [2566920] }],
  ["mock-neck-jumper", "Mock-neck jumper", "بلوفر بياقة نصف عالية", "A fine cream jumper with a mock neck, easy to layer.", "بلوفر كريمي ناعم بياقة نصف عالية.", "knit", 890, { cream: [19452878] }],
  ["burgundy-hoodie", "Relaxed burgundy hoodie", "هودي نبيتي واسع", "A deep burgundy hoodie with a relaxed fit.", "هودي نبيتي غامق بقصة مريحة.", "fleece", 790, { burgundy: [18700212] }, { was: 950 }],
  ["contrast-sleeve-jumper", "Contrast-sleeve jumper", "بلوفر بكم بلون مختلف", "A black crew-neck jumper with a camel colour-block sleeve.", "بلوفر أسود بياقة دائرية وكم بلون جملي.", "knit", 950, { black: [19518398] }],
]);

const mensJackets = group("men/jackets", "men-outerwear", MEN, "MJ", [
  ["mens-denim-jacket", "Men’s denim jacket", "جاكيت جينز رجالي", "A dark-wash denim jacket with a button front and chest pockets.", "جاكيت جينز غامق بأزرار وجيوب على الصدر.", "denim", 1450, { denim: [16390585] }],
  ["hooded-puffer-jacket", "Hooded puffer jacket", "جاكيت منفوخ بغطاء رأس", "A warm padded jacket with a hood and a full zip.", "جاكيت مبطن دافئ بغطاء رأس وسوستة كاملة.", "padded", 1790, { black: [16341730] }],
  ["shearling-collar-jacket", "Shearling-collar jacket", "جاكيت بياقة فرو", "A brown faux-leather jacket with a soft fleece collar.", "جاكيت بني من الجلد الصناعي بياقة ناعمة.", "leather", 2350, { brown: [8113002] }],
  ["belted-wool-coat", "Belted wool coat", "بالطو صوف بحزام", "A long camel overcoat with wide lapels and a tie belt.", "بالطو جملي طويل بياقة عريضة وحزام.", "wool", 2850, { camel: [19454627, 19454629] }],
  ["bomber-jacket", "Bomber jacket", "جاكيت بومبر", "A lightweight olive bomber with a zip front and ribbed trims.", "جاكيت بومبر زيتي خفيف بسوستة وأساور مضلعة.", "padded", 1350, { olive: [18843992] }, { was: 1600 }],
  ["cream-blazer", "Tailored cream blazer", "بليزر كريمي", "A two-button cream blazer for weddings and warm evenings.", "بليزر كريمي بزرين للأفراح والمناسبات.", "tailored", 1950, { cream: [30005364] }],
  ["biker-jacket", "Quilted biker jacket", "جاكيت بايكر", "A slim faux-leather jacket with a band collar and quilted sleeves.", "جاكيت جلد صناعي بياقة قصيرة وأكمام مبطنة.", "leather", 2150, { black: [977796] }],
  ["checked-overshirt", "Checked overshirt", "أوفر شيرت كاروهات", "A thick cream and black check overshirt with chest pockets.", "أوفر شيرت سميك كاروهات كريمي وأسود بجيوب.", "wool", 1190, { cream: [34947524] }],
  ["black-suit-jacket", "Black suit jacket", "جاكيت بدلة أسود", "A classic black suit jacket with notch lapels.", "جاكيت بدلة أسود كلاسيك.", "tailored", 1890, { black: [27871997] }],
]);

const mensTrousers = group("men/trousers", "men-bottoms", MEN, "MP", [
  ["straight-blue-jeans", "Straight blue jeans", "جينز أزرق مستقيم", "Mid-blue jeans in sturdy cotton denim with a straight leg.", "جينز أزرق من القطن المتين بقصة مستقيمة.", "denim", 950, { denim: [4546763, 4109797] }],
  ["mens-casual-chinos", "Relaxed chinos", "بنطلون تشينو", "Tan cotton chinos with a relaxed, slightly cropped leg.", "بنطلون تشينو قطن جملي بقصة مريحة.", "cotton", 790, { camel: [9558932] }],
  ["pleated-cream-trousers", "Pleated cream trousers", "بنطلون كريمي بكسرات", "Smart pleated trousers in soft cream.", "بنطلون أنيق كريمي بكسرات.", "tailored", 980, { cream: [12056633] }],
]);

const kids = [
  ...group("kids/t-shirts", "kids-tops", KIDS, "KT", [
    ["kids-cotton-t-shirt", "Kids’ dotted T-shirt", "تيشيرت أطفال منقط", "A soft cotton T-shirt with pink and mint dots.", "تيشيرت قطن ناعم بنقاط وردية ونعناعية.", "cotton", 350, { pink: [7988711] }, { stock: [8, 10, 10, 6] }],
    ["kids-check-shirt", "Kids’ check shirt", "قميص أطفال كاروهات", "A brushed cotton check shirt with a chest pocket.", "قميص قطن كاروهات ناعم بجيب على الصدر.", "cotton", 420, { navy: [7988717] }],
    ["kids-striped-polo", "Kids’ knitted polo", "بولو تريكو للأطفال", "A short-sleeved knitted polo in brown with cream stripes.", "بولو تريكو بأكمام قصيرة بني بخطوط كريمي.", "knit", 480, { brown: [28259757, 28259745] }],
    ["kids-chunky-jumper", "Kids’ chunky jumper", "بلوفر أطفال سميك", "A warm ribbed jumper in golden mustard.", "بلوفر مضلع دافئ بلون خردلي.", "knit", 520, { mustard: [4964290, 4964280] }],
    ["kids-floral-dress", "Kids’ floral dress", "فستان أطفال مورد", "A mustard floral dress with puff sleeves and a navy collar.", "فستان خردلي مورد بأكمام منفوخة وياقة كحلي.", "cotton", 590, { mustard: [15625985] }, { was: 720 }],
  ]),
  ...group("kids/baby", "kids-baby", BABY, "KB", [
    ["baby-knit-romper", "Baby knit romper", "سالوبيت تريكو للبيبي", "A ribbed romper with buttons down the front for easy changes.", "سالوبيت مضلع بأزرار أمامية لسهولة التغيير.", "knit", 550, { beige: [28259754] }],
    ["baby-floral-romper", "Baby floral muslin romper", "رومبر موسلين مورد للبيبي", "A light muslin romper with small orange flowers.", "رومبر موسلين خفيف بورود برتقالية صغيرة.", "cotton", 420, { cream: [16681603] }],
    ["baby-sleepsuit-set", "Baby top and slippers set", "طقم بيبي مع سليبر", "A printed long-sleeved cotton top with matching soft slippers.", "بلوزة قطن مطبوعة بأكمام طويلة مع سليبر ناعم.", "cotton", 460, { pink: [4858394] }],
  ]),
];

/** Takes one product from each group in turn, so "New in" shows a mix of the whole shop. */
function interleave(groups: SeedProduct[][]): SeedProduct[] {
  const longest = Math.max(...groups.map((g) => g.length));
  return Array.from({ length: longest }, (_, i) => groups.flatMap((g) => g[i] ?? [])).flat();
}

/** Listed newest first (sets created_at, which drives "New in"). */
export const products = interleave([trousers, mensShirts, dresses, womensCoats, kids, mensJackets, tops, mensTees, mensKnits, mensTrousers]);
