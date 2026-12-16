# Locate

Get your **current latitude / longitude** and **copy-ready checkout address fields** from GPS — so you know exactly what to paste on an order form.

Mobile-first · dark & light · free tool by [wpSeemol](https://wpseemol.site).

![Locate tool preview](docs/locate-preview.png)

## What it does

- **Use my location** — browser GPS → lat / long (± accuracy)
- **Live map** — OpenStreetMap + marker (drag pin or tap map to refine)
- **Checkout fields** — street, area, upazila, district, postcode, country, Plus Code, and more
- **Copy / Copy all** — one tap paste into checkout
- **Nearby map names** — tap a nearby place/road if the mouza name differs from the local name
- **Editable lines** — fix local names (e.g. area) before copying
- **Dark / light** — matches [wpseemol.site](https://wpseemol.site) theme

## Why

On many checkout pages people don’t know what to write for address, city, or area. Locate reads your spot and breaks it into the fields those forms usually ask for.

> Map data comes from OpenStreetMap. Official mouza/suburb names can differ from everyday local names — edit the field or pick a nearby suggestion when needed.

## Stack

- Next.js 16 · React 19 · TypeScript
- Tailwind CSS 4
- Leaflet (map)
- Nominatim + Overpass (reverse geocode / nearby)

## Setup

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
pnpm build
pnpm start
```

## License

Personal tool by Seemol Chakroborti ([wpseemol.site](https://wpseemol.site)).  
Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
