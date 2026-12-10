// Real-world brands: the Bitmoji fashion partners plus luxury, jewelry and eyewear houses (sold in
// the two malls) and real Dallas-area groceries, gas, pharmacies, electronics and fast food.
// Prices are approximate US retail. A wearable's fx.look recolours clothes or adds an accessory.
const it = (id, name, price, fx = {}, desc = '') => ({ id, name, price, fx, desc });
const wear = (id, name, price, look, desc = '') => it(id, name, price, { look }, desc);

// ---------------- fashion, jewelry & eyewear brands ----------------
// Every brand is a list of real product lines; each line comes in its real colourways, so a
// store carries the whole range (tops, bottoms, sets, footwear, hats, eyewear, jewelry, watches).
const C = { blk: '#0f0f10', wht: '#f4f4f2', ofw: '#e8e6e0', red: '#c8102e', nvy: '#14284b', gry: '#8a8d92', hgr: '#a9a9a6', olv: '#3f5f36', tan: '#c9b27a', khk: '#b8a27a', brn: '#6b4a2a', chs: '#a46a3a', blu: '#1f7ac2', roy: '#1d4fa3', den: '#2d3a55', lden: '#4f6d8f', crm: '#e8dcc2', pnk: '#d0578f', bpk: '#f1b8c8', grn: '#0e5c35', kgr: '#2f7d3a', ylw: '#e3c11d', org: '#d2560f', pur: '#5b2a86', brg: '#4f0c18', sge: '#9caf88', lav: '#b9a7d6', sky: '#8fbfe0', chr: '#2b2d31', sand: '#d8c3a0', gld: '#d4af37', tel: '#0abab5', mrn: '#7a1018', cam: '#5a5a3c', slv: '#c0c4c8' };
const col = (v) => C[v] || v;
export const SECTIONS = { top: 'Tops', bottom: 'Bottoms', set: 'Sets & suits', fit: 'Full looks', shoes: 'Footwear', cap: 'Hats', glasses: 'Eyewear', chain: 'Jewelry', earrings: 'Jewelry', watch: 'Watches' };
const SEC_ORDER = ['Full looks', 'Sets & suits', 'Tops', 'Bottoms', 'Footwear', 'Hats', 'Eyewear', 'Jewelry', 'Watches'];
// which look fields belong to each wearable slot (used by try-on / wardrobe)
export const SLOT_KEYS = { top: ['top'], bottom: ['bottom'], shoes: ['shoes'], cap: ['cap', 'capColor'], glasses: ['glasses', 'frame', 'lens'], chain: ['chain', 'metal'], watch: ['watch', 'watchMetal', 'watchFace'], earrings: ['earrings'] };
const lookFor = (slot, v) => {
  const [kind, style] = slot.split(':');
  switch (kind) {
    case 'top': return { top: col(v[0]) };
    case 'bottom': return { bottom: col(v[0]) };
    case 'shoes': return { shoes: col(v[0]) };
    case 'set': return { top: col(v[0]), bottom: col(v[1] || v[0]) };
    case 'fit': return { top: col(v[0]), bottom: col(v[1] || v[0]), shoes: col(v[2] || 'wht') };
    case 'cap': return { cap: true, capColor: col(v[0]) };
    case 'glasses': return { glasses: style || 'wayfarer', frame: col(v[0]), lens: v[1] === 'clear' ? 'clear' : col(v[1] || '#1c2228') };
    case 'chain': return { chain: style || v[1] || 'rope', metal: v[0] };
    case 'earrings': return { earrings: style || v[0] };
    case 'watch': return { watch: v[2] === 'iced' ? 'iced' : 'on', watchMetal: v[0], watchFace: col(v[1] || '#0f1a2e') };
  }
  return {};
};
// L(id, name, price, slot, 'Colourway=c1,c2,c3|Other=...', asset) -> one SKU per colourway
const L = (id, name, price, slot, ways, asset = 0) => ways.split('|').map((w, k) => {
  const [label, cs = ''] = w.split('='); const v = cs ? cs.split(',') : [];
  const pr = Array.isArray(price) ? price[k % price.length] : price;
  const fx = { look: lookFor(slot, v) }; if (asset) fx.asset = asset;
  const kind = slot.split(':')[0];
  return { id: id + (k ? '_' + k : ''), name: label ? name + ', ' + label : name, price: pr, fx, desc: SECTIONS[kind], sec: SECTIONS[kind] };
});
const B = (id, name, mall, color, ink, tag, lines) => ({ id, name, mall, color, ink, tag, items: lines.flat() });

