/* Shop Row (hub #1228, Kennedy 11-22: "retail works like Restaurant Row": one storefront, one inside room, real shops only). PREVIEW ONLY (flag retailLane), NOT orderable.
   Shops that have not joined Munchor. Aesthetic Appeal is a real shop (aestheticappeal.shop, Raleigh NC / Washington DC): its storefront and showroom are a Munchor-designed 3D stand-in rendered in Cycles,
   and every piece shown in the room is a real photo with the real price from the shop's own site as of asOf (source = piece.page, photo from the same site's CDN). Nothing here can be bought on Munchor:
   no cart, no Add to bag, the button goes to the shop's own site. Sample shops (Wick & Ember, Shea & Co.) were removed 11-22. Categories (Kennedy 11-22 19:39): shop.cats = the owner's category order, each a name or {name, chip} (chip = the short label on the filter row); piece.cat = free text, the same words as the owner's item section in SRVD, a name not in shop.cats is added after the listed ones; piece.ord (optional number) orders inside a category. Aesthetic Appeal uses its own site's collection names (Jewelry, Recycled Silk Kimonos) plus Kimono Sets. u,v = where the piece hangs in the room image (0..1). Kimonos (kind kimono) hang from the brass rail on the right wall: cloth.hook = x,y,z in room metres (rig = the panorama camera the still was rendered with), their tap area is computed from the live garment; wall:false = the wall print was taken down for the rail, the piece is reachable in 3D and in All pieces; kimono sets have no spot in the room, they live in All pieces. */
