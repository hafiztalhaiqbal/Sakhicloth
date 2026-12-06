# Sakhicloth

**Sakhi Cloth House** (Dinga) ki website: towels, comforters, bed sheets aur pona.
Order sirf WhatsApp par hota hai. Online payment nahi hai.

Website saada HTML, CSS aur JavaScript hai. Koi "build" nahi chahiye. Jo files GitHub par hain, wahi website hai.

---

## 1. Website live karna (Cloudflare Pages, free)

Yeh kaam sirf **ek dafa** karna hai.

1. https://dash.cloudflare.com par jayen aur free account banayen (ya login karen).
2. Left menu mein **Workers & Pages** par click karen.
3. **Create** → **Pages** tab → **Connect to Git** dabayen.
4. **GitHub** chunen aur apna GitHub account connect karen. Jab poochay to sirf **Sakhicloth** repo ki ijazat den.
5. Repo list mein **Sakhicloth** chunen → **Begin setup**.
6. Settings yeh rakhen:
   - **Project name:** `sakhicloth`
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** khali chhor den
   - **Build output directory:** `/`
7. **Save and Deploy** dabayen. 1–2 minute mein website live ho jayegi:
   `https://sakhicloth.pages.dev`
   (Agar yeh naam pehle se kisi ne le liya ho to Cloudflare thora mukhtalif naam dega. Neeche "Domain badalna" dekhen.)

Is ke baad jab bhi GitHub par koi file badlengay, Cloudflare **khud** website update kar dega (1–2 minute).

### Apna domain lagana (optional)
Cloudflare Pages project → **Custom domains** → **Set up a custom domain** → apna domain likhen (maslan `sakhicloth.pk`) aur jo steps Cloudflare bataye woh karen.

### Domain badalna
Agar website ka address `sakhicloth.pages.dev` nahi hai, to in 3 files mein `sakhicloth.pages.dev` ko apne asal address se badal den:
`index.html`, `robots.txt`, `sitemap.xml`.
Is se Google aur WhatsApp share preview sahi kaam karenge.

---

## 2. Naya design add karna (sab se zaroori)

Har design ke **har rang** ki apni line hoti hai, apna **code** aur apni **photo**.

### Qadam 1: Photo tayyar karen
1. Kapray ki saaf, roshni wali photo lein (seedhi upar se, kapra poori photo mein ho to 3D par sab se acha lagta hai).
2. https://squoosh.app kholen (free, phone par bhi chalta hai).
3. Photo dalen → **Resize** on karen → width **900** → format **WebP** → quality **75** → download.
   File ka naam product code jaisa rakhen, maslan `TW-104.webp`.
4. Dobara wohi photo dalen → width **320** → WebP → quality **65** → download. Yeh "thumbnail" (choti photo) hai. Naam bhi wohi: `TW-104.webp`.

### Qadam 2: GitHub par photos upload karen
1. GitHub par repo kholen: https://github.com/hafiztalhaiqbal/Sakhicloth
2. `images` → `products` folder mein jayen → **Add file** → **Upload files** → bari photo (900) upload karen → **Commit changes**.
3. `images` → `products` → `thumbs` folder mein jayen → choti photo (320) upload karen → **Commit changes**.

### Qadam 3: `products.json` mein line add karen
1. GitHub par `products.json` kholen → pencil ✏️ (Edit) dabayen.
2. Kisi bhi line ko copy karen aur aakhri `]` se **pehle** paste karen. Phir apni maloomat likhen:

```json
{ "code": "TW-104", "type": "towel", "name": "Royal Terry Bath Towel", "sizes": ["27x54", "30x60"], "color": "Sky Blue", "hex": "#8cc3e8", "price": "", "photo": "images/products/TW-104.webp", "thumb": "images/products/thumbs/TW-104.webp", "sample": false },
```

3. **Commit changes** dabayen. 1–2 minute mein naya design website par aa jayega.

### Har field ka matlab