export const BRANDS = [
  // ---------- NorthPark Center: sportswear, sneakers, denim, everyday ----------
  B('nike', 'Nike', 'northpark', '#111111', '#ffffff', 'Just Do It', [
    L('af1', "Air Force 1 '07", 115, 'shoes', 'Triple White=wht|Triple Black=blk|University Red=red|Wheat=chs'),
    L('dunk', 'Dunk Low Retro', 115, 'shoes', 'Panda=blk|Grey Fog=hgr|Varsity Green=kgr|Medium Olive=olv'),
    L('am90', 'Air Max 90', 140, 'shoes', 'Infrared=wht|Black=blk|Wolf Grey=hgr'),
    L('am97', 'Air Max 97', 185, 'shoes', 'Silver Bullet=slv|Triple Black=blk'),
    L('vomero', 'Vomero 5', 160, 'shoes', 'Photon Dust=hgr|Black=blk'),
    L('pegasus', 'Pegasus 41', 140, 'shoes', 'Black/White=blk|Football Grey=hgr|Volt=ylw'),
    L('techfleece', 'Tech Fleece hoodie & joggers', 250, 'set', 'Dark Grey Heather=chr|Black=blk|Light Grey=hgr|Medium Olive=olv|Navy=nvy'),
    L('club', 'Sportswear Club Fleece hoodie', 65, 'top', 'Black=blk|Dark Grey=chr|Game Royal=roy|University Red=red|Pink Foam=bpk'),
    L('clubjog', 'Club Fleece joggers', 60, 'bottom', 'Black=blk|Dark Grey=chr|Navy=nvy'),
    L('drifit', 'Dri-FIT tee & shorts', 85, 'set', 'Blue=blu,blk|White=wht,blk|Black=blk,blk'),
    L('windrunner', 'Windrunner jacket', 110, 'top', 'University Red=red|Black=blk|Navy=nvy|Olive=olv'),
    L('nikecap', 'Club cap', 30, 'cap', 'Black=blk|White=wht|Navy=nvy|Red=red'),
  ]),
  B('jordan', 'Jordan', 'northpark', '#c8102e', '#ffffff', 'Jumpman', [
    L('aj1', 'Air Jordan 1 Retro High OG', 180, 'shoes', 'Chicago=red|Bred=blk|Royal=roy|University Blue=sky|Shadow=chr'),
    L('aj1low', 'Air Jordan 1 Low', 115, 'shoes', 'Wolf Grey=hgr|Black Toe=blk|Gym Red=red'),
    L('aj3', 'Air Jordan 3 Retro', 210, 'shoes', 'White Cement=ofw|Black Cement=blk|Fire Red=wht'),
    L('aj4', 'Air Jordan 4 Retro', 215, 'shoes', 'Bred=blk|Military Black=wht|White Cement=ofw|Thunder=ylw'),
    L('aj11', 'Air Jordan 11 Retro', 230, 'shoes', 'Concord=wht|Bred=blk|Cool Grey=gry'),
    L('flight', 'Flight Suit', 165, 'set', 'Olive=olv|Black=blk|Sail=crm'),
    L('j23', '23 Engineered hoodie & pants', 190, 'fit', 'Black/Red=blk,gry,red|Grey=hgr,chr,wht'),
    L('jumpman', 'Jumpman Essentials tee', 35, 'top', 'Black=blk|White=wht|Gym Red=red|Royal=roy'),
    L('jshorts', 'Jordan Sport mesh shorts', 45, 'bottom', 'Black=blk|Red=red|Royal=roy'),
    L('jcap', 'Jumpman Pro cap', 35, 'cap', 'Black=blk|Gym Red=red|White=wht'),
  ]),
  B('adidas', 'adidas', 'northpark', '#0f0f10', '#ffffff', 'Impossible Is Nothing', [
    L('samba', 'Samba OG', 100, 'shoes', 'White/Black=ofw|Black/White=blk|Green=kgr|Collegiate Navy=nvy'),
    L('gazelle', 'Gazelle', 100, 'shoes', 'Scarlet=red|Collegiate Green=kgr|Pink=bpk|Core Black=blk'),
    L('superstar', 'Superstar', 100, 'shoes', 'Cloud White=wht|Core Black=blk'),
    L('campus', 'Campus 00s', 110, 'shoes', 'Grey=hgr|Black=blk|Ambient Sky=sky'),
    L('ultraboost', 'Ultraboost 5', 190, 'shoes', 'Core Black=blk|Cloud White=wht'),
    L('stansmith', 'Stan Smith', 100, 'shoes', 'White/Green=wht'),
    L('firebird', 'Adicolor Firebird track suit', 160, 'set', 'Night Indigo=nvy|Black=blk|Better Scarlet=red|Green=kgr'),
    L('trefoil', 'Trefoil hoodie', 70, 'top', 'Black=blk|White=wht|Grey=hgr'),
    L('tiro', 'Tiro 24 pants', 55, 'bottom', 'Black=blk|Navy=nvy'),
    L('itm', 'Into The Metaverse track jacket', 110, 'top', 'Purple=pur'),
  ]),
  B('levis', "Levi's", 'northpark', '#c41230', '#ffffff', 'Quality never goes out of style', [
    L('501', '501 Original Fit jeans', 80, 'bottom', 'Dark Stonewash=den|Medium Indigo=lden|Black=blk|Light Wash=sky'),
    L('505', '505 Regular Fit jeans', 70, 'bottom', 'Rinse=den|Medium Stonewash=lden'),
    L('511', '511 Slim jeans', 80, 'bottom', 'Rock Cod=den|Black=blk'),
    L('baggy', "Women's Baggy Dad jeans", 98, 'bottom', 'Medium Indigo=lden|Light Indigo=sky'),
    L('trucker', 'Trucker jacket', 98, 'top', 'Medium Wash=lden|Dark=den|Black=blk|Sherpa=tan'),
    L('western', 'Classic Western shirt', 70, 'top', 'Ecru=crm|Black=blk|Denim=lden'),
    L('levitee', 'Batwing logo tee', 30, 'top', 'White=wht|Black=blk|Red=red'),
    L('cantuxedo', 'Canadian tuxedo', 178, 'set', 'Medium Indigo=lden,den|Black=blk'),
  ]),
  B('converse', 'Converse', 'northpark', '#0f0f10', '#ffffff', 'Chuck Taylor All Star', [
    L('chuck70', 'Chuck 70 High Top', 90, 'shoes', 'Black=blk|Parchment=crm|Navy=nvy|Egret=ofw'),
    L('ctas', 'Chuck Taylor All Star', 65, 'shoes', 'Red=red|Black=blk|Optical White=wht|Pink=bpk'),
    L('runstar', 'Run Star Hike platform', 110, 'shoes', 'Black=blk|White=wht'),
    L('onestar', 'One Star Pro suede', 85, 'shoes', 'Black=blk|Green=kgr'),
    L('cvtee', 'Star Chevron tee & shorts', 70, 'set', 'White/Olive=wht,olv|Black=blk'),
  ]),
  B('vans', 'Vans', 'northpark', '#c8102e', '#ffffff', 'Off The Wall', [
    L('oldskool', 'Old Skool', 70, 'shoes', 'Black/White=blk|Navy=nvy|True White=wht|Checkerboard=hgr'),
    L('sk8hi', 'Sk8-Hi', 80, 'shoes', 'Black=blk|Red=red'),
    L('slipon', 'Classic Slip-On checkerboard', 60, 'shoes', 'Black/White=ofw|Pink=bpk'),
    L('knu', 'Knu Skool', 85, 'shoes', 'Black=blk|Green=kgr'),
    L('flannel', 'Skate flannel & loose chinos', 120, 'set', 'Red=mrn,tan|Green=kgr,khk'),
    L('vanstee', 'Classic logo tee', 28, 'top', 'Black=blk|White=wht'),
    L('vansbeanie', 'Core Basics beanie', 22, 'cap', 'Black=blk|Red=red'),
  ]),
  B('crocs', 'Crocs', 'northpark', '#3f9b35', '#ffffff', 'Come As You Are', [
    L('classic', 'Classic Clog', 50, 'shoes', 'Lime Punch=#8bc34a|Black=blk|Bubblegum=pnk|White=wht|Navy=nvy|Bone=crm'),
    L('echo', 'Echo Clog', 70, 'shoes', 'Black=blk|Cobblestone=hgr'),
    L('lined', 'Classic Lined Clog', 60, 'shoes', 'Espresso=brn|Black=blk'),
    L('mega', 'Mega Crush Clog', 80, 'shoes', 'Black=blk|Chalk=ofw'),
  ]),
  B('carhartt', 'Carhartt', 'northpark', '#d9a21b', '#1a1a1a', 'Hard work. Done right.', [
    L('detroit', 'Detroit jacket & double-knee pants', 230, 'fit', 'Carhartt Brown=#8a6a46,#8a6a46,brn|Black=blk,blk,blk'),
    L('activej', 'Active jacket', 140, 'top', 'Carhartt Brown=#8a6a46|Black=blk|Moss=olv'),
    L('pocket', 'K87 pocket tee', 25, 'top', 'Black=blk|Heather Grey=hgr|Brite Orange=org|Navy=nvy'),
    L('dknee', 'Double-front work pants', 70, 'bottom', 'Carhartt Brown=#8a6a46|Black=blk|Dark Khaki=khk'),
    L('overalls', 'Bib overalls', 110, 'bottom', 'Indigo=den|Brown=#8a6a46'),
    L('beanie', 'Acrylic Watch beanie', 22, 'cap', 'Brite Orange=org|Black=blk|Carhartt Brown=#8a6a46|Hunter Green=grn'),
    L('yukon', 'Yukon Extremes boots', 230, 'shoes', 'Brown=brn'),
  ]),
  B('tnf', 'The North Face', 'northpark', '#d22d27', '#ffffff', 'Never Stop Exploring', [
    L('nuptse', '1996 Retro Nuptse puffer', 330, 'top', 'TNF Black=blk|Summit Gold=ylw|Recycled Red=red|Navy=nvy'),
    L('denali', 'Denali fleece jacket', 180, 'top', 'Orange=org|Black=blk|Grey=hgr'),
    L('mcmurdo', 'McMurdo parka', 400, 'top', 'Black=blk|New Taupe=khk'),
    L('box', 'Box NSE tee', 35, 'top', 'White=wht|Black=blk'),
    L('trailp', 'Paramount convertible pants', 85, 'bottom', 'Asphalt Grey=chr|Khaki=khk'),
    L('vectiv', 'VECTIV Enduris trail shoes', 160, 'shoes', 'Grey=hgr|Black=blk'),
    L('tnfbeanie', 'Salty Dog beanie', 30, 'cap', 'Black=blk|Red=red'),
  ]),
  B('nb', 'New Balance', 'northpark', '#cf2e2e', '#ffffff', 'Fearlessly Independent', [
    L('550', '550', 110, 'shoes', 'White/Green=ofw|White/Navy=wht|Black=blk'),
    L('990', 'Made in USA 990v6', 200, 'shoes', 'Grey=hgr|Navy=nvy|Black=blk'),
    L('9060', '9060', 160, 'shoes', 'Rain Cloud=hgr|Black Castlerock=chr|Sea Salt=crm'),
    L('2002r', '2002R', 140, 'shoes', 'Protection Pack Grey=gry|Black=blk'),
    L('1906r', '1906R', 160, 'shoes', 'Silver Metallic=slv'),
    L('nbsuit', 'Athletics track jacket & pants', 190, 'set', 'Grey/Navy=gry,den|Black=blk'),
    L('nbtee', 'Essentials logo tee', 30, 'top', 'White=wht|Athletic Grey=hgr'),
  ]),
  B('ugg', 'UGG', 'northpark', '#2b2522', '#e8dcc2', 'Feel Good', [
    L('classicmini', 'Classic Mini II boot', 160, 'shoes', 'Chestnut=chs|Black=blk|Sand=sand'),
    L('ultramini', 'Classic Ultra Mini', 150, 'shoes', 'Chestnut=chs|Black=blk|Mustard Seed=#a4802a'),
    L('tasman', 'Tasman slipper', 120, 'shoes', 'Chestnut=chs|Burnt Cedar=brn|Black=blk'),
    L('tazz', 'Tazz platform', 130, 'shoes', 'Chestnut=chs|Mustard Seed=#a4802a'),
    L('lounge', 'Fleece lounge set', 175, 'set', 'Oatmeal=tan|Black=blk|Rose=bpk'),
  ]),
  B('ae', 'American Eagle', 'northpark', '#0d2240', '#ffffff', 'Real. Good.', [
    L('airflex', 'AirFlex+ slim jeans', 60, 'bottom', 'Dark Wash=den|Medium Wash=lden|Black=blk'),
    L('mom', 'Strigid mom jeans', 60, 'bottom', 'Light Wash=sky|Medium Wash=lden'),
    L('aehoodie', 'Logo hoodie', 50, 'top', 'Navy=nvy|Heather Grey=hgr|Burgundy=brg'),
    L('aeflannel', 'Flannel shirt', 45, 'top', 'Red Plaid=mrn|Green Plaid=grn'),
    L('aetee', 'Super Soft tee', 20, 'top', 'White=wht|Black=blk|Sage=sge|Lavender=lav'),
    L('aejog', 'Fleece joggers', 45, 'bottom', 'Grey=hgr|Black=blk'),
  ]),
  B('pandora', 'Pandora', 'northpark', '#f6dfe3', '#1a1a1a', 'Be Love', [
    L('pchain', 'Curb chain necklace', [99, 125, 175], 'chain:box', 'Sterling silver=silver|14k gold-plated=gold|14k rose gold-plated=rose', 0.4),
    L('pstud', 'Sparkling round stud earrings', [55, 75], 'earrings:stud', 'Sterling silver|Gold-plated', 0.4),
    L('phoop', 'Logo hoop earrings', 85, 'earrings:hoop', '', 0.4),
  ]),
  B('sunglasshut', 'Sunglass Hut', 'northpark', '#1a1a1a', '#ffffff', 'Ray-Ban · Oakley · Prada · Versace', [
    L('rbav', 'Ray-Ban Aviator Classic RB3025', 171, 'glasses:aviator', 'Gold/G-15 Green=gold,#2e3b2a|Black/Grey=black,#22262b|Silver/Mirror Blue=silver,#3b6ea8|Gold/Brown Gradient=gold,#5a3b22'),
    L('rbwf', 'Ray-Ban Original Wayfarer RB2140', 171, 'glasses:wayfarer', 'Black/G-15=blk,#2e3b2a|Tortoise/Brown=#5a3a1e,#4a2e18|Clear/Blue=#d8e4ec,#3b6ea8'),
    L('rbcm', 'Ray-Ban Clubmaster RB3016', 183, 'glasses:wayfarer', 'Black on Gold=blk,#2e3b2a|Tortoise=#5a3a1e,#4a2e18'),
    L('rbround', 'Ray-Ban Round Metal RB3447', 171, 'glasses:round', 'Gold/Green=gold,#2e3b2a|Black=black,#22262b'),
    L('oakhol', 'Oakley Holbrook', 163, 'glasses:square', 'Matte Black/Prizm Black=#1b1b1d,#111318|Polished Clear/Prizm Sapphire=#cfd8de,#2a5fb0'),
    L('oakradar', 'Oakley Radar EV Path', 219, 'glasses:sport', 'Matte Black/Prizm Road=#1b1b1d,#b8452a|White/Prizm Sapphire=wht,#2a5fb0'),
    L('pradasym', 'Prada Symbole sunglasses', 520, 'glasses:square', 'Black/Dark Grey=blk,#22262b|Talc/Grey=crm,#3a3d42'),
    L('vermed', 'Versace Medusa Biggie', 330, 'glasses:round', 'Black/Gold=blk,#22262b|Gold=gold,#5a3b22'),
    L('gucsq', 'Gucci GG square sunglasses', 480, 'glasses:square', 'Black/Grey=blk,#22262b|Havana/Brown=#5a3a1e,#4a2e18'),
  ]),
  B('warby', 'Warby Parker', 'northpark', '#f4efe6', '#0d2240', 'Glasses from $95', [
    L('percey', 'Percey eyeglasses', 95, 'glasses:round', 'Whiskey Tortoise=#6b4523,clear|Jet Black=blk,clear|Crystal=#e3e7ea,clear'),
    L('haskell', 'Haskell eyeglasses', 95, 'glasses:square', 'Black=blk,clear|Striped Sassafras=#6b4523,clear'),
    L('durand', 'Durand eyeglasses', 145, 'glasses:wayfarer', 'Revolver Black=blk,clear|Rose Water=bpk,clear'),
    L('wpsun', 'Raider sunglasses', 95, 'glasses:wayfarer', 'Black/Grey=blk,#22262b|Tortoise/Brown=#6b4523,#4a2e18'),
  ]),

  // ---------- Galleria Dallas: designer, luxury, fine jewelry & watches ----------
  B('rl', 'Ralph Lauren', 'galleria', '#14284b', '#ffffff', 'Polo', [
    L('polo', 'Custom Slim Fit mesh polo', 110, 'top', 'Navy=nvy|White=wht|RL 2000 Red=red|Black=blk|Pink=bpk|Green=kgr'),
    L('oxford', 'Oxford shirt', 125, 'top', 'Blue=sky|White=wht|Pink=bpk'),
    L('cable', 'Cable-knit cotton sweater', 300, 'top', 'Red=red|Cream=crm|Navy=nvy'),
    L('chino', 'Stretch Slim Fit chinos', 125, 'bottom', 'Khaki=khk|Navy=nvy|Olive=olv'),
    L('rlsuit', 'Polo soft-tailored suit', 1290, 'fit', 'Navy=nvy,nvy,brn|Charcoal=chr,chr,blk'),
    L('rlbear', 'Polo Bear sweater', 398, 'top', 'Cream=crm|Navy=nvy'),
    L('rlcap', 'Classic chino cap', 50, 'cap', 'Navy=nvy|Red=red|White=wht|Khaki=khk'),
  ]),
  B('lacoste', 'Lacoste', 'galleria', '#004526', '#ffffff', 'Life is a beautiful sport', [
    L('l1212', 'Original L.12.12 polo', 110, 'top', 'Green=grn|White=wht|Navy=nvy|Black=blk|Red=red|Light Blue=sky'),
    L('lactrack', 'Taffeta track suit', 295, 'set', 'Navy=nvy|Green=grn|Black=blk'),
    L('carnaby', 'Carnaby Pro leather sneakers', 110, 'shoes', 'White=wht|Black=blk'),
    L('lacshorts', 'Sport shorts', 85, 'bottom', 'Navy=nvy|White=wht'),
    L('laccap', 'Croc cap', 60, 'cap', 'Green=grn|Navy=nvy|White=wht'),
  ]),
  B('prada', 'Prada', 'galleria', '#0f0f10', '#e8dcc2', 'Milano', [
    L('renylon', 'Re-Nylon jacket & pants', 3900, 'set', 'Black=blk|Navy=nvy'),
    L('cashmere', 'Cashmere cardigan', 2300, 'top', 'Grey=gry|Black=blk|Camel=tan'),
    L('pcap', 'Re-Nylon baseball cap', 790, 'cap', 'Black=blk|White=wht'),
    L('loafers', 'Monolith brushed leather loafers', 1350, 'shoes', 'Black=blk|Brown=brn'),
    L('america', "America's Cup sneakers", 995, 'shoes', 'White/Silver=wht|Black=blk'),
    L('ptrouser', 'Wool gabardine trousers', 1450, 'bottom', 'Black=blk|Navy=nvy'),
    L('psunp', 'Prada Symbole sunglasses', 520, 'glasses:square', 'Black=blk,#22262b|Talc=crm,#3a3d42'),
  ]),
  B('miumiu', 'Miu Miu', 'galleria', '#e8d6d0', '#3b2617', 'Miu Miu', [
    L('mmknit', 'Cropped knit & chino mini skirt', 2450, 'set', 'Ecru/Khaki=crm,khk|Black=blk'),
    L('mmwool', 'Wool pants & cardigan', 2900, 'set', 'Bordeaux=brg,chr|Navy=nvy'),
    L('mmballet', 'Satin ballerinas', 1050, 'shoes', 'Pink=pnk|Black=blk|Ivory=ofw'),
    L('mmsun', 'Regard sunglasses', 520, 'glasses:cateye', 'Black=blk,#22262b|Pink=bpk,#3a3d42'),
  ]),
  B('valentino', 'Valentino', 'galleria', '#b30018', '#ffffff', 'Garavani', [
    L('vred', 'Valentino Red tailoring', 3800, 'set', 'Valentino Red=#b30018|Black=blk'),
    L('rockstud', 'Rockstud Untitled sneakers', 1150, 'shoes', 'White=wht|Black=blk'),
    L('vlogo', 'VLogo hoodie & trousers', 1900, 'set', 'Black=blk|Ivory=ofw'),
    L('vpink', 'Pink PP gown', 6500, 'set', 'Pink PP=pnk'),
  ]),
  B('versace', 'Versace', 'galleria', '#0f0f10', '#d4af37', 'Medusa', [
    L('barocco', 'Barocco silk shirt & trousers', 2600, 'set', 'Gold/Black=gld,blk|White/Gold=wht,gld'),
    L('greca', 'Greca Odissea sneakers', 950, 'shoes', 'Black=blk|White/Gold=wht'),
    L('medusa', 'Medusa tee', 650, 'top', 'White=wht|Black=blk'),
    L('vmsun', 'Medusa Biggie sunglasses', 330, 'glasses:round', 'Black=blk,#22262b|Gold=gold,#5a3b22'),
    L('vchain', 'Greca chain necklace', 1450, 'chain:box', 'Gold-tone=gold', 0.5),
  ]),
  B('diesel', 'Diesel', 'galleria', '#d1001c', '#ffffff', 'For Successful Living', [
    L('ddenim', 'Distressed denim jacket & jeans', 640, 'set', 'Medium Wash=lden,den|Black=blk'),
    L('d1955', '1955 straight jeans', 250, 'bottom', 'Medium Blue=lden|Black=blk'),
    L('dleather', 'L-Edmund leather jacket', 1250, 'top', 'Black=blk'),
    L('dmetal', 'Liquid-metal track set', 790, 'set', 'Silver=hgr'),
    L('doval', 'Oval D tee', 120, 'top', 'Red=red|White=wht|Black=blk'),
  ]),
  B('offwhite', 'Off-White', 'galleria', '#f2f0ea', '#0f0f10', 'c/o Virgil Abloh', [
    L('arrows', 'Arrows hoodie & cargo pants', 1450, 'set', 'Black/Olive=blk,#6a7d5a|White=wht,blk'),
    L('ooo', 'Out Of Office sneakers', 595, 'shoes', 'White=wht|Black=blk|Pink=bpk'),
    L('industrial', 'Industrial belt tee & denim', 780, 'set', 'Yellow/Denim=ylw,lden'),
    L('owcap', 'Logo baseball cap', 350, 'cap', 'Black=blk|White=wht'),
  ]),
  B('gucci', 'Gucci', 'galleria', '#0f2a1d', '#d4af37', 'Firenze 1921', [
    L('gtrack', 'GG technical jersey track suit', 2800, 'set', 'Navy/Red=nvy|Green=grn|Black=blk'),
    L('ace', 'Ace leather sneakers', 850, 'shoes', 'White=wht|Black=blk'),
    L('horsebit', 'Horsebit loafers', 1100, 'shoes', 'Black=blk|Brown=brn'),
    L('gpolo', 'GG knit polo', 1400, 'top', 'Beige=sand|Green=grn'),
    L('gcap', 'GG canvas baseball hat', 590, 'cap', 'Beige/Ebony=sand|Black=blk'),
    L('gsun', 'GG square sunglasses', 480, 'glasses:square', 'Black=blk,#22262b|Havana=#5a3a1e,#4a2e18'),
    L('gchain', 'Interlocking G necklace', 650, 'chain:box', 'Sterling silver=silver|18k gold=gold', 0.6),
  ]),
  B('lv', 'Louis Vuitton', 'galleria', '#3b2a1a', '#e8d6a8', 'Paris', [
    L('lvtrainer', 'LV Trainer sneakers', 1390, 'shoes', 'White=wht|Black=blk|Monogram Denim=lden'),
    L('lvskate', 'LV Skate sneakers', 1290, 'shoes', 'White=wht|Black=blk'),
    L('lvjacket', 'Monogram denim jacket', 3600, 'top', 'Monogram Denim=lden|Black=blk'),
    L('lvpants', 'Monogram jacquard pants', 1900, 'bottom', 'Brown=brn|Black=blk'),
    L('lvmillion', '1.1 Millionaires sunglasses', 1240, 'glasses:wayfarer', 'Black=blk,#22262b|White=wht,#22262b'),
    L('lvchain', 'Monogram chain necklace', 1100, 'chain:box', 'Gold-tone=gold|Silver-tone=silver', 0.6),
  ]),
  B('cartier', 'Cartier', 'galleria', '#7a0a1f', '#f2e2c0', 'Joaillier depuis 1847', [
    L('jucn', 'Juste un Clou necklace', 4250, 'chain:box', '18k yellow gold=gold|18k white gold=white|18k rose gold=rose', 0.85),
    L('love', 'LOVE necklace, diamonds', 3600, 'chain:tennis', '18k yellow gold=gold|18k white gold=white', 0.85),
    L('cearr', 'Clash de Cartier earrings', 3550, 'earrings:hoop', '', 0.85),
    L('santos', 'Santos de Cartier watch', [8200, 34000], 'watch', 'Steel=steel,#e8e6e0|18k gold=gold,#e8dcc2', 0.9),
    L('tank', 'Tank Française watch', 4600, 'watch', 'Steel=steel,#f2f0ea', 0.9),
    L('cdecor', 'C Décor eyewear', 2050, 'glasses:aviator', 'Gold/Brown=gold,#5a3b22|Champagne/Grey=gold,#3a3d42'),
  ]),
  B('rolex', 'Rolex', 'galleria', '#0b4a2e', '#c9a24a', 'Official Rolex Jeweler', [
    L('sub', 'Submariner Date', [10650, 44500], 'watch', 'Oystersteel, black=steel,#0f0f10|Yellow gold, blue=gold,#1d3a7a', 0.98),
    L('daytona', 'Cosmograph Daytona', [15100, 52000, 160000], 'watch', 'Oystersteel, white=steel,#f2f0ea|Everose, chocolate=rose,#3b2617|Platinum, ice blue=white,#bfe3f0', 1.1),
    L('datejust', 'Datejust 41', [10450, 16000], 'watch', 'Jubilee, blue=steel,#1d3a7a|Rolesor, champagne=gold,#d8c39a', 0.95),
    L('gmt', 'GMT-Master II', [11250, 12050], 'watch', 'Pepsi=steel,#0f0f10|Batman=steel,#0f0f10', 1.0),
    L('dd', 'Day-Date 40', 41000, 'watch', 'Yellow gold, champagne=gold,#d8c39a|Iced out=gold,#f4f8ff,iced', 0.95),
  ]),
  B('ap', 'Audemars Piguet', 'galleria', '#141414', '#c9b37e', 'Le Brassus', [
    L('ro', 'Royal Oak Selfwinding 41', [31000, 72000], 'watch', 'Steel, blue Grande Tapisserie=steel,#1d3a7a|Rose gold=rose,#3b2617', 1.05),
    L('rooff', 'Royal Oak Offshore Chronograph', 38000, 'watch', 'Black ceramic=black,#0f0f10', 1.0),
    L('roiced', 'Royal Oak full pavé', 285000, 'watch', 'White gold diamonds=white,#f4f8ff,iced', 0.95),
  ]),
  B('yurman', 'David Yurman', 'galleria', '#1a1a1a', '#e4e6e8', 'Cable Classics', [
    L('dybox', 'Box chain necklace', [550, 1650], 'chain:box', 'Sterling silver=silver|18k gold=gold', 0.6),
    L('dycurb', 'Curb chain necklace', [1250, 6500], 'chain:cuban', 'Sterling silver=silver|18k gold=gold', 0.7),
    L('dystud', 'Chatelaine pavé stud earrings', 1100, 'earrings:stud', '', 0.6),
  ]),
  B('icebox', 'Icebox', 'galleria', '#0f0f10', '#7fd6ff', 'Diamonds & watches', [
    L('cuban', 'Miami Cuban link chain, 10 mm', [4800, 6800, 9800], 'chain:cuban', '10k yellow gold=gold|14k white gold=white|14k rose gold=rose', 0.8),
    L('icecuban', 'Iced Cuban link chain, VS diamonds', [28000, 32000], 'chain:iced', 'Yellow gold=gold|White gold=white', 0.85),
    L('tennis', 'Diamond tennis chain, 15 ct', [16500, 18000], 'chain:tennis', 'White gold=white|Yellow gold=gold', 0.85),
    L('rope', 'Rope chain, 5 mm', [1950, 2400], 'chain:rope', '14k yellow gold=gold|14k white gold=white', 0.75),
    L('figaro', 'Figaro chain', 1450, 'chain:figaro', '14k yellow gold=gold', 0.75),
    L('ibstud', 'Diamond studs, 2 ct', 6500, 'earrings:stud', '', 0.8),
    L('ibhoop', 'Gold hoop earrings', 950, 'earrings:hoop', '', 0.75),
    L('ibwatch', 'Custom iced-out watch', 24000, 'watch', 'Yellow gold=gold,#f4f8ff,iced|White gold=white,#f4f8ff,iced', 0.7),
  ]),
  // ---------- more Bitmoji Fashion partners ----------
  B('mk', 'Michael Kors', 'galleria', '#0f0f10', '#ffffff', 'Jet Set', [
    L('mkpuffer', 'Quilted puffer jacket & jeans', 520, 'set', 'Black=blk,den|Camel=tan,den'),
    L('mkpolo', 'Logo-tape polo', 98, 'top', 'Navy=nvy|White=wht|Black=blk'),
    L('mkkeat', 'Keating leather sneakers', 160, 'shoes', 'Optic White=wht|Black=blk'),
    L('mkwatch', 'Lexington chronograph watch', 295, 'watch', 'Gold-tone=gold,#f2f0ea|Silver-tone=steel,#0f1a2e', 0.4),
    L('mksun', 'Aviator sunglasses', 160, 'glasses:aviator', 'Gold=gold,#5a3b22|Black=blk,#22262b'),
  ]),
  B('mcqueen', 'Alexander McQueen', 'galleria', '#0f0f10', '#ffffff', 'London', [
    L('oversized', 'Oversized sneakers', 690, 'shoes', 'White/Black=wht|White/Red=wht|Triple Black=blk'),
    L('mqsuit', 'Tailored wool suit', 3900, 'set', 'Black=blk|Navy=nvy'),
    L('mqskull', 'Skull logo hoodie', 950, 'top', 'Black=blk|White=wht'),
    L('mqsun', 'Skull sunglasses', 455, 'glasses:square', 'Black=blk,#22262b|Havana=brn,#3a2a1c'),
  ]),
  B('dvf', 'Diane von Furstenberg', 'galleria', '#e6007e', '#ffffff', 'Feel like a woman, wear a dress', [
    L('wrap', 'Wrap dress', 548, 'set', 'Pink Chain=pnk|Navy Print=nvy|Black=blk|Red=red'),
    L('dvftop', 'Silk blouse & trousers', 690, 'set', 'Ivory/Black=ofw,blk|Black=blk'),
    L('dvfheels', 'Leather pumps', 398, 'shoes', 'Black=blk|Nude=sand|Red=red'),
  ]),
  B('marcjacobs', 'Marc Jacobs', 'galleria', '#f4f4f2', '#0f0f10', 'New York', [
    L('mjtote', 'The Tote Bag look', 295, 'fit', 'Black=blk,blk,blk|Camel=tan,den,wht'),
    L('mjhood', 'Logo hoodie', 295, 'top', 'Black=blk|Grey=hgr|Pink=bpk'),
    L('mjsun', 'Logo sunglasses', 230, 'glasses:cateye', 'Black=blk,#22262b|Havana=brn,#3a2a1c'),
    L('mjboot', 'The Leather boots', 450, 'shoes', 'Black=blk'),
  ]),
  B('boss', 'BOSS', 'galleria', '#0f0f10', '#ffffff', 'Be Your Own Boss', [
    L('bsuit', 'Slim-fit stretch suit', 895, 'set', 'Black=blk|Navy=nvy|Charcoal=chr'),
    L('btrack', 'Logo tracksuit', 398, 'set', 'Black=blk|Navy=nvy|White=wht'),
    L('bpolo', 'Paddy polo', 118, 'top', 'Black=blk|White=wht|Navy=nvy|Red=red'),
    L('bsneak', 'Titanium leather sneakers', 298, 'shoes', 'White=wht|Black=blk'),
    L('bwatch', 'Champion chronograph watch', 495, 'watch', 'Steel=steel,#0f1a2e|Black=blk,#111111', 0.35),
  ]),
  B('dressx', 'DRESSX', 'galleria', '#0f0f10', '#c6ff4d', 'Digital fashion', [
    L('dxhood', 'DRESSX logo hoodie', 120, 'top', 'Black=blk|Lime=#c6ff4d|Lavender=lav'),
    L('dxpuff', 'Colour-block puffer & jeans', 290, 'set', 'Violet=pur,den|Orange=org,den|Silver=slv,blk'),
    L('dxsuit', 'Metallic suit', 450, 'set', 'Silver=slv|Gold=gld|Pink=pnk'),
    L('dxcrop', 'Crop top & embroidered jeans', 180, 'set', 'White=wht,lden|Black=blk,den'),
  ]),
  B('marvel', 'Marvel', 'northpark', '#ec1d24', '#ffffff', 'Marvel Studios', [
    L('mvspidey', 'Spider-Man hoodie', 60, 'top', 'Red=red|Black=blk'),
    L('mvtee', 'Avengers logo tee', 28, 'top', 'Black=blk|Navy=nvy|Grey=hgr'),
    L('mvsuit', 'Black Panther suit-up set', 95, 'set', 'Vibranium Black=blk'),
    L('mvcap', 'Marvel logo cap', 25, 'cap', 'Red=red|Black=blk'),
  ]),
  B('f1', 'Formula 1', 'northpark', '#e10600', '#ffffff', 'F1 Store', [
    L('f1team', 'Team replica polo & cargo pants', 160, 'set', 'Red Bull Navy=nvy,blk|Ferrari Red=red,blk|McLaren Papaya=org,blk|Mercedes Teal=#00a19c,blk'),
    L('f1jacket', 'F1 Collection softshell jacket', 140, 'top', 'Black=blk|Red=red'),
    L('f1cap', 'Team cap', 50, 'cap', 'Red Bull Navy=nvy|Ferrari Red=red|McLaren Papaya=org|Mercedes Black=blk'),
    L('f1shoes', 'Puma Motorsport sneakers', 110, 'shoes', 'Black=blk|White=wht'),
  ]),
  B('nba', 'NBA Store', 'northpark', '#1d428a', '#ffffff', 'Dallas Mavericks', [
    L('mavs', 'Dallas Mavericks Swingman jersey & shorts', 210, 'set', 'Icon Blue=#0053bc,#0053bc|Association White=wht,wht|Statement Navy=nvy,nvy'),
    L('lakers', 'Lakers Swingman jersey & shorts', 210, 'set', 'Icon Gold=#fdb927,#fdb927|Purple=pur,pur'),
    L('nbahood', 'Mavericks hoodie', 80, 'top', 'Royal=roy|Navy=nvy|Grey=hgr'),
    L('nbacap', 'Mavericks 9FIFTY snapback', 38, 'cap', 'Blue=roy|Black=blk|White=wht'),
  ]),
  B('nick', 'Nickelodeon', 'northpark', '#ff6600', '#ffffff', 'Nick Shop', [
    L('sponge', 'SpongeBob tee & shorts', 45, 'set', 'Yellow=ylw,brn|Pink=bpk,blu'),
    L('tmnt', 'Ninja Turtles hoodie', 55, 'top', 'Green=kgr|Black=blk'),
    L('slime', 'Slime-green tracksuit', 70, 'set', 'Slime Green=#7ed321|Orange=org'),
    L('nickcap', 'Nick splat cap', 25, 'cap', 'Orange=org|Black=blk'),
  ]),
  // ---------- stand-alone flagship on the street ----------
  { ...B('tiffany', 'Tiffany & Co.', 'street', '#0abab5', '#ffffff', 'Since 1837', [
    L('ttag', 'Return to Tiffany heart tag necklace', [350, 2900], 'chain:box', 'Sterling silver=silver|18k rose gold=rose', 0.6),
    L('tsmile', 'Tiffany T Smile pendant', [1650, 1850], 'chain:box', '18k yellow gold=gold|18k white gold=white', 0.75),
    L('thw', 'Tiffany HardWear graduated link necklace', [3100, 12500], 'chain:cuban', 'Sterling silver=silver|18k yellow gold=gold', 0.75),
    L('tyard', 'Elsa Peretti Diamonds by the Yard necklace', 2400, 'chain:tennis', 'Platinum=white', 0.8),
    L('tvictoria', 'Tiffany Victoria diamond earrings', 6200, 'earrings:stud', 'Platinum', 0.85),
    L('thwhoop', 'Tiffany HardWear hoop earrings', 3350, 'earrings:hoop', '18k gold', 0.8),
    { id: 'tsolitaire', name: 'Tiffany Setting engagement ring, 1 ct, platinum', price: 19800, fx: { asset: 0.9, xp: 30 }, desc: 'Ring · holds 90% of value', sec: 'Jewelry' },
    L('tbank', 'Tiffany Atlas X watch', 6800, 'watch', 'Steel, blue=steel,#0abab5|18k rose gold=rose,#f2f0ea', 0.85),
    L('tsun', 'Tiffany Return to Tiffany sunglasses', 520, 'glasses:cateye', 'Black=blk,#22262b|Tiffany Blue=tel,#3a3d42'),
  ]), store: 'tiffany' },
];
export const MALLS = {
  northpark: { id: 'northpark', name: 'NorthPark Center', color: '#1b2a4a', sub: 'Dallas · sportswear, sneakers & denim' },
  galleria: { id: 'galleria', name: 'Galleria Dallas', color: '#3a2f1f', sub: 'Dallas · designer & luxury' },
};
export const brandById = (id) => BRANDS.find((b) => b.id === id);
// catalog entries so the regular cart / checkout handles brand stores ('b_nike', ...)
export const sectionsOf = (items) => SEC_ORDER.map((n) => ({ id: n.toLowerCase().replace(/[^a-z]+/g, ''), name: n, items: items.filter((i) => i.sec === n) })).filter((x) => x.items.length);
export const BRAND_CATALOG = Object.fromEntries(BRANDS.map((b) => ['b_' + b.id, sectionsOf(b.items)]));
// Foot Locker on the street sells sneakers from several brands
BRAND_CATALOG.b_footlocker = sectionsOf([
  L('fl_aj1', 'Air Jordan 1 Mid', 125, 'shoes', 'Chicago=red|Black/White=blk|Royal=roy'), L('fl_af1', "Nike Air Force 1 '07", 115, 'shoes', 'White=wht|Black=blk'),
  L('fl_samba', 'adidas Samba OG', 100, 'shoes', 'White=ofw|Black=blk'), L('fl_550', 'New Balance 550', 110, 'shoes', 'White/Green=ofw'),
  L('fl_tn', 'Nike Air Max Plus', 185, 'shoes', 'Black=blk|Hyper Blue=blu'), L('fl_timb', 'Timberland Premium 6-inch boot', 210, 'shoes', 'Wheat=chs|Black=blk'),
  L('fl_foam', 'adidas Yeezy Foam RNR', 90, 'shoes', 'Onyx=blk|Sand=sand'), L('fl_puma', 'PUMA Suede Classic', 75, 'shoes', 'Red=red|Black=blk'),
  L('fl_tech', 'Nike Tech Fleece set', 250, 'set', 'Olive=olv|Black=blk|Grey=hgr'), L('fl_sweats', 'Essentials hoodie & sweats', 120, 'set', 'Grey=hgr|Black=blk'),
  L('fl_cap', 'New Era 59FIFTY Texas Rangers', 45, 'cap', 'Royal=roy|Red=red'), L('fl_dcap', 'New Era Dallas Cowboys sideline cap', 42, 'cap', 'Navy=nvy|White=wht'),
].flat());

