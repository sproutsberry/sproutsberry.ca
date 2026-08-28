import lume from "lume/mod.ts"
import robotsPlugin from "lume/plugins/robots.ts"
import googleFontsPlugin from "lume/plugins/google_fonts.ts"
import faviconPlugin from "lume/plugins/favicon.ts"
import iconsPlugin from "lume/plugins/icons.ts"
import datePlugin from "lume/plugins/date.ts"
import sassPlugin from "lume/plugins/sass.ts"
import esbuildPlugin from "lume/plugins/esbuild.ts"
import inlinePlugin from "lume/plugins/inline.ts"
import resolveUrlsPlugin from "lume/plugins/resolve_urls.ts"
import lightningCSSPlugin from "lume/plugins/lightningcss.ts"
import minifyHTMLPlugin from "lume/plugins/minify_html.ts"

import { Recipe } from "cooklang-parser"
import * as caseAnything from "case-anything"
import outdent from "outdent"

const mode = Deno.env.get("MODE")
const minify = mode ? mode.toLowerCase() === "prod" : false

const site = lume({
	src: "./src",
	cssFile: "bundle.css",
	jsFile: "bundle.js",
}, {
	vento: { autoTrim: false, options: {} },
})

site.use(robotsPlugin({
	disallow: [ "GPTBot" ], // GPT is cringe
}))
site.use(googleFontsPlugin({
	fonts: {
		display: "https://fonts.google.com/share?selection.family=Schoolbell",
		text: "https://fonts.google.com/share?selection.family=Comic+Neue:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700",
	},
}))
site.use(faviconPlugin({ input: "assets/favicon.svg" }))
site.use(iconsPlugin())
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
site.filter("parseRecipe", content => new Recipe(content))
Object.entries(caseAnything).forEach(([ name, toCase ]) => site.filter(name, toCase))
site.filter("outdent", outdent.string)

site.add("style/style.scss", "style.css")
site.copy("assets")
site.add([ ".jpg" ])
site.copy("xmit.toml")

site.add("tools/fur-picker/script.ts")
site.add("tools/fur-picker/style.scss")

export default site