| Field | Kya likhna hai | Misal |
|---|---|---|
| `code` | Is rang ka apna code (har line mein alag) | `"TW-104"` |
| `type` | Sirf in 4 mein se ek: `towel`, `comforter`, `bedsheet`, `pona` | `"towel"` |
| `name` | Design ka naam. **Ek design ke sab rangon ka naam bilkul ek jaisa** rakhen, tab woh ek card mein rang ke gol nishan ban kar aayenge | `"Royal Terry Bath Towel"` |
| `sizes` | Sizes ki list, har size quotes mein, beech mein comma | `["27x54", "30x60"]` ya `["Single", "Double", "King"]` |
| `color` | Rang ka naam (WhatsApp message mein jayega) | `"Sky Blue"` |
| `hex` | (Optional) rang ke gol nishan ka asal rang. Na likhen to naam se andaza lagaya jata hai | `"#8cc3e8"` |
| `price` | Qeemat. **Khali `""` chhoren to "Ask price on WhatsApp" likha aayega** | `"1450"` ya `""` |
| `photo` | Bari photo ka rasta | `"images/products/TW-104.webp"` |
| `thumb` | Choti photo ka rasta | `"images/products/thumbs/TW-104.webp"` |
| `sample` | `true` ho to photo par "SAMPLE DESIGN" likha aata hai. Asal photo ke liye `false` | `false` |

**Size aur 3D:** towel aur pona ke size `27x54` jaise (inch) likhen to 3D model ka size bhi badalta hai. Bed sheet/comforter ke liye `Single`, `Double`, `King` likhen.

### Ghaltiyon se bachen
- Har line ke aakhir mein comma `,` hota hai, **siwaye aakhri line ke**.
- Saare quotes seedhe `"` hon (phone ke tedhe “ ” quotes nahi).
- Agar save ke baad catalogue khali dikhe to `products.json` ka text https://jsonlint.com par paste karke **Validate** karen. Woh ghalti ki line bata dega.

### Sample designs hatana
Jab asal photos aa jayen, `products.json` se `"sample": true` wali lines delete kar den (ya un ki photo badal kar `"sample": false` kar den).
Purani sample photos `images/products` aur `images/products/thumbs` folders se bhi delete kar sakte hain.

---

## 3. Doosri tabdeeliyan

- **WhatsApp number:** `js/data.js` mein `WHATSAPP = '923111598059'` aur `index.html` mein `923111598059` (Find se dhoondhen). Number `92` se shuru, shuru ka `0` nahi.
- **Google Maps ka exact pin:** Google Maps mein dukaan dhoondh kar **Share** → link copy karen. `index.html` mein `id="maps-link"` wali line ka `href="..."` us link se badal den.
- **Category ki photos (Collection section):** `index.html` mein `cat-card` wali `img src` badal den.

---

## 4. Files ka naqsha

```
index.html            Poori website ka page
products.json         Saare products (sirf yahi file roz badalni hai)
css/style.css         Design, rang, fonts
js/app.js             Page ka main code, 3D Studio panel
js/catalogue.js       Filters, search, WhatsApp button
js/data.js            WhatsApp number, products load karna
js/hero-cloth.js      Upar wala hilta hua kapra (halka WebGL, library ke baghair)
js/viewer3d.js        3D product viewer (towel, comforter, bed, pona)
js/vendor/three.min.js  Three.js (sirf 3D Studio kholne par load hota hai)
images/               Photos, share image, icons
_headers              Cloudflare cache settings
404.html, robots.txt, sitemap.xml, site.webmanifest, favicon.svg
tools/three-entry.js  Sirf developer ke liye (Three.js dobara banane ka tareeqa)
```

## 5. Speed ke liye kya kiya gaya hai
- Pehli screen par 3D library load nahi hoti. Upar ka kapra apna chhota code hai.
- 3D Studio tab load hota hai jab user us hissay tak scroll kare. "Data saver" on ho to button dabane par load hota hai.
- Jis phone mein 3D (WebGL) na chale, wahan sirf asal photo dikhti hai.
- Kamzor phone par 3D khud resolution kam kar leta hai.
- Catalogue 12-12 karke load hota hai aur choti photos (thumbnails) use karta hai.