// ---------------- real stores on the street ----------------
const menu = (items) => [{ id: 'menu', name: 'Menu', items }];
export const FOOD_CATALOG = {
  ff_mcd: menu([it('bigmac', 'Big Mac meal', 11.29, { energy: 38 }), it('qpc', 'Quarter Pounder with Cheese', 7.19, { energy: 30 }), it('nug10', '10 pc Chicken McNuggets', 6.49, { energy: 26 }), it('mcfries', 'Large World Famous Fries', 4.39, { energy: 14 }), it('mcmuffin', 'Sausage McMuffin with Egg', 4.99, { energy: 20 }), it('mcflurry', 'OREO McFlurry', 4.79, { energy: 12 }), it('coke', 'Coca-Cola, large', 2.19, { energy: 6 })]),
  ff_wb: menu([it('wb', 'Whataburger meal', 11.99, { energy: 40 }), it('hbcb', 'Honey Butter Chicken Biscuit', 5.49, { energy: 24 }), it('patty', 'Patty Melt', 8.99, { energy: 34 }), it('wbfries', 'Fries & Spicy Ketchup', 3.59, { energy: 12 }), it('wbtaq', 'Taquito with Cheese', 3.99, { energy: 16 }), it('wbshake', 'Chocolate shake', 4.99, { energy: 12 })]),
  ff_cfa: menu([it('cfa', 'Chick-fil-A Chicken Sandwich', 5.29, { energy: 24 }), it('deluxe', 'Deluxe Sandwich meal', 10.59, { energy: 36 }), it('cfanug', '8 ct Nuggets', 5.35, { energy: 22 }), it('waffle', 'Waffle Potato Fries', 2.59, { energy: 10 }), it('sws', 'Spicy Southwest Salad', 10.49, { energy: 26 }), it('lemon', 'Frosted Lemonade', 4.99, { energy: 10 })]),
  ff_tb: menu([it('crunch', 'Crunchwrap Supreme', 5.49, { energy: 24 }), it('chalupa', 'Chalupa Supreme', 4.29, { energy: 18 }), it('cantina', 'Cantina Chicken Bowl', 7.99, { energy: 28 }), it('box', 'Cravings Box', 7.99, { energy: 34 }), it('baja', 'Baja Blast Freeze', 2.49, { energy: 6 }), it('cinna', 'Cinnabon Delights, 2 pk', 2.99, { energy: 8 })]),
  ff_canes: menu([it('canebox', 'The Box Combo', 12.49, { energy: 40 }), it('caniac', 'The Caniac Combo', 16.49, { energy: 52 }), it('3finger', '3 Finger Combo', 9.99, { energy: 30 }), it('toast', 'Texas Toast', 0.99, { energy: 5 }), it('caneslem', "Cane's Lemonade, large", 3.29, { energy: 8 })]),
  ff_wendys: menu([it('daves', "Dave's Single meal", 10.99, { energy: 36 }), it('bacon', 'Baconator', 9.69, { energy: 38 }), it('spicy', 'Spicy Chicken Sandwich', 7.29, { energy: 28 }), it('4for4', '4 for $4 meal', 4.0, { energy: 24 }), it('frosty', 'Chocolate Frosty', 2.69, { energy: 10 })]),
  ff_sonic: menu([it('sonicb', 'SONIC Cheeseburger combo', 9.99, { energy: 34 }), it('coney', 'Footlong Quarter Pound Coney', 4.99, { energy: 22 }), it('tots', 'Tots, large', 2.99, { energy: 10 }), it('limeade', 'Cherry Limeade, route 44', 2.99, { energy: 8 }), it('blast', 'OREO Sonic Blast', 4.99, { energy: 12 })]),
  ff_sbux: menu([it('macch', 'Caramel Macchiato, grande', 5.95, { energy: 14 }), it('pike', 'Pike Place roast, grande', 3.25, { energy: 10 }), it('ibse', 'Iced Brown Sugar Oatmilk Shaken Espresso', 6.25, { energy: 16 }), it('gouda', 'Bacon, Gouda & Egg Sandwich', 5.45, { energy: 18 }), it('cakepop', 'Birthday Cake Pop', 3.25, { energy: 6 })]),
  ff_torchys: menu([it('trailer', 'Trailer Park taco', 6.25, { energy: 18 }), it('democrat', 'Democrat taco', 5.95, { energy: 16 }), it('queso', 'Green Chile Queso & chips', 6.50, { energy: 14 }), it('mrorange', 'Mr. Orange taco', 6.25, { energy: 18 })]),
  ff_pecan: menu([it('brisketlb', 'Brisket, half pound', 19.0, { energy: 40 }), it('trough', 'The Trough (feeds 3)', 68.0, { energy: 100 }), it('hotmess', 'Hot Mess sweet potato', 18.0, { energy: 32 }), it('ribs', 'Pork ribs, half rack', 24.0, { energy: 42 }), it('pudding', 'Banana pudding', 6.0, { energy: 10 })]),
};
// gas-station catalogs: Buc-ee's gets its famous counter
export const GAS_EXTRA = {
  gas_bucees: [
    { id: 'snacks', name: 'Snacks', items: [it('beaver', 'Beaver Nuggets', 4.99, { energy: 10 }), it('fudge', 'Homemade fudge', 7.99, { energy: 10 }), it('bjerky', 'Buc-ee\u2019s jerky, 8 oz', 16.99, { energy: 18 })] },
    { id: 'hot', name: 'Brisket counter', items: [it('bbrisket', 'Chopped brisket sandwich', 8.99, { energy: 30 }), it('bkolache', 'Sausage kolache', 2.99, { energy: 12 }), it('bcoffee', 'Coffee, 20 oz', 1.99, { energy: 10 })] },
    { id: 'cooler', name: 'Cooler', items: [it('bwater', 'Bottled water', 1.29, { energy: 4 }), it('bdrink', 'Energy drink', 3.29, { energy: 18 }), it('bfount', 'Fountain drink, 44 oz', 0.99, { energy: 6 })] },
    { id: 'auto', name: 'Auto Care', items: [it('boil', 'Synthetic motor oil, 5 qt', 27.99, { health: 10 }, 'Restores 10% car condition'), it('bwipers', 'Wiper blades', 19.99, { health: 4 }), it('badd', 'Fuel additive', 8.99, { fuel: 10 }, '+10% fuel')] },
  ],
};

