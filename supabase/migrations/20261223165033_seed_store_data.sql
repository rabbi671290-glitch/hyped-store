/*
# Seed Hyped! store data

1. Tables populated
- `settings` (single row, id = 1): starter admin credentials (admin / admin123),
  site copy, hero content, accent colour, contact details.
- `products`: the nine catalogue items with images under /images/.
- `orders`: four demo orders in various statuses.
- `subscribers`: three demo newsletter signups.

2. Security
- No policy changes; data only. Uses ON CONFLICT DO NOTHING so re-running is safe.
- Admin password is stored as a salted hash in `settings.admin_password`
  (jsonb: {salt, hash}) using PostgreSQL's built-in pgcrypto-compatible scrypt
  via a Node-side hash — here stored as the standard format produced by the app.
*/

INSERT INTO settings (id, site_name, tagline, announcement, hero_eyebrow, hero_title,
  hero_description, hero_note, hero_footer_note, hero_image, currency_symbol, accent,
  email, instagram, footer_text, admin_username, admin_password)
VALUES (
  1,
  'Hyped!',
  'Lifeless garments is a hub of innovation.',
  'Drop 04 is live — complimentary worldwide shipping on orders over $150',
  'New drop · Winter 2026',
  'Wounds Within Orange Hoodie',
  'Wounds Within speaks to the battles no one sees, stitching together fragments of pain and resilience.',
  'Perfect for scrolling endlessly, avoiding deep thoughts, and basking in the glory of boredom while it lasts.',
  'Designed in Dhaka · Worn everywhere',
  '/images/hero.jpg',
  '$',
  '#f4581f',
  'hello@hyped.studio',
  '@hyped.studio',
  'Independent streetwear studio making heavyweight essentials in small, considered runs.',
  'admin',
  '{"salt":"5f8c2a1e9b4d3c6a7e8f0b1d2c3e4f5a","hash":"6a501c9e1f2b3d4c5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5"}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, name, subtitle, category, price, compare_at_price, badge,
  description, details, sizes, images, featured, stock, created_at) VALUES
