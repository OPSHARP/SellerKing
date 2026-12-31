export interface StateEwayRule {
  code: string;
  name: string;
  intraLimit: number;
  note: string;
}

export const INDIA_STATES_EWAY: StateEwayRule[] = [
  { code: "01", name: "Jammu and Kashmir", intraLimit: 50000, note: "Standard ₹50,000 intra-state threshold" },
  { code: "02", name: "Himachal Pradesh", intraLimit: 50000, note: "Standard ₹50,000 intra-state threshold" },
  { code: "03", name: "Punjab", intraLimit: 100000, note: "₹1,00,000 intra-state threshold inside Punjab" },
  { code: "04", name: "Chandigarh", intraLimit: 50000, note: "Standard ₹50,000 intra-UT threshold" },
  { code: "05", name: "Uttarakhand", intraLimit: 50000, note: "Standard ₹50,000 intra-state threshold" },
  { code: "06", name: "Haryana", intraLimit: 50000, note: "Standard ₹50,000 intra-state threshold" },
  { code: "07", name: "Delhi", intraLimit: 100000, note: "₹1,00,000 threshold for intra-Delhi taxable movement" },
  { code: "08", name: "Rajasthan", intraLimit: 100000, note: "₹1,00,000 intra-state threshold (₹2L for certain city limits)" },
  { code: "09", name: "Uttar Pradesh", intraLimit: 50000, note: "Standard ₹50,000 intra-state threshold" },
  { code: "10", name: "Bihar", intraLimit: 100000, note: "₹1,00,000 intra-state threshold inside Bihar (revised from ₹2L)" },
  { code: "11", name: "Sikkim", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "12", name: "Arunachal Pradesh", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "13", name: "Nagaland", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "14", name: "Manipur", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "15", name: "Mizoram", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "16", name: "Tripura", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "17", name: "Meghalaya", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "18", name: "Assam", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "19", name: "West Bengal", intraLimit: 100000, note: "₹1,00,000 intra-state threshold in West Bengal" },
  { code: "20", name: "Jharkhand", intraLimit: 100000, note: "₹1,00,000 intra-state threshold in Jharkhand" },
  { code: "21", name: "Odisha", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "22", name: "Chhattisgarh", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "23", name: "Madhya Pradesh", intraLimit: 100000, note: "₹1,00,000 intra-state threshold in Madhya Pradesh" },
  { code: "24", name: "Gujarat", intraLimit: 50000, note: "Intra-city exemptions apply; standard ₹50,000 inter-city" },
  { code: "25", name: "Daman and Diu", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "26", name: "Dadra and Nagar Haveli", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "27", name: "Maharashtra", intraLimit: 100000, note: "₹1,00,000 intra-state threshold in Maharashtra" },
  { code: "29", name: "Karnataka", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "30", name: "Goa", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "31", name: "Lakshadweep", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "32", name: "Kerala", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "33", name: "Tamil Nadu", intraLimit: 100000, note: "₹1,00,000 intra-state threshold in Tamil Nadu" },
  { code: "34", name: "Puducherry", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "35", name: "Andaman and Nicobar Islands", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "36", name: "Telangana", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "37", name: "Andhra Pradesh", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
  { code: "38", name: "Ladakh", intraLimit: 50000, note: "Standard ₹50,000 threshold" },
];

export const NIC_UQC_LIST = [
  "NOS", "PCS", "KGS", "GMS", "MTR", "SET", "BOX", "BAG", "PAC", "DOZ", "PKT", "ROL",
  "BTL", "CAN", "CTN", "DRM", "LTR", "MLT", "SQF", "SQM", "SQY", "TBS", "TUB", "UNT",
  "YDS", "QTL", "TON", "MTS", "PAR", "PRS", "OTH",
];

export interface HsnEntry {
  hsn: string;
  title: string;
  gst: string;
  keywords: string[];
  subcodes: Array<{ code: string; desc: string; rate: string }>;
  note?: string;
}

export const HSN_DATABASE: HsnEntry[] = [
  {
    hsn: "6204",
    title: "Women's / Girls' Suits, Kurtis, Dresses, Trousers",
    gst: "5% or 18%",
    note: "5% up to ₹2,500/piece (apparel GST threshold rule); 18% above threshold where applicable",
    keywords: ["kurti", "kurta", "suit", "dress", "lehenga", "palazzo", "women", "blouse", "skirt", "gown"],
    subcodes: [
      { code: "620442", desc: "Women's cotton dresses & kurtis", rate: "5% / 12%+" },
      { code: "620419", desc: "Ensembles & suit sets of textile materials", rate: "5% / 12%+" },
      { code: "620462", desc: "Women's cotton trousers, palazzos, jeggings", rate: "5% / 12%+" },
    ],
  },
  {
    hsn: "6109",
    title: "T-Shirts, Singlets & Vests (Knitted)",
    gst: "5% or 12%",
    note: "5% on sale value ≤ ₹1,000/pc; 12% above",
    keywords: ["tshirt", "t-shirt", "tee", "polo", "vest", "baniyan", "cotton top"],
    subcodes: [
      { code: "610910", desc: "Cotton T-shirts & singlets", rate: "5% / 12%" },
      { code: "610990", desc: "Polyester / blended T-shirts", rate: "5% / 12%" },
    ],
  },
  {
    hsn: "6205",
    title: "Men's or Boys' Shirts (Woven)",
    gst: "5% or 12%",
    keywords: ["shirt", "formal shirt", "casual shirt", "men kurta", "denim shirt"],
    subcodes: [
      { code: "620520", desc: "Men's cotton shirts", rate: "5% / 12%" },
      { code: "620530", desc: "Men's man-made fibre shirts", rate: "5% / 12%" },
    ],
  },
  {
    hsn: "5407 / 5208",
    title: "Sarees (Silk, Cotton, Georgette, Synthetic)",
    gst: "5%",
    note: "Woven sarees attract 5% GST regardless of price slab",
    keywords: ["saree", "sari", "banarasi", "kanjivaram", "georgette saree"],
    subcodes: [
      { code: "5208", desc: "Cotton sarees & handloom fabrics", rate: "5%" },
      { code: "5407", desc: "Polyester / georgette / chiffon sarees", rate: "5%" },
    ],
  },
  {
    hsn: "6403 / 6404",
    title: "Footwear (Shoes, Sandals, Sneakers, Slippers)",
    gst: "12% or 18%",
    note: "12% up to ₹1,000/pair; 18% above (or uniform 12% per revised schedule)",
    keywords: ["shoes", "sneakers", "sandals", "slippers", "chappal", "footwear", "heels", "loafers"],
    subcodes: [
      { code: "640411", desc: "Sports shoes & canvas footwear", rate: "12% / 18%" },
      { code: "640399", desc: "Leather shoes & sandals", rate: "12% / 18%" },
    ],
  },
  {
    hsn: "7117",
    title: "Imitation / Artificial Jewellery & Fashion Accessories",
    gst: "3%",
    note: "Imitation jewellery attracts 3% GST",
    keywords: ["jewellery", "jewelry", "earrings", "necklace", "bangles", "chudiyan", "jhumka", "ring", "artificial"],
    subcodes: [
      { code: "711719", desc: "Base-metal artificial jewellery (earrings, bangles, chains)", rate: "3%" },
      { code: "711790", desc: "Other imitation jewellery (acrylic, beads, terracotta)", rate: "3%" },
    ],
  },
  {
    hsn: "8518",
    title: "Audio Equipment: Bluetooth Speakers, Earphones, Headphones",
    gst: "18%",
    keywords: ["speaker", "bluetooth", "earphone", "earbuds", "tws", "headphone", "microphone", "neckband"],
    subcodes: [
      { code: "851822", desc: "Multiple loudspeakers / Bluetooth speakers", rate: "18%" },
      { code: "851830", desc: "Headphones, earphones & TWS headsets", rate: "18%" },
    ],
  },
  {
    hsn: "8504",
    title: "Mobile Chargers, Power Banks, Adapters & Cables",
    gst: "18%",
    keywords: ["charger", "adapter", "power bank", "usb", "cable", "type c", "converter"],
    subcodes: [
      { code: "850440", desc: "Static converters, mobile chargers & adapters", rate: "18%" },
      { code: "850760", desc: "Lithium-ion power banks", rate: "18%" },
    ],
  },
  {
    hsn: "3926",
    title: "Mobile Covers, Plastic Storage Organisers & Household Articles",
    gst: "18%",
    keywords: ["mobile cover", "phone case", "plastic", "organizer", "storage box", "hanger", "polybag"],
    subcodes: [
      { code: "392690", desc: "Silicone/TPU mobile covers & plastic articles", rate: "18%" },
      { code: "392321", desc: "Courier polybags & LDPE/HM packaging bags", rate: "18%" },
    ],
  },
  {
    hsn: "3304",
    title: "Cosmetics, Lipsticks, Skincare, Creams & Makeup",
    gst: "18%",
    keywords: ["lipstick", "cosmetic", "serum", "cream", "face wash", "sunscreen", "kajal", "makeup", "foundation"],
    subcodes: [
      { code: "330410", desc: "Lip make-up preparations (lipstick, lip gloss)", rate: "18%" },
      { code: "330499", desc: "Skincare creams, serums, moisturizers", rate: "18%" },
    ],
  },
  {
    hsn: "0405 / 2106",
    title: "Ghee, Spices, Dry Fruits & Packaged Food Products",
    gst: "5% / 12% / 18%",
    keywords: ["ghee", "food", "masala", "spice", "honey", "supplement", "protein", "pickle", "achar", "tea"],
    subcodes: [
      { code: "040590", desc: "Desi Ghee & butter fats", rate: "12%" },
      { code: "0910", desc: "Spices & masala mixes (turmeric, garam masala)", rate: "5%" },
      { code: "210690", desc: "Protein supplements & health food mixes", rate: "18%" },
    ],
  },
  {
    hsn: "9503",
    title: "Toys, Puzzles, Soft Toys & Educational Games",
    gst: "12% or 18%",
    note: "Non-electronic toys 12%; electronic/battery toys 18%",
    keywords: ["toy", "toys", "puzzle", "doll", "teddy", "rc car", "kids game", "blocks"],
    subcodes: [
      { code: "950300", desc: "Tricycles, dolls, soft toys & puzzles", rate: "12% / 18%" },
    ],
  },
  {
    hsn: "4202",
    title: "Handbags, Backpacks, Wallets, Sling Bags & Luggage",
    gst: "18%",
    keywords: ["bag", "backpack", "handbag", "wallet", "purse", "sling", "laptop bag", "duffel"],
    subcodes: [
      { code: "420222", desc: "Handbags of textile or PU/synthetic leather", rate: "18%" },
      { code: "420292", desc: "Backpacks, school bags & travel bags", rate: "18%" },
    ],
  },
  {
    hsn: "6304",
    title: "Bedsheets, Cushion Covers, Curtains & Home Furnishings",
    gst: "5% or 12%",
    note: "5% up to ₹1,000; 12% above ₹1,000",
    keywords: ["bedsheet", "cushion", "curtain", "pillow cover", "sofa cover", "quilt", "blanket"],
    subcodes: [
      { code: "630419", desc: "Cotton bedsheets & bedspreads", rate: "5% / 12%" },
      { code: "630392", desc: "Curtains & interior blinds", rate: "5% / 12%" },
    ],
  },
  {
    hsn: "4819",
    title: "Corrugated Boxes, Cartons & Paper Packaging",
    gst: "18%",
    keywords: ["box", "corrugated", "carton", "mailer box", "paper bag", "packaging"],
    subcodes: [{ code: "481910", desc: "Corrugated paperboard boxes & cartons", rate: "18%" }],
  },
  {
    hsn: "4901",
    title: "Printed Books, Notebooks & Educational Material",
    gst: "0% or 12%",
    note: "Printed books 0% Exempt; Exercise notebooks 12%",
    keywords: ["book", "books", "novel", "notebook", "diary", "journal"],
    subcodes: [
      { code: "490110", desc: "Printed books & brochures", rate: "0%" },
      { code: "482020", desc: "Exercise notebooks & ruled registers", rate: "12%" },
    ],
  },
];

export interface TrademarkClass {
  num: number;
  kind: "goods" | "services";
  title: string;
  items: string;
  hinglish: string[];
}

export const TRADEMARK_CLASSES: TrademarkClass[] = [
  { num: 1, kind: "goods", title: "Chemicals & Adhesives", items: "Industrial chemicals, resins, fertilizers, adhesives", hinglish: ["chemical", "adhesive", "glue", "fertilizer"] },
  { num: 2, kind: "goods", title: "Paints, Varnishes & Inks", items: "Paints, dyes, printing inks, wood preservatives", hinglish: ["paint", "rang", "ink", "varnish"] },
  { num: 3, kind: "goods", title: "Cosmetics, Soaps & Perfumes", items: "Lipstick, skincare, hair oil, shampoo, soap, agarbatti, detergent", hinglish: ["cosmetic", "lipstick", "serum", "soap", "sabun", "tel", "perfume", "ittar", "agarbatti"] },
  { num: 4, kind: "goods", title: "Oils, Fuels & Candles", items: "Industrial oils, lubricants, wax candles, diyas", hinglish: ["candle", "mombatti", "wax", "lubricant"] },
  { num: 5, kind: "goods", title: "Pharmaceuticals & Supplements", items: "Medicines, Ayurvedic herbs, protein powder, sanitary pads, baby diapers", hinglish: ["medicine", "dawai", "ayurvedic", "protein", "supplement", "diaper"] },
  { num: 6, kind: "goods", title: "Common Metals & Hardware", items: "Metal pipes, locks, nails, screws, steel safes, metal racks", hinglish: ["steel", "loha", "lock", "tala", "hardware", "screw"] },
  { num: 7, kind: "goods", title: "Machines & Kitchen Appliances (Motors)", items: "Mixer grinders, sewing machines, power tools, water pumps", hinglish: ["mixer", "grinder", "machine", "motor", "silai"] },
  { num: 8, kind: "goods", title: "Hand Tools & Cutlery", items: "Knives, scissors, razors, wrenches, screwdrivers", hinglish: ["knife", "chaku", "scissors", "kainchi", "cutlery", "razor"] },
  { num: 9, kind: "goods", title: "Electronics, Mobile Accessories & Software", items: "Bluetooth speakers, earphones, chargers, mobile covers, smartwatches, glasses, apps", hinglish: ["speaker", "earphone", "charger", "mobile cover", "phone case", "watch", "power bank", "software"] },
  { num: 10, kind: "goods", title: "Medical Devices & Massagers", items: "BP monitors, thermometers, massagers, orthopaedic belts", hinglish: ["medical", "bp monitor", "massager", "belt", "mask"] },
  { num: 11, kind: "goods", title: "Lighting, Fans & Heating Appliances", items: "LED bulbs, fairy lights, kettles, air fryers, water purifiers", hinglish: ["light", "led", "lamp", "jhalar", "kettle", "fan", "ro purifier"] },
  { num: 12, kind: "goods", title: "Vehicles & Auto/Bike Accessories", items: "Car seat covers, bike phone mounts, helmets (check Class 9), bicycle parts", hinglish: ["bike", "car", "auto", "seat cover", "tyre", "bicycle"] },
  { num: 13, kind: "goods", title: "Firearms & Fireworks", items: "Fireworks, sparklers, pyrotechnics", hinglish: ["patakhe", "fireworks"] },
  { num: 14, kind: "goods", title: "Jewellery, Imitation Jewellery & Watches", items: "Gold/silver/artificial jewellery, bangles, earrings, wristwatches", hinglish: ["jewellery", "jewelry", "chudiyan", "bangles", "kangan", "jhumka", "necklace", "watch", "ghadi"] },
  { num: 15, kind: "goods", title: "Musical Instruments", items: "Guitars, flutes, harmoniums, keyboards", hinglish: ["guitar", "flute", "bansuri", "dholak", "music"] },
  { num: 16, kind: "goods", title: "Paper, Packaging Cartons, Stationery & Books", items: "Corrugated boxes, polybags (some fall in 16/17), stickers, notebooks, pens", hinglish: ["corrugated box", "dabba", "packaging", "sticker", "label", "book", "notebook", "diary", "pen"] },
  { num: 17, kind: "goods", title: "Rubber, Bubble Wrap, Tapes & Plastics", items: "BOPP packing tapes, bubble wrap, stretch film, silicone sheets", hinglish: ["tape", "bubble wrap", "rubber", "packing tape", "foam"] },
  { num: 18, kind: "goods", title: "Bags, Backpacks, Wallets & Luggage", items: "Handbags, backpacks, purses, belts (check 25), travel luggage, umbrellas", hinglish: ["bag", "purse", "wallet", "batua", "backpack", "handbag", "sling bag", "umbrella", "chhata"] },
  { num: 19, kind: "goods", title: "Building Materials (Non-metallic)", items: "Tiles, marble, cement, wooden doors", hinglish: ["tiles", "marble", "wood", "cement"] },
  { num: 20, kind: "goods", title: "Furniture, Mirrors, Hangers & Pillows", items: "Home furniture, mattresses, wall mirrors, plastic storage racks, pillows", hinglish: ["furniture", "mirror", "sheesha", "pillow", "takiya", "mattress", "rack", "hanger"] },
  { num: 21, kind: "goods", title: "Kitchen Utensils, Bottles & Homeware", items: "Water bottles, tiffin boxes, cookware, mugs, brooms, planters, organizers", hinglish: ["bottle", "bartan", "tiffin", "lunch box", "kadai", "tawa", "mug", "cup", "jhadu", "mop", "planter"] },
  { num: 22, kind: "goods", title: "Ropes, Tents, Tarpaulins & Courier Sacks", items: "Ropes, tarps, woven sacks, raw textile fibers", hinglish: ["rope", "rassi", "tent", "tarpaulin", "tirpal", "sack"] },
  { num: 23, kind: "goods", title: "Yarns & Threads", items: "Sewing threads, knitting wool, embroidery yarns", hinglish: ["thread", "dhaga", "yarn", "oon"] },
  { num: 24, kind: "goods", title: "Bedsheets, Curtains, Towels & Fabrics", items: "Bedsheets, pillow covers, blankets, curtains, towels, unstitched cloth", hinglish: ["bedsheet", "chadar", "curtain", "parda", "towel", "tauliya", "blanket", "kambal", "kapda", "fabric"] },
  { num: 25, kind: "goods", title: "Clothing, Sarees, Kurtis & Footwear", items: "Sarees, kurtis, shirts, T-shirts, jeans, kids wear, shoes, sandals, caps", hinglish: ["saree", "kurti", "kurta", "kapde", "shirt", "tshirt", "jeans", "lehenga", "dupatta", "shoes", "joota", "chappal", "sandal", "socks"] },
  { num: 26, kind: "goods", title: "Hair Accessories, Laces & Buttons", items: "Hair clips, rubber bands, scrunchies, zippers, buttons, artificial flowers", hinglish: ["hair clip", "scrunchie", "lace", "button", "zipper", "artificial flower"] },
  { num: 27, kind: "goods", title: "Carpets, Rugs & Yoga Mats", items: "Carpets, doormats, yoga mats, wallpaper", hinglish: ["carpet", "kalin", "rug", "mat", "doormat", "paydaan", "yoga mat", "wallpaper"] },
  { num: 28, kind: "goods", title: "Toys, Sports Goods & Festive Decor", items: "Soft toys, board games, cricket bats, gym dumbbells, Diwali/Christmas tree decor", hinglish: ["toy", "khilona", "teddy", "game", "cricket", "dumbbell", "gym", "rakhi"] },
  { num: 29, kind: "goods", title: "Ghee, Dry Fruits, Pickles & Dairy", items: "Desi ghee, paneer, dry fruits, jams, pickles, potato chips", hinglish: ["ghee", "makhan", "achar", "pickle", "dry fruit", "kaju", "badam", "chips", "makhana"] },
  { num: 30, kind: "goods", title: "Spices, Tea, Coffee, Honey & Snacks", items: "Masala powders, tea, coffee, honey, biscuits, namkeen, chocolate, flour", hinglish: ["masala", "spice", "haldi", "mirch", "chai", "tea", "coffee", "shahad", "honey", "namkeen", "biscuit", "atta"] },
  { num: 31, kind: "goods", title: "Seeds, Live Plants & Pet Food", items: "Garden seeds, fresh fruits/vegetables, dog/cat food, indoor plants", hinglish: ["seeds", "beej", "plant", "paudha", "pet food", "dog food"] },
  { num: 32, kind: "goods", title: "Juices, Soft Drinks & Mineral Water", items: "Fruit juices, energy drinks, syrups, bottled water", hinglish: ["juice", "sharbat", "drink", "soda", "water"] },
  { num: 33, kind: "goods", title: "Alcoholic Beverages (Except Beer)", items: "Wines, spirits, liqueurs", hinglish: ["wine", "liquor"] },
  { num: 34, kind: "goods", title: "Tobacco, Lighters & Matches", items: "Lighters, matchboxes, smoking accessories", hinglish: ["lighter", "machis"] },
  { num: 35, kind: "services", title: "Online Store, Retail, Wholesale & Marketing", items: "E-commerce storefront, brand store name, marketplace retail, digital marketing", hinglish: ["online store", "dukaan", "ecommerce", "shop", "website", "wholesale", "trading", "marketing"] },
  { num: 36, kind: "services", title: "Financial, Insurance & Real Estate Services", items: "Payment apps, fintech, lending, property broking", hinglish: ["finance", "loan", "insurance", "property"] },
  { num: 37, kind: "services", title: "Repair, Installation & Construction", items: "Appliance repair, AC servicing, building construction", hinglish: ["repair", "service", "construction"] },
  { num: 38, kind: "services", title: "Telecom & Broadcasting", items: "Messaging platforms, streaming broadcast", hinglish: ["telecom", "broadcast"] },
  { num: 39, kind: "services", title: "Logistics, Courier, Packaging & Warehousing", items: "Courier delivery, parcel transport, fulfillment warehouse, travel", hinglish: ["courier", "delivery", "transport", "logistics", "warehouse", "packing service"] },
  { num: 40, kind: "services", title: "Custom Printing, Tailoring & Manufacturing", items: "Custom T-shirt printing, job-work stitching, embroidery", hinglish: ["printing", "tailoring", "silai", "job work"] },
  { num: 41, kind: "services", title: "Education, Coaching & Online Courses", items: "E-learning courses, YouTube training, coaching institutes", hinglish: ["course", "class", "coaching", "education", "training"] },
  { num: 42, kind: "services", title: "SaaS, Software Development & Tech Design", items: "Web apps, SaaS platforms, AI software, graphic/UI design", hinglish: ["saas", "software", "app", "website design", "tech"] },
  { num: 43, kind: "services", title: "Restaurants, Cloud Kitchens & Hotels", items: "Cafes, tiffin services, cloud kitchens, catering", hinglish: ["restaurant", "cafe", "hotel", "cloud kitchen", "catering", "dhaba"] },
  { num: 44, kind: "services", title: "Clinics, Salons & Wellness", items: "Beauty salons, pharmacies, spas, medical clinics", hinglish: ["salon", "parlour", "clinic", "spa"] },
  { num: 45, kind: "services", title: "Legal, Compliance & Security Services", items: "Trademark/GST consultancy, security guard services", hinglish: ["legal", "lawyer", "vakil", "security"] },
];

export interface SellProductRule {
  id: string;
  name: string;
  category: string;
  hsn: string;
  gstRate: string;
  keywords: string[];
  amazon: string;
  flipkart: string;
  meesho: string;
  registrations: string[];
  packetLabels: string[];
  notes: string[];
}

export const SELL_ONLINE_RULES: SellProductRule[] = [
  {
    id: "kurti",
    name: "Women's Kurti / Apparel",
    category: "Fashion & Apparel",
    hsn: "6204 / 6109",
    gstRate: "5% (≤ ₹2,500) / 18%",
    keywords: ["kurti", "kurta", "dress", "saree", "shirt", "tshirt", "jeans", "clothes", "garment"],
    amazon: "Open category (GTIN exemption available for unbranded apparel; brand authorization needed for branded items).",
    flipkart: "Open for GST sellers; size chart & vertical 3:4 model images required.",
    meesho: "Open for both GST & Enrolment ID (intra-state under Notification 34/2023).",
    registrations: ["GSTIN (or Meesho Enrolment ID for intra-state)", "PAN Card", "Active Bank Account", "Pickup Address Proof", "Trademark (Recommended for Brand Registry)"],
    packetLabels: ["MRP incl. of all taxes", "Size / Dimensions (e.g. M / 38)", "Net Quantity (1 N)", "Month & Year of Packing", "Manufacturer / Packer Name & Address", "Customer Care Email/Phone + Country of Origin (India)"],
    notes: ["Add wash care label inside garment to reduce shrinkage return disputes."],
  },
  {
    id: "ghee",
    name: "Desi Ghee / Packaged Food & Spices",
    category: "Food & Grocery",
    hsn: "0405 / 0910",
    gstRate: "5% / 12%",
    keywords: ["ghee", "food", "masala", "spice", "honey", "oil", "snack", "pickle", "dry fruit", "tea", "coffee"],
    amazon: "Gated category — requires valid FSSAI License/Registration certificate + product front/back batch photo.",
    flipkart: "Requires FSSAI License upload + minimum shelf life (>60% remaining at warehouse/dispatch).",
    meesho: "Requires FSSAI number in catalog attributes and clear Veg/Non-Veg mark on pack.",
    registrations: ["FSSAI Basic Registration (≤₹12L) or State/Central License", "GSTIN (5% / 12% food slabs)", "Legal Metrology Packer Registration (for pre-packaged goods)", "PAN & Current Bank Account"],
    packetLabels: ["14-digit FSSAI License No. + Logo", "Green Veg / Brown Non-Veg Dot", "Full Ingredients & Allergen Warning", "Nutritional Facts per 100g", "Batch / Lot No. + Best Before / Use By", "MRP, Net Weight (g/ml) & Consumer Care"],
    notes: ["Never sell home-packed food without FSSAI number on the sticker."],
  },
  {
    id: "speaker",
    name: "Bluetooth Speaker / Wireless Electronics",
    category: "Electronics & Audio",
    hsn: "8518",
    gstRate: "18%",
    keywords: ["bluetooth speaker", "speaker", "earbuds", "tws", "power bank", "charger", "smartwatch", "electronics"],
    amazon: "Requires BIS CRS (IS 616 / IS 13252) registration number + WPC ETA (for Bluetooth/Wi-Fi RF devices) + Brand/Importer invoice.",
    flipkart: "Mandatory BIS Registration R-Number & warranty support declaration on listing.",
    meesho: "Mandatory BIS mark/R-number for notified electronics + 18% GST.",
    registrations: ["GSTIN (Mandatory — 18% slab)", "BIS CRS R-Number Certificate", "WPC ETA License (for Bluetooth / Wi-Fi devices)", "LMPC Importer Certificate (if imported)", "Trademark / Brand NOC"],
    packetLabels: ["BIS Standard Mark + R-xxxxxxxx", "MRP, Net Qty, Mfg/Import Date", "Importer / Manufacturer Address & Customer Care", "Model No., Voltage/Battery Rating", "Country of Origin"],
    notes: ["Importing Bluetooth speakers or chargers from China without BIS CRS & WPC ETA risks customs seizure and account suspension."],
  },
  {
    id: "toys",
    name: "Kids Toys & Games",
    category: "Toys & Baby",
    hsn: "9503",
    gstRate: "12% / 18%",
    keywords: ["toy", "toys", "puzzle", "doll", "teddy", "game", "kids", "rattle"],
    amazon: "Strictly gated — requires BIS ISI Mark (IS 9873 safety compliance) & test reports.",
    flipkart: "Requires valid BIS Toy License (CM/L number) uploaded per brand.",
    meesho: "Requires BIS ISI certification declaration for toys meant for children under 14 years.",
    registrations: ["BIS ISI License (IS 9873 Part 1)", "GSTIN", "PAN & Bank Account", "Age-grading & choking hazard test record"],
    packetLabels: ["BIS ISI Standard Mark + CM/L License No.", "Minimum Age Warning (e.g. 3+ Years)", "Choking Hazard Warning (small parts)", "MRP, Net Qty, Mfg Date & Care"],
    notes: ["Sale of non-BIS certified toys for <14 yrs is prohibited across India under Toy Quality Control Order."],
  },
  {
    id: "lipstick",
    name: "Lipstick / Cosmetics & Skincare",
    category: "Beauty & Personal Care",
    hsn: "3304",
    gstRate: "18%",
    keywords: ["lipstick", "cosmetic", "serum", "cream", "facewash", "kajal", "makeup", "skincare", "lotion"],
    amazon: "Category approval required — Drug & Cosmetics Mfg License (Form 25/32) or CDSCO Import Registration (Form 43) + batch invoice.",
    flipkart: "Requires Brand Authorization + Mfg License / CDSCO details + Expiry date attribute.",
    meesho: "Requires Mfg/Importer license details, clear ingredient list & expiry date.",
    registrations: ["State FDA Cosmetic Mfg License (or Loan License / Third-Party Contract)", "CDSCO SUGAM Import Registration (for imported cosmetics)", "GSTIN (18% slab)", "Brand NOC / Trademark"],
    packetLabels: ["Full INCI Ingredients List", "Mfg License No. (M.L. No.)", "Batch No., Mfg Date & Use Before / Expiry", "Net Weight / Volume (ml/g)", "MRP & Customer Care"],
    notes: ["White-labeling via a licensed Indian contract manufacturer saves getting your own factory license."],
  },
  {
    id: "jewellery",
    name: "Imitation / Artificial Jewellery",
    category: "Jewellery & Accessories",
    hsn: "7117",
    gstRate: "3%",
    keywords: ["jewellery", "imitation jewellery", "earrings", "bangles", "necklace", "jhumka", "ring"],
    amazon: "Open for fashion jewellery (Fine gold/diamond jewellery is gated and requires BIS Hallmark).",
    flipkart: "Open for GST sellers; clear white-background + model scale photo recommended.",
    meesho: "Very popular open category; 3% GST rate applies.",
    registrations: ["GSTIN (or Meesho Enrolment ID intra-state)", "PAN & Bank Account"],
    packetLabels: ["MRP incl. of all taxes", "Net Quantity (1 Pair / 1 Set)", "Packer Name, Address & Care", "Skin-safety / Alloy care note"],
    notes: ["Use rigid mini mailer boxes so delicate jhumkas and chains don't crush in polybags."],
  },
  {
    id: "books",
    name: "Printed Books & Stationery",
    category: "Books & Media",
    hsn: "4901",
    gstRate: "0% (Printed Books)",
    keywords: ["book", "books", "novel", "textbook", "exam book", "comic"],
    amazon: "ISBN required (or ISBN exemption); beware of pirated textbook bans.",
    flipkart: "ISBN + Publisher details required; zero GST for pure printed books.",
    meesho: "Open category; use rigid cardboard wrap to protect book corners.",
    registrations: ["PAN & Bank Account (GST registration optional if selling ONLY 0% GST printed books exclusively, check marketplace rules)", "ISBN (from Raja Rammohun Roy National Agency for self-published books)"],
    packetLabels: ["Printed MRP on back cover", "ISBN Barcode", "Publisher Name & Address"],
    notes: ["Keep notebooks/diaries (12% GST) separate from 0% exempt printed books in GSTR-1."],
  },
];

export interface GovPortal {
  name: string;
  category: "Tax & GST" | "Company & MSME" | "IP & Brand" | "Product Compliance" | "Marketplace Portals";
  url: string;
  purpose: string;
}

export const OFFICIAL_PORTALS: GovPortal[] = [
  { name: "GST Common Portal", category: "Tax & GST", url: "https://www.gst.gov.in/", purpose: "GST registration, GSTR-1 / 3B filing, LUT & notice replies" },
  { name: "NIC E-way Bill Portal", category: "Tax & GST", url: "https://ewaybillgst.gov.in/", purpose: "Generate single or bulk JSON E-way bills & verify transporters" },
  { name: "Income Tax e-Filing", category: "Tax & GST", url: "https://www.incometax.gov.in/", purpose: "ITR filing, AIS/26AS check & TDS/TCS challan payment" },
  { name: "Udyam MSME Registration", category: "Company & MSME", url: "https://udyamregistration.gov.in/", purpose: "100% Free official MSME Udyam certificate (beware paid scam sites)" },
  { name: "Ministry of Corporate Affairs (MCA)", category: "Company & MSME", url: "https://www.mca.gov.in/", purpose: "Pvt Ltd / LLP incorporation, DIN & ROC compliance" },
  { name: "DGFT (Import Export Code - IEC)", category: "Company & MSME", url: "https://www.dgft.gov.in/", purpose: "Apply/update IEC for importing from China or exporting globally" },
  { name: "IP India Trademark Public Search", category: "IP & Brand", url: "https://tmrsearch.ipindia.gov.in/tmrpublicsearch/", purpose: "Check brand name availability across Classes 1–45 before filing" },
  { name: "IP India Official e-Filing", category: "IP & Brand", url: "https://ipindiaonline.gov.in/", purpose: "File TM-A trademark application directly (₹4,500 individual/MSME)" },
  { name: "FSSAI FoSCoS Portal", category: "Product Compliance", url: "https://foscos.fssai.gov.in/", purpose: "Apply/renew 14-digit FSSAI Basic Registration or State/Central License" },
  { name: "BIS Certification Portal (Manakonline)", category: "Product Compliance", url: "https://www.manakonline.in/", purpose: "BIS CRS electronics & ISI toy certification lookup/application" },
  { name: "Meesho Supplier Panel", category: "Marketplace Portals", url: "https://supplier.meesho.com/", purpose: "Official Meesho seller login, orders, labels & payments" },
  { name: "Flipkart Seller Hub", category: "Marketplace Portals", url: "https://seller.flipkart.com/", purpose: "Official Flipkart seller dashboard & SPF claims" },
  { name: "Amazon Seller Central India", category: "Marketplace Portals", url: "https://sellercentral.amazon.in/", purpose: "Official Amazon.in seller panel, MTR reports & SAFE-T claims" },
];

export const OFFICIAL_EMAIL_DOMAINS: Record<string, string[]> = {
  Amazon: ["amazon.in", "amazon.com", "amazonses.com", "sell.amazon.in"],
  Flipkart: ["flipkart.com", "flipkartwholesale.com"],
  Meesho: ["meesho.com"],
  Myntra: ["myntra.com"],
  Razorpay: ["razorpay.com"],
  Delhivery: ["delhivery.com"],
  BlueDart: ["bluedart.com"],
  GSTN: ["gst.gov.in", "gstn.org.in"],
  IncomeTax: ["incometax.gov.in", "incometaxindiaefiling.gov.in"],
};