// street stores. type = interior layout, cat = catalog (defaults to type)
export const REAL_STORES = [
  // groceries & superstores
  { id: 'walmart', name: 'Walmart Supercenter', type: 'grocery', color: '#0071ce' },
  { id: 'kroger', name: 'Kroger', type: 'grocery', color: '#21409a' },
  { id: 'heb', name: 'H-E-B', type: 'grocery', color: '#e31837' },
  { id: 'tomthumb', name: 'Tom Thumb', type: 'grocery', color: '#d2232a' },
  { id: 'wholefoods', name: 'Whole Foods Market', type: 'grocery', color: '#00674b' },
  { id: 'target', name: 'Target', type: 'grocery', color: '#cc0000' },
  // gas (order matters: the three gas lots take these)
  { id: 'bucees', name: "Buc-ee's", type: 'gas', cat: 'gas_bucees', color: '#e2231a' },
  { id: 'qt', name: 'QuikTrip', type: 'gas', color: '#d71920' },
  { id: '711', name: '7-Eleven', type: 'gas', color: '#008163' },
  // health, tech, jewelry, sneakers
  { id: 'cvs', name: 'CVS Pharmacy', type: 'pharmacy', color: '#cc0000' },
  { id: 'walgreens', name: 'Walgreens', type: 'pharmacy', color: '#e31837' },
  { id: 'bestbuy', name: 'Best Buy', type: 'electronics', color: '#0046be' },
  { id: 'apple', name: 'Apple Store', type: 'electronics', color: '#1d1d1f' },
  { id: 'tiffany', name: 'Tiffany & Co.', type: 'jewelry', cat: 'b_tiffany', color: '#0abab5' },
  { id: 'footlocker', name: 'Foot Locker', type: 'clothing', cat: 'b_footlocker', color: '#111111' },
  // fast food
  { id: 'mcd', name: "McDonald's", type: 'fastfood', cat: 'ff_mcd', color: '#da291c' },
  { id: 'wb', name: 'Whataburger', type: 'fastfood', cat: 'ff_wb', color: '#ff7f00' },
  { id: 'cfa', name: 'Chick-fil-A', type: 'fastfood', cat: 'ff_cfa', color: '#e51636' },
  { id: 'tb', name: 'Taco Bell', type: 'fastfood', cat: 'ff_tb', color: '#702082' },
  { id: 'canes', name: "Raising Cane's", type: 'fastfood', cat: 'ff_canes', color: '#c8102e' },
  { id: 'wendys', name: "Wendy's", type: 'fastfood', cat: 'ff_wendys', color: '#e2203d' },
  { id: 'sonic', name: 'Sonic Drive-In', type: 'fastfood', cat: 'ff_sonic', color: '#0058a3' },
  { id: 'sbux', name: 'Starbucks', type: 'fastfood', cat: 'ff_sbux', color: '#00704a' },
  { id: 'torchys', name: "Torchy's Tacos", type: 'fastfood', cat: 'ff_torchys', color: '#1a1a1a' },
  { id: 'pecan', name: 'Pecan Lodge BBQ', type: 'fastfood', cat: 'ff_pecan', color: '#7c2d12' },
  // malls
  { id: 'northpark', name: 'NorthPark Center', type: 'mall', mall: 'northpark', color: '#1b2a4a' },
  { id: 'galleria', name: 'Galleria Dallas', type: 'mall', mall: 'galleria', color: '#3a2f1f' },
];