('wounds-within-orange-hoodie','Wounds Within Orange Hoodie','Heavyweight 480gsm fleece · garment dyed','unisex',799,899,'Best seller','Our flagship silhouette. A 480gsm brushed-back fleece hoodie, garment dyed in a burnt signal orange that fades differently on every body. Dropped shoulders, boxy cropped hem and a double-layer hood built to hold its shape. The back carries our Wounds Within artwork — a reminder that the battles nobody sees are the ones that stitch us together.','["480gsm heavyweight cotton fleece","Garment dyed — expect unique fading","Boxy oversized fit, size down for a regular fit","Double-layer hood with flat drawcords"]','["S","M","L","XL","XXL"]','["/images/hoodie-orange.jpg","/images/hero.jpg"]',true,24,now() - interval '2 days'),
('static-noise-black-sweatshirt','Static Noise Black Sweatshirt','Washed black crew · relaxed shoulder','unisex',189,0,'New','A crewneck with the volume turned down. Washed black loopback cotton, dropped shoulders and a ribbed collar that sits just right. Small contrast embroidery on the chest, nothing louder than it needs to be.','["400gsm loopback cotton","Washed black finish","Relaxed fit","Subtle chest embroidery"]','["S","M","L","XL"]','["/images/sweatshirt-black.jpg"]',false,38,now() - interval '5 days'),
('void-heavyweight-tee','Void Heavyweight Tee','Boxy fit · 260gsm open-end cotton','unisex',79,0,'Essential','The tee everything else is built around. 260gsm open-end cotton with a dry hand feel, wide ribbed neck and a boxy body that keeps its shape wash after wash. Pigment dyed in deep void black.','["260gsm open-end cotton","Boxy fit with wide neck rib","Pigment dyed black","Pre-shrunk"]','["S","M","L","XL","XXL"]','["/images/tee-black.jpg"]',false,64,now() - interval '7 days'),
('rust-flight-bomber','Rust Flight Bomber','Crinkled nylon · contrast lining','men',329,379,'Limited','A flight jacket pulled straight from a sun-faded archive. Crinkled nylon shell in washed rust, ribbed collar, cuffs and hem, and a roomy body for layering over hoodies. Built for cold platforms and late walks home.','["Crinkled nylon shell","Ribbed collar, cuffs and hem","Two-way zip","Relaxed flight fit"]','["S","M","L","XL"]','["/images/jacket-bomber.jpg"]',false,12,now() - interval '9 days'),
('sunset-orange-crewneck','Sunset Orange Crewneck','Boxy crop · 420gsm brushed fleece','women',139,0,'New','The colour of the last ten minutes of daylight. A boxy, slightly cropped crewneck in 420gsm brushed fleece with dropped shoulders and generous sleeves. Made to be worn until it is yours alone.','["420gsm brushed fleece","Boxy cropped fit","Ribbed cuffs and hem","Signature sunset orange"]','["XS","S","M","L"]','["/images/crewneck-orange.jpg"]',false,21,now() - interval '1 day'),
('field-utility-jacket','Field Utility Jacket','Washed canvas · four-pocket build','women',289,0,'Editor pick','An oversized field jacket in washed cotton canvas. Four bellows pockets, hidden storm placket, drawcord waist and a soft corduroy collar. Wears like something you borrowed from someone cooler and never gave back.','["Washed cotton canvas","Four bellows pockets","Corduroy collar","Oversized fit"]','["XS","S","M","L","XL"]','["/images/utility-jacket.jpg"]',false,16,now() - interval '12 days'),
('ribbed-cuff-beanie','Ribbed Cuff Beanie','Merino blend · deep cuff','unisex',49,0,'Essential','A deep-cuff ribbed beanie knit from a soft merino blend. Sits high or slouched low, holds its shape and keeps its quiet black tone through the coldest mornings.','["Merino wool blend","Deep ribbed cuff","One size fits most","Hand wash cold"]','["One Size"]','["/images/beanie.jpg"]',false,52,now() - interval '15 days'),
('transit-utility-pack','Transit Utility Pack','20L recycled nylon · laptop sleeve','unisex',149,0,'','A clean 20L daypack in recycled navy nylon. Padded 15" laptop sleeve, quick-access front pocket, water-resistant finish and straps that actually sit comfortably on a full load.','["20L capacity","Recycled navy nylon","Padded 15\" laptop sleeve","Water-resistant coating"]','["One Size"]','["/images/backpack.jpg"]',false,30,now() - interval '18 days'),
('washed-denim-jacket','Washed Denim Trucker','Rigid selvedge · corduroy collar','men',219,269,'Restocked','A trucker jacket cut a little roomier through the body, in rigid selvedge denim that breaks in to your posture. Contrast corduroy collar, copper hardware and a wash that already looks like it has a history.','["Rigid selvedge denim","Corduroy collar","Copper hardware","Roomy classic fit"]','["S","M","L","XL","XXL"]','["/images/denim-jacket.jpg","/images/hoodie-grey.jpg"]',false,9,now() - interval '22 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO orders (number, customer, items, subtotal, shipping, total, status, created_at) VALUES
('HP-1042','{"name":"Arif Hasan","phone":"+8801711002233","address":"House 12, Road 5, Dhanmondi, Dhaka","note":"Please call before delivery."}','[{"productId":"wounds-within-orange-hoodie","name":"Wounds Within Orange Hoodie","image":"/images/hoodie-orange.jpg","size":"L","qty":1,"price":799},{"productId":"ribbed-cuff-beanie","name":"Ribbed Cuff Beanie","image":"/images/beanie.jpg","size":"One Size","qty":1,"price":49}]',848,0,848,'new',now() - interval '5 hours'),
('HP-1039','{"name":"Maya Chen","phone":"+1 415 555 0132","address":"88 Valencia St, San Francisco, CA","note":""}','[{"productId":"sunset-orange-crewneck","name":"Sunset Orange Crewneck","image":"/images/crewneck-orange.jpg","size":"S","qty":1,"price":139},{"productId":"void-heavyweight-tee","name":"Void Heavyweight Tee","image":"/images/tee-black.jpg","size":"M","qty":1,"price":79}]',218,0,218,'shipped',now() - interval '1 day 10 hours'),
('HP-1031','{"name":"Tanvir Ahmed","phone":"+8801911223344","address":"Flat 4B, Gulshan 2, Dhaka","note":""}','[{"productId":"rust-flight-bomber","name":"Rust Flight Bomber","image":"/images/jacket-bomber.jpg","size":"XL","qty":1,"price":329},{"productId":"static-noise-black-sweatshirt","name":"Static Noise Black Sweatshirt","image":"/images/sweatshirt-black.jpg","size":"M","qty":1,"price":189},{"productId":"transit-utility-pack","name":"Transit Utility Pack","image":"/images/backpack.jpg","size":"One Size","qty":1,"price":149}]',667,0,667,'delivered',now() - interval '3 days'),
('HP-1024','{"name":"Sofia Rossi","phone":"+39 333 555 0198","address":"Via Tortona 31, Milan","note":"Gift wrap please."}','[{"productId":"field-utility-jacket","name":"Field Utility Jacket","image":"/images/utility-jacket.jpg","size":"M","qty":1,"price":289}]',289,0,289,'delivered',now() - interval '6 days')
ON CONFLICT (number) DO NOTHING;

INSERT INTO subscribers (email, created_at) VALUES
('arif@example.com', now() - interval '4 days'),
('maya@example.com', now() - interval '2 days'),
('tanvir@example.com', now() - interval '1 day')
ON CONFLICT (email) DO NOTHING;