/*
 * EasyPrescribe — built-in medicine library
 * ------------------------------------------------------------
 * Each row: [generic name, class, default form, strengths ("|"-separated),
 *            target organs, organs to monitor, brand aliases (search only),
 *            duplicate-therapy groups, interaction tags, extra]
 *
 * Organ keys: brain eyes ent thyroid lungs heart blood liver stomach
 *             pancreas kidneys intestine bladder skin joints
 *
 * "Target" = body system the medicine is used for / acts on.
 * "Monitor" = organ commonly watched for adverse effects.
 * Empty target = systemic medicine (e.g. antibiotics) — the doctor tags
 * the site on the organ map.
 *
 * This is a reference aid for licensed prescribers, not a substitute for
 * clinical judgement or a full drug-interaction database.
 */
(function () {
  const R = [
    // ── Pain & fever ─────────────────────────────────────────
    ['Paracetamol', 'Analgesic · Antipyretic', 'Tab', '500 mg|650 mg|125 mg/5 ml|250 mg/5 ml', 'brain', 'liver', 'Dolo, Crocin, Calpol, Acetaminophen', 'paracetamol', ''],
    ['Ibuprofen', 'NSAID · Analgesic', 'Tab', '200 mg|400 mg|100 mg/5 ml', 'joints', 'stomach kidneys', 'Brufen', 'nsaid', 'nsaid'],
    ['Paracetamol + Ibuprofen', 'Analgesic combination · NSAID', 'Tab', '325 + 400 mg', 'joints brain', 'liver stomach kidneys', 'Combiflam', 'paracetamol nsaid', 'nsaid'],
    ['Diclofenac', 'NSAID · Analgesic', 'Tab', '50 mg|100 mg SR', 'joints', 'stomach kidneys heart', 'Voveran', 'nsaid', 'nsaid'],
    ['Aceclofenac', 'NSAID · Analgesic', 'Tab', '100 mg|200 mg SR', 'joints', 'stomach kidneys', 'Zerodol', 'nsaid', 'nsaid'],
    ['Aceclofenac + Paracetamol', 'NSAID combination', 'Tab', '100 + 325 mg', 'joints brain', 'stomach kidneys liver', 'Zerodol-P, Hifenac-P', 'nsaid paracetamol', 'nsaid'],
    ['Naproxen', 'NSAID · Analgesic', 'Tab', '250 mg|500 mg', 'joints', 'stomach kidneys', 'Naprosyn', 'nsaid', 'nsaid'],
    ['Etoricoxib', 'NSAID · COX-2 selective', 'Tab', '60 mg|90 mg|120 mg', 'joints', 'heart kidneys', '', 'nsaid', 'nsaid'],
    ['Tramadol', 'Opioid analgesic', 'Tab', '50 mg|100 mg SR', 'brain', 'brain', '', '', 'serotonergic cnsdep'],
    ['Diclofenac Gel (topical)', 'Topical NSAID', 'Gel', '1%|1.16%', 'joints', '', '', '', ''],

    // ── Stomach, gut & liver ─────────────────────────────────
    ['Pantoprazole', 'Proton pump inhibitor', 'Tab', '20 mg|40 mg', 'stomach', '', 'Pan, Pantocid, Protonix', 'ppi', ''],
    ['Pantoprazole + Domperidone', 'PPI + Prokinetic', 'Cap', '40 + 30 mg SR', 'stomach', 'heart', 'Pan-D, Pantocid-DSR', 'ppi', 'qt'],
    ['Omeprazole', 'Proton pump inhibitor', 'Cap', '20 mg|40 mg', 'stomach', '', 'Omez, Prilosec', 'ppi', 'ppi2c19'],
    ['Esomeprazole', 'Proton pump inhibitor', 'Tab', '20 mg|40 mg', 'stomach', '', 'Nexpro, Nexium', 'ppi', 'ppi2c19'],
    ['Rabeprazole', 'Proton pump inhibitor', 'Tab', '10 mg|20 mg', 'stomach', '', 'Razo, Rablet', 'ppi', ''],
    ['Famotidine', 'H2 blocker', 'Tab', '20 mg|40 mg', 'stomach', '', 'Pepcid', 'h2', ''],
    ['Ondansetron', 'Antiemetic · 5-HT3 antagonist', 'Tab', '4 mg|8 mg|2 mg/5 ml', 'stomach brain', 'heart', 'Emeset, Zofran, Vomikind', '', 'qt'],
    ['Domperidone', 'Prokinetic · Antiemetic', 'Tab', '10 mg|1 mg/ml', 'stomach', 'heart', 'Domstal', '', 'qt'],
    ['Metoclopramide', 'Prokinetic · Antiemetic', 'Tab', '10 mg', 'stomach brain', 'brain', 'Perinorm, Reglan', '', ''],
    ['Sucralfate', 'Mucosal protectant', 'Susp', '1 g/10 ml|1 g', 'stomach', '', 'Sucrafil', '', ''],
    ['Antacid (Mg / Al hydroxide)', 'Antacid', 'Susp', '10 ml', 'stomach', '', 'Gelusil, Digene, Mucaine', '', 'cation'],
    ['Loperamide', 'Antidiarrhoeal', 'Cap', '2 mg', 'intestine', '', 'Imodium, Eldoper', '', ''],
    ['Racecadotril', 'Antidiarrhoeal · Antisecretory', 'Cap', '100 mg|10 mg sachet|30 mg sachet', 'intestine', '', 'Redotil', '', ''],
    ['Oral Rehydration Salts', 'Oral rehydration', 'Sachet', 'WHO-ORS 21 g/L', 'intestine', '', 'ORS, Electral', '', ''],
    ['Zinc sulfate', 'Mineral (diarrhoea)', 'Tab', '20 mg|10 mg', 'intestine', '', '', '', ''],
    ['Saccharomyces boulardii', 'Probiotic', 'Cap', '250 mg', 'intestine', '', 'Econorm, Darolac', '', ''],
    ['Lactulose', 'Osmotic laxative', 'Syrup', '10 g/15 ml', 'intestine', '', 'Duphalac, Looz', 'laxative', ''],
    ['Bisacodyl', 'Stimulant laxative', 'Tab', '5 mg', 'intestine', '', 'Dulcolax', 'laxative', ''],
    ['Isabgol (Psyllium husk)', 'Bulk-forming laxative', 'Powder', '3.5 g', 'intestine', '', 'Sat Isabgol, Naturolax', 'laxative', ''],
    ['Drotaverine', 'Antispasmodic', 'Tab', '40 mg|80 mg', 'intestine', '', 'Drotin', 'antispasmodic', ''],
    ['Dicyclomine', 'Antispasmodic · Anticholinergic', 'Tab', '10 mg|20 mg', 'intestine', '', 'Cyclominol', 'antispasmodic', ''],
    ['Rifaximin', 'Gut-selective antibiotic', 'Tab', '200 mg|400 mg|550 mg', 'intestine', '', 'Rcifax', '', ''],
    ['Albendazole', 'Anthelmintic', 'Tab', '400 mg|200 mg/5 ml', 'intestine', '', 'Zentel', '', ''],
    ['Ivermectin', 'Antiparasitic', 'Tab', '6 mg|12 mg', 'intestine skin', '', '', '', ''],
    ['Ursodeoxycholic acid', 'Bile acid', 'Tab', '150 mg|300 mg', 'liver', '', 'Udiliv, Ursocol', '', ''],

    // ── Anti-infectives (systemic → tag site on map) ────────
    ['Amoxicillin', 'Antibiotic · Penicillin', 'Cap', '250 mg|500 mg|125 mg/5 ml', '', '', 'Mox, Novamox', 'penicillin', ''],
    ['Amoxicillin + Clavulanic acid', 'Antibiotic · Penicillin', 'Tab', '625 mg|1 g|228.5 mg/5 ml', '', 'liver', 'Augmentin, Clavam, Moxikind-CV', 'penicillin', ''],
    ['Azithromycin', 'Antibiotic · Macrolide', 'Tab', '250 mg|500 mg|200 mg/5 ml', '', 'heart', 'Azee, Azithral, Zithromax', 'macrolide', 'qt'],
    ['Cefixime', 'Antibiotic · Cephalosporin', 'Tab', '200 mg|100 mg/5 ml', '', '', 'Taxim-O, Zifi', 'cephalosporin', ''],
    ['Cefuroxime', 'Antibiotic · Cephalosporin', 'Tab', '250 mg|500 mg', '', '', 'Ceftum, Zinnat', 'cephalosporin', ''],
    ['Cefpodoxime', 'Antibiotic · Cephalosporin', 'Tab', '100 mg|200 mg|50 mg/5 ml', '', '', 'Cepodem', 'cephalosporin', ''],
    ['Ciprofloxacin', 'Antibiotic · Fluoroquinolone', 'Tab', '250 mg|500 mg', '', 'joints heart', 'Ciplox, Cifran', 'fluoroquinolone', 'qt chelates'],
    ['Levofloxacin', 'Antibiotic · Fluoroquinolone', 'Tab', '250 mg|500 mg|750 mg', '', 'joints heart', 'Levoflox, Glevo', 'fluoroquinolone', 'qt chelates'],
    ['Ofloxacin', 'Antibiotic · Fluoroquinolone', 'Tab', '200 mg|400 mg', '', 'joints heart', 'Zanocin, Oflox', 'fluoroquinolone', 'qt chelates'],
    ['Doxycycline', 'Antibiotic · Tetracycline', 'Cap', '100 mg', '', 'skin', 'Doxy-1, Doxt', '', 'chelates'],
    ['Metronidazole', 'Antibiotic · Nitroimidazole', 'Tab', '200 mg|400 mg|200 mg/5 ml', '', '', 'Flagyl, Metrogyl', '', ''],
    ['Nitrofurantoin', 'Urinary antibacterial', 'Cap', '100 mg', 'bladder', '', 'Niftran, Macrobid', '', ''],
    ['Fluconazole', 'Antifungal · Azole', 'Tab', '50 mg|150 mg|200 mg', '', 'liver', 'Forcan, Zocon', '', 'qt'],
    ['Terbinafine', 'Antifungal · Allylamine', 'Tab', '250 mg', 'skin', 'liver', 'Lamisil', '', ''],
    ['Acyclovir', 'Antiviral', 'Tab', '200 mg|400 mg|800 mg', '', 'kidneys', 'Zovirax', 'antiviral', ''],
    ['Valacyclovir', 'Antiviral', 'Tab', '500 mg|1 g', '', 'kidneys', 'Valcivir, Valtrex', 'antiviral', ''],
    ['Oseltamivir', 'Antiviral · Influenza', 'Cap', '30 mg|45 mg|75 mg', 'lungs', '', 'Tamiflu, Fluvir', '', ''],

    // ── Allergy & respiratory ────────────────────────────────
    ['Cetirizine', 'Antihistamine', 'Tab', '10 mg|5 mg/5 ml', 'ent skin', '', 'Cetzine, Okacet, Zyrtec', 'antihistamine', ''],
    ['Levocetirizine', 'Antihistamine', 'Tab', '5 mg|2.5 mg/5 ml', 'ent skin', '', 'Levocet, Xyzal', 'antihistamine', ''],
    ['Fexofenadine', 'Antihistamine', 'Tab', '120 mg|180 mg', 'ent skin', '', 'Allegra', 'antihistamine', ''],
    ['Chlorpheniramine', 'Antihistamine (sedating)', 'Tab', '4 mg|2 mg/5 ml', 'ent skin', 'brain', 'CPM, Piriton', 'antihistamine', 'cnsdep'],
    ['Hydroxyzine', 'Antihistamine (sedating)', 'Tab', '10 mg|25 mg', 'skin', 'brain', 'Atarax', 'antihistamine', 'cnsdep'],
    ['Montelukast', 'Leukotriene receptor antagonist', 'Tab', '4 mg|5 mg|10 mg', 'lungs ent', 'brain', 'Montair, Singulair', 'ltra', ''],
    ['Montelukast + Levocetirizine', 'LTRA + Antihistamine', 'Tab', '10 + 5 mg|4 + 2.5 mg', 'lungs ent skin', 'brain', 'Montair-LC, Montek-LC', 'ltra antihistamine', ''],
    ['Salbutamol', 'Bronchodilator · SABA', 'Inhaler', '100 mcg/puff|2 mg|2.5 mg respule', 'lungs', 'heart', 'Asthalin, Ventolin', '', ''],
    ['Levosalbutamol', 'Bronchodilator · SABA', 'Inhaler', '50 mcg/puff|0.63 mg respule', 'lungs', 'heart', 'Levolin', '', ''],
    ['Budesonide', 'Inhaled corticosteroid', 'Inhaler', '100 mcg|200 mcg|0.5 mg respule|1 mg respule', 'lungs', '', 'Budecort, Pulmicort', 'ics', ''],
    ['Budesonide + Formoterol', 'ICS + LABA', 'Inhaler', '200/6 mcg|400/6 mcg', 'lungs', '', 'Foracort, Symbicort', 'ics', ''],
    ['Fluticasone + Salmeterol', 'ICS + LABA', 'Inhaler', '125/25 mcg|250/50 mcg', 'lungs', '', 'Seroflo, Seretide', 'ics', ''],
    ['Tiotropium', 'Bronchodilator · LAMA', 'Inhaler', '9 mcg|18 mcg', 'lungs', '', 'Tiova, Spiriva', '', ''],
    ['Ambroxol', 'Mucolytic', 'Syrup', '30 mg/5 ml|30 mg', 'lungs', '', 'Mucolite', '', ''],
    ['Dextromethorphan', 'Antitussive (central)', 'Syrup', '10 mg/5 ml|15 mg/5 ml', 'lungs brain', '', '', '', 'serotonergic'],
    ['Fluticasone nasal spray', 'Intranasal corticosteroid', 'Spray', '50 mcg/spray', 'ent', '', 'Flomist, Flonase', '', ''],
    ['Mometasone nasal spray', 'Intranasal corticosteroid', 'Spray', '50 mcg/spray', 'ent', '', 'Nasonex, Metaspray', '', ''],
    ['Xylometazoline nasal drops', 'Nasal decongestant', 'Drops', '0.05%|0.1%', 'ent', '', 'Otrivin', '', ''],
    ['Saline nasal drops', 'Nasal saline', 'Drops', '0.65%', 'ent', '', 'Nasivion Saline', '', ''],
    ['Prednisolone', 'Corticosteroid', 'Tab', '5 mg|10 mg|20 mg|40 mg', '', '', 'Wysolone, Omnacortil', 'steroid', ''],
    ['Methylprednisolone', 'Corticosteroid', 'Tab', '4 mg|8 mg|16 mg', '', '', 'Medrol', 'steroid', ''],
    ['Dexamethasone', 'Corticosteroid', 'Tab', '0.5 mg|4 mg|6 mg', '', '', 'Decadron', 'steroid', ''],
    ['Deflazacort', 'Corticosteroid', 'Tab', '6 mg|30 mg', '', '', 'Defcort', 'steroid', ''],

    // ── Heart, BP & blood ────────────────────────────────────
    ['Amlodipine', 'Calcium channel blocker', 'Tab', '2.5 mg|5 mg|10 mg', 'heart blood', '', 'Amlong, Amlokind, Norvasc', 'ccb', ''],
    ['Cilnidipine', 'Calcium channel blocker', 'Tab', '5 mg|10 mg', 'heart blood', '', 'Cilacar', 'ccb', ''],
    ['Telmisartan', 'ARB · Antihypertensive', 'Tab', '20 mg|40 mg|80 mg', 'heart blood', 'kidneys', 'Telma, Micardis', 'raas', 'raas'],
    ['Telmisartan + Amlodipine', 'ARB + CCB', 'Tab', '40 + 5 mg|80 + 5 mg', 'heart blood', 'kidneys', 'Telma-AM', 'raas ccb', 'raas'],
    ['Telmisartan + Hydrochlorothiazide', 'ARB + Thiazide', 'Tab', '40 + 12.5 mg|80 + 12.5 mg', 'heart blood kidneys', 'kidneys', 'Telma-H', 'raas thiazide', 'raas diuretic'],
    ['Losartan', 'ARB · Antihypertensive', 'Tab', '25 mg|50 mg|100 mg', 'heart blood', 'kidneys', 'Losar, Cozaar', 'raas', 'raas'],
    ['Olmesartan', 'ARB · Antihypertensive', 'Tab', '10 mg|20 mg|40 mg', 'heart blood', 'kidneys', 'Olmezest, Benicar', 'raas', 'raas'],
    ['Ramipril', 'ACE inhibitor', 'Cap', '1.25 mg|2.5 mg|5 mg|10 mg', 'heart blood', 'kidneys', 'Cardace, Altace', 'raas', 'raas'],
    ['Enalapril', 'ACE inhibitor', 'Tab', '2.5 mg|5 mg|10 mg', 'heart blood', 'kidneys', 'Envas', 'raas', 'raas'],
    ['Metoprolol succinate', 'Beta blocker', 'Tab', '12.5 mg|25 mg|50 mg|100 mg', 'heart', '', 'Met XL, Toprol', 'bb', ''],
    ['Bisoprolol', 'Beta blocker', 'Tab', '1.25 mg|2.5 mg|5 mg', 'heart', '', 'Concor', 'bb', ''],
    ['Atenolol', 'Beta blocker', 'Tab', '25 mg|50 mg', 'heart', '', 'Aten, Tenormin', 'bb', ''],
    ['Propranolol', 'Beta blocker', 'Tab', '10 mg|20 mg|40 mg', 'heart', '', 'Ciplar, Inderal', 'bb', ''],
    ['Atorvastatin', 'Statin · Lipid-lowering', 'Tab', '10 mg|20 mg|40 mg|80 mg', 'liver heart', 'liver joints', 'Atorva, Lipitor', 'statin', ''],
    ['Rosuvastatin', 'Statin · Lipid-lowering', 'Tab', '5 mg|10 mg|20 mg|40 mg', 'liver heart', 'liver joints', 'Rosuvas, Crestor', 'statin', ''],
    ['Aspirin (low dose)', 'Antiplatelet', 'Tab', '75 mg|150 mg', 'blood heart', 'stomach', 'Ecosprin', 'aspirin', 'antiplatelet'],
    ['Clopidogrel', 'Antiplatelet · P2Y12', 'Tab', '75 mg', 'blood heart', '', 'Clopilet, Plavix', 'p2y12', 'antiplatelet clopi'],
    ['Aspirin + Clopidogrel', 'Dual antiplatelet', 'Cap', '75 + 75 mg', 'blood heart', 'stomach', '', 'aspirin p2y12', 'antiplatelet clopi'],
    ['Aspirin + Atorvastatin', 'Antiplatelet + Statin', 'Cap', '75 + 10 mg|75 + 20 mg', 'blood heart liver', 'stomach liver joints', 'Ecosprin AV', 'aspirin statin', 'antiplatelet'],
    ['Warfarin', 'Anticoagulant · Vitamin K antagonist', 'Tab', '1 mg|2 mg|5 mg', 'blood', 'blood', 'Warf, Coumadin', 'anticoag', 'anticoag'],
    ['Apixaban', 'Anticoagulant · DOAC', 'Tab', '2.5 mg|5 mg', 'blood', 'kidneys', 'Eliquis', 'anticoag', 'anticoag'],
    ['Rivaroxaban', 'Anticoagulant · DOAC', 'Tab', '10 mg|15 mg|20 mg', 'blood', 'kidneys', 'Xarelto', 'anticoag', 'anticoag'],
    ['Furosemide', 'Loop diuretic', 'Tab', '20 mg|40 mg', 'kidneys heart', 'kidneys', 'Lasix', 'loop', 'diuretic'],
    ['Torsemide', 'Loop diuretic', 'Tab', '5 mg|10 mg|20 mg', 'kidneys heart', 'kidneys', 'Dytor', 'loop', 'diuretic'],
    ['Hydrochlorothiazide', 'Thiazide diuretic', 'Tab', '12.5 mg|25 mg', 'kidneys blood', 'kidneys', 'Aquazide', 'thiazide', 'diuretic'],
    ['Chlorthalidone', 'Thiazide-like diuretic', 'Tab', '6.25 mg|12.5 mg|25 mg', 'kidneys blood', 'kidneys', 'Thalizide', 'thiazide', 'diuretic'],
    ['Spironolactone', 'Potassium-sparing diuretic', 'Tab', '25 mg|50 mg', 'kidneys heart', 'kidneys', 'Aldactone', '', 'ksparing diuretic'],
    ['Isosorbide mononitrate', 'Nitrate · Antianginal', 'Tab', '10 mg|20 mg|30 mg SR', 'heart blood', '', 'Monotrate', 'nitrate', ''],
    ['Nitroglycerin', 'Nitrate · Antianginal', 'Tab', '0.5 mg SL|2.6 mg SR', 'heart blood', '', 'Angised, Nitrocontin', 'nitrate', ''],
    ['Digoxin', 'Cardiac glycoside', 'Tab', '0.25 mg|0.125 mg', 'heart', 'kidneys heart', 'Lanoxin', '', ''],

    // ── Diabetes, thyroid & metabolism ───────────────────────
    ['Metformin', 'Antidiabetic · Biguanide', 'Tab', '500 mg|850 mg|1000 mg|500 mg SR', 'pancreas liver', 'kidneys', 'Glycomet, Glucophage, Obimet', 'biguanide', ''],
    ['Glimepiride', 'Antidiabetic · Sulfonylurea', 'Tab', '0.5 mg|1 mg|2 mg|4 mg', 'pancreas', '', 'Amaryl, Glimy', 'sulfonylurea', ''],
    ['Gliclazide', 'Antidiabetic · Sulfonylurea', 'Tab', '40 mg|80 mg|30 mg MR|60 mg MR', 'pancreas', '', 'Diamicron, Reclide', 'sulfonylurea', ''],
    ['Glimepiride + Metformin', 'Sulfonylurea + Biguanide', 'Tab', '1 + 500 mg|2 + 500 mg|1 + 1000 mg', 'pancreas liver', 'kidneys', 'Glycomet-GP', 'sulfonylurea biguanide', ''],
    ['Sitagliptin', 'Antidiabetic · DPP-4 inhibitor', 'Tab', '25 mg|50 mg|100 mg', 'pancreas', '', 'Januvia, Istavel', 'dpp4', ''],
    ['Vildagliptin', 'Antidiabetic · DPP-4 inhibitor', 'Tab', '50 mg', 'pancreas', 'liver', 'Galvus, Jalra', 'dpp4', ''],
    ['Teneligliptin', 'Antidiabetic · DPP-4 inhibitor', 'Tab', '20 mg', 'pancreas', '', 'Tenepride, Tenglyn', 'dpp4', ''],
    ['Empagliflozin', 'Antidiabetic · SGLT2 inhibitor', 'Tab', '10 mg|25 mg', 'kidneys heart', 'bladder', 'Jardiance, Gibtulio', 'sglt2', ''],
    ['Dapagliflozin', 'Antidiabetic · SGLT2 inhibitor', 'Tab', '5 mg|10 mg', 'kidneys heart', 'bladder', 'Forxiga, Dapanorm', 'sglt2', ''],
    ['Insulin glargine', 'Basal insulin', 'Inj', '100 IU/ml', 'pancreas', '', 'Lantus, Basalog, Glaritus', 'basal', ''],
    ['Insulin (human regular)', 'Short-acting insulin', 'Inj', '40 IU/ml|100 IU/ml', 'pancreas', '', 'Actrapid, Huminsulin R', '', ''],
    ['Levothyroxine', 'Thyroid hormone', 'Tab', '12.5 mcg|25 mcg|50 mcg|75 mcg|100 mcg', 'thyroid', 'heart', 'Thyronorm, Eltroxin, Thyrox', 'thyroxine', 'thyroxine'],
    ['Carbimazole', 'Antithyroid', 'Tab', '5 mg|10 mg|20 mg', 'thyroid', 'blood', 'Neo-Mercazole', 'antithyroid', ''],

    // ── Vitamins & minerals ──────────────────────────────────
    ['Cholecalciferol (Vitamin D3)', 'Vitamin D', 'Sachet', '60,000 IU|1000 IU|2000 IU', 'joints', '', 'Uprise-D3, Calcirol, Tayo', 'vitd', ''],
    ['Calcium carbonate + Vitamin D3', 'Calcium supplement', 'Tab', '500 mg + 250 IU|500 mg + 500 IU', 'joints', '', 'Shelcal, Calcimax', 'calcium', 'cation'],
    ['Ferrous ascorbate + Folic acid', 'Iron supplement', 'Tab', '100 mg + 1.5 mg', 'blood', '', 'Orofer XT', 'iron', 'cation'],
    ['Ferrous sulfate', 'Iron supplement', 'Tab', '200 mg', 'blood', '', '', 'iron', 'cation'],
    ['Folic acid', 'Vitamin B9', 'Tab', '5 mg|1 mg', 'blood', '', 'Folvite', '', ''],
    ['Methylcobalamin', 'Vitamin B12', 'Tab', '500 mcg|1500 mcg', 'brain blood', '', 'Mecobalamin, Nurokind', 'b12', ''],
    ['Vitamin B-complex', 'Vitamin supplement', 'Cap', '1 cap', 'brain', '', 'Becosules, Neurobion', '', ''],
    ['Multivitamin', 'Supplement', 'Tab', '1 tab', '', '', 'Supradyn, Revital', '', ''],

    // ── Brain, nerves & mental health ────────────────────────
    ['Amitriptyline', 'Tricyclic antidepressant', 'Tab', '10 mg|25 mg', 'brain', 'heart', 'Tryptomer, Elavil', '', 'qt serotonergic cnsdep'],
    ['Escitalopram', 'SSRI antidepressant', 'Tab', '5 mg|10 mg|20 mg', 'brain', 'heart', 'Nexito, Lexapro, Cipralex', 'ssri', 'serotonergic qt'],
    ['Sertraline', 'SSRI antidepressant', 'Tab', '25 mg|50 mg|100 mg', 'brain', '', 'Zoloft, Serta', 'ssri', 'serotonergic'],
    ['Fluoxetine', 'SSRI antidepressant', 'Cap', '10 mg|20 mg', 'brain', '', 'Prozac, Fludac', 'ssri', 'serotonergic'],
    ['Alprazolam', 'Benzodiazepine', 'Tab', '0.25 mg|0.5 mg', 'brain', 'brain', 'Xanax, Alprax', 'benzo', 'cnsdep'],
    ['Clonazepam', 'Benzodiazepine', 'Tab', '0.25 mg|0.5 mg|1 mg', 'brain', 'brain', 'Clonotril, Rivotril', 'benzo', 'cnsdep'],
    ['Zolpidem', 'Hypnotic (Z-drug)', 'Tab', '5 mg|10 mg', 'brain', 'brain', 'Zolfresh, Ambien', '', 'cnsdep'],
    ['Pregabalin', 'Gabapentinoid · Neuropathic pain', 'Cap', '50 mg|75 mg|150 mg', 'brain', '', 'Lyrica, Pregeb', 'gabapentinoid', 'cnsdep'],
    ['Gabapentin', 'Gabapentinoid · Neuropathic pain', 'Tab', '100 mg|300 mg|400 mg', 'brain', '', 'Gabapin, Neurontin', 'gabapentinoid', 'cnsdep'],
    ['Pregabalin + Methylcobalamin', 'Neuropathic combination', 'Cap', '75 mg + 750 mcg', 'brain', '', 'Pregaba-M', 'gabapentinoid b12', 'cnsdep'],
    ['Levetiracetam', 'Antiepileptic', 'Tab', '250 mg|500 mg|750 mg', 'brain', '', 'Levipil, Keppra', '', ''],
    ['Sodium valproate', 'Antiepileptic', 'Tab', '200 mg|300 mg CR|500 mg CR', 'brain', 'liver pancreas', 'Valparin, Encorate', '', ''],
    ['Carbamazepine', 'Antiepileptic', 'Tab', '100 mg|200 mg|400 mg CR', 'brain', 'blood skin', 'Tegretol, Zen', '', ''],
    ['Phenytoin', 'Antiepileptic', 'Tab', '50 mg|100 mg', 'brain', '', 'Eptoin, Dilantin', '', ''],
    ['Sumatriptan', 'Triptan · Antimigraine', 'Tab', '25 mg|50 mg|100 mg', 'brain', 'heart', 'Suminat, Imitrex', 'triptan', 'serotonergic'],
    ['Betahistine', 'Anti-vertigo', 'Tab', '8 mg|16 mg|24 mg', 'ent', '', 'Vertin, Serc', '', ''],
    ['Cinnarizine', 'Anti-vertigo · Antihistamine', 'Tab', '25 mg|75 mg', 'ent', 'brain', 'Stugeron', '', ''],
    ['Prochlorperazine', 'Antiemetic · Anti-vertigo', 'Tab', '5 mg', 'ent brain', 'brain', 'Stemetil', '', ''],

    // ── Kidney, bladder & prostate ───────────────────────────
    ['Tamsulosin', 'Alpha blocker (BPH)', 'Cap', '0.2 mg|0.4 mg', 'bladder', 'blood', 'Urimax, Flomax', 'alpha', ''],
    ['Silodosin', 'Alpha blocker (BPH)', 'Cap', '4 mg|8 mg', 'bladder', 'blood', 'Silofast, Rapaflo', 'alpha', ''],
    ['Tamsulosin + Dutasteride', 'Alpha blocker + 5-ARI', 'Cap', '0.4 + 0.5 mg', 'bladder', 'blood', 'Urimax-D, Duodart', 'alpha 5ari', ''],
    ['Finasteride', '5-alpha reductase inhibitor', 'Tab', '5 mg|1 mg', 'bladder', '', 'Finast, Proscar', '5ari', ''],
    ['Solifenacin', 'Antimuscarinic (overactive bladder)', 'Tab', '5 mg|10 mg', 'bladder', '', 'Soliten, Vesicare', '', ''],
    ['Potassium citrate', 'Urinary alkaliniser', 'Syrup', '1100 mg/5 ml|1080 mg ER', 'kidneys bladder', '', 'Alkasol, Urikind-K', '', 'potassium'],

    // ── Skin ────────────────────────────────────────────────
    ['Clotrimazole cream', 'Topical antifungal', 'Cream', '1%', 'skin', '', 'Candid, Canesten', '', ''],
    ['Luliconazole cream', 'Topical antifungal', 'Cream', '1%', 'skin', '', 'Lulifin, Luliford', '', ''],
    ['Ketoconazole', 'Topical antifungal', 'Shampoo', '2%', 'skin', '', 'Nizral, Ketoz', '', ''],
    ['Mupirocin ointment', 'Topical antibiotic', 'Ointment', '2%', 'skin', '', 'T-Bact, Bactroban', '', ''],
    ['Fusidic acid cream', 'Topical antibiotic', 'Cream', '2%', 'skin', '', 'Fucidin', '', ''],
    ['Silver sulfadiazine', 'Topical antibacterial · Sulfonamide', 'Cream', '1%', 'skin', '', 'Silverex', '', ''],
    ['Hydrocortisone cream', 'Topical corticosteroid (mild)', 'Cream', '1%', 'skin', '', '', 'topsteroid', ''],
    ['Betamethasone valerate', 'Topical corticosteroid (potent)', 'Cream', '0.05%|0.1%', 'skin', 'skin', 'Betnovate', 'topsteroid', ''],
    ['Clobetasol propionate', 'Topical corticosteroid (very potent)', 'Cream', '0.05%', 'skin', 'skin', 'Tenovate, Dermovate', 'topsteroid', ''],
    ['Permethrin', 'Scabicide', 'Cream', '5%|1% lotion', 'skin', '', 'Permite, Scaboma', '', ''],
    ['Calamine lotion', 'Soothing / antipruritic', 'Lotion', '8%', 'skin', '', 'Lacto Calamine', '', ''],
    ['Adapalene gel', 'Topical retinoid', 'Gel', '0.1%', 'skin', 'skin', 'Adaferin, Differin', '', ''],
    ['Benzoyl peroxide gel', 'Topical anti-acne', 'Gel', '2.5%|5%', 'skin', '', 'Persol, Benzac', '', ''],
    ['Povidone-iodine', 'Antiseptic', 'Ointment', '5%|10% solution', 'skin', '', 'Betadine', '', ''],
    ['Isotretinoin', 'Oral retinoid', 'Cap', '10 mg|20 mg', 'skin', 'liver', 'Isotroin, Accutane', '', ''],

    // ── Eye, ear & mouth ─────────────────────────────────────
    ['Moxifloxacin eye drops', 'Ophthalmic antibiotic', 'Drops', '0.5%', 'eyes', '', 'Vigamox, Moxicip', '', ''],
    ['Tobramycin eye drops', 'Ophthalmic antibiotic', 'Drops', '0.3%', 'eyes', '', 'Tobrex, Toba', '', ''],
    ['Carboxymethylcellulose eye drops', 'Ocular lubricant', 'Drops', '0.5%|1%', 'eyes', '', 'Refresh Tears, Tears Naturale', '', ''],
    ['Olopatadine eye drops', 'Ophthalmic antihistamine', 'Drops', '0.1%|0.2%', 'eyes', '', 'Olopat, Patanol', '', ''],
    ['Timolol eye drops', 'Antiglaucoma · Beta blocker', 'Drops', '0.25%|0.5%', 'eyes', 'lungs heart', 'Glucomol, Timoptic', '', ''],
    ['Latanoprost eye drops', 'Antiglaucoma · Prostaglandin', 'Drops', '0.005%', 'eyes', '', 'Xalatan, Latoprost', '', ''],
    ['Prednisolone acetate eye drops', 'Ophthalmic corticosteroid', 'Drops', '1%', 'eyes', 'eyes', 'Pred Forte', '', ''],
    ['Ciprofloxacin ear drops', 'Otic antibiotic', 'Drops', '0.3%', 'ent', '', 'Ciplox ear drops', '', ''],
    ['Ofloxacin ear drops', 'Otic antibiotic', 'Drops', '0.3%', 'ent', '', 'Otek, Exocin', '', ''],
    ['Chlorhexidine mouthwash', 'Oral antiseptic', 'Mouthwash', '0.2%', 'ent', '', 'Hexidine, Rexidin', '', ''],

    // ── Bones, muscles & joints ──────────────────────────────
    ['Thiocolchicoside', 'Muscle relaxant', 'Cap', '4 mg|8 mg', 'joints', '', 'Myoril', 'relaxant', ''],
    ['Chlorzoxazone', 'Muscle relaxant', 'Tab', '250 mg|500 mg', 'joints', 'liver', 'Parafon', 'relaxant', ''],
    ['Colchicine', 'Antigout', 'Tab', '0.5 mg', 'joints', 'intestine', 'Zycolchin', '', ''],
    ['Allopurinol', 'Xanthine oxidase inhibitor', 'Tab', '100 mg|300 mg', 'joints', 'skin kidneys', 'Zyloric, Zyloprim', 'xoi', ''],
    ['Febuxostat', 'Xanthine oxidase inhibitor', 'Tab', '40 mg|80 mg', 'joints', 'heart liver', 'Febutaz, Zurig', 'xoi', ''],
    ['Methotrexate', 'DMARD', 'Tab', '2.5 mg|7.5 mg|10 mg', 'joints', 'liver blood lungs', 'Folitrax', '', '', { weekly: 1 }],
    ['Hydroxychloroquine', 'DMARD · Antimalarial', 'Tab', '200 mg|300 mg|400 mg', 'joints', 'eyes heart', 'HCQS, Plaquenil', '', 'qt'],
    ['Glucosamine', 'Joint supplement', 'Tab', '500 mg|750 mg|1500 mg sachet', 'joints', '', 'Jointace', '', ''],
    ['Alendronate', 'Bisphosphonate', 'Tab', '35 mg|70 mg', 'joints', 'stomach', 'Osteofos, Fosamax', '', '', { weekly: 1 }],
  ];

  const split = (s) => (s ? s.split(/\s+/).filter(Boolean) : []);

  window.EP_DRUGS = R.map((r) => ({
    name: r[0],
    cls: r[1],
    form: r[2],
    strengths: r[3] ? r[3].split('|') : [],
    acts: split(r[4]),
    watch: split(r[5]),
    aka: r[6] || '',
    dup: split(r[7]),
    tags: split(r[8]),
    weekly: !!(r[9] && r[9].weekly),
  }));

  window.EP_DUP_NAMES = {
    paracetamol: 'Paracetamol', nsaid: 'NSAIDs', ppi: 'PPIs', h2: 'H2 blockers', statin: 'Statins',
    raas: 'RAAS blockers (ACEi / ARB)', ccb: 'Calcium channel blockers', bb: 'Beta blockers',
    antihistamine: 'Antihistamines', ssri: 'SSRIs', benzo: 'Benzodiazepines', sulfonylurea: 'Sulfonylureas',
    dpp4: 'DPP-4 inhibitors', sglt2: 'SGLT2 inhibitors', biguanide: 'Metformin', laxative: 'Laxatives',
    antispasmodic: 'Antispasmodics', penicillin: 'Penicillins', macrolide: 'Macrolides',
    cephalosporin: 'Cephalosporins', fluoroquinolone: 'Fluoroquinolones', steroid: 'Systemic corticosteroids',
    anticoag: 'Anticoagulants', loop: 'Loop diuretics', thiazide: 'Thiazides', triptan: 'Triptans',
    gabapentinoid: 'Gabapentinoids', aspirin: 'Aspirin', p2y12: 'P2Y12 inhibitors', ics: 'Inhaled corticosteroids',
    ltra: 'Montelukast', alpha: 'Alpha blockers', '5ari': '5-ARIs', xoi: 'Xanthine oxidase inhibitors',
    iron: 'Iron', calcium: 'Calcium', vitd: 'Vitamin D', b12: 'Vitamin B12', topsteroid: 'Topical steroids',
    antiviral: 'Antivirals', relaxant: 'Muscle relaxants', nitrate: 'Nitrates', basal: 'Basal insulins',
    thyroxine: 'Levothyroxine', antithyroid: 'Antithyroid drugs',
  };
})();