window.R3_RETAIL=[
{
"id": "unc_retail_aesthetic-appeal",
"name": "Aesthetic Appeal",
"cuisine": "Jewelry & Kimonos",
"kind": "retail",
"tier": "flagship",
"place": "retail",
"brand": "#9a7a4c",
"unclaimed": true,
"front": "/img/3d/shop-aa-front.webp",
"walk": "/img/3d/walk-shop-aa.mp4",
"room": "/img/3d/shop-aa-room.webp",
"roomAr": 1.9255,
"site": "https://aestheticappeal.shop",
"asOf": "2026-11-22",
"cats": [
{
"name": "Jewelry",
"floor": 1
},
{
"name": "Recycled Silk Kimonos",
"chip": "Kimonos",
"floor": 2
},
{
"name": "Kimono Sets",
"chip": "Sets",
"floor": 2
}
],
"sound": {
"loop": "/img/3d/audio/room-boutique.m4a",
"chime": "/img/3d/audio/door-chime.m4a"
},
"floors": [
{
"n": 1,
"name": "Fine Jewelry",
"room": "/img/3d/shop-aa-room.webp",
"clip": {"down": "/img/3d/stair-down.mp4"},
"roomAr": 1.9255,
"alt": "Inside Aesthetic Appeal, floor 1: a gallery wall of framed photographs, two display islands with floating jewelry and an emerald velvet curtain"
},
{
"n": 2,
"name": "Kimonos & Sets",
"room": "/img/3d/shop-aa-room-f2r5.webp",
"clip": {"up": "/img/3d/stair-up.mp4"},
"light": {"golden": "/img/3d/shop-aa-room-f2r5-golden.webp", "night": "/img/3d/shop-aa-room-f2r5-night.webp"},
"roomAr": 1.9255,
"alt": "Inside Aesthetic Appeal, floor 2: a brass rail of recycled silk kimonos, framed prints of the kimono sets, a marble display island and a glass case with her jewelry, a velvet bench and a standing mirror",
"start": 0.5
}
],
"pieces": [
{
"id": "aa01",
"t": "Herkimer Diamond Drape Earrings",
"price": "75",
"photo": "/img/shop/aa01.webp",
"page": "https://aestheticappeal.shop/products/herkimer-diamond-drape-earrings",
"cat": "Jewelry",
"at": {"2": {"u": 0.1875, "v": 0.4909}},
"u": 0.1265,
"v": 0.3132
},
{
"id": "aa02",
"t": "Galaxis Huggies",
"price": "95",
"photo": "/img/shop/aa02.webp",
"page": "https://aestheticappeal.shop/products/galaxis-huggies",
"cat": "Jewelry",
"at": {"2": {"u": 0.7883, "v": 0.4404, "gx": 0.7883, "gy": 0.4163, "bx": 0.7883, "by": 0.4706, "gs": 0.108}},
"u": 0.2292,
"v": 0.3114,
"model": "/img/3d/gems/aa02.glb",
"gx": 0.5668,
"gy": 0.388,
"bx": 0.5668,
"by": 0.4404,
"gs": 0.15
},
{
"id": "aa03",
"t": "Bellara Herkimer & Pearl Dangle Hoops",
"price": "115",
"photo": "/img/shop/aa03.webp",
"page": "https://aestheticappeal.shop/products/bellara-herkimer-pearl-dangle-hoops",
"cat": "Jewelry",
"at": {"2": {"u": 0.7587, "v": 0.4325, "gx": 0.7587, "gy": 0.4104, "bx": 0.7587, "by": 0.4602, "gs": 0.104}},
"u": 0.2972,
"v": 0.3318,
"model": "/img/3d/gems/aa03.glb",
"gx": 0.6485,
"gy": 0.386,
"bx": 0.6485,
"by": 0.431,
"gs": 0.145
},
{
"id": "aa04",
"wall": false,
"t": "Duchess Sapphire Necklace",
"price": "95",
"photo": "/img/shop/aa04.webp",
"page": "https://aestheticappeal.shop/products/duchess-sapphire-necklace",
"cat": "Jewelry",
"at": {"2": {"u": 0.7338, "v": 0.4254, "gx": 0.7338, "gy": 0.4051, "bx": 0.7338, "by": 0.4508, "gs": 0.137}},
"u": 0.8642,
"v": 0.32,
"model": "/img/3d/gems/aa04.glb",
"gx": 0.3292,
"gy": 0.36,
"bx": 0.3292,
"by": 0.449,
"gs": 0.19
},
{
"id": "aa05",
"t": "Herringbone Chain",
"price": "45",
"photo": "/img/shop/aa05.webp",
"page": "https://aestheticappeal.shop/products/farrah-herringbone-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.2595, "v": 0.5451}},
"u": 0.7621,
"v": 0.3188
},
{
"id": "aa06",
"wall": false,
"t": "Rope Chain Necklace",
"price": "60",
"photo": "/img/shop/aa06.webp",
"page": "https://aestheticappeal.shop/products/rope-chain-necklace",
"cat": "Jewelry",
"at": {"2": {"u": 0.7127, "v": 0.4191, "gx": 0.7127, "gy": 0.4004, "bx": 0.7127, "by": 0.4425, "gs": 0.137}},
"u": 0.6975,
"v": 0.3218,
"model": "/img/3d/gems/aa06.glb",
"gx": 0.4271,
"gy": 0.3624,
"bx": 0.4271,
"by": 0.4651,
"gs": 0.19
},
{
"id": "aa07",
"t": "Green Moonstone Hand Chain",
"price": "55",
"photo": "/img/shop/aa07.webp",
"page": "https://aestheticappeal.shop/products/selene-hand-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.2379, "v": 0.4405}},
"u": 0.392,
"v": 0.3192
},
{
"id": "aa08",
"t": "Herringbone Bracelet",
"price": "35",
"photo": "/img/shop/aa08.webp",
"page": "https://aestheticappeal.shop/products/herringbone-bracelet",
"cat": "Jewelry",
"at": {"2": {"u": 0.2577, "v": 0.4214}},
"u": 0.6054,
"v": 0.3243
},
{
"id": "aa09",
"t": "Amara Ruby & Pearl Hand Chain",
"price": "150",
"photo": "/img/shop/aa09.webp",
"page": "https://aestheticappeal.shop/products/amara-ruby-pearl-hand-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.7455, "v": 0.4847}},
"u": 0.2379,
"v": 0.4255
},
{
"id": "aa10",
"t": "Rubielle Body Chain",
"price": "200",
"photo": "/img/shop/aa10.webp",
"page": "https://aestheticappeal.shop/products/rubielle-body-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.7765, "v": 0.4868}},
"u": 0.255,
"v": 0.4243
},
{
"id": "aa11",
"t": "Monarch Fringe Waist Chain",
"price": "115",
"photo": "/img/shop/aa11.webp",
"page": "https://aestheticappeal.shop/products/monarch-fringe-waist-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.7818, "v": 0.4758}},
"u": 0.2704,
"v": 0.4202
},
{
"id": "aa12",
"t": "Cascade Hand Chain",
"price": "185",
"photo": "/img/shop/aa12.webp",
"page": "https://aestheticappeal.shop/products/cascade-hand-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.2188, "v": 0.4778}},
"u": 0.7881,
"v": 0.433
},
{
"id": "aa13",
"t": "Ethereal Pearl Hand Chain",
"price": "75",
"photo": "/img/shop/aa13.webp",
"page": "https://aestheticappeal.shop/products/ethereal-diamond-pearl-hand-chain",
"cat": "Jewelry",
"at": {"2": {"u": 0.2544, "v": 0.4864}},
"u": 0.7682,
"v": 0.4246
},
{
"id": "aa14",
"t": "Malachite Simple Handchain",
"price": "45",
"photo": "/img/shop/aa14.webp",
"page": "https://aestheticappeal.shop/products/malachite-simple-handchain",
"cat": "Jewelry",
"at": {"2": {"u": 0.2751, "v": 0.4090}},
"u": 0.7505,
"v": 0.4152
},
{
"id": "aa15",
"t": "Phoenix Kimono",
"price": "150",
"photo": "/img/shop/aa15.webp",
"page": "https://aestheticappeal.shop/products/phoenix-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa15.webp",
"sh": "/img/3d/kim/aa15-s.webp",
"hook": [-1.00, 3.300, 1.95],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 0,
"floor": true,
"yaw": 84,
"back": {
"img": "/img/3d/kim/aa15-b.webp",
"real": false
}
}
},
{
"id": "aa16",
"t": "Gaia Kimono",
"price": "150",
"photo": "/img/shop/aa16.webp",
"page": "https://aestheticappeal.shop/products/gaia-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa16.webp",
"sh": "/img/3d/kim/aa16-s.webp",
"hook": [-0.50, 3.312, 1.95],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 0,
"floor": true,
"yaw": 93,
"back": {
"img": "/img/3d/kim/aa16-b.webp",
"real": false
}
}
},
{
"id": "aa17",
"t": "Danberry Kimono",
"price": "250",
"photo": "/img/shop/aa17.webp",
"page": "https://aestheticappeal.shop/products/danberry-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa17.webp",
"sh": "/img/3d/kim/aa17-s.webp",
"hook": [0.00, 3.300, 1.95],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 0,
"floor": true,
"yaw": 88,
"back": {
"img": "/img/3d/kim/aa17-b.webp",
"real": false
}
}
},
{
"id": "aa18",
"t": "Dawn Kimono",
"price": "200",
"photo": "/img/shop/aa18.webp",
"page": "https://aestheticappeal.shop/products/dawn-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa18.webp",
"sh": "/img/3d/kim/aa18-s.webp",
"hook": [0.50, 3.312, 1.95],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 0,
"floor": true,
"yaw": 95,
"back": {
"img": "/img/3d/kim/aa18-b.webp",
"real": false
}
}
},
{
"id": "aa19",
"t": "Enzo Kimono",
"price": "200",
"photo": "/img/shop/aa19.webp",
"page": "https://aestheticappeal.shop/products/enzo-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa19.webp",
"sh": "/img/3d/kim/aa19-s.webp",
"hook": [1.00, 3.300, 1.95],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 0,
"floor": true,
"yaw": 87,
"back": {
"img": "/img/3d/kim/aa19-b.webp",
"real": false
}
}
},
{
"id": "aa20",
"t": "Letta Kimono",
"price": "90",
"photo": "/img/shop/aa20.webp",
"page": "https://aestheticappeal.shop/products/letta-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa20.webp",
"sh": "/img/3d/kim/aa20-s.webp",
"hook": [-0.75, 3.900, 1.99],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 1,
"floor": true,
"yaw": 90,
"back": {
"img": "/img/3d/kim/aa20-b.webp",
"real": false
}
}
},
{
"id": "aa21",
"t": "Floetry Kimono",
"price": "125",
"photo": "/img/shop/aa21.webp",
"page": "https://aestheticappeal.shop/products/femme-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa21.webp",
"sh": "/img/3d/kim/aa21-s.webp",
"hook": [0.25, 3.912, 1.99],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 1,
"floor": true,
"yaw": 86,
"back": {
"img": "/img/3d/kim/aa21-b.webp",
"real": false
}
}
},
{
"id": "aa22",
"t": "Gloria Kimono",
"price": "125",
"photo": "/img/shop/aa22.webp",
"page": "https://aestheticappeal.shop/products/gloria-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"cloth": {
"img": "/img/3d/kim/aa22.webp",
"sh": "/img/3d/kim/aa22-s.webp",
"hook": [0.75, 3.900, 1.99],
"w": 0.87,
"h": 1.16,
"sg": 1,
"row": 1,
"floor": true,
"yaw": 93,
"back": {
"img": "/img/3d/kim/aa22-b.webp",
"real": false
}
}
},
{
"id": "aa23",
"t": "Eden Kimono",
"price": "175",
"photo": "/img/shop/aa23.webp",
"page": "https://aestheticappeal.shop/products/eden-kimono",
"cat": "Recycled Silk Kimonos",
"kind": "kimono",
"note": "Sold out on the shop's site"
},
{
"id": "aa24",
"t": "The Isadora Kimono Set",
"price": "250",
"photo": "/img/shop/aa24.webp",
"page": "https://aestheticappeal.shop/products/the-isadora-kimono-set",
"cat": "Kimono Sets",
"kind": "kimono set",
"u": 0.8259,
"v": 0.3160
},
{
"id": "aa25",
"t": "The Camellia Mommy & Me Kimono Set",
"price": "250",
"photo": "/img/shop/aa25.webp",
"page": "https://aestheticappeal.shop/products/the-camellia-mommy-me-kimono-set",
"cat": "Kimono Sets",
"kind": "kimono set",
"u": 0.7621,
"v": 0.3123
},
{
"id": "aa26",
"t": "Seraphine Mommy & Me Kimono Set",
"price": "250",
"photo": "/img/shop/aa26.webp",
"page": "https://aestheticappeal.shop/products/seraphine-mommy-me-kimono-set",
"cat": "Kimono Sets",
"kind": "kimono set",
"u": 0.7163,
"v": 0.3310
},
{
"id": "aa27",
"t": "Harmony Kimono Set",
"price": "250",
"photo": "/img/shop/aa27.webp",
"page": "https://aestheticappeal.shop/products/harmony-kimono-set",
"cat": "Kimono Sets",
"kind": "kimono set",
"u": 0.3920,
"v": 0.3192
},
{
"id": "aa28",
"t": "Kindred Kimono Set",
"price": "250",
"photo": "/img/shop/aa28.webp",
"page": "https://aestheticappeal.shop/products/summer-set",
"cat": "Kimono Sets",
"kind": "kimono set",
"u": 0.6054,
"v": 0.3243
}
],
"rig": {
"cam": [
0,
0.55,
1.5
],
"lon": 80,
"vmin": -0.95,
"vmax": 0.5
}
}
];
window.R3_RETAIL_VACANT={"front":"/img/3d/shop-aa-vacant.webp"};
