import lume from "@lumeland/lume"
import googleFontsPlugin from "@lumeland/plugin-google-fonts"
import faviconPlugin from "@lumeland/plugin-favicon"
import iconsPlugin from "@lumeland/plugin-icons"
import datePlugin from "@lumeland/plugin-date"
import sassPlugin from "@lumeland/plugin-sass"
import esbuildPlugin from "@lumeland/plugin-esbuild"
import inlinePlugin from "@lumeland/plugin-inline"
import resolveUrlsPlugin from "@lumeland/plugin-resolve-urls"
import lightningCSSPlugin from "@lumeland/plugin-lightningcss"
import minifyHTMLPlugin from "@lumeland/plugin-minify-html"
import feedPlugin from "@lumeland/plugin-feed"
import { env } from "node:process"
import { url } from "./src/_data/site.ts"

import * as caseAnything from "case-anything"

const mode = env.MODE
const minify = mode ? mode.toLowerCase() === "prod" : false

const site = lume({
	src: "./src",
	cssFile: "bundle.css",
	jsFile: "bundle.js",
	location: new URL(url),
}, {
	vento: { autoTrim: false, options: {} },
})

site.use(feedPlugin({
	output: ["/rss.xml"],
	query: "Article",
	info: { title: "=site.name" },
}))
site.use(googleFontsPlugin({
	fonts: {
		display: "https://fonts.google.com/share?selection.family=Schoolbell",
		text: "https://fonts.google.com/share?selection.family=Comic+Neue:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700",
	},
}))
site.use(faviconPlugin({ input: "assets/favicon.svg" }))
site.use(iconsPlugin({
	catalogs: [
		{ id: "lucide", src: "https://cdn.jsdelivr.net/npm/lucide-static@1.72.0/icons/{name}.svg" },
		{ id: "simpleicons", src: "https://cdn.jsdelivr.net/npm/simple-icons@16.39.0/icons/{name}.svg" },
	],
}))
site.use(datePlugin())
site.use(sassPlugin())
site.use(esbuildPlugin({ options: { minify } }))
site.use(inlinePlugin())
site.use(resolveUrlsPlugin())
if (minify) {
	site.use(lightningCSSPlugin())
	site.use(minifyHTMLPlugin({
		options: { minify_js: true, minify_css: true },
	}))
}

site.filter("urlResolve", (base, url) => new URL(url, base).href)
Object.entries(caseAnything).forEach(([ name, toCase ]) => site.filter(name, toCase))

site.add("style/root.scss", "style.css")
site.copy("assets")
site.add([ ".jpg", ".webp" ])
site.copy("xmit.toml")

site.add("tools/fur-picker/script.ts")
site.add("tools/fur-picker/style.scss")

export default site